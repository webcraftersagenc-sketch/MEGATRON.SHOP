import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { currency } from "./schema";
import { audit, fail, requireAdmin } from "./lib";

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return (await ctx.db.query("coupons").collect()).sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const save = mutation({
  args: {
    couponId: v.optional(v.id("coupons")),
    code: v.string(),
    type: v.union(v.literal("fixed"), v.literal("percentage")),
    value: v.number(),
    currency: v.optional(currency),
    minPurchase: v.number(),
    maxUses: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    active: v.boolean(),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    const code = a.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (code.length < 3) fail("Code must be at least 3 letters/numbers");
    if (!(a.value > 0)) fail("Value must be positive");
    if (a.type === "percentage" && a.value > 100) fail("Percentage cannot exceed 100");
    if (a.type === "fixed" && !a.currency) fail("Fixed discounts need a currency");
    if (a.minPurchase < 0) fail("Minimum purchase cannot be negative");
    const clash = await ctx.db.query("coupons").withIndex("by_code", (q) => q.eq("code", code)).unique();
    if (clash && clash._id !== a.couponId) fail("A coupon with this code already exists");
    const doc = {
      code,
      type: a.type,
      value: a.value,
      currency: a.type === "fixed" ? a.currency : undefined,
      minPurchase: a.minPurchase,
      maxUses: a.maxUses && a.maxUses > 0 ? Math.floor(a.maxUses) : undefined,
      expiresAt: a.expiresAt,
      active: a.active,
    };
    if (a.couponId) {
      await ctx.db.patch(a.couponId, doc);
      await audit(ctx, userId, "coupon.updated", "coupon", a.couponId, doc);
      return a.couponId;
    }
    const id = await ctx.db.insert("coupons", { ...doc, usedCount: 0, createdAt: Date.now() });
    await audit(ctx, userId, "coupon.created", "coupon", id, doc);
    return id;
  },
});

export const remove = mutation({
  args: { couponId: v.id("coupons") },
  handler: async (ctx, { couponId }) => {
    const { userId } = await requireAdmin(ctx);
    const c = await ctx.db.get(couponId);
    if (!c) fail("Coupon not found");
    if (c.usedCount > 0) {
      await ctx.db.patch(couponId, { active: false });
      return { archived: true };
    }
    await ctx.db.delete(couponId);
    await audit(ctx, userId, "coupon.deleted", "coupon", couponId, { code: c.code });
    return { archived: false };
  },
});
