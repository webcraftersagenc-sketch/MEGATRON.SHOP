import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { PackageSearch, Search, X } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { CategoryBar } from "@/components/store/HomeSections";
import { ProductCard, ProductCardSkeleton } from "@/components/store/ProductCard";
import { Button, EmptyState, Select } from "@/components/ui";

type Sort = "popular" | "newest" | "price_asc" | "price_desc";

export default function Products() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") ?? "";
  const sort = (params.get("sort") as Sort) || "popular";
  const [search, setSearch] = useState(q);
  useEffect(() => { setSearch(q); }, [q]);

  const categories = useQuery(api.catalog.categories);
  const category = categories?.find((c) => c.slug === slug);
  const products = useQuery(api.catalog.products, { categorySlug: slug ?? "all", search: q || undefined, sort });

  useSeo({
    title: category ? category.name : q ? `Search: ${q}` : "All Products",
    description: category ? `Buy ${category.name} digital products at MEGATRON.SHOP. Pay with CCP, BaridiMob or Binance.` : undefined,
    path: slug ? `/categories/${slug}` : "/products",
  });

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <div className="container-x py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{category?.name ?? (slug ? "Category" : "All Products")}</h1>
        <p className="mt-1.5 text-sm text-muted">
          {products === undefined ? "Loading products…" : `${products.length} product${products.length === 1 ? "" : "s"}`}
          {q && (
            <>
              {" "}
              for “<span className="font-semibold text-ink">{q}</span>”
            </>
          )}
        </p>
      </div>

      <CategoryBar active={slug ?? "all"} onSelect={(s) => navigate(s === "all" ? `/products${params.toString() ? `?${params}` : ""}` : `/categories/${s}${params.toString() ? `?${params}` : ""}`)} />

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <form
          className="relative flex-1"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update("q", search.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" aria-label="Search products" className="input h-12 rounded-2xl pl-11 pr-10" />
          {search && (
            <button type="button" onClick={() => { setSearch(""); update("q", ""); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-bg" aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </form>
        <Select value={sort} onChange={(e) => update("sort", e.target.value)} className="h-12 rounded-2xl sm:w-56" aria-label="Sort products">
          <option value="popular">Most popular</option>
          <option value="newest">Recently added</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </Select>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4 xl:grid-cols-6">
        {products === undefined && Array.from({ length: 12 }).map((_, i) => <ProductCardSkeleton key={i} />)}
        {products?.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
      {products?.length === 0 && (
        <div className="card mt-6">
          <EmptyState
            icon={PackageSearch}
            title="No products found"
            text={q ? "Try a different search term or browse all categories." : "There are no products in this category yet."}
            action={<Button variant="secondary" onClick={() => navigate("/products")}>Browse all products</Button>}
          />
        </div>
      )}
    </div>
  );
}
