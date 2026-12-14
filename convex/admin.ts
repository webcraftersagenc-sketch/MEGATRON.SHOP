import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { audit, clean, currentProfile, fail, requireAdmin, requireStaff, round2 } from "./lib";

type Cur = Doc<"orders">["currency"];
const DAY = 24 * 60 * 60 * 1000;

/** Who am I, from the database. The admin UI gate uses this; every function re-checks server-side. */
export const access = query({
  args: {},
  handler: async (ctx) => {
    const p = await currentProfile(ctx);
    if (!p || p.disabled) return { role: null as null | Doc<"profiles">["role"] };
    return { role: p.role };
  },
});

export const overview = query({
  args: { currency: v.union(v.literal("DZD"), v.literal("USD"), v.literal("EUR")), days: v.number() },
  handler: async (ctx, { currency, days }) => {
    await requireStaff(ctx);
    const since = Date.now() - days * DAY;
    const orders = await ctx.db.query("orders").withIndex("by_created").collect();
    const tx = await ctx.db.query("financialTransactions").withIndex("by_created").collect();
    const products = await ctx.db.query("products").collect();
    const variants = await ctx.db.query("productVariants").collect();
    const categories = new Map((await ctx.db.query("categories").collect()).map((c) => [c._id, c.name]));

    const curTx = tx.filter((t) => t.currency === currency);
    const sum = (rows: Doc<"financialTransactions">[], f: (t: Doc<"financialTransactions">) => number) => round2(rows.reduce((s, t) => s + f(t), 0));
    const revenue = sum(curTx.filter((t) => t.type === "sale" || t.type === "refund"), (t) => t.amount);
    const expenses = sum(curTx.filter((t) => t.type === "expense"), (t) => t.cost);
    const cogs = sum(curTx.filter((t) => t.type === "sale" || t.type === "refund"), (t) => t.cost);
    const netProfit = sum(curTx.filter((t) => t.type !== "supplier_payment"), (t) => t.profit);

    const lowStock = variants.filter((x) => x.active && x.stock !== undefined && x.stock <= x.lowStockThreshold).length;

    // daily series over the window
    const buckets = new Map<string, { date: string; revenue: number; profit: number; orders: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY).toISOString().slice(0, 10);
      buckets.set(d, { date: d, revenue: 0, profit: 0, orders: 0 });
    }
    for (const t of curTx) {
      if (t.createdAt < since || t.type === "supplier_payment") continue;
      const b = buckets.get(new Date(t.createdAt).toISOString().slice(0, 10));
      if (!b) continue;
      if (t.type !== "expense") b.revenue = round2(b.revenue + t.amount);
      b.profit = round2(b.profit + t.profit);
    }
    for (const o of orders) {
      if (o.createdAt < since) continue;
      const b = buckets.get(new Date(o.createdAt).toISOString().slice(0, 10));
      if (b) b.orders += 1;
    }

    // popular products & sales by category — from paid-type orders in this currency
    const sold = orders.filter((o) => o.currency === currency && o.createdAt >= since && ["paid", "processing", "delivered", "completed"].includes(o.status));
    const productAgg = new Map<string, { name: string; units: number; revenue: number }>();
    const catAgg = new Map<string, { name: string; revenue: number }>();
    for (const o of sold) {
      const items = await ctx.db.query("orderItems").withIndex("by_order", (q) => q.eq("orderId", o._id)).collect();
      const ratio = o.subtotal > 0 ? o.total / o.subtotal : 1;
      for (const it of items) {
        const p = productAgg.get(it.productId) ?? { name: it.productName, units: 0, revenue: 0 };
        p.units += it.quantity;
        p.revenue = round2(p.revenue + it.unitPrice * it.quantity * ratio);
        productAgg.set(it.productId, p);
        const cname = categories.get(it.categoryId) ?? "Other";
        const c = catAgg.get(cname) ?? { name: cname, revenue: 0 };
        c.revenue = round2(c.revenue + it.unitPrice * it.quantity * ratio);
        catAgg.set(cname, c);
      }
    }

    const recent = orders.slice(-8).reverse().map((o) => ({ _id: o._id, orderNumber: o.orderNumber, customer: o.customer.fullName, total: o.total, currency: o.currency, status: o.status, createdAt: o.createdAt }));
    const currencies = [...new Set([...tx.map((t) => t.currency), ...orders.map((o) => o.currency)])] as Cur[];

    return {
      currency,
      currencies: currencies.length ? currencies : (["DZD"] as Cur[]),
      metrics: {
        revenue,
        cogs,
        expenses,
        netProfit,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => ["pending_payment", "payment_review", "paid", "processing"].includes(o.status)).length,
        awaitingReview: orders.filter((o) => o.status === "payment_review").length,
        completedOrders: orders.filter((o) => o.status === "completed" || o.status === "delivered").length,
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.active).length,
        lowStock,
      },
      series: [...buckets.values()],
      popular: [...productAgg.values()].sort((a, b) => b.units - a.units).slice(0, 6),
      byCategory: [...catAgg.values()].sort((a, b) => b.revenue - a.revenue),
      recent,
    };
  },
});

export const payments = query({
  args: { status: v.optional(v.union(v.literal("all"), v.literal("submitted"), v.literal("confirmed"), v.literal("rejected"))) },
  handler: async (ctx, { status }) => {
    await requireStaff(ctx);
    let rows = await ctx.db.query("payments").order("desc").take(500);
    if (status && status !== "all") rows = rows.filter((p) => p.status === status);
    return await Promise.all(
      rows.map(async (p) => {
        const order = await ctx.db.get(p.orderId);
        return {
          ...p,
          orderNumber: order?.orderNumber ?? "",
          orderStatus: order?.status,
          customerName: order?.customer.fullName ?? "",
          proofUrl: p.proofStorageId ? await ctx.storage.getUrl(p.proofStorageId) : null,
        };
      }),
    );
  },
});

export const customers = query({
  args: { search: v.optional(v.string()) },
  handler: async (ctx, { search }) => {
    await requireStaff(ctx);
    let profiles = await ctx.db.query("profiles").order("desc").collect();
    const s = search?.trim().toLowerCase();
    if (s) profiles = profiles.filter((p) => `${p.email} ${p.fullName ?? ""} ${p.phone ?? ""}`.toLowerCase().includes(s));
    return await Promise.all(
      profiles.slice(0, 300).map(async (p) => {
        const orders = await ctx.db.query("orders").withIndex("by_user", (q) => q.eq("userId", p.userId)).collect();
        const spent: Record<string, number> = {};
        for (const o of orders.filter((o) => ["paid", "processing", "delivered", "completed"].includes(o.status))) spent[o.currency] = round2((spent[o.currency] ?? 0) + o.total);
        return { ...p, orderCount: orders.length, spent, lastOrderAt: orders.length ? Math.max(...orders.map((o) => o.createdAt)) : null };
      }),
    );
  },
});

export const setCustomerDisabled = mutation({
  args: { profileId: v.id("profiles"), disabled: v.boolean() },
  handler: async (ctx, { profileId, disabled }) => {
    const { userId, profile: me } = await requireAdmin(ctx);
    const p = await ctx.db.get(profileId);
    if (!p) fail("User not found");
    if (p._id === me._id) fail("You cannot disable your own account");
    await ctx.db.patch(profileId, { disabled });
    await audit(ctx, userId, disabled ? "user.disabled" : "user.enabled", "profile", profileId, { email: p.email });
    return null;
  },
});

export const staff = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const admins = await ctx.db.query("profiles").withIndex("by_role", (q) => q.eq("role", "admin")).collect();
    const staff = await ctx.db.query("profiles").withIndex("by_role", (q) => q.eq("role", "staff")).collect();
    return [...admins, ...staff];
  },
});

export const setRole = mutation({
  args: { email: v.string(), role: v.union(v.literal("customer"), v.literal("staff"), v.literal("admin")) },
  handler: async (ctx, { email, role }) => {
    const { userId, profile: me } = await requireAdmin(ctx);
    const p = await ctx.db.query("profiles").withIndex("by_email", (q) => q.eq("email", email.trim().toLowerCase())).unique();
    if (!p) fail("No registered account with this email. Ask them to create an account first.");
    if (p._id === me._id && role !== "admin") fail("You cannot remove your own admin role");
    await ctx.db.patch(p._id, { role });
    await audit(ctx, userId, "user.role", "profile", p._id, { email: p.email, from: p.role, to: role });
    return null;
  },
});

export const auditLogs = query({
  args: { entity: v.optional(v.string()) },
  handler: async (ctx, { entity }) => {
    await requireAdmin(ctx);
    let rows = await ctx.db.query("auditLogs").withIndex("by_created").order("desc").take(300);
    if (entity) rows = rows.filter((r) => r.entity === entity);
    const names = new Map<Id<"users">, string>();
    for (const r of rows) {
      if (r.actorId && !names.has(r.actorId)) {
        const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", r.actorId!)).unique();
        names.set(r.actorId, p?.email ?? "user");
      }
    }
    return rows.map((r) => ({ ...r, actor: r.actorId ? names.get(r.actorId) : "system" }));
  },
});

const EDITABLE_SETTINGS = [
  "store_name",
  "support_email",
  "whatsapp_number",
  "telegram_handle",
  "demo_mode",
  "announcement",
  "payment_ccp_enabled",
  "payment_ccp_instructions",
  "payment_baridimob_enabled",
  "payment_baridimob_instructions",
  "payment_binance_enabled",
  "payment_binance_instructions",
];

export const settings = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("storeSettings").collect();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  },
});

export const saveSettings = mutation({
  args: { values: v.record(v.string(), v.string()) },
  handler: async (ctx, { values }) => {
    const { userId } = await requireAdmin(ctx);
    for (const [key, raw] of Object.entries(values)) {
      if (!EDITABLE_SETTINGS.includes(key)) fail(`Unknown setting: ${key}`);
      const value = clean(raw, 3000) ?? "";
      const row = await ctx.db.query("storeSettings").withIndex("by_key", (q) => q.eq("key", key)).unique();
      if (row) await ctx.db.patch(row._id, { value });
      else await ctx.db.insert("storeSettings", { key, value });
    }
    await audit(ctx, userId, "settings.updated", "settings", "store", { keys: Object.keys(values) });
    return null;
  },
});

export const newsletter = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("newsletter").order("desc").take(1000);
  },
});
