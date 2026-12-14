import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { fail, round2 } from "./lib";

export type OrderStatus = Doc<"orders">["status"];

/** Allowed workflow transitions. Anything else is rejected server-side. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["payment_review", "cancelled"],
  payment_review: ["paid", "payment_rejected", "cancelled"],
  payment_rejected: ["payment_review", "cancelled"],
  paid: ["processing", "delivered", "refunded"],
  processing: ["delivered", "delivery_failed", "refunded"],
  delivery_failed: ["processing", "delivered", "refunded"],
  delivered: ["completed", "refunded", "delivery_failed"],
  completed: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function assertTransition(from: OrderStatus, to: OrderStatus) {
  if (!TRANSITIONS[from].includes(to)) fail(`Cannot change order from "${from}" to "${to}"`);
}

export async function orderItems(ctx: QueryCtx, orderId: Id<"orders">) {
  return await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .collect();
}

/** Decrement stock for each item (variants with unlimited stock are skipped). Throws if insufficient. */
export async function reserveStock(ctx: MutationCtx, order: Doc<"orders">, actorId?: Id<"users">) {
  const items = await orderItems(ctx, order._id);
  for (const it of items) {
    const variant = await ctx.db.get(it.variantId);
    if (!variant) fail(`${it.productName} is no longer available`);
    if (variant.stock === undefined) continue;
    if (variant.stock < it.quantity) fail(`Not enough stock for ${it.productName} (${it.variantName})`);
    const stockAfter = variant.stock - it.quantity;
    await ctx.db.patch(variant._id, { stock: stockAfter });
    await ctx.db.insert("inventoryMovements", {
      variantId: variant._id,
      delta: -it.quantity,
      reason: `Reserved for order ${order.orderNumber}`,
      orderId: order._id,
      actorId,
      stockAfter,
      createdAt: Date.now(),
    });
  }
  await ctx.db.patch(order._id, { stockReleased: false });
}

export async function releaseStock(ctx: MutationCtx, order: Doc<"orders">, reason: string, actorId?: Id<"users">) {
  if (order.stockReleased) return;
  const items = await orderItems(ctx, order._id);
  for (const it of items) {
    const variant = await ctx.db.get(it.variantId);
    if (!variant || variant.stock === undefined) continue;
    const stockAfter = variant.stock + it.quantity;
    await ctx.db.patch(variant._id, { stock: stockAfter });
    await ctx.db.insert("inventoryMovements", {
      variantId: variant._id,
      delta: it.quantity,
      reason: `${reason} — order ${order.orderNumber}`,
      orderId: order._id,
      actorId,
      stockAfter,
      createdAt: Date.now(),
    });
  }
  await ctx.db.patch(order._id, { stockReleased: true });
}

export async function releaseCoupon(ctx: MutationCtx, order: Doc<"orders">) {
  if (!order.couponId) return;
  const coupon = await ctx.db.get(order.couponId);
  if (coupon && coupon.usedCount > 0) await ctx.db.patch(coupon._id, { usedCount: coupon.usedCount - 1 });
  const redemptions = await ctx.db
    .query("couponRedemptions")
    .withIndex("by_coupon", (q) => q.eq("couponId", order.couponId!))
    .collect();
  for (const r of redemptions.filter((r) => r.orderId === order._id)) await ctx.db.delete(r._id);
}

/** Validates a coupon against a subtotal. Pure server-side logic, used by preview and order creation. */
export async function evaluateCoupon(
  ctx: QueryCtx,
  code: string,
  subtotal: number,
  currency: Doc<"orders">["currency"],
): Promise<{ coupon: Doc<"coupons">; discount: number }> {
  const normalized = code.trim().toUpperCase();
  const coupon = await ctx.db
    .query("coupons")
    .withIndex("by_code", (q) => q.eq("code", normalized))
    .unique();
  if (!coupon || !coupon.active) fail("This coupon code is not valid");
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) fail("This coupon has expired");
  if (coupon.maxUses !== undefined && coupon.usedCount >= coupon.maxUses) fail("This coupon has reached its usage limit");
  if (coupon.type === "fixed" && coupon.currency && coupon.currency !== currency)
    fail(`This coupon only applies to ${coupon.currency} orders`);
  if (subtotal < coupon.minPurchase) fail(`Minimum purchase for this coupon is ${coupon.minPurchase} ${currency}`);
  const raw = coupon.type === "percentage" ? (subtotal * coupon.value) / 100 : coupon.value;
  const discount = round2(Math.min(raw, subtotal));
  return { coupon, discount };
}

export function orderCost(items: Doc<"orderItems">[]) {
  return round2(items.reduce((s, i) => s + (i.unitPurchasePrice + i.unitAdditionalCosts) * i.quantity, 0));
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pending Payment",
  payment_review: "Payment Review",
  paid: "Paid",
  processing: "Processing",
  delivered: "Delivered",
  completed: "Completed",
  payment_rejected: "Payment Rejected",
  cancelled: "Cancelled",
  refunded: "Refunded",
  delivery_failed: "Delivery Failed",
};
