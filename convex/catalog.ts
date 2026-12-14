import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { emailEnabled } from "./auth";
import { clean, fail, getSetting, rateLimit } from "./lib";

/** Public view of a variant: selling price only. Cost/supplier fields are stripped. */
export function publicVariant(v: Doc<"productVariants">) {
  const unlimited = v.stock === undefined || v.stock === null;
  return {
    _id: v._id,
    name: v.name,
    durationDays: v.durationDays,
    currency: v.currency,
    price: v.price,
    originalPrice: v.originalPrice,
    maxPerOrder: v.maxPerOrder,
    available: v.active && (unlimited || (v.stock ?? 0) > 0),
    lowStock: !unlimited && (v.stock ?? 0) > 0 && (v.stock ?? 0) <= v.lowStockThreshold,
    stockLeft: unlimited ? null : v.stock ?? 0,
  };
}
export type PublicVariant = ReturnType<typeof publicVariant>;

export async function publicProduct(ctx: QueryCtx, p: Doc<"products">, withDetails = false) {
  const variants = (
    await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", p._id))
      .collect()
  )
    .filter((x) => x.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(publicVariant);
  const category = await ctx.db.get(p.categoryId);
  const available = variants.filter((x) => x.available);
  const cheapest = [...(available.length ? available : variants)].sort((a, b) => a.price - b.price)[0];
  const base = {
    _id: p._id,
    slug: p.slug,
    name: p.name,
    shortDescription: p.shortDescription,
    iconKey: p.iconKey,
    imageUrl: p.imageId ? await ctx.storage.getUrl(p.imageId) : null,
    badge: p.badge,
    featured: p.featured,
    isDemo: p.isDemo,
    deliveryType: p.deliveryType,
    allowQuantity: p.allowQuantity,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt,
    category: category ? { name: category.name, slug: category.slug, icon: category.icon } : null,
    fromPrice: cheapest ? { amount: cheapest.price, currency: cheapest.currency, original: cheapest.originalPrice } : null,
    available: available.length > 0,
    variants,
  };
  if (!withDetails) return { ...base, description: "", features: [] as string[], requirements: [] as string[], terms: "", deliveryInstructions: "" };
  return {
    ...base,
    description: p.description,
    features: p.features,
    requirements: p.requirements,
    terms: p.terms,
    deliveryInstructions: p.deliveryInstructions,
  };
}
export type PublicProduct = Awaited<ReturnType<typeof publicProduct>>;

export const categories = query({
  args: {},
  handler: async (ctx) => {
    const cats = await ctx.db.query("categories").withIndex("by_sort").collect();
    return cats.filter((c) => c.active).map((c) => ({ _id: c._id, name: c.name, slug: c.slug, icon: c.icon, description: c.description }));
  },
});

export const products = query({
  args: {
    categorySlug: v.optional(v.string()),
    search: v.optional(v.string()),
    featuredOnly: v.optional(v.boolean()),
    sort: v.optional(v.union(v.literal("popular"), v.literal("newest"), v.literal("price_asc"), v.literal("price_desc"))),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let rows: Doc<"products">[];
    if (args.categorySlug && args.categorySlug !== "all") {
      const cat = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", args.categorySlug!))
        .unique();
      if (!cat) return [];
      rows = await ctx.db
        .query("products")
        .withIndex("by_category", (q) => q.eq("categoryId", cat._id))
        .collect();
    } else {
      rows = await ctx.db
        .query("products")
        .withIndex("by_active", (q) => q.eq("active", true))
        .collect();
    }
    rows = rows.filter((p) => p.active);
    if (args.featuredOnly) rows = rows.filter((p) => p.featured);
    const s = args.search?.trim().toLowerCase();
    if (s) rows = rows.filter((p) => `${p.name} ${p.shortDescription}`.toLowerCase().includes(s));

    const out = await Promise.all(rows.map((p) => publicProduct(ctx, p)));
    const badgeRank = (b?: string) => (b === "best_seller" ? 0 : b === "popular" ? 1 : b === "hot" ? 2 : b === "new" ? 3 : 4);
    switch (args.sort ?? "popular") {
      case "newest":
        out.sort((a, b) => b.createdAt - a.createdAt);
        break;
      case "price_asc":
        out.sort((a, b) => (a.fromPrice?.amount ?? 0) - (b.fromPrice?.amount ?? 0));
        break;
      case "price_desc":
        out.sort((a, b) => (b.fromPrice?.amount ?? 0) - (a.fromPrice?.amount ?? 0));
        break;
      default:
        out.sort((a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder || badgeRank(a.badge) - badgeRank(b.badge) || a.name.localeCompare(b.name));
    }
    return args.limit ? out.slice(0, args.limit) : out;
  },
});

export const product = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const p = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!p || !p.active) return null;
    return await publicProduct(ctx, p, true);
  },
});

/** Re-validates cart lines against live data so the cart never trusts stale prices. */
export const cartLines = query({
  args: { variantIds: v.array(v.id("productVariants")) },
  handler: async (ctx, { variantIds }) => {
    const out = [];
    for (const id of variantIds.slice(0, 50)) {
      const variant = await ctx.db.get(id);
      if (!variant) continue;
      const p = await ctx.db.get(variant.productId);
      if (!p) continue;
      out.push({
        variant: publicVariant(variant),
        product: { _id: p._id, slug: p.slug, name: p.name, iconKey: p.iconKey, imageUrl: p.imageId ? await ctx.storage.getUrl(p.imageId) : null, active: p.active, allowQuantity: p.allowQuantity, deliveryType: p.deliveryType },
      });
    }
    return out;
  },
});

const PUBLIC_SETTING_KEYS = [
  "store_name",
  "support_email",
  "whatsapp_number",
  "telegram_handle",
  "demo_mode",
  "payment_ccp_enabled",
  "payment_ccp_instructions",
  "payment_baridimob_enabled",
  "payment_baridimob_instructions",
  "payment_binance_enabled",
  "payment_binance_instructions",
  "announcement",
] as const;

export const publicSettings = query({
  args: {},
  handler: async (ctx) => {
    const out: Record<string, string> = {};
    for (const k of PUBLIC_SETTING_KEYS) {
      const val = await getSetting(ctx, k);
      if (val !== undefined) out[k] = val;
    }
    return { settings: out, emailEnabled };
  },
});

export const subscribeNewsletter = mutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const e = (clean(email, 200) ?? "").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail("Please enter a valid email address");
    await rateLimit(ctx, `newsletter:${e}`, 3, 60 * 60 * 1000);
    // site-wide cap so a bot cannot flood the list with many different addresses
    await rateLimit(ctx, "newsletter:all", 300, 60 * 60 * 1000);
    const existing = await ctx.db
      .query("newsletter")
      .withIndex("by_email", (q) => q.eq("email", e))
      .unique();
    if (existing) return { already: true };
    await ctx.db.insert("newsletter", { email: e, createdAt: Date.now() });
    return { already: false };
  },
});
