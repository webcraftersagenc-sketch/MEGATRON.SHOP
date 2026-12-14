import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { currency } from "./schema";
import { audit, clean, cleanRequired, fail, rateToDZD, requireAdmin, round2 } from "./lib";

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const suppliers = await ctx.db.query("suppliers").collect();
    return await Promise.all(
      suppliers
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(async (s) => {
          const links = await ctx.db.query("supplierProducts").withIndex("by_supplier", (q) => q.eq("supplierId", s._id)).collect();
          const tx = await ctx.db.query("financialTransactions").withIndex("by_supplier", (q) => q.eq("supplierId", s._id)).collect();
          return { ...s, productCount: links.length, transactionCount: tx.length };
        }),
    );
  },
});

export const get = query({
  args: { supplierId: v.id("suppliers") },
  handler: async (ctx, { supplierId }) => {
    await requireAdmin(ctx);
    const s = await ctx.db.get(supplierId);
    if (!s) return null;
    const links = await ctx.db.query("supplierProducts").withIndex("by_supplier", (q) => q.eq("supplierId", supplierId)).collect();
    const products = await Promise.all(
      links.map(async (l) => {
        const variant = await ctx.db.get(l.variantId);
        const product = variant ? await ctx.db.get(variant.productId) : null;
        return { ...l, variantName: variant?.name ?? "deleted", productName: product?.name ?? "deleted", sellingPrice: variant?.price ?? null };
      }),
    );
    const transactions = (await ctx.db.query("financialTransactions").withIndex("by_supplier", (q) => q.eq("supplierId", supplierId)).collect()).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
    // Units sold through this supplier, from immutable order-item snapshots
    const items = await ctx.db
      .query("orderItems")
      .filter((q) => q.eq(q.field("supplierId"), supplierId))
      .collect();
    const purchasesByCurrency: Record<string, number> = {};
    for (const it of items) {
      const order = await ctx.db.get(it.orderId);
      if (!order || !["paid", "processing", "delivered", "completed"].includes(order.status)) continue;
      purchasesByCurrency[it.currency] = round2((purchasesByCurrency[it.currency] ?? 0) + it.unitPurchasePrice * it.quantity);
    }
    const paidByCurrency: Record<string, number> = {};
    for (const t of transactions.filter((t) => t.type === "supplier_payment")) paidByCurrency[t.currency] = round2((paidByCurrency[t.currency] ?? 0) + t.amount);
    return { ...s, products, transactions, purchasesByCurrency, paidByCurrency };
  },
});

export const save = mutation({
  args: {
    supplierId: v.optional(v.id("suppliers")),
    name: v.string(),
    contactName: v.optional(v.string()),
    email: v.optional(v.string()),
    telegram: v.optional(v.string()),
    whatsapp: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("inactive")),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    const doc = {
      name: cleanRequired(a.name, "Supplier name", 100),
      contactName: clean(a.contactName, 100) || undefined,
      email: clean(a.email, 200) || undefined,
      telegram: clean(a.telegram, 60) || undefined,
      whatsapp: clean(a.whatsapp, 30) || undefined,
      notes: clean(a.notes, 2000) || undefined,
      status: a.status,
    };
    if (a.supplierId) {
      await ctx.db.patch(a.supplierId, doc);
      await audit(ctx, userId, "supplier.updated", "supplier", a.supplierId, { name: doc.name, status: doc.status });
      return a.supplierId;
    }
    const id = await ctx.db.insert("suppliers", { ...doc, createdAt: Date.now() });
    await audit(ctx, userId, "supplier.created", "supplier", id, { name: doc.name });
    return id;
  },
});

/** Records money paid TO a supplier. Cash-flow tracking only: cost of goods is already booked on each sale. */
export const recordPayment = mutation({
  args: { supplierId: v.id("suppliers"), amount: v.number(), currency, description: v.string() },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    if (!(await ctx.db.get(a.supplierId))) fail("Supplier not found");
    if (!(a.amount > 0)) fail("Amount must be positive");
    const id = await ctx.db.insert("financialTransactions", {
      type: "supplier_payment",
      supplierId: a.supplierId,
      currency: a.currency,
      amount: round2(a.amount),
      cost: 0,
      profit: 0,
      description: cleanRequired(a.description, "Description", 300),
      rateToDZD: await rateToDZD(ctx, a.currency),
      actorId: userId,
      createdAt: Date.now(),
    });
    await audit(ctx, userId, "supplier.payment", "supplier", a.supplierId, { amount: a.amount, currency: a.currency });
    return id;
  },
});
