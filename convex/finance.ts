import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { currency } from "./schema";
import type { Doc } from "./_generated/dataModel";
import { audit, cleanRequired, fail, rateToDZD, requireAdmin, round2 } from "./lib";

type Cur = Doc<"orders">["currency"];

export const transactions = query({
  args: {
    type: v.optional(v.union(v.literal("all"), v.literal("sale"), v.literal("refund"), v.literal("expense"), v.literal("supplier_payment"))),
    currency: v.optional(v.union(v.literal("all"), currency)),
  },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    let rows = await ctx.db.query("financialTransactions").withIndex("by_created").order("desc").take(1000);
    if (a.type && a.type !== "all") rows = rows.filter((r) => r.type === a.type);
    if (a.currency && a.currency !== "all") rows = rows.filter((r) => r.currency === a.currency);
    const supplierNames = new Map((await ctx.db.query("suppliers").collect()).map((s) => [s._id, s.name]));
    const orderNumbers = new Map<string, string>();
    for (const r of rows) {
      if (r.orderId && !orderNumbers.has(r.orderId)) orderNumbers.set(r.orderId, (await ctx.db.get(r.orderId))?.orderNumber ?? "");
    }
    return rows.map((r) => ({
      ...r,
      supplierName: r.supplierId ? supplierNames.get(r.supplierId) : undefined,
      orderNumber: r.orderId ? orderNumbers.get(r.orderId) : undefined,
    }));
  },
});

export const addExpense = mutation({
  args: { amount: v.number(), currency, description: v.string() },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    if (!(a.amount > 0)) fail("Amount must be positive");
    const amount = round2(a.amount);
    const id = await ctx.db.insert("financialTransactions", {
      type: "expense",
      currency: a.currency,
      amount: -amount,
      cost: amount,
      profit: -amount,
      description: cleanRequired(a.description, "Description", 300),
      rateToDZD: await rateToDZD(ctx, a.currency),
      actorId: userId,
      createdAt: Date.now(),
    });
    await audit(ctx, userId, "finance.expense", "financialTransaction", id, { amount, currency: a.currency });
    return id;
  },
});

/**
 * Financial report, ALWAYS grouped by currency (no silent conversion).
 * revenue = sales − refunds; cogs = supplier cost + additional costs (net of reversals);
 * expenses = manual expenses; net profit = Σ profit across sale/refund/expense rows.
 * Supplier payments are cash-flow only and do not affect profit (their cost is already in COGS).
 */
export const report = query({
  args: { from: v.optional(v.number()), to: v.optional(v.number()) },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    let rows = await ctx.db.query("financialTransactions").withIndex("by_created").collect();
    if (a.from) rows = rows.filter((r) => r.createdAt >= a.from!);
    if (a.to) rows = rows.filter((r) => r.createdAt <= a.to!);
    const byCurrency: Record<string, { currency: Cur; sales: number; refunds: number; revenue: number; cogs: number; grossProfit: number; expenses: number; netProfit: number; supplierPayments: number; orders: number }> = {};
    for (const r of rows) {
      const b = (byCurrency[r.currency] ??= { currency: r.currency, sales: 0, refunds: 0, revenue: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0, supplierPayments: 0, orders: 0 });
      if (r.type === "sale") {
        b.sales += r.amount;
        b.cogs += r.cost;
        b.netProfit += r.profit;
        b.orders += 1;
      } else if (r.type === "refund") {
        b.refunds += -r.amount;
        b.cogs += r.cost;
        b.netProfit += r.profit;
      } else if (r.type === "expense") {
        b.expenses += r.cost;
        b.netProfit += r.profit;
      } else if (r.type === "supplier_payment") {
        b.supplierPayments += r.amount;
      }
    }
    const summary = Object.values(byCurrency).map((b) => {
      const revenue = b.sales - b.refunds;
      return {
        ...b,
        revenue: round2(revenue),
        sales: round2(b.sales),
        refunds: round2(b.refunds),
        cogs: round2(b.cogs),
        grossProfit: round2(revenue - b.cogs),
        expenses: round2(b.expenses),
        netProfit: round2(b.netProfit),
        supplierPayments: round2(b.supplierPayments),
      };
    });

    // Per-product profitability from order snapshots of paid orders
    const saleOrderIds = new Set(rows.filter((r) => r.type === "sale" && r.orderId).map((r) => r.orderId!));
    const refundedIds = new Set(rows.filter((r) => r.type === "refund" && r.orderId).map((r) => r.orderId!));
    const products: Record<string, { name: string; currency: Cur; units: number; revenue: number; cost: number; profit: number }> = {};
    for (const orderId of saleOrderIds) {
      if (refundedIds.has(orderId)) continue;
      const order = await ctx.db.get(orderId);
      if (!order) continue;
      const items = await ctx.db.query("orderItems").withIndex("by_order", (q) => q.eq("orderId", orderId)).collect();
      // allocate order-level discount proportionally
      const ratio = order.subtotal > 0 ? order.total / order.subtotal : 1;
      for (const it of items) {
        const key = `${it.productId}:${it.currency}`;
        const p = (products[key] ??= { name: it.productName, currency: it.currency, units: 0, revenue: 0, cost: 0, profit: 0 });
        const rev = it.unitPrice * it.quantity * ratio;
        const cost = (it.unitPurchasePrice + it.unitAdditionalCosts) * it.quantity;
        p.units += it.quantity;
        p.revenue += rev;
        p.cost += cost;
        p.profit += rev - cost;
      }
    }
    return {
      summary,
      products: Object.values(products)
        .map((p) => ({ ...p, revenue: round2(p.revenue), cost: round2(p.cost), profit: round2(p.profit) }))
        .sort((a, b) => b.profit - a.profit),
    };
  },
});

export const rates = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("exchangeRates").collect();
  },
});

export const setRate = mutation({
  args: { currency: v.union(v.literal("USD"), v.literal("EUR")), rateToDZD: v.number() },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    if (!(a.rateToDZD > 0)) fail("Rate must be positive");
    const row = await ctx.db.query("exchangeRates").withIndex("by_currency", (q) => q.eq("currency", a.currency)).unique();
    if (row) await ctx.db.patch(row._id, { rateToDZD: a.rateToDZD, updatedAt: Date.now() });
    else await ctx.db.insert("exchangeRates", { currency: a.currency, rateToDZD: a.rateToDZD, updatedAt: Date.now() });
    await audit(ctx, userId, "finance.rate", "exchangeRate", a.currency, { rateToDZD: a.rateToDZD });
    return null;
  },
});
