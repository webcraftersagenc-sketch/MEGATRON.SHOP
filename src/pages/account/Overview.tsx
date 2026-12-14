import { Link } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, Bell, CheckCircle2, Clock, Package } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { timeAgo } from "@/lib/utils";
import { EmptyState, Skeleton, StatCard } from "@/components/ui";
import { OrdersTable } from "./Orders";

export default function Overview() {
  useSeo({ title: "My Account", noindex: true });
  const me = useQuery(api.account.me);
  const dash = useQuery(api.account.dashboard);
  const orders = useQuery(api.orders.mine, { filter: "all" });
  const markRead = useMutation(api.account.markNotificationsRead);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Hello{me?.fullName ? `, ${me.fullName.split(" ")[0]}` : ""} 👋</h1>
        <p className="mt-1 text-sm text-muted">Here's what's happening with your orders.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Orders" value={dash?.totalOrders ?? "—"} icon={Package} />
        <StatCard label="Pending Orders" value={dash?.pendingOrders ?? "—"} icon={Clock} tone="warning" />
        <StatCard label="Completed Orders" value={dash?.completedOrders ?? "—"} icon={CheckCircle2} tone="success" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-bold">Recent Orders</h2>
            <Link to="/account/orders" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">View all <ArrowRight className="size-4" /></Link>
          </div>
          <OrdersTable orders={orders?.slice(0, 5)} />
        </section>
        <section className="card h-fit">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-bold">Recent Activity</h2>
            {!!dash?.unread && (
              <button onClick={() => void markRead()} className="text-xs font-semibold text-primary hover:underline">Mark all read</button>
            )}
          </div>
          {dash === undefined ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : dash.activity.length === 0 ? (
            <EmptyState icon={Bell} title="No activity yet" text="Order updates will appear here." />
          ) : (
            <ul className="divide-y divide-line">
              {dash.activity.map((n) => (
                <li key={n._id}>
                  <Link to={n.link ?? "#"} className="flex gap-3 px-5 py-3.5 hover:bg-bg">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "bg-ink/15" : "bg-primary"}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-muted">{n.body}</p>
                      <p className="mt-1 text-[11px] text-muted">{timeAgo(n.createdAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
