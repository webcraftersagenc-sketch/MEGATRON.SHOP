import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeftRight, BarChart3, Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Doc } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { cn, date, errorMessage, money, type Currency } from "@/lib/utils";
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Skeleton, Table, Tabs, Toggle } from "@/components/ui";
import { AdminTitle } from "./AdminLayout";

const TYPE_TONE = { sale: "success", refund: "danger", expense: "warning", supplier_payment: "info" } as const;

export function AdminTransactions() {
  useSeo({ title: "Transactions · Admin", noindex: true });
  const [type, setType] = useState<"all" | "sale" | "refund" | "expense" | "supplier_payment">("all");
  const [currency, setCurrency] = useState<"all" | Currency>("all");
  const rows = useQuery(api.finance.transactions, { type, currency });
  const addExpense = useMutation(api.finance.addExpense);
  const [open, setOpen] = useState(false);
  const [e, setE] = useState({ amount: "", currency: "DZD" as Currency, description: "" });

  return (
    <div>
      <AdminTitle title="Transactions" subtitle="The ledger: every sale, refund, expense and supplier payment in its original currency." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Record expense</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <Select value={type} onChange={(x) => setType(x.target.value as typeof type)} className="w-52" aria-label="Type">
          <option value="all">All types</option><option value="sale">Sales</option><option value="refund">Refunds</option><option value="expense">Expenses</option><option value="supplier_payment">Supplier payments</option>
        </Select>
        <Select value={currency} onChange={(x) => setCurrency(x.target.value as typeof currency)} className="w-40" aria-label="Currency">
          <option value="all">All currencies</option><option>DZD</option><option>USD</option><option>EUR</option>
        </Select>
      </div>
      <div className="card overflow-hidden">
        {rows === undefined ? <div className="p-5"><Skeleton className="h-40" /></div> : rows.length === 0 ? <EmptyState icon={ArrowLeftRight} title="No transactions yet" text="Sales are recorded automatically when you confirm a payment." /> : (
          <Table head={["Date", "Type", "Description", "Amount", "Cost", "Profit", "Rate → DZD"]}>
            {rows.map((t) => (
              <tr key={t._id} className="hover:bg-bg/60">
                <td className="px-4 py-3 text-xs text-muted">{date(t.createdAt, true)}</td>
                <td className="px-4 py-3"><Badge tone={TYPE_TONE[t.type]}>{t.type.replace("_", " ")}</Badge></td>
                <td className="px-4 py-3">
                  {t.orderId ? <Link to={`/admin/orders/${t.orderId}`} className="hover:text-primary">{t.description}</Link> : t.description}
                  {t.supplierName && <span className="block text-xs text-muted">{t.supplierName}</span>}
                </td>
                <td className={cn("px-4 py-3 font-bold", t.amount < 0 && "text-danger")}>{money(t.amount, t.currency)}</td>
                <td className="px-4 py-3 text-muted">{money(t.cost, t.currency)}</td>
                <td className={cn("px-4 py-3 font-semibold", t.profit >= 0 ? "text-success" : "text-danger")}>{t.type === "supplier_payment" ? "—" : money(t.profit, t.currency)}</td>
                <td className="px-4 py-3 text-xs text-muted">{t.currency === "DZD" ? "—" : t.rateToDZD ?? "not set"}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Record expense"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={async () => { try { await addExpense({ amount: Number(e.amount), currency: e.currency, description: e.description }); toast.success("Expense recorded"); setOpen(false); setE({ amount: "", currency: "DZD", description: "" }); } catch (err) { toast.error(errorMessage(err)); } }}>Record</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount"><Input type="number" value={e.amount} onChange={(x) => setE({ ...e, amount: x.target.value })} /></Field>
          <Field label="Currency"><Select value={e.currency} onChange={(x) => setE({ ...e, currency: x.target.value as Currency })}><option>DZD</option><option>USD</option><option>EUR</option></Select></Field>
          <Field label="Description" className="sm:col-span-2"><Input value={e.description} onChange={(x) => setE({ ...e, description: x.target.value })} placeholder="e.g. Ads, hosting, fees" /></Field>
        </div>
      </Modal>
    </div>
  );
}

export function AdminReports() {
  useSeo({ title: "Reports · Admin", noindex: true });
  const [range, setRange] = useState<"7" | "30" | "90" | "365" | "all">("30");
  // memoized: a fresh Date.now() each render would change the query args and re-subscribe endlessly
  const from = useMemo(() => (range === "all" ? undefined : Date.now() - Number(range) * 86400000), [range]);
  const report = useQuery(api.finance.report, { from });

  return (
    <div>
      <AdminTitle title="Financial Reports" subtitle="Grouped by currency. Totals in different currencies are never added together." actions={<Tabs value={range} onChange={setRange} options={[{ value: "7", label: "7d" }, { value: "30", label: "30d" }, { value: "90", label: "90d" }, { value: "365", label: "1y" }, { value: "all", label: "All" }]} />} />
      {report === undefined ? <Skeleton className="h-60" /> : report.summary.length === 0 ? <div className="card"><EmptyState icon={BarChart3} title="No financial activity in this period" /></div> : (
        <div className="space-y-5">
          {report.summary.map((s) => (
            <section key={s.currency} className="card p-5">
              <h2 className="mb-4 flex items-center gap-2 font-bold">{s.currency} <Badge tone="primary">{s.orders} paid orders</Badge></h2>
              <dl className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
                {[
                  ["Sales", s.sales], ["Refunds", -s.refunds], ["Net revenue", s.revenue], ["Cost of goods", s.cogs], ["Expenses", s.expenses], ["Net profit", s.netProfit],
                ].map(([label, v]) => (
                  <div key={label as string} className="rounded-xl bg-bg p-3">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className={cn("mt-1 text-lg font-black", label === "Net profit" && ((v as number) >= 0 ? "text-success" : "text-danger"))}>{money(v as number, s.currency)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-muted">Gross profit {money(s.grossProfit, s.currency)} · Paid to suppliers (cash flow) {money(s.supplierPayments, s.currency)} · Margin {s.revenue ? Math.round((s.netProfit / s.revenue) * 100) : 0}%</p>
            </section>
          ))}
          <section className="card overflow-hidden">
            <h2 className="border-b border-line px-5 py-4 font-bold">Profit by product</h2>
            <Table head={["Product", "Currency", "Units", "Revenue", "Cost", "Profit"]}>
              {report.products.map((p) => (
                <tr key={p.name + p.currency}>
                  <td className="px-4 py-3 font-semibold">{p.name}</td>
                  <td className="px-4 py-3">{p.currency}</td>
                  <td className="px-4 py-3">{p.units}</td>
                  <td className="px-4 py-3">{money(p.revenue, p.currency)}</td>
                  <td className="px-4 py-3 text-muted">{money(p.cost, p.currency)}</td>
                  <td className={cn("px-4 py-3 font-bold", p.profit >= 0 ? "text-success" : "text-danger")}>{money(p.profit, p.currency)}</td>
                </tr>
              ))}
            </Table>
          </section>
        </div>
      )}
    </div>
  );
}

type CouponForm = { couponId?: Doc<"coupons">["_id"]; code: string; type: "fixed" | "percentage"; value: string; currency: Currency; minPurchase: string; maxUses: string; expiresAt: string; active: boolean };

export function AdminCoupons() {
  useSeo({ title: "Coupons · Admin", noindex: true });
  const coupons = useQuery(api.coupons.list);
  const save = useMutation(api.coupons.save);
  const remove = useMutation(api.coupons.remove);
  const [f, setF] = useState<CouponForm | null>(null);
  const submit = async () => {
    if (!f) return;
    try {
      await save({
        couponId: f.couponId, code: f.code, type: f.type, value: Number(f.value), currency: f.type === "fixed" ? f.currency : undefined,
        minPurchase: Number(f.minPurchase) || 0, maxUses: f.maxUses ? Number(f.maxUses) : undefined,
        expiresAt: f.expiresAt ? new Date(f.expiresAt).getTime() + 86399999 : undefined, active: f.active,
      });
      toast.success("Coupon saved");
      setF(null);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <div>
      <AdminTitle title="Coupons" subtitle="Coupons are validated on the server at checkout." actions={<Button icon={Plus} onClick={() => setF({ code: "", type: "percentage", value: "10", currency: "DZD", minPurchase: "0", maxUses: "", expiresAt: "", active: true })}>New coupon</Button>} />
      <div className="card overflow-hidden">
        {coupons === undefined ? <div className="p-5"><Skeleton className="h-32" /></div> : coupons.length === 0 ? <EmptyState icon={TicketPercent} title="No coupons" /> : (
          <Table head={["Code", "Discount", "Min purchase", "Usage", "Expires", "Status", ""]}>
            {coupons.map((c) => {
              const expired = c.expiresAt && c.expiresAt < Date.now();
              return (
                <tr key={c._id} className="hover:bg-bg/60">
                  <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                  <td className="px-4 py-3">{c.type === "percentage" ? `${c.value}%` : money(c.value, c.currency ?? "DZD")}</td>
                  <td className="px-4 py-3">{c.minPurchase || "—"}</td>
                  <td className="px-4 py-3">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}</td>
                  <td className="px-4 py-3 text-xs text-muted">{c.expiresAt ? date(c.expiresAt) : "Never"}</td>
                  <td className="px-4 py-3">{!c.active ? <Badge dot>Inactive</Badge> : expired ? <Badge tone="danger" dot>Expired</Badge> : <Badge tone="success" dot>Active</Badge>}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setF({ couponId: c._id, code: c.code, type: c.type, value: String(c.value), currency: c.currency ?? "DZD", minPurchase: String(c.minPurchase), maxUses: c.maxUses ? String(c.maxUses) : "", expiresAt: c.expiresAt ? new Date(c.expiresAt).toISOString().slice(0, 10) : "", active: c.active })}>Edit</Button>
                    <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" aria-label="Delete" onClick={async () => { if (!window.confirm(`Delete ${c.code}?`)) return; const r = await remove({ couponId: c._id }); toast.success(r.archived ? "Coupon was used — deactivated instead" : "Deleted"); }} />
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </div>
      {f && (
        <Modal open onClose={() => setF(null)} title={f.couponId ? "Edit coupon" : "New coupon"} footer={<><Button variant="ghost" onClick={() => setF(null)}>Cancel</Button><Button onClick={submit}>Save</Button></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code"><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} className="font-mono uppercase" /></Field>
            <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as CouponForm["type"] })}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></Select></Field>
            <Field label={f.type === "percentage" ? "Percent off" : "Amount off"}><Input type="number" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
            {f.type === "fixed" && <Field label="Currency"><Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as Currency })}><option>DZD</option><option>USD</option><option>EUR</option></Select></Field>}
            <Field label="Minimum purchase"><Input type="number" value={f.minPurchase} onChange={(e) => setF({ ...f, minPurchase: e.target.value })} /></Field>
            <Field label="Usage limit" hint="Empty = unlimited"><Input type="number" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} /></Field>
            <Field label="Expires on" hint="Empty = never"><Input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
            <div className="flex items-end pb-2"><Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" /></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
