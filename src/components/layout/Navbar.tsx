import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useConvexAuth, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { ChevronDown, CircleUserRound, LayoutDashboard, LogOut, Menu, Package, Search, Shield, ShoppingCart, X, Flame, Clock, Grid2x2, Headphones, Info, Home } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { useCartCount } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { CategoryIcon } from "../CategoryIcon";

function useClickOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [onOut]);
  return ref;
}

function Dropdown({ label, children, active }: { label: string; children: ReactNode; active?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname, loc.search]);
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn("relative flex h-[70px] items-center gap-1 text-[15px] font-semibold transition-colors", active ? "text-primary" : "text-ink hover:text-primary")}
      >
        {label}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} strokeWidth={2.4} />
      </button>
      {open && <div className="absolute left-1/2 top-[62px] z-50 min-w-60 -translate-x-1/2 rounded-2xl border border-line bg-white p-2 shadow-lift animate-fade-up">{children}</div>}
    </div>
  );
}

const itemCls = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-primary-50 hover:text-primary";

export function Navbar() {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.account.me, isAuthenticated ? {} : "skip");
  const categories = useQuery(api.catalog.categories) ?? [];
  const count = useCartCount();
  const navigate = useNavigate();
  const loc = useLocation();
  const { signOut } = useAuthActions();
  const [q, setQ] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useClickOutside(() => setUserOpen(false));

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [loc.pathname]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/products${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
    setMobileOpen(false);
  };

  const isStaff = me?.role === "admin" || me?.role === "staff";
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cn(
      "relative flex h-[70px] items-center text-[15px] font-semibold transition-colors",
      isActive ? "text-primary after:absolute after:inset-x-[-10px] after:bottom-[14px] after:h-[3px] after:rounded-full after:bg-primary" : "text-ink hover:text-primary",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="container-x flex h-[70px] items-center gap-4">
        <button className="-ml-2 grid size-10 place-items-center rounded-xl lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <Menu className="size-6" />
        </button>
        <Logo className="shrink-0" />

        <nav className="ml-auto hidden items-center gap-10 lg:flex xl:ml-[150px]" aria-label="Main">
          <NavLink to="/" end className={linkCls}>
            Home
          </NavLink>
          <Dropdown label="Products" active={loc.pathname.startsWith("/products")}>
            <Link to="/products" className={itemCls}>
              <Grid2x2 className="size-4" /> All Products
            </Link>
            <Link to="/products?sort=popular" className={itemCls}>
              <Flame className="size-4" /> Popular
            </Link>
            <Link to="/products?sort=newest" className={itemCls}>
              <Clock className="size-4" /> Recently Added
            </Link>
          </Dropdown>
          <Dropdown label="Categories" active={loc.pathname.startsWith("/categories")}>
            {categories.map((c) => (
              <Link key={c._id} to={`/categories/${c.slug}`} className={itemCls}>
                <CategoryIcon icon={c.icon} className="size-4" /> {c.name}
              </Link>
            ))}
          </Dropdown>
          <NavLink to="/about" className={linkCls}>
            About
          </NavLink>
          <NavLink to="/support" className={linkCls}>
            Support
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <form onSubmit={submit} className="relative hidden md:block" role="search">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink/70" strokeWidth={2.2} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search for products..."
              aria-label="Search for products"
              className="h-11 w-56 rounded-full border border-transparent bg-[#EEF2F8] pl-11 pr-4 text-[13px] outline-none transition focus:border-primary/40 focus:bg-white focus:ring-4 focus:ring-primary/10 xl:w-[240px]"
            />
          </form>

          {isStaff && (
            <Link
              to="/admin"
              className="hidden h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-ink/85 sm:inline-flex"
            >
              <Shield className="size-4" /> Admin
            </Link>
          )}

          <Link to="/cart" className="relative grid size-11 place-items-center rounded-full text-ink transition hover:bg-ink/5" aria-label={`Cart, ${count} items`}>
            <ShoppingCart className="size-[26px]" strokeWidth={2} />
            <span className="absolute right-0.5 top-0.5 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white ring-2 ring-white">{count}</span>
          </Link>

          <div ref={userRef} className="relative hidden sm:block">
            <button
              onClick={() => (isAuthenticated ? setUserOpen((o) => !o) : navigate("/login"))}
              className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-ink/5"
              aria-label="Account"
              aria-expanded={userOpen}
            >
              <CircleUserRound className="size-[30px]" strokeWidth={1.8} />
            </button>
            {userOpen && (
              <div className="absolute right-0 top-[54px] z-50 w-64 rounded-2xl border border-line bg-white p-2 shadow-lift animate-fade-up">
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-bold">{me?.fullName || "My account"}</p>
                  <p className="truncate text-xs text-muted">{me?.email}</p>
                </div>
                <div className="my-1 h-px bg-line" />
                <Link to="/account" className={itemCls}>
                  <LayoutDashboard className="size-4" /> Dashboard
                </Link>
                <Link to="/account/orders" className={itemCls}>
                  <Package className="size-4" /> My Orders
                </Link>
                {isStaff && (
                  <Link to="/admin" className={itemCls}>
                    <Shield className="size-4" /> Admin Dashboard
                  </Link>
                )}
                <button onClick={() => void signOut().then(() => navigate("/"))} className={cn(itemCls, "w-full text-danger hover:bg-danger/5 hover:text-danger")}>
                  <LogOut className="size-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl animate-fade-up">
            <div className="flex h-[70px] items-center justify-between border-b border-line px-4">
              <Logo />
              <button className="grid size-10 place-items-center rounded-xl" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X className="size-6" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <form onSubmit={submit} className="relative mb-4" role="search">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for products..." className="input h-12 rounded-full bg-bg pl-11" aria-label="Search" />
              </form>
              {[
                { to: "/", label: "Home", icon: Home },
                { to: "/products", label: "All Products", icon: Grid2x2 },
                { to: "/about", label: "About", icon: Info },
                { to: "/support", label: "Support", icon: Headphones },
                { to: isAuthenticated ? "/account" : "/login", label: isAuthenticated ? "My Account" : "Sign in / Register", icon: CircleUserRound },
                ...(isStaff ? [{ to: "/admin", label: "Admin Dashboard", icon: Shield }] : []),
              ].map((l) => (
                <Link key={l.to} to={l.to} className={cn(itemCls, "py-3 text-[15px]")}>
                  <l.icon className="size-5" /> {l.label}
                </Link>
              ))}
              <p className="mb-1 mt-5 px-3 text-xs font-bold uppercase tracking-wider text-muted">Categories</p>
              {categories.map((c) => (
                <Link key={c._id} to={`/categories/${c.slug}`} className={itemCls}>
                  <CategoryIcon icon={c.icon} className="size-4" /> {c.name}
                </Link>
              ))}
            </div>
            {isAuthenticated && (
              <div className="border-t border-line p-4">
                <button onClick={() => void signOut().then(() => navigate("/"))} className={cn(itemCls, "w-full text-danger")}>
                  <LogOut className="size-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
