import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { ArrowRight, Clock, Flame, Headset, LayoutGrid, PackageSearch, Play, ShieldCheck, ShoppingBag, Star, Zap } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { ProductCard, ProductCardSkeleton } from "@/components/store/ProductCard";
import { CategoryBar, FAQ, FeaturePanel, HowItWorks, JoinBanner, MasterVaults, SupportAndNewsletter, WhyChoose } from "@/components/store/HomeSections";
import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState, SectionTitle } from "@/components/ui";

function Hero() {
  return (
    <section className="relative overflow-hidden lg:bg-[url(/hero-bg.jpg)] lg:bg-cover lg:bg-[position:right_65%] lg:bg-no-repeat">
      <div className="container-x grid items-center gap-6 pb-6 pt-8 lg:min-h-[clamp(600px,46vw,760px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:pt-7">
        <div className="relative z-10 animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-100/70 px-4 py-1.5 text-[15px] font-semibold text-primary">
            <Zap className="size-4 fill-primary" /> Your Trusted Digital Store
          </span>
          <h1 className="mt-4 text-[38px] min-[400px]:text-[44px] font-black leading-[1] tracking-[-0.045em] text-ink sm:text-[60px] xl:text-[68px]">
            MEGATRON<span className="text-primary">.SHOP</span>
          </h1>
          <p className="mt-5 text-[28px] font-bold leading-[1.15] tracking-tight text-ink sm:text-[36px]">
            Get the Best Digital Products
            <br />
            at the{" "}
            <span className="relative whitespace-nowrap text-primary">
              Best Prices
              <svg className="absolute -bottom-3 left-0 w-[115%]" viewBox="0 0 230 14" fill="none" aria-hidden>
                <path d="M2 10 C 70 3, 150 2, 228 7" stroke="#0866FF" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </span>
          </p>
          <p className="mt-7 text-[15px] leading-relaxed text-ink/90">
            Software, Subscriptions, AI Tools and more...
            <br />
            All in one place, with instant delivery!
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link to="/products" className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-primary px-7 text-[15px] font-semibold text-white shadow-btn transition hover:bg-primary-600 active:scale-[0.98]">
              <ShoppingBag className="size-[18px] fill-white/90" /> Browse Products <ArrowRight className="size-4" />
            </Link>
            <a href="#how-it-works" className="inline-flex h-[52px] items-center gap-3 rounded-full border-2 border-ink/20 bg-white/70 px-7 text-[15px] font-semibold text-ink transition hover:border-ink/40 hover:bg-white">
              <Play className="size-[18px] fill-ink" /> Discover More
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4">
            <div className="flex items-center gap-3">
              <Zap className="size-7 fill-ink text-ink" strokeWidth={1.5} />
              <div className="leading-tight">
                <p className="text-[15px] font-medium">Instant Delivery</p>
                <p className="text-xs text-muted">(via WhatsApp)</p>
              </div>
            </div>
            <span className="hidden h-9 w-px bg-ink/15 sm:block" />
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-7" strokeWidth={1.8} />
              <div className="leading-tight">
                <p className="text-[15px] font-medium">Secure Payment</p>
                <p className="text-xs text-muted">(CCP • BaridiMob • Binance)</p>
              </div>
            </div>
            <span className="hidden h-9 w-px bg-ink/15 sm:block" />
            <div className="flex items-center gap-3">
              <Headset className="size-7" strokeWidth={1.8} />
              <p className="text-[15px] font-medium">Professional Support</p>
            </div>
          </div>
        </div>
        <img
          src="/hero-bg.jpg"
          alt="Digital apps and subscriptions on a laptop, tablet and phone"
          width={1344}
          height={756}
          className="w-full rounded-3xl lg:hidden"
        />
      </div>
    </section>
  );
}

function ProductRow({ title, icon, sort, limit = 6 }: { title: string; icon: typeof Flame; sort: "popular" | "newest"; limit?: number }) {
  const products = useQuery(api.catalog.products, { sort, limit });
  return (
    <section>
      <SectionTitle
        icon={icon}
        title={title}
        action={
          <Link to={`/products?sort=${sort}`} className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            View all <ArrowRight className="size-4" />
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        {products === undefined ? Array.from({ length: limit }).map((_, i) => <ProductCardSkeleton key={i} />) : products.map((p) => <ProductCard key={p._id} product={p} compact />)}
      </div>
    </section>
  );
}

function BrowseByCategory() {
  const categories = useQuery(api.catalog.categories) ?? [];
  return (
    <section>
      <SectionTitle icon={LayoutGrid} title="Browse by Category" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {categories.map((c) => (
          <Link key={c._id} to={`/categories/${c.slug}`} className="group card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-lift">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary transition group-hover:bg-primary group-hover:text-white">
              <CategoryIcon icon={c.icon} className="size-6" />
            </span>
            <span className="text-[15px] font-bold">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  useSeo({ path: "/" });
  const [cat, setCat] = useState("all");
  const categories = useQuery(api.catalog.categories) ?? [];
  const products = useQuery(api.catalog.products, cat === "all" ? { featuredOnly: true, limit: 6 } : { categorySlug: cat, limit: 6 });
  const catName = categories.find((c) => c.slug === cat)?.name;

  return (
    <>
      <Hero />
      <div className="container-x relative z-10 space-y-6">
        <CategoryBar active={cat} onSelect={setCat} />

        <section aria-labelledby="featured">
          <div className="mb-3 mt-2 flex items-end justify-between">
            <h2 id="featured" className="flex items-center gap-2.5 text-[22px] font-bold tracking-tight sm:text-2xl">
              <Star className="size-6 fill-primary text-primary" />
              {catName ?? "Featured Products"}
            </h2>
            <Link to={cat === "all" ? "/products" : `/categories/${cat}`} className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline xl:mr-[260px]">
              View All Products <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_236px]">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {products === undefined
                ? Array.from({ length: 6 }).map((_, i) => <ProductCardSkeleton key={i} />)
                : products.map((p) => <ProductCard key={p._id} product={p} />)}
              {products?.length === 0 && (
                <div className="col-span-full card">
                  <EmptyState icon={PackageSearch} title="No products here yet" text="This category has no products right now. Check back soon." />
                </div>
              )}
            </div>
            <div className="hidden xl:block">
              <FeaturePanel />
            </div>
          </div>
        </section>

        <JoinBanner />

        <div className="space-y-16 pt-10">
          <MasterVaults />
          <ProductRow title="Popular Products" icon={Flame} sort="popular" />
          <ProductRow title="Recently Added" icon={Clock} sort="newest" />
          <BrowseByCategory />
          <WhyChoose />
          <HowItWorks />
          <section>
            <SectionTitle title="Frequently Asked Questions" />
            <FAQ />
          </section>
          <SupportAndNewsletter />
        </div>
      </div>
    </>
  );
}
