import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { orderStatus } from "./schema";
import { audit, clean, cleanRequired, fail, notify, rateToDZD, requireStaff, round2 } from "./lib";
import { assertTransition, orderCost, orderItems, releaseCoupon, releaseStock, STATUS_LABEL, type OrderStatus } from "./orderFlow";

async function loadOrder(ctx: MutationCtx, id: Id<"orders">) {
  const order = await ctx.db.get(id);
  if (!order) fail("Order not found");
  return order;
}

async function setStatus(ctx: MutationCtx, order: Doc<"orders">, to: OrderStatus, actorId: Id<"users">, extra: Partial<Doc<"orders">> = {}, details: Record<string, unknown> = {}) {
  assertTransition(order.status, to);
  await ctx.db.patch(order._id, { ...extra, status: to, updatedAt: Date.now() });
  await audit(ctx, actorId, "order.status", "order", order._id, { from: order.status, to, ...details });
  await notify(ctx, order.userId, `Order ${order.orderNumber}: ${STATUS_LABEL[to]}`, statusMessage(to, details), `/account/orders/${order._id}`);
}

function statusMessage(to: OrderStatus, d: Record<string, unknown>) {
  switch (to) {
    case "paid":
      return "Your payment was confirmed. We are preparing your order.";
    case "payment_rejected":
      return `Your payment could not be verified${d.note ? `: ${d.note}` : "."} You can resubmit a payment reference.`;
    case "processing":
      return "Your order is being processed.";
    case "delivered":
      return "Your order has been delivered. Open the order to view delivery details.";
    case "completed":
      return "Your order is complete. Thank you for shopping with MEGATRON.SHOP!";
    case "cancelled":
      return `Your order was cancelled${d.reason ? `: ${d.reason}` : "."}`;
    case "refunded":
      return `Your order was refunded${d.reason ? `: ${d.reason}` : "."}`;
    case "delivery_failed":
      return `There was a problem delivering your order${d.reason ? `: ${d.reason}` : "."} Our team will contact you.`;
    default:
      return "Your order status was updated.";
  }
}

export const list = query({
  args: {
    status: v.optional(v.union(orderStatus, v.literal("all"))),
    search: v.optional(v.string()),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireStaff(ctx);
    let orders =
      args.status && args.status !== "all"
        ? await ctx.db
            .query("orders")
            .withIndex("by_status", (q) => q.eq("status", args.status as OrderStatus))
            .order("desc")
            .collect()
        : await ctx.db.query("orders").withIndex("by_created").order("desc").take(1000);
    if (args.from) orders = orders.filter((o) => o.createdAt >= args.from!);
    if (args.to) orders = orders.filter((o) => o.createdAt <= args.to!);
    const s = args.search?.trim().toLowerCase();
    if (s)
      orders = orders.filter((o) =>
        [o.orderNumber, o.customer.email, o.customer.fullName, o.customer.phone].some((f) => f.toLowerCase().includes(s)),
      );
    return await Promise.all(
      orders.slice(0, 300).map(async (o) => {
        const items = await orderItems(ctx, o._id);
        return {
          _id: o._id,
          orderNumber: o.orderNumber,
          createdAt: o.createdAt,
          customer: o.customer,
          status: o.status,
          total: o.total,
          currency: o.currency,
          paymentMethod: o.paymentMethod,
          itemsLabel: items.map((i) => `${i.productName}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", "),
        };
      }),
    );
  },
});

export const get = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await requireStaff(ctx);
    const order = await ctx.db.get(orderId);
    if (!order) return null;
    const items = await orderItems(ctx, order._id);
    const payments = await ctx.db.query("payments").withIndex("by_order", (q) => q.eq("orderId", order._id)).collect();
    const deliveries = await ctx.db.query("deliveries").withIndex("by_order", (q) => q.eq("orderId", order._id)).collect();
    const logs = await ctx.db
      .query("auditLogs")
      .withIndex("by_entity", (q) => q.eq("entity", "order").eq("entityId", order._id))
      .collect();
    const actorIds = [...new Set(logs.map((l) => l.actorId).filter(Boolean))] as Id<"users">[];
    const actors = new Map<string, string>();
    for (const id of actorIds) {
      const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", id)).unique();
      actors.set(id, p?.fullName || p?.email || "user");
    }
    const availableKeys: Record<string, number> = {};
    for (const it of items) {
      const avail = await ctx.db
        .query("inventoryItems")
        .withIndex("by_variant_status", (q) => q.eq("variantId", it.variantId).eq("status", "available"))
        .collect();
      availableKeys[it._id] = avail.length;
    }
    const cost = orderCost(items);
    return {
      ...order,
      statusLabel: STATUS_LABEL[order.status],
      items: items.map((i) => ({ ...i, availableInventory: availableKeys[i._id] ?? 0 })),
      cost,
      profit: round2(order.total - cost),
      payments: await Promise.all(
        payments.map(async (p) => ({ ...p, proofUrl: p.proofStorageId ? await ctx.storage.getUrl(p.proofStorageId) : null })),
      ),
      deliveries,
      logs: logs.map((l) => ({ ...l, actorName: l.actorId ? actors.get(l.actorId) : "system" })).reverse(),
    };
  },
});

export const confirmPayment = mutation({
  args: { orderId: v.id("orders"), note: v.optional(v.string()) },
  handler: async (ctx, { orderId, note }) => {
    const { userId } = await requireStaff(ctx);
    const order = await loadOrder(ctx, orderId);
    const payments = await ctx.db.query("payments").withIndex("by_order", (q) => q.eq("orderId", orderId)).collect();
    const pending = payments.filter((p) => p.status === "submitted");
    if (pending.length === 0) fail("There is no submitted payment to confirm");
    for (const p of pending)
      await ctx.db.patch(p._id, { status: "confirmed", reviewedBy: userId, reviewNote: clean(note, 500), reviewedAt: Date.now() });

    await setStatus(ctx, order, "paid", userId, {}, { note });

    // Ledger: one sale row in the ORDER's currency. Revenue = total (after discount), cost from snapshot.
    const items = await orderItems(ctx, orderId);
    const cost = orderCost(items);
    await ctx.db.insert("financialTransactions", {
      type: "sale",
      orderId,
      currency: order.currency,
      amount: order.total,
      cost,
      profit: round2(order.total - cost),
      description: `Sale ${order.orderNumber}`,
      rateToDZD: await rateToDZD(ctx, order.currency),
      actorId: userId,
      createdAt: Date.now(),
    });
    return null;
  },
});

export const rejectPayment = mutation({
  args: { orderId: v.id("orders"), note: v.string() },
  handler: async (ctx, { orderId, note }) => {
    const { userId } = await requireStaff(ctx);
    const order = await loadOrder(ctx, orderId);
    const reason = cleanRequired(note, "Rejection reason", 500);
    const payments = await ctx.db.query("payments").withIndex("by_order", (q) => q.eq("orderId", orderId)).collect();
    for (const p of payments.filter((p) => p.status === "submitted"))
      await ctx.db.patch(p._id, { status: "rejected", reviewedBy: userId, reviewNote: reason, reviewedAt: Date.now() });
    await setStatus(ctx, order, "payment_rejected", userId, {}, { note: reason });
    await releaseStock(ctx, (await ctx.db.get(orderId))!, "Payment rejected", userId);
    return null;
  },
});

export const startProcessing = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { userId } = await requireStaff(ctx);
    await setStatus(ctx, await loadOrder(ctx, orderId), "processing", userId);
    return null;
  },
});

export const deliver = mutation({
  args: {
    orderId: v.id("orders"),
    content: v.optional(v.string()),
    instructions: v.optional(v.string()),
    channel: v.union(v.literal("website"), v.literal("whatsapp"), v.literal("email"), v.literal("telegram")),
    useInventory: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireStaff(ctx);
    const order = await loadOrder(ctx, args.orderId);
    assertTransition(order.status, "delivered");
    const items = await orderItems(ctx, order._id);
    const parts: string[] = [];

    if (args.useInventory) {
      for (const it of items) {
        const avail = await ctx.db
          .query("inventoryItems")
          .withIndex("by_variant_status", (q) => q.eq("variantId", it.variantId).eq("status", "available"))
          .take(it.quantity);
        if (avail.length < it.quantity) fail(`Not enough delivery inventory for ${it.productName} (${avail.length}/${it.quantity})`);
        for (const inv of avail) {
          await ctx.db.patch(inv._id, { status: "delivered", orderId: order._id });
          parts.push(`${it.productName} — ${it.variantName}:\n${inv.secret}`);
        }
      }
    }
    const manual = clean(args.content, 5000);
    if (manual) parts.push(manual);
    if (parts.length === 0 && args.channel === "website") fail("Add delivery content or assign items from inventory");

    await ctx.db.insert("deliveries", {
      orderId: order._id,
      content: parts.join("\n\n") || `Delivered via ${args.channel}.`,
      instructions: clean(args.instructions, 2000),
      channel: args.channel,
      deliveredBy: userId,
      createdAt: Date.now(),
    });
    await setStatus(ctx, order, "delivered", userId, {}, { channel: args.channel, fromInventory: args.useInventory });
    return null;
  },
});

export const markCompleted = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { userId } = await requireStaff(ctx);
    await setStatus(ctx, await loadOrder(ctx, orderId), "completed", userId);
    return null;
  },
});

export const markDeliveryFailed = mutation({
  args: { orderId: v.id("orders"), reason: v.string() },
  handler: async (ctx, { orderId, reason }) => {
    const { userId } = await requireStaff(ctx);
    const r = cleanRequired(reason, "Reason", 500);
    await setStatus(ctx, await loadOrder(ctx, orderId), "delivery_failed", userId, {}, { reason: r });
    return null;
  },
});

export const cancel = mutation({
  args: { orderId: v.id("orders"), reason: v.string() },
  handler: async (ctx, { orderId, reason }) => {
    const { userId } = await requireStaff(ctx);
    const order = await loadOrder(ctx, orderId);
    const r = cleanRequired(reason, "Cancellation reason", 500);
    if (order.status === "paid") fail("This order is already paid — use Refund instead so the ledger stays correct");
    await setStatus(ctx, order, "cancelled", userId, { cancelReason: r }, { reason: r });
    await releaseStock(ctx, order, "Cancelled", userId);
    await releaseCoupon(ctx, order);
    return null;
  },
});

export const refund = mutation({
  args: { orderId: v.id("orders"), reason: v.string(), restock: v.boolean() },
  handler: async (ctx, { orderId, reason, restock }) => {
    const { userId } = await requireStaff(ctx);
    const order = await loadOrder(ctx, orderId);
    const r = cleanRequired(reason, "Refund reason", 500);
    const wasDelivered = ["delivered", "completed"].includes(order.status);
    await setStatus(ctx, order, "refunded", userId, { refundReason: r }, { reason: r, restock });

    // Reverse revenue. If goods were never delivered (or are restocked) the cost is reversed too;
    // if delivered and not restocked, the supplier cost is a real loss and stays booked.
    const items = await orderItems(ctx, orderId);
    const cost = orderCost(items);
    const costReversed = !wasDelivered || restock ? cost : 0;
    await ctx.db.insert("financialTransactions", {
      type: "refund",
      orderId,
      currency: order.currency,
      amount: -order.total,
      cost: -costReversed,
      profit: round2(-order.total + costReversed),
      description: `Refund ${order.orderNumber}: ${r}`,
      rateToDZD: await rateToDZD(ctx, order.currency),
      actorId: userId,
      createdAt: Date.now(),
    });
    if (!wasDelivered || restock) await releaseStock(ctx, order, "Refunded", userId);
    return null;
  },
});

export const addNote = mutation({
  args: { orderId: v.id("orders"), note: v.string() },
  handler: async (ctx, { orderId, note }) => {
    const { userId } = await requireStaff(ctx);
    await loadOrder(ctx, orderId);
    await audit(ctx, userId, "order.note", "order", orderId, { note: cleanRequired(note, "Note", 1000) });
    return null;
  },
});
