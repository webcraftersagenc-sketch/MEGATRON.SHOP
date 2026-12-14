import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Minus, Plus, ShoppingCart, Tag, Trash2, X } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { useCart } from "@/lib/cart";
import { useCartSummary } from "@/lib/useCartSummary";
import { money } from "@/lib/utils";
import { ProductIcon } from "@/components/ProductIcon";
import { Alert, Button, ButtonLink, EmptyState, Input, Skeleton } from "@/components/ui";

export function CouponBox() {
  const { coupon, couponPreview } = useCartSummary();
  const setCoupon = useCart((s) => s.setCoupon);
  const [code, setCode] = useState(coupon);
  useEffect(() => { setCode(coupon); }, [coupon]);
  return (
    <div>
      {coupon ? (
        <div className="flex items-center justify-between rounded-xl bg-bg px-3 py-2.5 text-sm">
          <span className="flex items-center gap-2 font-semibold">
            <Tag className="size-4 text-primary" /> {coupon}
          </span>
          <button onClick={() => setCoupon("")} className="rounded-full p-1 text-muted hover:bg-white" aria-label="Remove coupon">
            <X className="size-4" />
          </button>
        </div>
      ) : (
        // not a <form>: this box is also rendered inside the checkout form
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (code.trim()) setCoupon(code);
              }
            }}
            placeholder="Coupon code"
            aria-label="Coupon code"
            className="uppercase"
          />
          <Button variant="secondary" onClick={() => code.trim() && setCoupon(code)}>Apply</Button>
        </div>
      )}
      {coupon && couponPreview && !couponPreview.ok && <p className="mt-1.5 text-xs font-medium text-danger">{couponPreview.error}</p>}
      {coupon && couponPreview?.ok && <p className="mt-1.5 text-xs font-medium text-success">Coupon applied{couponPreview.type === "percentage" ? ` (−${couponPreview.value}%)` : ""}</p>}
    </div>
  );
}

export default function Cart() {
  useSeo({ title: "Shopping Cart", noindex: true });
  const navigate = useNavigate();
  const { rows, loading, missing, currency, subtotal, discount, total, canCheckout, mixedCurrency } = useCartSummary();
  const { setQuantity, remove, lines } = useCart();

  useEffect(() => {
    missing.forEach((m) => remove(m.variantId));
  }, [missing, remove]);

  if (lines.length === 0)
    return (
      <div className="container-x py-14">
        <div className="card">
          <EmptyState icon={ShoppingCart} title="Your cart is empty" text="Browse our catalog and add the digital products you need." action={<ButtonLink to="/products">Browse products</ButtonLink>} />
        </div>
      </div>
    );

  return (
    <div className="container-x py-8 sm:py-10">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Shopping Cart</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card divide-y divide-line">
          {loading &&
            lines.map((l) => (
              <div key={l.variantId} className="flex gap-4 p-5">
                <Skeleton className="size-16 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          {rows.map((r) => (
            <div key={r.variant._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <Link to={`/products/${r.product.slug}`} className="flex min-w-0 flex-1 items-center gap-4">
                <ProductIcon iconKey={r.product.iconKey} imageUrl={r.product.imageUrl} size={64} />
                <div className="min-w-0">
                  <p className="truncate font-bold">{r.product.name}</p>
                  <p className="text-sm text-muted">{r.variant.name} · {money(r.variant.price, r.variant.currency)}</p>
                  {!r.purchasable && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-danger">
                      <AlertTriangle className="size-3.5" />
                      {!r.variant.available || !r.product.active ? "No longer available — remove to continue" : `Max ${r.max} for this product`}
                    </p>
                  )}
                </div>
              </Link>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                {r.product.allowQuantity ? (
                  <div className="flex h-10 items-center rounded-xl border border-line">
                    <button className="grid h-full w-9 place-items-center text-muted hover:text-ink disabled:opacity-40" disabled={r.quantity <= 1} onClick={() => setQuantity(r.variant._id, r.quantity - 1)} aria-label="Decrease quantity">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold">{r.quantity}</span>
                    <button className="grid h-full w-9 place-items-center text-muted hover:text-ink disabled:opacity-40" disabled={r.quantity >= r.max} onClick={() => setQuantity(r.variant._id, r.quantity + 1)} aria-label="Increase quantity">
                      <Plus className="size-4" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-muted">Qty 1</span>
                )}
                <p className="w-28 text-right font-extrabold">{money(r.lineTotal, r.variant.currency)}</p>
                <button onClick={() => remove(r.variant._id)} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-danger/5 hover:text-danger" aria-label={`Remove ${r.product.name}`}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Order Summary</h2>
          {mixedCurrency && (
            <div className="mt-4">
              <Alert tone="warning" icon={AlertTriangle}>Your cart has products in different currencies. Please check out one currency at a time.</Alert>
            </div>
          )}
          <div className="mt-4">
            <CouponBox />
          </div>
          <dl className="mt-5 space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold">{money(subtotal, currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="font-semibold text-success">{discount ? `−${money(discount, currency)}` : "—"}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-black">{money(total, currency)}</dd></div>
          </dl>
          <Button size="lg" className="mt-6 w-full" disabled={!canCheckout} onClick={() => navigate("/checkout")}>
            Checkout <ArrowRight className="size-4" />
          </Button>
          <Link to="/products" className="mt-3 block text-center text-sm font-semibold text-primary hover:underline">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
