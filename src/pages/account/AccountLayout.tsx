import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { CheckCircle2, Clock, LayoutDashboard, LifeBuoy, LogOut, Package, Shield, UserRound } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { cn } from "@/lib/utils";

const links = [
  { to: "/account", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/account/orders", label: "My Orders", icon: Package, end: true },
  { to: "/account/orders/pending", label: "Pending Orders", icon: Clock },
  { to: "/account/orders/completed", label: "Completed Orders", icon: CheckCircle2 },
  { to: "/account/profile", label: "Profile", icon: UserRound },
  { to: "/account/support", label: "Support", icon: LifeBuoy },
];

export default function AccountLayout() {
  const me = useQuery(api.account.me);
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  const isStaff = me?.role === "admin" || me?.role === "staff";
  const cls = ({ isActive }: { isActive: boolean }) =>
    cn("flex items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition", isActive ? "bg-primary text-white shadow-btn" : "text-ink/80 hover:bg-white hover:text-ink");

  return (
    <div className="container-x py-6 sm:py-10">
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="card mb-3 hidden p-4 lg:block">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-primary to-[#7c3aed] text-base font-bold text-white">
                {(me?.fullName || me?.email || "?").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{me?.fullName || "My account"}</p>
                <p className="truncate text-xs text-muted">{me?.email}</p>
              </div>
            </div>
          </div>
          <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0" aria-label="Account">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={cls}>
                <l.icon className="size-[18px]" /> {l.label}
              </NavLink>
            ))}
            {isStaff && (
              <NavLink to="/admin" className={cls}>
                <Shield className="size-[18px]" /> Admin
              </NavLink>
            )}
            <button onClick={() => void signOut().then(() => navigate("/"))} className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold text-danger hover:bg-danger/5">
              <LogOut className="size-[18px]" /> Logout
            </button>
          </nav>
        </aside>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
