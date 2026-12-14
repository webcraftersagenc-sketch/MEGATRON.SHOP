import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Ban, Eye, Flame, ShoppingCart, Sparkles, Zap } from "lucide-react";
import type { PublicProduct } from "../../../convex/catalog";
import { useCart } from "@/lib/cart";
import { cn, DELIVERY_LABEL, money } from "@/lib/utils";
import { ProductIcon } from "../ProductIcon";
import { Skeleton } from "../ui";

const BADGES = {
  popular: { label: "Popular", cls: "bg-success text-white", icon: Zap },
  best_seller: { label: "Best Seller", cls: "bg-warning text-white", icon: null },
  new: { label: "New", cls: "bg-primary text-white", icon: Sparkles },
  hot: { label: "Hot", cls: "bg-danger text-white", icon: Flame },
} as const;

export function useAddToCart() {
  const add = useCart((s) => s.add);
  const navigate = useNavigate();
  return (p: Pick<PublicProduct, "slug" | "name" | "variants">, variantId?: string, quantity = 1) => {
    const variant = variantId ? p.variants.find((v) => v._id === variantId) : [...p.variants].filter((v) => v.available).sort((a, b) => a.price - b.price)[0];
    if (!variant || !variant.available) {
      toast.error(`${p.name} is currently out of stock`);
      return false;
    }
    add({ variantId: variant._id, productSlug: p.slug, quantity }, variant.maxPerOrder);
    toast.success(`${p.name} added to cart`, {
      description: variant.name,
      action: { label: "View cart", onClick: () => navigate("/cart") },
    });
    return true;
  };
}

export function ProductCard({ product, compact }: { product: PublicProduct; compact?: boolean }) {
  const addToCart = useAddToCart();
  const badge = product.badge ? BADGES[product.badge] : null;
  return (
    <article className="group relative flex flex-col rounded-2xl border border-line bg-white p-3 shadow-card transition duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-lift">
      {badge && (
        <span className={cn("absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-0.5 rounded-md px-1.5 py-[3px] text-[11px] font-bold", badge.cls)}>
          {badge.icon && <badge.icon className="size-3 fill-current" />}
          {badge.label}
        </span>
      )}
      <Link to={`/products/${product.slug}`} className="flex flex-1 flex-col" aria-label={product.name}>
        <div className={cn("grid place-items-center", compact ? "h-24" : "h-[108px]")}>
          <div className="transition duration-300 group-hover:scale-105">
            <ProductIcon iconKey={product.iconKey} imageUrl={product.imageUrl} size={compact ? 68 : 80} />
          </div>
        </div>
        <h3 className="mt-2 truncate px-1 text-[15px] font-bold text-ink">{product.name}</h3>
        <p className="truncate px-1 text-[12.5px] text-muted">{product.shortDescription}</p>
        <div className="mt-3 px-1">
          {product.fromPrice ? (
            <p className="text-[14px] font-medium text-ink">
              {product.variants.length > 1 && <span>From </span>}
              <span className="font-extrabold">{money(product.fromPrice.amount, product.fromPrice.currency)}</span>
            </p>
          ) : (
            <p className="text-sm text-muted">Price on request</p>
          )}
          <p className={cn("mt-1 flex items-center gap-1 text-[12px]", product.available ? "text-ink/80" : "text-danger")}>
            {product.available ? <Zap className="size-3.5 fill-warning text-warning" /> : <Ban className="size-3.5" />}
            {product.available ? DELIVERY_LABEL[product.deliveryType] : "Out of stock"}
          </p>
        </div>
      </Link>
      <div className="mt-3 flex gap-1.5">
        <button
          onClick={() => addToCart(product)}
          disabled={!product.available}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-[13px] font-semibold text-white transition hover:bg-primary-600 active:scale-[0.98] disabled:bg-ink/10 disabled:text-muted"
        >
          <ShoppingCart className="size-4 fill-white/90" strokeWidth={2.2} />
          {product.available ? "Add to Cart" : "Unavailable"}
        </button>
        <Link to={`/products/${product.slug}`} className="grid size-10 place-items-center rounded-xl border border-line text-muted transition hover:border-primary/30 hover:text-primary" aria-label={`View ${product.name} details`}>
          <Eye className="size-4" />
        </Link>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <Skeleton className="mx-auto my-3.5 size-20 rounded-2xl" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="mt-2 h-3 w-1/2" />
      <Skeleton className="mt-4 h-4 w-2/3" />
      <Skeleton className="mt-4 h-10 w-full rounded-xl" />
    </div>
  );
}

