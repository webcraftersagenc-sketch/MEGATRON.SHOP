import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { audit, cleanRequired, fail, requireAdmin, requireStaff } from "./lib";

function mask(secret: string) {
  const s = secret.replace(/\s+/g, " ");
  if (s.length <= 8) return "••••••";
  return `${s.slice(0, 4)}••••••${s.slice(-3)}`;
}

export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);
    const variants = await ctx.db.query("productVariants").collect();
    return await Promise.all(
      variants.map(async (x) => {
        const product = await ctx.db.get(x.productId);
        const available = await ctx.db
          .query("inventoryItems")
          .withIndex("by_variant_status", (q) => q.eq("variantId", x._id).eq("status", "available"))
          .collect();
        const status = x.stock === undefined ? "unlimited" : x.stock === 0 ? "out" : x.stock <= x.lowStockThreshold ? "low" : "ok";
        return {
          variantId: x._id,
          productId: x.productId,
          productName: product?.name ?? "—",
          productActive: product?.active ?? false,
          deliveryType: product?.deliveryType ?? "manual",
          variantName: x.name,
          stock: x.stock ?? null,
          lowStockThreshold: x.lowStockThreshold,
          availableItems: available.length,
          status,
        };
      }),
    ).then((rows) => rows.sort((a, b) => a.productName.localeCompare(b.productName)));
  },
});

export const variantDetail = query({
  args: { variantId: v.id("productVariants") },
  handler: async (ctx, { variantId }) => {
    await requireAdmin(ctx);
    const variant = await ctx.db.get(variantId);
    if (!variant) return null;
    const product = await ctx.db.get(variant.productId);
    const items = await ctx.db.query("inventoryItems").withIndex("by_variant_status", (q) => q.eq("variantId", variantId)).collect();
    const movements = (await ctx.db.query("inventoryMovements").withIndex("by_variant", (q) => q.eq("variantId", variantId)).collect())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 100);
    return {
      productName: product?.name ?? "—",
      variantName: variant.name,
      stock: variant.stock ?? null,
      // secrets are masked even for admins in list views
      items: items.sort((a, b) => b.createdAt - a.createdAt).map((i) => ({ _id: i._id, kind: i.kind, masked: mask(i.secret), status: i.status, orderId: i.orderId, createdAt: i.createdAt })),
      movements,
    };
  },
});

export const adjustStock = mutation({
  args: { variantId: v.id("productVariants"), delta: v.number(), reason: v.string() },
  handler: async (ctx, { variantId, delta, reason }) => {
    const { userId } = await requireAdmin(ctx);
    const variant = await ctx.db.get(variantId);
    if (!variant) fail("Plan not found");
    if (variant.stock === undefined) fail("This plan has unlimited stock. Enable stock tracking on the product first.");
    if (!Number.isInteger(delta) || delta === 0) fail("Adjustment must be a non-zero whole number");
    const stockAfter = variant.stock + delta;
    if (stockAfter < 0) fail("Stock cannot go below zero");
    await ctx.db.patch(variantId, { stock: stockAfter });
    await ctx.db.insert("inventoryMovements", { variantId, delta, reason: cleanRequired(reason, "Reason", 200), actorId: userId, stockAfter, createdAt: Date.now() });
    await audit(ctx, userId, "inventory.adjust", "variant", variantId, { delta, reason });
    return stockAfter;
  },
});

/** Bulk-add keys / gift links / credentials — one per line. Increases tracked stock by the count. */
export const addItems = mutation({
  args: {
    variantId: v.id("productVariants"),
    kind: v.union(v.literal("license_key"), v.literal("gift_link"), v.literal("account"), v.literal("other")),
    secrets: v.string(),
  },
  handler: async (ctx, { variantId, kind, secrets }) => {
    const { userId } = await requireAdmin(ctx);
    const variant = await ctx.db.get(variantId);
    if (!variant) fail("Plan not found");
    const lines = secrets
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 500);
    if (lines.length === 0) fail("Add at least one item (one per line)");
    for (const secret of lines) {
      if (secret.length > 1000) fail("An item is too long (max 1000 characters)");
      await ctx.db.insert("inventoryItems", { variantId, kind, secret, status: "available", addedBy: userId, createdAt: Date.now() });
    }
    const stockAfter = (variant.stock ?? 0) + lines.length;
    await ctx.db.patch(variantId, { stock: stockAfter });
    await ctx.db.insert("inventoryMovements", { variantId, delta: lines.length, reason: `Added ${lines.length} ${kind.replace("_", " ")}(s)`, actorId: userId, stockAfter, createdAt: Date.now() });
    await audit(ctx, userId, "inventory.items_added", "variant", variantId, { count: lines.length, kind });
    return lines.length;
  },
});

export const voidItem = mutation({
  args: { itemId: v.id("inventoryItems"), reason: v.string() },
  handler: async (ctx, { itemId, reason }) => {
    const { userId } = await requireAdmin(ctx);
    const item = await ctx.db.get(itemId);
    if (!item) fail("Item not found");
    if (item.status !== "available") fail("Only available items can be voided");
    await ctx.db.patch(itemId, { status: "void" });
    const variant = await ctx.db.get(item.variantId);
    if (variant && variant.stock !== undefined && variant.stock > 0) {
      await ctx.db.patch(variant._id, { stock: variant.stock - 1 });
      await ctx.db.insert("inventoryMovements", { variantId: variant._id, delta: -1, reason: `Voided item: ${cleanRequired(reason, "Reason", 200)}`, actorId: userId, stockAfter: variant.stock - 1, createdAt: Date.now() });
    }
    await audit(ctx, userId, "inventory.void", "inventoryItem", itemId, { reason });
    return null;
  },
});

/** Reveal one secret — admin only, and every reveal is audit-logged. */
export const revealItem = mutation({
  args: { itemId: v.id("inventoryItems") },
  handler: async (ctx, { itemId }) => {
    const { userId } = await requireAdmin(ctx);
    const item = await ctx.db.get(itemId);
    if (!item) fail("Item not found");
    await audit(ctx, userId, "inventory.reveal", "inventoryItem", itemId);
    return item.secret;
  },
});
