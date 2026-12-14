import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, Clock, DollarSign, Package, Receipt, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { date, money, type Currency } from "@/lib/utils";
import { Alert, EmptyState, PageLoader, Select, StatCard, StatusBadge, Tabs } from "@/components/ui";
import { AdminTitle } from "./AdminLayout";

const BLUE = "#0866FF";
const GRID = "#E8EDF5";
const AXIS = { fontSize: 11, fill: "#667085" };

export function ChartCard({ title, children, empty }: { title: string; children: ReactNode; empty?: boolean }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-sm font-bold">{title}</h2>
      {empty ? <p className="grid h-[220px] place-items-center text-sm text-muted">No data for this period yet.</p> : <div className="h-[240px]">{children}</div>}
    </section>
  );
}

function ChartTooltip({ active, payload, label, currency, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; currency?: Currency; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lift">
      <p className="text-muted">{label}</p>
      <p className="mt-0.5 font-bold text-ink">{currency ? money(payload[0].value, currency) : `${payload[0].value} ${unit ?? ""}`}</p>
    </div>
  );
}

const shortDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
const compact = (n: number) => new Intl.NumberFormat("en", { notation: "compact" }).format(n);

export default function AdminOverview() {
  useSeo({ title: "Admin", noindex: true });
  const [currency, setCurrency] = useState<Currency>("DZD");
  const [days, setDays] = useState("30");
  const data = useQuery(api.admin.overview, { currency, days: Number(days) });
  const access = useQuery(api.admin.access);
  if (!data) return <PageLoader />;
  const m = data.metrics;
  const series = data.series.map((s) => ({ ...s, label: shortDate(s.date) }));
  const hasSeries = series.some((s) => s.revenue || s.orders || s.profit);

  return (
    <div>
      <AdminTitle
        title="Overview"
        subtitle="Live figures from your database. Money is shown per currency — never mixed."
        actions={
          <>
            <Tabs value={days} onChange={setDays} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />
            <Select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="h-10 w-28" aria-label="Currency">
              {(["DZD", "USD", "EUR"] as Currency[]).map((c) => <option key={c}>{c}</option>)}
            </Select>
          </>
        }
      />
      {m.awaitingReview > 0 && (
        <div className="mb-5">
          <Alert tone="info" icon={Receipt} title={`${m.awaitingReview} payment${m.awaitingReview > 1 ? "s" : ""} waiting for review`}>
            <Link to="/admin/payments" className="font-semibold text-primary hover:underline">Review payments →</Link>
          </Alert>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Revenue" value={money(m.revenue, currency)} icon={DollarSign} sub="All time, after refunds" />
        <StatCard label="Net Profit" value={money(m.netProfit, currency)} icon={TrendingUp} tone="success" sub={`COGS ${money(m.cogs, currency)}`} />
        <StatCard label="Total Expenses" value={money(m.expenses, currency)} icon={Wallet} tone="danger" />
        <StatCard label="Total Orders" value={m.totalOrders} icon={ShoppingBag} tone="info" />
        <StatCard label="Pending Orders" value={m.pendingOrders} icon={Clock} tone="warning" />
        <StatCard label="Completed Orders" value={m.completedOrders} icon={CheckCircle2} tone="success" />
        <StatCard label="Total Products" value={m.totalProducts} icon={Package} sub={`${m.activeProducts} active`} />
        <StatCard label="Low Stock" value={m.lowStock} icon={AlertTriangle} tone={m.lowStock ? "warning" : "neutral"} sub={<Link to="/admin/inventory" className="text-primary hover:underline">View inventory</Link>} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <ChartCard title={`Revenue over time (${currency})`} empty={!hasSeries}>
          <ResponsiveContainer>
            <AreaChart data={series} margin={{ left: 0, right: 8, top: 4 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={BLUE} stopOpacity={0.18} />
                  <stop offset="1" stopColor={BLUE} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} width={44} />
              <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: "#98A2B3", strokeDasharray: "3 3" }} />
              <Area type="monotone" dataKey="revenue" stroke={BLUE} strokeWidth={2} fill="url(#rev)" activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Orders over time" empty={!hasSeries}>
          <ResponsiveContainer>
            <BarChart data={series} margin={{ left: 0, right: 8, top: 4 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
              <Tooltip content={<ChartTooltip unit="orders" />} cursor={{ fill: "rgba(8,102,255,.06)" }} />
              <Bar dataKey="orders" fill={BLUE} radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={`Profit trend (${currency})`} empty={!hasSeries}>
          <ResponsiveContainer>
            <AreaChart data={series} margin={{ left: 0, right: 8, top: 4 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} width={44} />
              <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: "#98A2B3", strokeDasharray: "3 3" }} />
              <Area type="monotone" dataKey="profit" stroke="#12B76A" strokeWidth={2} fill="#12B76A" fillOpacity={0.08} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Most popular products (units sold)" empty={data.popular.length === 0}>
          <ResponsiveContainer>
            <BarChart data={data.popular} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<ChartTooltip unit="units" />} cursor={{ fill: "rgba(8,102,255,.06)" }} />
              <Bar dataKey="units" fill={BLUE} radius={[0, 4, 4, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title={`Sales by category (${currency})`} empty={data.byCategory.length === 0}>
          <ResponsiveContainer>
            <BarChart data={data.byCategory} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compact} />
              <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={130} />
              <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: "rgba(8,102,255,.06)" }} />
              <Bar dataKey="revenue" fill={BLUE} radius={[0, 4, 4, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-sm font-bold">Recent orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-primary hover:underline">View all</Link>
          </div>
          {data.recent.length === 0 ? <EmptyState icon={ShoppingBag} title="No orders yet" /> : (
            <ul className="divide-y divide-line">
              {data.recent.map((o) => (
                <li key={o._id}>
                  <Link to={`/admin/orders/${o._id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-bg/60">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{o.customer}</p>
                      <p className="font-mono text-[11px] text-muted">{o.orderNumber} · {date(o.createdAt)}</p>
                    </div>
                    <span className="text-sm font-bold">{money(o.total, o.currency)}</span>
                    <StatusBadge status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {access?.role === "staff" && <p className="mt-6 text-xs text-muted">You're signed in as staff. Financial management pages are available to admins only.</p>}
    </div>
  );
}
