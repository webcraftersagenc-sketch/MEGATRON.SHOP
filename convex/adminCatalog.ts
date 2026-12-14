import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { commissionType, currency, deliveryType } from "./schema";
import { audit, clean, cleanRequired, commissionAmount, fail, rateLimit, requireAdmin, requireStaff, round2, slugify } from "./lib";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

const badge = v.optional(v.union(v.literal("popular"), v.literal("best_seller"), v.literal("new"), v.literal("hot")));

export const listProducts = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);
    const products = await ctx.db.query("products").collect();
    const cats = new Map((await ctx.db.query("categories").collect()).map((c) => [c._id, c.name]));
    return await Promise.all(
      products
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(async (p) => {
          const variants = await ctx.db.query("productVariants").withIndex("by_product", (q) => q.eq("productId", p._id)).collect();
          const tracked = variants.filter((x) => x.stock !== undefined);
          return {
            ...p,
            imageUrl: p.imageId ? await ctx.storage.getUrl(p.imageId) : null,
            categoryName: cats.get(p.categoryId) ?? "—",
            variantCount: variants.length,
            minPrice: variants.length ? Math.min(...variants.map((x) => x.price)) : null,
            currency: variants[0]?.currency ?? "DZD",
            stock: tracked.length ? tracked.reduce((s, x) => s + (x.stock ?? 0), 0) : null,
            lowStock: tracked.some((x) => (x.stock ?? 0) <= x.lowStockThreshold),
          };
        }),
    );
  },
});

export const getProduct = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    await requireStaff(ctx);
    const p = await ctx.db.get(productId);
    if (!p) return null;
    const variants = (await ctx.db.query("productVariants").withIndex("by_product", (q) => q.eq("productId", p._id)).collect()).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    return {
      ...p,
      imageUrl: p.imageId ? await ctx.storage.getUrl(p.imageId) : null,
      variants: variants.map((x) => {
        const commission = commissionAmount(x);
        return {
          ...x,
          commission,
          grossProfit: round2(x.price - x.purchasePrice),
          netProfit: round2(x.price - x.purchasePrice - x.additionalCosts),
          suggestedPrice: round2(x.purchasePrice + x.additionalCosts + commission),
        };
      }),
    };
  },
});

export const saveProduct = mutation({
  args: {
    productId: v.optional(v.id("products")),
    name: v.string(),
    slug: v.optional(v.string()),
    shortDescription: v.string(),
    description: v.string(),
    categoryId: v.id("categories"),
    iconKey: v.string(),
    features: v.array(v.string()),
    requirements: v.array(v.string()),
    terms: v.string(),
    deliveryType,
    deliveryInstructions: v.string(),
    badge,
    featured: v.boolean(),
    active: v.boolean(),
    isDemo: v.boolean(),
    allowQuantity: v.boolean(),
    sortOrder: v.number(),
    supplierId: v.optional(v.id("suppliers")),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    const name = cleanRequired(a.name, "Name", 120);
    const slug = slugify(a.slug?.trim() || name);
    if (!slug) fail("Invalid slug");
    const clash = await ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (clash && clash._id !== a.productId) fail("Another product already uses this URL slug");
    if (!(await ctx.db.get(a.categoryId))) fail("Category not found");
    const doc = {
      name,
      slug,
      shortDescription: cleanRequired(a.shortDescription, "Short description", 160),
      description: clean(a.description, 5000) ?? "",
      categoryId: a.categoryId,
      iconKey: clean(a.iconKey, 40) || "box",
      features: a.features.map((f) => clean(f, 200) ?? "").filter(Boolean).slice(0, 30),
      requirements: a.requirements.map((f) => clean(f, 200) ?? "").filter(Boolean).slice(0, 30),
      terms: clean(a.terms, 5000) ?? "",
      deliveryType: a.deliveryType,
      deliveryInstructions: clean(a.deliveryInstructions, 3000) ?? "",
      badge: a.badge,
      featured: a.featured,
      active: a.active,
      isDemo: a.isDemo,
      allowQuantity: a.allowQuantity,
      sortOrder: a.sortOrder,
      supplierId: a.supplierId,
      updatedAt: Date.now(),
    };
    if (a.productId) {
      await ctx.db.patch(a.productId, doc);
      await audit(ctx, userId, "product.updated", "product", a.productId, { name });
      return a.productId;
    }
    const id = await ctx.db.insert("products", { ...doc, createdAt: Date.now() });
    await audit(ctx, userId, "product.created", "product", id, { name });
    return id;
  },
});

export const toggleProduct = mutation({
  args: { productId: v.id("products"), field: v.union(v.literal("active"), v.literal("featured")) },
  handler: async (ctx, { productId, field }) => {
    const { userId } = await requireAdmin(ctx);
    const p = await ctx.db.get(productId);
    if (!p) fail("Product not found");
    await ctx.db.patch(productId, { [field]: !p[field], updatedAt: Date.now() });
    await audit(ctx, userId, `product.${field}`, "product", productId, { value: !p[field] });
    return null;
  },
});

/** Admin-only upload URL for product pictures. */
export const generateImageUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireAdmin(ctx);
    await rateLimit(ctx, `productimg:${userId}`, 60, 60 * 60 * 1000);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Attach (or remove, with storageId omitted) a product picture. The file is checked on the server. */
export const setProductImage = mutation({
  args: { productId: v.id("products"), storageId: v.optional(v.id("_storage")) },
  handler: async (ctx, { productId, storageId }) => {
    const { userId } = await requireAdmin(ctx);
    const p = await ctx.db.get(productId);
    if (!p) fail("Product not found");
    if (storageId) {
      const file = await ctx.db.system.get(storageId);
      if (!file) fail("Upload not found");
      if (!IMAGE_TYPES.includes(file.contentType ?? "") || file.size > MAX_IMAGE_BYTES) {
        await ctx.storage.delete(storageId);
        fail("Picture must be PNG, JPG or WebP and at most 2 MB");
      }
    }
    if (p.imageId && p.imageId !== storageId) await ctx.storage.delete(p.imageId);
    await ctx.db.patch(productId, { imageId: storageId, updatedAt: Date.now() });
    await audit(ctx, userId, storageId ? "product.image_set" : "product.image_removed", "product", productId);
    return null;
  },
});

export const deleteProduct = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const { userId } = await requireAdmin(ctx);
    const p = await ctx.db.get(productId);
    if (!p) fail("Product not found");
    const sold = await ctx.db
      .query("orderItems")
      .filter((q) => q.eq(q.field("productId"), productId))
      .first();
    if (sold) {
      await ctx.db.patch(productId, { active: false, updatedAt: Date.now() });
      await audit(ctx, userId, "product.archived", "product", productId, { reason: "has orders" });
      return { archived: true };
    }
    if (p.imageId) await ctx.storage.delete(p.imageId);
    const variants = await ctx.db.query("productVariants").withIndex("by_product", (q) => q.eq("productId", productId)).collect();
    for (const x of variants) {
      const inv = await ctx.db.query("inventoryItems").withIndex("by_variant_status", (q) => q.eq("variantId", x._id)).collect();
      for (const i of inv) await ctx.db.delete(i._id);
      const sp = await ctx.db.query("supplierProducts").withIndex("by_variant", (q) => q.eq("variantId", x._id)).collect();
      for (const s of sp) await ctx.db.delete(s._id);
      await ctx.db.delete(x._id);
    }
    await ctx.db.delete(productId);
    await audit(ctx, userId, "product.deleted", "product", productId, { name: p.name });
    return { archived: false };
  },
});

export const saveVariant = mutation({
  args: {
    variantId: v.optional(v.id("productVariants")),
    productId: v.id("products"),
    name: v.string(),
    durationDays: v.optional(v.number()),
    currency,
    price: v.number(),
    originalPrice: v.optional(v.number()),
    purchasePrice: v.number(),
    additionalCosts: v.number(),
    commissionType,
    commissionValue: v.number(),
    supplierId: v.optional(v.id("suppliers")),
    unlimitedStock: v.boolean(),
    stock: v.optional(v.number()),
    lowStockThreshold: v.number(),
    maxPerOrder: v.number(),
    sortOrder: v.number(),
    active: v.boolean(),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    for (const [k, n] of Object.entries({ price: a.price, purchasePrice: a.purchasePrice, additionalCosts: a.additionalCosts, commissionValue: a.commissionValue })) {
      if (!Number.isFinite(n) || n < 0) fail(`${k} must be a positive number`);
    }
    if (a.originalPrice !== undefined && a.originalPrice < a.price) fail("Original price must be higher than the selling price");
    if (a.maxPerOrder < 1) fail("Max per order must be at least 1");
    if (!(await ctx.db.get(a.productId))) fail("Product not found");

    const base = {
      productId: a.productId,
      name: cleanRequired(a.name, "Plan name", 80),
      durationDays: a.durationDays,
      currency: a.currency,
      price: round2(a.price),
      originalPrice: a.originalPrice !== undefined ? round2(a.originalPrice) : undefined,
      purchasePrice: round2(a.purchasePrice),
      additionalCosts: round2(a.additionalCosts),
      commissionType: a.commissionType,
      commissionValue: round2(a.commissionValue),
      supplierId: a.supplierId,
      lowStockThreshold: Math.max(0, Math.floor(a.lowStockThreshold)),
      maxPerOrder: Math.floor(a.maxPerOrder),
      sortOrder: a.sortOrder,
      active: a.active,
    };

    let variantId = a.variantId;
    if (variantId) {
      const prev = await ctx.db.get(variantId);
      if (!prev) fail("Plan not found");
      // Stock is changed through inventory adjustments (so every change has a history row),
      // except switching between unlimited / tracked.
      let stock = prev.stock;
      if (a.unlimitedStock) stock = undefined;
      else if (prev.stock === undefined) stock = Math.max(0, Math.floor(a.stock ?? 0));
      await ctx.db.replace(variantId, { ...base, stock });
      if (stock !== prev.stock)
        await ctx.db.insert("inventoryMovements", { variantId, delta: (stock ?? 0) - (prev.stock ?? 0), reason: a.unlimitedStock ? "Switched to unlimited" : "Stock tracking enabled", actorId: userId, stockAfter: stock, createdAt: Date.now() });
      if (prev.purchasePrice !== base.purchasePrice || prev.price !== base.price)
        await audit(ctx, userId, "variant.pricing", "variant", variantId, { from: { price: prev.price, cost: prev.purchasePrice }, to: { price: base.price, cost: base.purchasePrice } });
    } else {
      const stock = a.unlimitedStock ? undefined : Math.max(0, Math.floor(a.stock ?? 0));
      variantId = await ctx.db.insert("productVariants", { ...base, stock });
      if (stock) await ctx.db.insert("inventoryMovements", { variantId, delta: stock, reason: "Initial stock", actorId: userId, stockAfter: stock, createdAt: Date.now() });
      await audit(ctx, userId, "variant.created", "variant", variantId, { name: base.name });
    }

    // Keep the supplier price list in sync.
    if (a.supplierId) {
      const existing = (await ctx.db.query("supplierProducts").withIndex("by_variant", (q) => q.eq("variantId", variantId!)).collect()).find(
        (s) => s.supplierId === a.supplierId,
      );
      if (existing) await ctx.db.patch(existing._id, { purchasePrice: base.purchasePrice, currency: base.currency, updatedAt: Date.now() });
      else await ctx.db.insert("supplierProducts", { supplierId: a.supplierId, variantId, purchasePrice: base.purchasePrice, currency: base.currency, updatedAt: Date.now() });
    }
    await ctx.db.patch(a.productId, { updatedAt: Date.now() });
    return variantId;
  },
});

export const deleteVariant = mutation({
  args: { variantId: v.id("productVariants") },
  handler: async (ctx, { variantId }) => {
    const { userId } = await requireAdmin(ctx);
    const used = await ctx.db
      .query("orderItems")
      .filter((q) => q.eq(q.field("variantId"), variantId))
      .first();
    if (used) {
      await ctx.db.patch(variantId, { active: false });
      return { archived: true };
    }
    await ctx.db.delete(variantId);
    await audit(ctx, userId, "variant.deleted", "variant", variantId);
    return { archived: false };
  },
});

/* ---------------- Categories ---------------- */

export const listCategories = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);
    const cats = await ctx.db.query("categories").withIndex("by_sort").collect();
    const products = await ctx.db.query("products").collect();
    return cats.map((c) => ({ ...c, productCount: products.filter((p) => p.categoryId === c._id).length }));
  },
});

export const saveCategory = mutation({
  args: {
    categoryId: v.optional(v.id("categories")),
    name: v.string(),
    slug: v.optional(v.string()),
    icon: v.string(),
    description: v.optional(v.string()),
    sortOrder: v.number(),
    active: v.boolean(),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireAdmin(ctx);
    const name = cleanRequired(a.name, "Name", 60);
    const slug = slugify(a.slug?.trim() || name);
    const clash = await ctx.db.query("categories").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (clash && clash._id !== a.categoryId) fail("Another category already uses this slug");
    const doc = { name, slug, icon: clean(a.icon, 40) || "box", description: clean(a.description, 300), sortOrder: a.sortOrder, active: a.active };
    if (a.categoryId) {
      await ctx.db.patch(a.categoryId, doc);
      await audit(ctx, userId, "category.updated", "category", a.categoryId, { name });
      return a.categoryId;
    }
    const id = await ctx.db.insert("categories", doc);
    await audit(ctx, userId, "category.created", "category", id, { name });
    return id;
  },
});

export const deleteCategory = mutation({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, { categoryId }) => {
    const { userId } = await requireAdmin(ctx);
    const used = await ctx.db.query("products").withIndex("by_category", (q) => q.eq("categoryId", categoryId)).first();
    if (used) fail("Move or delete the products in this category first");
    await ctx.db.delete(categoryId);
    await audit(ctx, userId, "category.deleted", "category", categoryId);
    return null;
  },
});
