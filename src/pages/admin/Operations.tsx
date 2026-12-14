import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, Boxes, Eye, KeyRound, Minus, Pencil, Plus, Search, Trash2, Truck, Users, Wallet } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Doc, Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { cn, date, errorMessage, money, type Currency } from "@/lib/utils";
import { Badge, Button, EmptyState, Field, Input, Modal, PageLoader, Select, Skeleton, Table, Tabs, Textarea, Toggle } from "@/components/ui";
import { AdminTitle } from "./AdminLayout";

/* ======================= Suppliers ======================= */

type SupplierForm = { supplierId?: Id<"suppliers">; name: string; contactName: string; email: string; telegram: string; whatsapp: string; notes: string; status: "active" | "inactive" };
const blankSupplier: SupplierForm = { name: "", contactName: "", email: "", telegram: "", whatsapp: "", notes: "", status: "active" };

function SupplierModal({ initial, onClose }: { initial: SupplierForm; onClose: () => void }) {
  const save = useMutation(api.suppliers.save);
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await save(f);
      toast.success("Supplier saved");
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const i = (k: keyof SupplierForm) => ({ value: f[k] as string, onChange: (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value })) });
  return (
    <Modal open onClose={onClose} title={f.supplierId ? "Edit supplier" : "New supplier"} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Supplier name"><Input {...i("name")} /></Field>
        <Field label="Contact name"><Input {...i("contactName")} /></Field>
        <Field label="Email"><Input type="email" {...i("email")} /></Field>
        <Field label="Telegram"><Input {...i("telegram")} /></Field>
        <Field label="WhatsApp"><Input {...i("whatsapp")} /></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as SupplierForm["status"] })}><option value="active">Active</option><option value="inactive">Inactive</option></Select></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea {...i("notes")} /></Field>
      </div>
    </Modal>
  );
}

export function AdminSuppliers() {
  useSeo({ title: "Suppliers · Admin", noindex: true });
  const suppliers = useQuery(api.suppliers.list);
  const [edit, setEdit] = useState<SupplierForm | null>(null);
  return (
    <div>
      <AdminTitle title="Suppliers" subtitle="Private — supplier details and purchase prices are never shown to customers." actions={<Button icon={Plus} onClick={() => setEdit(blankSupplier)}>Add supplier</Button>} />
      <div className="card overflow-hidden">
        {suppliers === undefined ? <div className="p-5"><Skeleton className="h-32" /></div> : suppliers.length === 0 ? <EmptyState icon={Truck} title="No suppliers yet" /> : (
          <Table head={["Supplier", "Contact", "Products", "Transactions", "Status", ""]}>
            {suppliers.map((s) => (
              <tr key={s._id} className="hover:bg-bg/60">
                <td className="px-4 py-3"><Link to={`/admin/suppliers/${s._id}`} className="font-semibold hover:text-primary">{s.name}</Link></td>
                <td className="px-4 py-3 text-xs text-muted">{[s.contactName, s.email, s.whatsapp, s.telegram].filter(Boolean).join(" · ") || "—"}</td>
                <td className="px-4 py-3">{s.productCount}</td>
                <td className="px-4 py-3">{s.transactionCount}</td>
                <td className="px-4 py-3">{s.status === "active" ? <Badge tone="success" dot>Active</Badge> : <Badge dot>Inactive</Badge>}</td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit({ supplierId: s._id, name: s.name, contactName: s.contactName ?? "", email: s.email ?? "", telegram: s.telegram ?? "", whatsapp: s.whatsapp ?? "", notes: s.notes ?? "", status: s.status })}>Edit</Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      {edit && <SupplierModal initial={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

export function AdminSupplierDetail() {
  const { supplierId } = useParams();
  const s = useQuery(api.suppliers.get, { supplierId: supplierId as Id<"suppliers"> });
  const pay = useMutation(api.suppliers.recordPayment);
  const [edit, setEdit] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [p, setP] = useState({ amount: "", currency: "DZD" as Currency, description: "" });
  useSeo({ title: "Supplier · Admin", noindex: true });
  if (s === undefined) return <PageLoader />;
  if (s === null) return <div className="card"><EmptyState icon={Truck} title="Supplier not found" /></div>;

  return (
    <div className="space-y-5">
      <Link to="/admin/suppliers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Suppliers</Link>
      <AdminTitle title={s.name} subtitle={[s.contactName, s.email, s.whatsapp && `WhatsApp ${s.whatsapp}`, s.telegram && `Telegram ${s.telegram}`].filter(Boolean).join(" · ")} actions={<><Button variant="outline" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button><Button icon={Wallet} onClick={() => setPayOpen(true)}>Record payment</Button></>} />
      {s.notes && <p className="card p-4 text-sm text-muted">{s.notes}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <p className="text-sm text-muted">Purchases (cost of sold items)</p>
          {Object.keys(s.purchasesByCurrency).length === 0 ? <p className="mt-2 text-xl font-black">—</p> : Object.entries(s.purchasesByCurrency).map(([c, v]) => <p key={c} className="mt-2 text-xl font-black">{money(v, c)}</p>)}
        </div>
        <div className="card p-5">
          <p className="text-sm text-muted">Paid to supplier</p>
          {Object.keys(s.paidByCurrency).length === 0 ? <p className="mt-2 text-xl font-black">—</p> : Object.entries(s.paidByCurrency).map(([c, v]) => <p key={c} className="mt-2 text-xl font-black">{money(v, c)}</p>)}
        </div>
      </div>
      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-5 py-4 font-bold">Products supplied & purchase prices</h2>
        {s.products.length === 0 ? <EmptyState icon={Boxes} title="No products linked" text="Assign this supplier on a product plan to link it." /> : (
          <Table head={["Product", "Plan", "Purchase price", "Selling price", "Updated"]}>
            {s.products.map((x) => (
              <tr key={x._id}>
                <td className="px-4 py-3 font-semibold">{x.productName}</td>
                <td className="px-4 py-3">{x.variantName}</td>
                <td className="px-4 py-3">{money(x.purchasePrice, x.currency)}</td>
                <td className="px-4 py-3">{x.sellingPrice !== null ? money(x.sellingPrice, x.currency) : "—"}</td>
                <td className="px-4 py-3 text-xs text-muted">{date(x.updatedAt)}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-5 py-4 font-bold">Transaction history</h2>
        {s.transactions.length === 0 ? <EmptyState icon={Wallet} title="No transactions" /> : (
          <Table head={["Date", "Type", "Description", "Amount"]}>
            {s.transactions.map((t) => (
              <tr key={t._id}>
                <td className="px-4 py-3 text-xs text-muted">{date(t.createdAt, true)}</td>
                <td className="px-4 py-3"><Badge>{t.type.replace("_", " ")}</Badge></td>
                <td className="px-4 py-3">{t.description}</td>
                <td className="px-4 py-3 font-semibold">{money(t.amount, t.currency)}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
      {edit && <SupplierModal initial={{ supplierId: s._id, name: s.name, contactName: s.contactName ?? "", email: s.email ?? "", telegram: s.telegram ?? "", whatsapp: s.whatsapp ?? "", notes: s.notes ?? "", status: s.status }} onClose={() => setEdit(false)} />}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record supplier payment"
        footer={<><Button variant="ghost" onClick={() => setPayOpen(false)}>Cancel</Button><Button onClick={async () => { try { await pay({ supplierId: s._id, amount: Number(p.amount), currency: p.currency, description: p.description }); toast.success("Payment recorded"); setPayOpen(false); setP({ amount: "", currency: "DZD", description: "" }); } catch (e) { toast.error(errorMessage(e)); } }}>Record</Button></>}>
        <p className="mb-4 text-xs text-muted">Cash-flow record only. Supplier costs are already counted in profit when each sale is confirmed, so this does not change net profit.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount"><Input type="number" value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} /></Field>
          <Field label="Currency"><Select value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value as Currency })}><option>DZD</option><option>USD</option><option>EUR</option></Select></Field>
          <Field label="Description" className="sm:col-span-2"><Input value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} placeholder="e.g. Settlement for March keys" /></Field>
        </div>
      </Modal>
    </div>
  );
}

/* ======================= Inventory ======================= */

export function AdminInventory() {
  useSeo({ title: "Inventory · Admin", noindex: true });
  const rows = useQuery(api.inventory.overview);
  const access = useQuery(api.admin.access);
  const [filter, setFilter] = useState<"all" | "low" | "out" | "tracked">("all");
  const [selected, setSelected] = useState<Id<"productVariants"> | null>(null);
  const list = (rows ?? []).filter((r) => (filter === "all" ? true : filter === "tracked" ? r.status !== "unlimited" : r.status === filter));
  const tone = { ok: "success", low: "warning", out: "danger", unlimited: "neutral" } as const;
  return (
    <div>
      <AdminTitle title="Inventory" subtitle="Stock levels, delivery inventory (keys, gift links, accounts) and stock history." />
      <div className="mb-4">
        <Tabs value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows?.length },
          { value: "tracked", label: "Tracked", count: rows?.filter((r) => r.status !== "unlimited").length },
          { value: "low", label: "Low stock", count: rows?.filter((r) => r.status === "low").length },
          { value: "out", label: "Out of stock", count: rows?.filter((r) => r.status === "out").length },
        ]} />
      </div>
      <div className="card overflow-hidden">
        {rows === undefined ? <div className="p-5"><Skeleton className="h-40" /></div> : list.length === 0 ? <EmptyState icon={Boxes} title="Nothing to show" /> : (
          <Table head={["Product", "Plan", "Stock", "Keys / links available", "Status", ""]}>
            {list.map((r) => (
              <tr key={r.variantId} className="hover:bg-bg/60">
                <td className="px-4 py-3 font-semibold">{r.productName}{!r.productActive && <span className="ml-2 text-xs text-muted">(inactive)</span>}</td>
                <td className="px-4 py-3">{r.variantName}</td>
                <td className="px-4 py-3 font-bold">{r.stock ?? "∞"}</td>
                <td className="px-4 py-3">{r.availableItems}</td>
                <td className="px-4 py-3"><Badge tone={tone[r.status as keyof typeof tone]} dot>{r.status === "ok" ? "In stock" : r.status === "low" ? "Low stock" : r.status === "out" ? "Out of stock" : "Unlimited"}</Badge></td>
                <td className="px-4 py-3 text-right">{access?.role === "admin" && <Button size="sm" variant="secondary" onClick={() => setSelected(r.variantId)}>Manage</Button>}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      {selected && <InventoryModal variantId={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function InventoryModal({ variantId, onClose }: { variantId: Id<"productVariants">; onClose: () => void }) {
  const d = useQuery(api.inventory.variantDetail, { variantId });
  const adjust = useMutation(api.inventory.adjustStock);
  const addItems = useMutation(api.inventory.addItems);
  const voidItem = useMutation(api.inventory.voidItem);
  const reveal = useMutation(api.inventory.revealItem);
  const [tab, setTab] = useState<"items" | "adjust" | "history">("items");
  const [kind, setKind] = useState<Doc<"inventoryItems">["kind"]>("license_key");
  const [secrets, setSecrets] = useState("");
  const [delta, setDelta] = useState("1");
  const [reason, setReason] = useState("");
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <Modal open onClose={onClose} wide title={d ? `${d.productName} — ${d.variantName}` : "Inventory"}>
      {!d ? <PageLoader /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">Current stock: <b>{d.stock ?? "Unlimited"}</b></p>
            <Tabs value={tab} onChange={setTab} options={[{ value: "items", label: "Delivery items" }, { value: "adjust", label: "Adjust stock" }, { value: "history", label: "History" }]} />
          </div>
          {tab === "items" && (
            <>
              <div className="rounded-2xl border border-line p-4">
                <p className="mb-3 text-sm font-bold">Add keys / links / accounts</p>
                <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                  <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}><option value="license_key">License keys</option><option value="gift_link">Gift links</option><option value="account">Accounts</option><option value="other">Other</option></Select>
                  <Textarea rows={4} value={secrets} onChange={(e) => setSecrets(e.target.value)} placeholder="One item per line" className="font-mono text-xs" />
                </div>
                <Button size="sm" className="mt-3" icon={KeyRound} onClick={() => run(async () => { const n = await addItems({ variantId, kind, secrets }); setSecrets(""); return n; }, "Items added and stock increased")}>Add items</Button>
              </div>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {d.items.length === 0 && <li className="p-4 text-sm text-muted">No delivery items yet.</li>}
                {d.items.map((i) => (
                  <li key={i._id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <code className="min-w-0 flex-1 truncate font-mono text-xs">{revealed[i._id] ?? i.masked}</code>
                    <Badge tone={i.status === "available" ? "success" : i.status === "delivered" ? "info" : "neutral"}>{i.status}</Badge>
                    {!revealed[i._id] && <button className="text-muted hover:text-primary" title="Reveal (logged)" aria-label="Reveal" onClick={() => run(async () => { const s = await reveal({ itemId: i._id }); setRevealed((r) => ({ ...r, [i._id]: s })); }, "Revealed — this action is logged")}><Eye className="size-4" /></button>}
                    {i.status === "available" && <button className="text-muted hover:text-danger" title="Void" aria-label="Void" onClick={() => { const r = window.prompt("Reason for voiding this item?"); if (r) void run(() => voidItem({ itemId: i._id, reason: r }), "Item voided"); }}><Trash2 className="size-4" /></button>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === "adjust" && (
            d.stock === null ? <p className="text-sm text-muted">This plan has unlimited stock. Turn off “Unlimited stock” on the product plan to track quantities.</p> : (
              <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
                <Field label="Change (+/−)"><Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} /></Field>
                <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Bought 5 from supplier" /></Field>
                <div className="flex gap-2">
                  <Button variant="outline" icon={Minus} onClick={() => run(() => adjust({ variantId, delta: -Math.abs(Number(delta)), reason }), "Stock decreased")}>Remove</Button>
                  <Button icon={Plus} onClick={() => run(() => adjust({ variantId, delta: Math.abs(Number(delta)), reason }), "Stock increased")}>Add</Button>
                </div>
              </div>
            )
          )}
          {tab === "history" && (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-2xl border border-line">
              {d.movements.length === 0 && <li className="p-4 text-sm text-muted">No stock movements yet.</li>}
              {d.movements.map((m) => (
                <li key={m._id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className={cn("w-12 font-bold", m.delta > 0 ? "text-success" : "text-danger")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                  <span className="min-w-0 flex-1 truncate">{m.reason}</span>
                  <span className="text-xs text-muted">→ {m.stockAfter ?? "∞"}</span>
                  <span className="text-xs text-muted">{date(m.createdAt, true)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ======================= Customers ======================= */

export function AdminCustomers() {
  useSeo({ title: "Customers · Admin", noindex: true });
  const [q, setQ] = useState("");
  const customers = useQuery(api.admin.customers, { search: q || undefined });
  const access = useQuery(api.admin.access);
  const setDisabled = useMutation(api.admin.setCustomerDisabled);
  return (
    <div>
      <AdminTitle title="Customers" />
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className="pl-10" aria-label="Search customers" />
      </div>
      <div className="card overflow-hidden">
        {customers === undefined ? <div className="p-5"><Skeleton className="h-40" /></div> : customers.length === 0 ? <EmptyState icon={Users} title="No customers found" /> : (
          <Table head={["Customer", "Phone", "Role", "Orders", "Spent", "Joined", ""]}>
            {customers.map((c) => (
              <tr key={c._id} className={cn("hover:bg-bg/60", c.disabled && "opacity-50")}>
                <td className="px-4 py-3"><p className="font-semibold">{c.fullName || "—"}</p><p className="text-xs text-muted">{c.email}</p></td>
                <td className="px-4 py-3 text-muted">{c.phone || "—"}</td>
                <td className="px-4 py-3"><Badge tone={c.role === "admin" ? "primary" : c.role === "staff" ? "info" : "neutral"}>{c.role}</Badge></td>
                <td className="px-4 py-3">{c.orderCount}</td>
                <td className="px-4 py-3 text-xs">{Object.entries(c.spent).map(([cur, v]) => <div key={cur} className="font-semibold">{money(v, cur)}</div>)}{Object.keys(c.spent).length === 0 && "—"}</td>
                <td className="px-4 py-3 text-xs text-muted">{date(c.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  {access?.role === "admin" && (
                    <Toggle checked={!c.disabled} onChange={(v) => void setDisabled({ profileId: c._id, disabled: !v }).then(() => toast.success(v ? "Account enabled" : "Account disabled")).catch((e) => toast.error(errorMessage(e)))} label={c.disabled ? "Disabled" : "Active"} />
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}
