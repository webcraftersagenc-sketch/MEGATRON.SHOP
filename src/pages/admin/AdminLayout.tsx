import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "convex/react";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Store,
  TicketPercent,
  Truck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/layout/Logo";

/** `adminOnly` entries are hidden for staff — the server enforces the same rule on every function. */
export const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { to: "/admin/products", label: "Products", icon: Package, adminOnly: true },
  { to: "/admin/categories", label: "Categories", icon: FolderTree, adminOnly: true },
  { to: "/admin/suppliers", label: "Suppliers", icon: Truck, adminOnly: true },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/transactions", label: "Transactions", icon: ArrowLeftRight, adminOnly: true },
  { to: "/admin/coupons", label: "Coupons", icon: TicketPercent, adminOnly: true },
  { to: "/admin/tickets", label: "Support Tickets", icon: LifeBuoy },
  { to: "/admin/reports", label: "Reports", icon: BarChart3, adminOnly: true },
  { to: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
  { to: "/admin/staff", label: "Staff & Permissions", icon: UserCog, adminOnly: true },
];

export default function AdminLayout() {
  const me = useQuery(api.account.me);
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  const items = ADMIN_NAV.filter((i) => !i.adminOnly || me?.role === "admin");

  const nav = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Admin">
      {items.map((i) => (
        <NavLink
          key={i.to}
          to={i.to}
          end={i.end}
          className={({ isActive }) => cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", isActive ? "bg-primary text-white shadow-btn" : "text-white/70 hover:bg-white/5 hover:text-white")}
        >
          <i.icon className="size-[18px]" /> {i.label}
        </NavLink>
      ))}
    </nav>
  );

  const brand = (
    <Link to="/admin" className="flex items-center gap-2.5 px-5 py-5">
      <LogoMark size={40} />
      <span className="leading-none">
        <span className="block text-[15px] font-extrabold text-white">MEGATRON.SHOP</span>
        <span className="mt-1 block text-[11px] text-white/50">Admin Dashboard</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto bg-[#0b1226] lg:flex">
        {brand}
        {nav}
        <div className="mt-auto border-t border-white/10 p-3">
          <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/5 hover:text-white"><Store className="size-[18px]" /> Back to store</Link>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-[#0b1226] animate-fade-up">
            <div className="flex items-center justify-between pr-3">{brand}<button onClick={() => setOpen(false)} className="text-white/70" aria-label="Close menu"><X className="size-6" /></button></div>
            {nav}
            <Link to="/" className="mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70"><Store className="size-[18px]" /> Back to store</Link>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <button className="grid size-10 place-items-center rounded-xl lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-6" /></button>
          <p className="text-sm font-semibold text-muted">{items.find((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)))?.label ?? "Admin"}</p>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-sm font-semibold">{me?.fullName || me?.email}</span>
              <span className="block text-xs capitalize text-muted">{me?.role}</span>
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-primary to-[#7c3aed] text-sm font-bold text-white">{(me?.fullName || me?.email || "?").slice(0, 1).toUpperCase()}</span>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
