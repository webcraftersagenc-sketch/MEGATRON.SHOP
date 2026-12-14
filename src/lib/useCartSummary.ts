import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useCart } from "./cart";
import type { Currency } from "./utils";

/** Joins the local cart with live server data and computes display totals (server recomputes on order). */
export function useCartSummary() {
  const lines = useCart((s) => s.lines);
  const coupon = useCart((s) => s.coupon);
  const live = useQuery(api.catalog.cartLines, { variantIds: lines.map((l) => l.variantId as Id<"productVariants">) });

  const rows = (live ?? []).map((row) => {
    const line = lines.find((l) => l.variantId === row.variant._id)!;
    const max = Math.min(row.variant.maxPerOrder, row.variant.stockLeft ?? 99);
    const purchasable = row.product.active && row.variant.available && line.quantity <= max && (row.product.allowQuantity || line.quantity === 1);
    return { ...row, quantity: line?.quantity ?? 1, max, purchasable, lineTotal: row.variant.price * (line?.quantity ?? 1) };
  });
  const currencies = [...new Set(rows.map((r) => r.variant.currency))] as Currency[];
  const currency: Currency = currencies[0] ?? "DZD";
  const subtotal = rows.reduce((s, r) => s + r.lineTotal, 0);
  const preview = useQuery(api.orders.previewCoupon, coupon && rows.length && currencies.length === 1 ? { code: coupon, subtotal, currency } : "skip");
  const discount = preview?.ok ? preview.discount : 0;
  // lines whose variant was deleted server-side
  const missing = live ? lines.filter((l) => !live.some((r) => r.variant._id === l.variantId)) : [];

  return {
    loading: live === undefined,
    rows,
    missing,
    currency,
    mixedCurrency: currencies.length > 1,
    subtotal,
    coupon,
    couponPreview: preview,
    discount,
    total: Math.max(0, subtotal - discount),
    canCheckout: rows.length > 0 && rows.every((r) => r.purchasable) && currencies.length === 1,
  };
}
