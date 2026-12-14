import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useQuery } from "convex/react";
import { CircleUserRound, Grid2x2, Home, Info, Mail, MessageCircle, Send, ShoppingCart, X } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { useCartCount } from "@/lib/cart";
import { cn, whatsappLink } from "@/lib/utils";
import { Navbar } from "./Navbar";
import { Logo } from "./Logo";

function DemoBanner() {
  const data = useQuery(api.catalog.publicSettings);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem("demo-banner") === "hidden");
  const s = data?.settings;
  if (!s || hidden) return null;
  const msg = s.announcement?.trim() || (s.demo_mode === "true" ? "Demo store: products, prices and payment details are sample data until configured by the store owner." : "");
  if (!msg) return null;
  return (
    <div className={cn("relative px-10 py-2 text-center text-xs font-medium sm:text-[13px]", s.demo_mode === "true" && !s.announcement ? "bg-warning/10 text-[#93370d]" : "bg-navy text-white")}>
      {msg}
      <button
        onClick={() => {
          sessionStorage.setItem("demo-banner", "hidden");
          setHidden(true);
        }}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 opacity-60 hover:opacity-100"
        aria-label="Dismiss"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function MobileBottomNav() {
  const count = useCartCount();
  const items = [
    { to: "/", label: "Home", icon: Home, end: true },
    { to: "/products", label: "Products", icon: Grid2x2 },
    { to: "/cart", label: "Cart", icon: ShoppingCart, badge: count },
    { to: "/account", label: "Account", icon: CircleUserRound },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden" aria-label="Mobile">
      <div className="grid grid-cols-4">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold", isActive ? "text-primary" : "text-muted")}>
            <it.icon className="size-[22px]" strokeWidth={2} />
            {it.label}
            {!!it.badge && <span className="absolute left-1/2 top-1.5 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{it.badge}</span>}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function Footer() {
  const data = useQuery(api.catalog.publicSettings);
  const categories = useQuery(api.catalog.categories) ?? [];
  const s = data?.settings ?? {};
  const wa = whatsappLink(s.whatsapp_number, "Hello MEGATRON.SHOP!");
  return (
    <footer className="mt-20 border-t border-line bg-white pb-20 sm:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Instant premium digital goods, AI accounts & master vaults. Pay with CCP, BaridiMob or Binance — delivery to your order page and WhatsApp.
          </p>
          <div className="mt-5 flex gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/20" aria-label="WhatsApp">
                <MessageCircle className="size-5" />
              </a>
            )}
            {s.telegram_handle && (
              <a href={`https://t.me/${s.telegram_handle.replace("@", "")}`} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary hover:bg-primary-100" aria-label="Telegram">
                <Send className="size-5" />
              </a>
            )}
            {s.support_email && (
              <a href={`mailto:${s.support_email}`} className="grid size-10 place-items-center rounded-xl bg-ink/5 text-ink hover:bg-ink/10" aria-label="Email">
                <Mail className="size-5" />
              </a>
            )}
          </div>
        </div>
        <div>
          <h3 className="text-sm font-bold">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li><Link className="hover:text-primary" to="/products">All Products</Link></li>
            <li><Link className="hover:text-primary" to="/products?sort=popular">Popular</Link></li>
            <li><Link className="hover:text-primary" to="/products?sort=newest">Recently Added</Link></li>
            <li><Link className="hover:text-primary" to="/cart">Cart</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold">Categories</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            {categories.slice(0, 6).map((c) => (
              <li key={c._id}><Link className="hover:text-primary" to={`/categories/${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold">Company</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li><Link className="hover:text-primary" to="/about">About</Link></li>
            <li><Link className="hover:text-primary" to="/support">Support & FAQ</Link></li>
            <li><Link className="hover:text-primary" to="/terms">Terms & Refunds</Link></li>
            <li><Link className="hover:text-primary" to="/account">My Account</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} MEGATRON.SHOP. All rights reserved.</p>
          <p className="flex items-center gap-1.5"><Info className="size-3.5" /> Product names and trademarks belong to their respective owners.</p>
        </div>
      </div>
    </footer>
  );
}

export function StoreLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
