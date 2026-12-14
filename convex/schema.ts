import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export const currency = v.union(v.literal("DZD"), v.literal("USD"), v.literal("EUR"));
export const role = v.union(v.literal("customer"), v.literal("staff"), v.literal("admin"));
export const paymentMethod = v.union(v.literal("ccp"), v.literal("baridimob"), v.literal("binance"));
export const deliveryType = v.union(
  v.literal("instant"),
  v.literal("manual"),
  v.literal("gift_link"),
  v.literal("license_key"),
  v.literal("subscription_invite"),
  v.literal("account"),
  v.literal("custom"),
);
export const orderStatus = v.union(
  v.literal("pending_payment"),
  v.literal("payment_review"),
  v.literal("paid"),
  v.literal("processing"),
  v.literal("delivered"),
  v.literal("completed"),
  v.literal("payment_rejected"),
  v.literal("cancelled"),
  v.literal("refunded"),
  v.literal("delivery_failed"),
);
export const commissionType = v.union(v.literal("fixed"), v.literal("percentage"), v.literal("manual"));
export const ticketStatus = v.union(
  v.literal("open"),
  v.literal("in_progress"),
  v.literal("waiting_customer"),
  v.literal("resolved"),
  v.literal("closed"),
);

export default defineSchema({
  ...authTables,

  /** One row per auth user. The role here is the ONLY source of truth for permissions. */
  profiles: defineTable({
    userId: v.id("users"),
    email: v.string(),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
    telegram: v.optional(v.string()),
    country: v.optional(v.string()),
    role,
    disabled: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_email", ["email"])
    .index("by_role", ["role"]),

  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    icon: v.string(),
    description: v.optional(v.string()),
    sortOrder: v.number(),
    active: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_sort", ["sortOrder"]),

  suppliers: defineTable({
    name: v.string(),
    contactName: v.optional(v.string()),
    email: v.optional(v.string()),
    telegram: v.optional(v.string()),
    whatsapp: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("inactive")),
    createdAt: v.number(),
  }).index("by_status", ["status"]),

  products: defineTable({
    slug: v.string(),
    name: v.string(),
    shortDescription: v.string(),
    description: v.string(),
    categoryId: v.id("categories"),
    iconKey: v.string(),
    imageId: v.optional(v.id("_storage")), // optional product picture (falls back to iconKey art)
    features: v.array(v.string()),
    requirements: v.array(v.string()),
    terms: v.string(),
    deliveryType,
    deliveryInstructions: v.string(),
    badge: v.optional(v.union(v.literal("popular"), v.literal("best_seller"), v.literal("new"), v.literal("hot"))),
    featured: v.boolean(),
    active: v.boolean(),
    isDemo: v.boolean(),
    allowQuantity: v.boolean(),
    sortOrder: v.number(),
    supplierId: v.optional(v.id("suppliers")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId"])
    .index("by_active", ["active"])
    .index("by_supplier", ["supplierId"]),

  /** Plans / durations. Holds all pricing — selling price is public, cost fields are admin-only. */
  productVariants: defineTable({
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
    /** null/undefined = unlimited (made to order). */
    stock: v.optional(v.number()),
    lowStockThreshold: v.number(),
    maxPerOrder: v.number(),
    sortOrder: v.number(),
    active: v.boolean(),
  }).index("by_product", ["productId"]),

  /** Supplier → product price list (history of what each supplier charges). */
  supplierProducts: defineTable({
    supplierId: v.id("suppliers"),
    variantId: v.id("productVariants"),
    purchasePrice: v.number(),
    currency,
    notes: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_supplier", ["supplierId"])
    .index("by_variant", ["variantId"]),

  /** Secret delivery inventory (keys, links, credentials). NEVER returned by public queries. */
  inventoryItems: defineTable({
    variantId: v.id("productVariants"),
    kind: v.union(v.literal("license_key"), v.literal("gift_link"), v.literal("account"), v.literal("other")),
    secret: v.string(),
    status: v.union(v.literal("available"), v.literal("delivered"), v.literal("void")),
    orderId: v.optional(v.id("orders")),
    addedBy: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_variant_status", ["variantId", "status"])
    .index("by_order", ["orderId"]),

  inventoryMovements: defineTable({
    variantId: v.id("productVariants"),
    delta: v.number(),
    reason: v.string(),
    orderId: v.optional(v.id("orders")),
    actorId: v.optional(v.id("users")),
    stockAfter: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_variant", ["variantId"]),

  orders: defineTable({
    orderNumber: v.string(),
    userId: v.id("users"),
    customer: v.object({
      fullName: v.string(),
      email: v.string(),
      phone: v.string(),
      telegram: v.optional(v.string()),
      country: v.string(),
    }),
    notes: v.optional(v.string()),
    currency,
    subtotal: v.number(),
    discount: v.number(),
    total: v.number(),
    couponId: v.optional(v.id("coupons")),
    couponCode: v.optional(v.string()),
    paymentMethod,
    status: orderStatus,
    stockReleased: v.optional(v.boolean()),
    refundReason: v.optional(v.string()),
    cancelReason: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_number", ["orderNumber"])
    .index("by_status", ["status"])
    .index("by_created", ["createdAt"]),

  orderItems: defineTable({
    orderId: v.id("orders"),
    productId: v.id("products"),
    variantId: v.id("productVariants"),
    productName: v.string(),
    variantName: v.string(),
    iconKey: v.string(),
    categoryId: v.id("categories"),
    deliveryType,
    quantity: v.number(),
    unitPrice: v.number(),
    // cost snapshot (admin-only)
    unitPurchasePrice: v.number(),
    unitAdditionalCosts: v.number(),
    supplierId: v.optional(v.id("suppliers")),
    currency,
  }).index("by_order", ["orderId"]),

  payments: defineTable({
    orderId: v.id("orders"),
    userId: v.id("users"),
    method: paymentMethod,
    reference: v.string(),
    proofStorageId: v.optional(v.id("_storage")),
    amount: v.number(),
    currency,
    status: v.union(v.literal("submitted"), v.literal("confirmed"), v.literal("rejected")),
    reviewedBy: v.optional(v.id("users")),
    reviewNote: v.optional(v.string()),
    createdAt: v.number(),
    reviewedAt: v.optional(v.number()),
  })
    .index("by_order", ["orderId"])
    .index("by_status", ["status"])
    .index("by_user", ["userId"]),

  deliveries: defineTable({
    orderId: v.id("orders"),
    orderItemId: v.optional(v.id("orderItems")),
    content: v.string(),
    instructions: v.optional(v.string()),
    channel: v.union(v.literal("website"), v.literal("whatsapp"), v.literal("email"), v.literal("telegram")),
    deliveredBy: v.id("users"),
    createdAt: v.number(),
  }).index("by_order", ["orderId"]),

  coupons: defineTable({
    code: v.string(),
    type: v.union(v.literal("fixed"), v.literal("percentage")),
    value: v.number(),
    currency: v.optional(currency),
    minPurchase: v.number(),
    maxUses: v.optional(v.number()),
    usedCount: v.number(),
    expiresAt: v.optional(v.number()),
    active: v.boolean(),
    createdAt: v.number(),
  }).index("by_code", ["code"]),

  couponRedemptions: defineTable({
    couponId: v.id("coupons"),
    orderId: v.id("orders"),
    userId: v.id("users"),
    amount: v.number(),
    currency,
    createdAt: v.number(),
  }).index("by_coupon", ["couponId"]),

  supportTickets: defineTable({
    ticketNumber: v.string(),
    userId: v.id("users"),
    subject: v.string(),
    category: v.string(),
    orderId: v.optional(v.id("orders")),
    status: ticketStatus,
    assignedTo: v.optional(v.id("users")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_status", ["status"]),

  supportMessages: defineTable({
    ticketId: v.id("supportTickets"),
    authorId: v.id("users"),
    fromStaff: v.boolean(),
    body: v.string(),
    attachmentId: v.optional(v.id("_storage")),
    createdAt: v.number(),
  }).index("by_ticket", ["ticketId"]),

  /** Ledger. Every money event is one row in its ORIGINAL currency. */
  financialTransactions: defineTable({
    type: v.union(v.literal("sale"), v.literal("refund"), v.literal("expense"), v.literal("supplier_payment")),
    orderId: v.optional(v.id("orders")),
    supplierId: v.optional(v.id("suppliers")),
    currency,
    amount: v.number(),
    cost: v.number(),
    profit: v.number(),
    description: v.string(),
    /** Snapshot of manual exchange rates (1 unit of currency = X DZD) when recorded. Informational only. */
    rateToDZD: v.optional(v.number()),
    actorId: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_created", ["createdAt"])
    .index("by_supplier", ["supplierId"])
    .index("by_order", ["orderId"]),

  exchangeRates: defineTable({
    currency,
    /** 1 unit of `currency` = rateToDZD DZD */
    rateToDZD: v.number(),
    updatedAt: v.number(),
  }).index("by_currency", ["currency"]),

  notifications: defineTable({
    userId: v.id("users"),
    title: v.string(),
    body: v.string(),
    link: v.optional(v.string()),
    read: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  auditLogs: defineTable({
    actorId: v.optional(v.id("users")),
    action: v.string(),
    entity: v.string(),
    entityId: v.string(),
    details: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_entity", ["entity", "entityId"])
    .index("by_created", ["createdAt"]),

  storeSettings: defineTable({
    key: v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),

  newsletter: defineTable({
    email: v.string(),
    createdAt: v.number(),
  }).index("by_email", ["email"]),

  rateLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]),
});
