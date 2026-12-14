import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { AlertTriangle, Check, ChevronRight, ClipboardList, FileText, Minus, PackageX, Plus, ShieldCheck, ShoppingCart, Truck, Zap } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { cn, DELIVERY_LABEL, money } from "@/lib/utils";
import { ProductIcon } from "@/components/ProductIcon";
import { useAddToCart, ProductCard } from "@/components/store/ProductCard";
import { Badge, Button, ButtonLink, EmptyState, Skeleton } from "@/components/ui";

export default function ProductDetail() {
  const { slug = "" } = useParams();
  const product = useQuery(api.catalog.product, { slug });
  const related = useQuery(api.catalog.products, product?.category ? { categorySlug: product.category.slug, limit: 7 } : "skip");
  const navigate = useNavigate();
  const addToCart = useAddToCart();
  const [variantId, setVariantId] = useState<string>();
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<"features" | "delivery" | "terms">("features");

  useEffect(() => {
    if (product) setVariantId((cur) => cur ?? (product.variants.find((v) => v.available) ?? product.variants[0])?._id);
  }, [product]);
  useEffect(() => { setQty(1); }, [variantId]);

  const variant = product?.variants.find((v) => v._id === variantId);
  useSeo({
    title: product?.name ?? "Product",
    description: product ? `${product.name} — ${product.shortDescription}. Pay with CCP, BaridiMob or Binance at MEGATRON.SHOP.` : undefined,
    path: `/products/${slug}`,
    jsonLd: product
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.shortDescription,
          category: product.category?.name,
          offers: product.variants.map((v) => ({
            "@type": "Offer",
            name: v.name,
            price: v.price,
            priceCurrency: v.currency,
            availability: v.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          })),
        }
      : null,
  });

  if (product === undefined)
    return (
      <div className="container-x grid gap-8 py-10 lg:grid-cols-2">
        <Skeleton className="aspect-square max-h-[460px] rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  if (product === null)
    return (
      <div className="container-x py-16">
        <div className="card">
          <EmptyState icon={PackageX} title="Product not found" text="This product doesn't exist or is no longer available." action={<ButtonLink to="/products">Browse products</ButtonLink>} />
        </div>
      </div>
    );

  const maxQty = variant ? Math.min(variant.maxPerOrder, variant.stockLeft ?? 99) : 1;
  const canQty = product.allowQuantity && maxQty > 1;

  return (
    <div className="container-x py-6 sm:py-10">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="size-4" />
        {product.category && (
          <>
            <Link to={`/categories/${product.category.slug}`} className="hover:text-primary">{product.category.name}</Link>
            <ChevronRight className="size-4" />
          </>
        )}
        <span className="truncate font-medium text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
        <div className="hero-glow relative grid min-h-[320px] place-items-center overflow-hidden rounded-[32px] border border-line bg-white shadow-card lg:min-h-[480px]">
          <div className="absolute size-72 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative animate-float" style={{ filter: "drop-shadow(0 30px 40px rgba(20,40,120,.25))" }}>
            <ProductIcon iconKey={product.iconKey} imageUrl={product.imageUrl} size={200} />
          </div>
          {product.isDemo && (
            <span className="absolute left-5 top-5">
              <Badge tone="warning">Demo listing</Badge>
            </span>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {product.category && <Badge tone="primary">{product.category.name}</Badge>}
            <Badge tone="neutral">
              <Truck className="size-3" /> {DELIVERY_LABEL[product.deliveryType]}
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-[40px] sm:leading-[1.1]">{product.name}</h1>
          <p className="mt-2 text-[15px] text-muted">{product.shortDescription}</p>

          {variant && (
            <div className="mt-6 flex items-end gap-3">
              <span className="text-[34px] font-black tracking-tight text-ink">{money(variant.price * qty, variant.currency)}</span>
              {variant.originalPrice && <span className="mb-1.5 text-lg text-muted line-through">{money(variant.originalPrice * qty, variant.currency)}</span>}
              {variant.originalPrice && <Badge tone="success" className="mb-2.5">-{Math.round((1 - variant.price / variant.originalPrice) * 100)}%</Badge>}
            </div>
          )}

          {product.variants.length > 0 && (
            <fieldset className="mt-6">
              <legend className="mb-2.5 text-sm font-bold">Choose a plan</legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {product.variants.map((v) => (
                  <label
                    key={v._id}
                    className={cn(
                      "relative flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 bg-white px-4 py-3.5 transition",
                      v._id === variantId ? "border-primary bg-primary-50/50" : "border-line hover:border-primary/30",
                      !v.available && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <input type="radio" name="plan" className="sr-only" checked={v._id === variantId} disabled={!v.available} onChange={() => setVariantId(v._id)} />
                    <span>
                      <span className="block text-sm font-bold">{v.name}</span>
                      <span className={cn("text-xs", v.available ? (v.lowStock ? "text-warning" : "text-success") : "text-danger")}>
                        {!v.available ? "Out of stock" : v.lowStock ? `Only ${v.stockLeft} left` : "Available"}
                      </span>
                    </span>
                    <span className="text-sm font-extrabold">{money(v.price, v.currency)}</span>
                    {v._id === variantId && <Check className="absolute -right-2 -top-2 size-5 rounded-full bg-primary p-0.5 text-white" strokeWidth={3} />}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {canQty && (
              <div className="flex h-14 items-center rounded-2xl border border-line bg-white" aria-label="Quantity">
                <button className="grid h-full w-12 place-items-center text-muted hover:text-ink disabled:opacity-40" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">
                  <Minus className="size-4" />
                </button>
                <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
                <button className="grid h-full w-12 place-items-center text-muted hover:text-ink disabled:opacity-40" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">
                  <Plus className="size-4" />
                </button>
              </div>
            )}
            <Button size="lg" variant="outline" icon={ShoppingCart} className="flex-1" disabled={!variant?.available} onClick={() => variant && addToCart(product, variant._id, qty)}>
              Add to Cart
            </Button>
            <Button size="lg" icon={Zap} className="flex-1" disabled={!variant?.available} onClick={() => variant && addToCart(product, variant._id, qty) && navigate("/checkout")}>
              Buy Now
            </Button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-line">
              <ShieldCheck className="size-5 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-muted"><span className="font-semibold text-ink">Secure payment</span> — CCP, BaridiMob or Binance Pay, verified manually by our team.</p>
            </div>
            <div className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-line">
              <Truck className="size-5 shrink-0 text-primary" />
              <p className="text-xs leading-relaxed text-muted"><span className="font-semibold text-ink">Delivery</span> — to your order page and on WhatsApp after payment verification.</p>
            </div>
          </div>

          {product.isDemo && (
            <p className="mt-4 flex items-center gap-2 text-xs text-[#b54708]">
              <AlertTriangle className="size-4" /> Demo listing — details and price are sample data until configured by the store.
            </p>
          )}
        </div>
      </div>

      <section className="mt-12">
        <div className="flex gap-1 border-b border-line" role="tablist">
          {[
            { k: "features", label: "Features & Requirements", icon: ClipboardList },
            { k: "delivery", label: "Delivery", icon: Truck },
            { k: "terms", label: "Terms", icon: FileText },
          ].map((t) => (
            <button
              key={t.k}
              role="tab"
              aria-selected={tab === t.k}
              onClick={() => setTab(t.k as typeof tab)}
              className={cn("-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition", tab === t.k ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink")}
            >
              <t.icon className="size-4" /> <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.label.split(" ")[0]}</span>
            </button>
          ))}
        </div>
        <div className="card mt-5 p-6 text-sm leading-relaxed sm:p-8">
          {tab === "features" && (
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h3 className="mb-3 text-base font-bold">What you get</h3>
                {product.description && <p className="mb-4 text-muted">{product.description}</p>}
                <ul className="space-y-2.5">
                  {product.features.map((f) => (
                    <li key={f} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={3} /> {f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-3 text-base font-bold">Requirements</h3>
                <ul className="space-y-2.5 text-muted">
                  {product.requirements.length ? product.requirements.map((r) => <li key={r} className="flex gap-2.5"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" /> {r}</li>) : <li>No special requirements.</li>}
                </ul>
              </div>
            </div>
          )}
          {tab === "delivery" && (
            <div>
              <h3 className="mb-2 text-base font-bold">{DELIVERY_LABEL[product.deliveryType]}</h3>
              <p className="whitespace-pre-line text-muted">{product.deliveryInstructions || "Delivery details will be shared on your order page after payment verification."}</p>
            </div>
          )}
          {tab === "terms" && <p className="whitespace-pre-line text-muted">{product.terms || "Standard store terms apply."}</p>}
        </div>
      </section>

      {related && related.filter((p) => p._id !== product._id).length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-xl font-extrabold tracking-tight">You may also like</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {related.filter((p) => p._id !== product._id).slice(0, 6).map((p) => <ProductCard key={p._id} product={p} compact />)}
          </div>
        </section>
      )}
    </div>
  );
}
