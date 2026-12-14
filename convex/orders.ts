import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { paymentMethod } from "./schema";
import { audit, clean, cleanRequired, fail, getSetting, randomToken, rateLimit, requireUser, round2 } from "./lib";
import { assertTransition, evaluateCoupon, orderItems, releaseCoupon, releaseStock, reserveStock, STATUS_LABEL } from "./orderFlow";
import type { QueryCtx } from "./_generated/server";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

/** Strips admin-only cost fields from order items. */
function customerItem(i: Doc<"orderItems">) {
  return {
    _id: i._id,
    productId: i.productId,
    productName: i.productName,
    variantName: i.variantName,
    iconKey: i.iconKey,
    deliveryType: i.deliveryType,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    currency: i.currency,
  };
}

async function ownOrder(ctx: QueryCtx, orderId: Id<"orders">, userId: Id<"users">) {
  const order = await ctx.db.get(orderId);
  if (!order || order.userId !== userId) fail("Order not found");
  return order;
}

export const previewCoupon = query({
  args: { code: v.string(), subtotal: v.number(), currency: v.union(v.literal("DZD"), v.literal("USD"), v.literal("EUR")) },
  handler: async (ctx, args) => {
    try {
      const { coupon, discount } = await evaluateCoupon(ctx, args.code, args.subtotal, args.currency);
      return { ok: true as const, code: coupon.code, discount, type: coupon.type, value: coupon.value };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? (e as { data?: string }).data ?? e.message : "Invalid coupon" };
    }
  },
});

export const create = mutation({
  args: {
    items: v.array(v.object({ variantId: v.id("productVariants"), quantity: v.number() })),
    customer: v.object({
      fullName: v.string(),
      email: v.string(),
      phone: v.string(),
      telegram: v.optional(v.string()),
      country: v.string(),
    }),
    notes: v.optional(v.string()),
    paymentMethod,
    couponCode: v.optional(v.string()),
    saveToProfile: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireUser(ctx);
    await rateLimit(ctx, `order:${userId}`, 10, 60 * 60 * 1000);

    if (args.items.length === 0) fail("Your cart is empty");
    if (args.items.length > 20) fail("Too many items in one order");

    const enabled = await getSetting(ctx, `payment_${args.paymentMethod}_enabled`);
    if (enabled === "false") fail("This payment method is currently unavailable");

    const customer = {
      fullName: cleanRequired(args.customer.fullName, "Full name", 100),
      email: cleanRequired(args.customer.email, "Email", 200).toLowerCase(),
      phone: cleanRequired(args.customer.phone, "Phone number", 30),
      telegram: clean(args.customer.telegram, 60) || undefined,
      country: cleanRequired(args.customer.country, "Country", 60),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) fail("Please enter a valid email address");
    if (!/^[+\d][\d\s-]{6,}$/.test(customer.phone)) fail("Please enter a valid phone number");

    // Merge duplicate lines and price everything from the DATABASE, never from the client.
    const merged = new Map<Id<"productVariants">, number>();
    for (const it of args.items) {
      if (!Number.isInteger(it.quantity) || it.quantity < 1) fail("Invalid quantity");
      merged.set(it.variantId, (merged.get(it.variantId) ?? 0) + it.quantity);
    }

    let currency: Doc<"orders">["currency"] | null = null;
    let subtotal = 0;
    const lines: Omit<Doc<"orderItems">, "_id" | "_creationTime" | "orderId">[] = [];
    for (const [variantId, quantity] of merged) {
      const variant = await ctx.db.get(variantId);
      if (!variant || !variant.active) fail("A product in your cart is no longer available");
      const product = await ctx.db.get(variant.productId);
      if (!product || !product.active) fail("A product in your cart is no longer available");
      if (!product.allowQuantity && quantity > 1) fail(`${product.name} can only be ordered one at a time`);
      if (quantity > variant.maxPerOrder) fail(`Maximum ${variant.maxPerOrder} per order for ${product.name}`);
      if (variant.stock !== undefined && variant.stock < quantity) fail(`${product.name} (${variant.name}) is out of stock`);
      if (currency && currency !== variant.currency)
        fail("Your cart contains products priced in different currencies. Please check out each currency separately.");
      currency = variant.currency;
      subtotal += variant.price * quantity;
      lines.push({
        productId: product._id,
        variantId: variant._id,
        productName: product.name,
        variantName: variant.name,
        iconKey: product.iconKey,
        categoryId: product.categoryId,
        deliveryType: product.deliveryType,
        quantity,
        unitPrice: variant.price,
        unitPurchasePrice: variant.purchasePrice,
        unitAdditionalCosts: variant.additionalCosts,
        supplierId: variant.supplierId ?? product.supplierId,
        currency: variant.currency,
      });
    }
    subtotal = round2(subtotal);

    let discount = 0;
    let coupon: Doc<"coupons"> | null = null;
    if (args.couponCode?.trim()) {
      const res = await evaluateCoupon(ctx, args.couponCode, subtotal, currency!);
      discount = res.discount;
      coupon = res.coupon;
    }

    const now = Date.now();
    const orderNumber = `MS-${new Date(now).toISOString().slice(2, 10).replace(/-/g, "")}-${randomToken(5)}`;
    const orderId = await ctx.db.insert("orders", {
      orderNumber,
      userId,
      customer,
      notes: clean(args.notes, 1000) || undefined,
      currency: currency!,
      subtotal,
      discount,
      total: round2(subtotal - discount),
      couponId: coupon?._id,
      couponCode: coupon?.code,
      paymentMethod: args.paymentMethod,
      status: "pending_payment",
      createdAt: now,
      updatedAt: now,
    });
    for (const l of lines) await ctx.db.insert("orderItems", { ...l, orderId });

    const order = (await ctx.db.get(orderId))!;
    await reserveStock(ctx, order, userId);

    if (coupon) {
      await ctx.db.patch(coupon._id, { usedCount: coupon.usedCount + 1 });
      await ctx.db.insert("couponRedemptions", { couponId: coupon._id, orderId, userId, amount: discount, currency: currency!, createdAt: now });
    }

    if (args.saveToProfile) {
      await ctx.db.patch(profile._id, {
        fullName: customer.fullName,
        phone: customer.phone,
        telegram: customer.telegram,
        country: customer.country,
      });
    }

    await audit(ctx, userId, "order.created", "order", orderId, { total: order.total, currency: order.currency, items: lines.length });
    return { orderId, orderNumber };
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireUser(ctx);
    await rateLimit(ctx, `upload:${userId}`, 20, 60 * 60 * 1000);
    return await ctx.storage.generateUploadUrl();
  },
});

export const submitPayment = mutation({
  args: {
    orderId: v.id("orders"),
    reference: v.string(),
    proofStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireUser(ctx);
    await rateLimit(ctx, `payment:${userId}`, 10, 60 * 60 * 1000);
    const order = await ownOrder(ctx, args.orderId, userId);
    if (order.status !== "pending_payment" && order.status !== "payment_rejected")
      fail("Payment can no longer be submitted for this order");
    const reference = cleanRequired(args.reference, "Transaction reference", 120);

    if (args.proofStorageId) {
      const meta = await ctx.db.system.get(args.proofStorageId);
      if (!meta) fail("Uploaded file not found");
      if (meta.size > MAX_PROOF_BYTES || !ALLOWED_PROOF_TYPES.includes(meta.contentType ?? "")) {
        await ctx.storage.delete(args.proofStorageId);
        fail("Payment proof must be a PNG, JPG, WEBP or PDF under 5 MB");
      }
    }

    if (order.status === "payment_rejected") {
      // stock was released on rejection → reserve it again
      if (order.stockReleased) await reserveStock(ctx, order, userId);
    }
    assertTransition(order.status, "payment_review");

    await ctx.db.insert("payments", {
      orderId: order._id,
      userId,
      method: order.paymentMethod,
      reference,
      proofStorageId: args.proofStorageId,
      amount: order.total,
      currency: order.currency,
      status: "submitted",
      createdAt: Date.now(),
    });
    await ctx.db.patch(order._id, { status: "payment_review", updatedAt: Date.now() });
    await audit(ctx, userId, "order.status", "order", order._id, { from: order.status, to: "payment_review", reference });
    return null;
  },
});

export const cancelMine = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { userId } = await requireUser(ctx);
    const order = await ownOrder(ctx, orderId, userId);
    if (order.status !== "pending_payment" && order.status !== "payment_rejected")
      fail("This order can no longer be cancelled by you. Please contact support.");
    await releaseStock(ctx, order, "Cancelled by customer", userId);
    await releaseCoupon(ctx, order);
    await ctx.db.patch(order._id, { status: "cancelled", cancelReason: "Cancelled by customer", updatedAt: Date.now() });
    await audit(ctx, userId, "order.status", "order", order._id, { from: order.status, to: "cancelled" });
    return null;
  },
});

export const confirmReceived = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { userId } = await requireUser(ctx);
    const order = await ownOrder(ctx, orderId, userId);
    assertTransition(order.status, "completed");
    await ctx.db.patch(order._id, { status: "completed", updatedAt: Date.now() });
    await audit(ctx, userId, "order.status", "order", order._id, { from: order.status, to: "completed", by: "customer" });
    return null;
  },
});

export const mine = query({
  args: { filter: v.optional(v.union(v.literal("all"), v.literal("pending"), v.literal("completed"))) },
  handler: async (ctx, { filter }) => {
    const { userId } = await requireUser(ctx);
    let orders = await ctx.db
      .query("orders")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    if (filter === "pending") orders = orders.filter((o) => ["pending_payment", "payment_review", "paid", "processing", "payment_rejected", "delivery_failed"].includes(o.status));
    if (filter === "completed") orders = orders.filter((o) => o.status === "completed" || o.status === "delivered");
    return await Promise.all(
      orders.map(async (o) => {
        const items = await orderItems(ctx, o._id);
        return {
          _id: o._id,
          orderNumber: o.orderNumber,
          createdAt: o.createdAt,
          status: o.status,
          statusLabel: STATUS_LABEL[o.status],
          total: o.total,
          currency: o.currency,
          paymentMethod: o.paymentMethod,
          items: items.map(customerItem),
        };
      }),
    );
  },
});

export const mineDetail = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { userId } = await requireUser(ctx);
    const order = await ctx.db.get(orderId);
    if (!order || order.userId !== userId) return null;
    const items = await orderItems(ctx, order._id);
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    const deliveries = await ctx.db
      .query("deliveries")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    const history = await ctx.db
      .query("auditLogs")
      .withIndex("by_entity", (q) => q.eq("entity", "order").eq("entityId", order._id))
      .collect();
    const products = await Promise.all(items.map((i) => ctx.db.get(i.productId)));
    return {
      _id: order._id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      status: order.status,
      statusLabel: STATUS_LABEL[order.status],
      customer: order.customer,
      notes: order.notes,
      currency: order.currency,
      subtotal: order.subtotal,
      discount: order.discount,
      couponCode: order.couponCode,
      total: order.total,
      paymentMethod: order.paymentMethod,
      refundReason: order.refundReason,
      cancelReason: order.cancelReason,
      items: items.map(customerItem),
      deliveryInstructions: products.filter(Boolean).map((p) => ({ name: p!.name, text: p!.deliveryInstructions })),
      payments: await Promise.all(
        payments.map(async (p) => ({
          _id: p._id,
          method: p.method,
          reference: p.reference,
          status: p.status,
          reviewNote: p.reviewNote,
          createdAt: p.createdAt,
          proofUrl: p.proofStorageId ? await ctx.storage.getUrl(p.proofStorageId) : null,
        })),
      ),
      // Delivery content is visible ONLY to the order owner (and staff via admin queries).
      deliveries: deliveries.map((d) => ({ _id: d._id, content: d.content, instructions: d.instructions, channel: d.channel, createdAt: d.createdAt })),
      history: history
        .filter((h) => h.action === "order.status" || h.action === "order.created")
        .map((h) => {
          const d = h.details ? (JSON.parse(h.details) as { to?: string }) : {};
          return { at: h.createdAt, status: h.action === "order.created" ? "pending_payment" : (d.to ?? "") };
        }),
    };
  },
});
