import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, Ban, CheckCircle2, Copy, MessageCircle, PackageCheck, PackageX, Play, RotateCcw, Search, ShoppingBag, StickyNote, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { date, DELIVERY_LABEL, errorMessage, money, ORDER_STATUS, PAYMENT_METHODS, whatsappLink, type OrderStatus, type PaymentMethod } from "@/lib/utils";
import { ProductIcon } from "@/components/ProductIcon";
import { Badge, Button, EmptyState, Field, Input, Modal, PageLoader, Select, Skeleton, StatusBadge, Table, Textarea, Toggle } from "@/components/ui";
import { AdminTitle } from "./AdminLayout";

export default function AdminOrders() {
  useSeo({ title: "Orders · Admin", noindex: true });
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const orders = useQuery(api.adminOrders.list, {
    status,
    search: search || undefined,
    from: from ? new Date(from).getTime() : undefined,
    to: to ? new Date(to).getTime() + 86399999 : undefined,
  });

  return (
    <div>
      <AdminTitle title="Orders" subtitle="Search, filter and process customer orders." />
      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-[1fr_200px_160px_160px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order ID, customer name, email or phone" className="pl-10" aria-label="Search orders" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">All statuses</option>
          {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <option key={s} value={s}>{ORDER_STATUS[s].label}</option>)}
        </Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>
      <div className="card overflow-hidden">
        {orders === undefined ? <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11" />)}</div> : orders.length === 0 ? <EmptyState icon={ShoppingBag} title="No orders found" text="Try changing the filters." /> : (
          <Table head={["Order", "Date", "Customer", "Items", "Total", "Payment", "Status"]}>
            {orders.map((o) => (
              <tr key={o._id} className="hover:bg-bg/60">
                <td className="px-4 py-3"><Link to={`/admin/orders/${o._id}`} className="font-mono text-xs font-bold text-primary hover:underline">{o.orderNumber}</Link></td>
                <td className="px-4 py-3 text-xs text-muted">{date(o.createdAt, true)}</td>
                <td className="px-4 py-3"><p className="font-medium">{o.customer.fullName}</p><p className="text-xs text-muted">{o.customer.email}</p></td>
                <td className="max-w-[200px] truncate px-4 py-3 text-muted">{o.itemsLabel}</td>
                <td className="px-4 py-3 font-bold">{money(o.total, o.currency)}</td>
                <td className="px-4 py-3 text-muted">{PAYMENT_METHODS[o.paymentMethod as PaymentMethod].label}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

type Dialog = null | "reject" | "deliver" | "cancel" | "refund" | "failed" | "note";

export function AdminOrderDetail() {
  const { orderId } = useParams();
  const id = orderId as Id<"orders">;
  const order = useQuery(api.adminOrders.get, { orderId: id });
  const m = {
    confirm: useMutation(api.adminOrders.confirmPayment),
    reject: useMutation(api.adminOrders.rejectPayment),
    process: useMutation(api.adminOrders.startProcessing),
    deliver: useMutation(api.adminOrders.deliver),
    complete: useMutation(api.adminOrders.markCompleted),
    cancel: useMutation(api.adminOrders.cancel),
    refund: useMutation(api.adminOrders.refund),
    failed: useMutation(api.adminOrders.markDeliveryFailed),
    note: useMutation(api.adminOrders.addNote),
  };
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [channel, setChannel] = useState<"website" | "whatsapp" | "email" | "telegram">("website");
  const [useInventory, setUseInventory] = useState(false);
  const [restock, setRestock] = useState(false);
  const [busy, setBusy] = useState(false);
  useSeo({ title: order ? `${order.orderNumber} · Admin` : "Order · Admin", noindex: true });

  if (order === undefined) return <PageLoader />;
  if (order === null) return <div className="card"><EmptyState icon={PackageX} title="Order not found" /></div>;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setDialog(null);
      setText("");
      setInstructions("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const s = order.status as OrderStatus;
  const pendingPayment = order.payments.find((p) => p.status === "submitted");
  const allHaveInventory = order.items.every((i) => i.availableInventory >= i.quantity);
  const wa = whatsappLink(order.customer.phone, `Hello ${order.customer.fullName}, about your MEGATRON.SHOP order ${order.orderNumber}: `);

  return (
    <div className="space-y-5">
      <Link to="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Orders</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-mono text-2xl font-black">
            {order.orderNumber}
            <button onClick={() => { void navigator.clipboard.writeText(order.orderNumber); toast.success("Copied"); }} className="text-muted hover:text-primary" aria-label="Copy order number"><Copy className="size-4" /></button>
          </h1>
          <p className="text-sm text-muted">{date(order.createdAt, true)} · {PAYMENT_METHODS[order.paymentMethod as PaymentMethod].label}</p>
        </div>
        <StatusBadge status={s} />
      </div>

      {/* Workflow actions */}
      <div className="card flex flex-wrap gap-2 p-4">
        {s === "payment_review" && pendingPayment && (
          <>
            <Button variant="success" icon={ThumbsUp} loading={busy} onClick={() => run(() => m.confirm({ orderId: id }), "Payment confirmed — order is now Paid")}>Confirm payment</Button>
            <Button variant="danger" icon={ThumbsDown} onClick={() => setDialog("reject")}>Reject payment</Button>
          </>
        )}
        {(s === "paid" || s === "delivery_failed") && <Button icon={Play} loading={busy} onClick={() => run(() => m.process({ orderId: id }), "Order is processing")}>Start processing</Button>}
        {["paid", "processing", "delivery_failed"].includes(s) && <Button variant="success" icon={PackageCheck} onClick={() => { setUseInventory(allHaveInventory && order.items.some((i) => i.availableInventory > 0)); setDialog("deliver"); }}>Deliver order</Button>}
        {s === "delivered" && <Button variant="success" icon={CheckCircle2} loading={busy} onClick={() => run(() => m.complete({ orderId: id }), "Order completed")}>Mark completed</Button>}
        {["processing", "delivered"].includes(s) && <Button variant="outline" icon={TriangleAlert} onClick={() => setDialog("failed")}>Delivery failed</Button>}
        {["pending_payment", "payment_review", "payment_rejected"].includes(s) && <Button variant="outline" icon={Ban} onClick={() => setDialog("cancel")}>Cancel order</Button>}
        {["paid", "processing", "delivered", "completed", "delivery_failed"].includes(s) && <Button variant="outline" icon={RotateCcw} onClick={() => setDialog("refund")}>Refund</Button>}
        <Button variant="ghost" icon={StickyNote} onClick={() => setDialog("note")}>Add note</Button>
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-white hover:bg-[#1ebe5b]"><MessageCircle className="size-4" /> WhatsApp customer</a>}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-3 font-bold">Items</h2>
            <ul className="divide-y divide-line">
              {order.items.map((i) => (
                <li key={i._id} className="flex flex-wrap items-center gap-3 py-3">
                  <ProductIcon iconKey={i.iconKey} size={42} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{i.productName} <span className="font-normal text-muted">— {i.variantName} × {i.quantity}</span></p>
                    <p className="text-xs text-muted">{DELIVERY_LABEL[i.deliveryType]} · cost {money((i.unitPurchasePrice + i.unitAdditionalCosts) * i.quantity, i.currency)} · inventory available: {i.availableInventory}</p>
                  </div>
                  <p className="text-sm font-bold">{money(i.unitPrice * i.quantity, i.currency)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted">Subtotal</dt><dd className="font-semibold">{money(order.subtotal, order.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Discount {order.couponCode && `(${order.couponCode})`}</dt><dd className="font-semibold">{money(order.discount, order.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Total</dt><dd className="font-black">{money(order.total, order.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Est. profit</dt><dd className={order.profit >= 0 ? "font-bold text-success" : "font-bold text-danger"}>{money(order.profit, order.currency)}</dd></div>
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-bold">Payments</h2>
            {order.payments.length === 0 ? <p className="text-sm text-muted">The customer hasn't submitted a payment yet.</p> : (
              <ul className="space-y-3">
                {order.payments.map((p) => (
                  <li key={p._id} className="rounded-xl border border-line p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold">{p.reference}</span>
                      <Badge tone={p.status === "confirmed" ? "success" : p.status === "rejected" ? "danger" : "info"}>{p.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">{PAYMENT_METHODS[p.method as PaymentMethod].label} · {money(p.amount, p.currency)} · submitted {date(p.createdAt, true)}</p>
                    {p.reviewNote && <p className="mt-1 text-xs">Note: {p.reviewNote}</p>}
                    {p.proofUrl && <a href={p.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">Open payment proof ↗</a>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {order.deliveries.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 font-bold">Deliveries</h2>
              {order.deliveries.map((d) => (
                <div key={d._id} className="rounded-xl bg-bg p-4 text-sm">
                  <p className="mb-1 text-xs text-muted">{date(d.createdAt, true)} · {d.channel}</p>
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs">{d.content}</pre>
                  {d.instructions && <p className="mt-2 text-xs text-muted">{d.instructions}</p>}
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <section className="card p-5 text-sm">
            <h2 className="mb-3 font-bold">Customer</h2>
            <p className="font-semibold">{order.customer.fullName}</p>
            <p className="text-muted">{order.customer.email}</p>
            <p className="text-muted">{order.customer.phone}</p>
            {order.customer.telegram && <p className="text-muted">Telegram: {order.customer.telegram}</p>}
            <p className="text-muted">{order.customer.country}</p>
            {order.notes && <p className="mt-3 rounded-xl bg-warning/10 p-3 text-xs"><b>Customer notes:</b> {order.notes}</p>}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-bold">Audit log</h2>
            <ol className="space-y-3 border-l-2 border-line pl-4">
              {order.logs.map((l) => {
                const d = l.details ? (JSON.parse(l.details) as Record<string, string>) : {};
                return (
                  <li key={l._id} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-primary ring-4 ring-white" />
                    <p className="font-semibold text-ink">
                      {l.action === "order.status" ? `${ORDER_STATUS[d.from as OrderStatus]?.label ?? d.from} → ${ORDER_STATUS[d.to as OrderStatus]?.label ?? d.to}` : l.action === "order.created" ? "Order created" : l.action === "order.note" ? "Note" : l.action}
                    </p>
                    {(d.note || d.reason || d.reference) && <p className="text-muted">{d.note || d.reason || `Ref: ${d.reference}`}</p>}
                    <p className="text-muted">{l.actorName} · {date(l.createdAt, true)}</p>
                  </li>
                );
              })}
            </ol>
          </section>
        </aside>
      </div>

      <Modal open={dialog === "reject"} onClose={() => setDialog(null)} title="Reject payment" footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => run(() => m.reject({ orderId: id, note: text }), "Payment rejected")}>Reject payment</Button></>}>
        <p className="mb-3 text-sm text-muted">The customer will see this reason and can resubmit a payment. Reserved stock is released until they do.</p>
        <Field label="Reason (shown to customer)"><Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. No transfer found with this reference" /></Field>
      </Modal>

      <Modal open={dialog === "deliver"} onClose={() => setDialog(null)} title="Deliver order" wide footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button variant="success" loading={busy} onClick={() => run(() => m.deliver({ orderId: id, content: text || undefined, instructions: instructions || undefined, channel, useInventory }), "Order delivered")}>Mark as delivered</Button></>}>
        <div className="space-y-4">
          <Toggle checked={useInventory} onChange={setUseInventory} disabled={!allHaveInventory} label={allHaveInventory ? "Assign keys / links automatically from inventory" : "Not enough inventory items to auto-assign"} />
          <Field label="Delivery content" hint="Keys, links, credentials or access details. Visible only to this customer and staff.">
            <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" />
          </Field>
          <Field label="Instructions (optional)"><Textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="How to activate, what not to change…" /></Field>
          <Field label="Delivered via">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}>
              <option value="website">Website (order page)</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="telegram">Telegram</option>
            </Select>
          </Field>
        </div>
      </Modal>

      <Modal open={dialog === "cancel"} onClose={() => setDialog(null)} title="Cancel order" footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Back</Button><Button variant="danger" loading={busy} onClick={() => run(() => m.cancel({ orderId: id, reason: text }), "Order cancelled")}>Cancel order</Button></>}>
        <Field label="Reason (shown to customer)"><Textarea value={text} onChange={(e) => setText(e.target.value)} /></Field>
      </Modal>

      <Modal open={dialog === "refund"} onClose={() => setDialog(null)} title="Issue refund" footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Back</Button><Button variant="danger" loading={busy} onClick={() => run(() => m.refund({ orderId: id, reason: text, restock }), "Refund recorded")}>Record refund</Button></>}>
        <p className="mb-3 text-sm text-muted">Records a refund of <b>{money(order.total, order.currency)}</b> in the ledger. Send the money back to the customer outside the platform.</p>
        <Field label="Refund reason (required)"><Textarea value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div className="mt-4"><Toggle checked={restock} onChange={setRestock} label="Return items to stock (only if the product was not used)" /></div>
      </Modal>

      <Modal open={dialog === "failed"} onClose={() => setDialog(null)} title="Mark delivery failed" footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Back</Button><Button variant="danger" loading={busy} onClick={() => run(() => m.failed({ orderId: id, reason: text }), "Marked as delivery failed")}>Confirm</Button></>}>
        <Field label="What went wrong?"><Textarea value={text} onChange={(e) => setText(e.target.value)} /></Field>
      </Modal>

      <Modal open={dialog === "note"} onClose={() => setDialog(null)} title="Internal note" footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button loading={busy} onClick={() => run(() => m.note({ orderId: id, note: text }), "Note added")}>Add note</Button></>}>
        <Field label="Note (staff only)"><Textarea value={text} onChange={(e) => setText(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}

export function AdminPayments() {
  useSeo({ title: "Payments · Admin", noindex: true });
  const [status, setStatus] = useState<"all" | "submitted" | "confirmed" | "rejected">("submitted");
  const payments = useQuery(api.admin.payments, { status });
  return (
    <div>
      <AdminTitle title="Payments" subtitle="Payments are verified manually. Check each reference in your CCP / BaridiMob / Binance account before confirming." />
      <div className="mb-4 flex">
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-56" aria-label="Status">
          <option value="submitted">Waiting for review</option>
          <option value="confirmed">Confirmed</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </Select>
      </div>
      <div className="card overflow-hidden">
        {payments === undefined ? <div className="p-5"><Skeleton className="h-24" /></div> : payments.length === 0 ? <EmptyState icon={ShoppingBag} title="Nothing here" text="No payments match this filter." /> : (
          <Table head={["Submitted", "Order", "Customer", "Method", "Reference", "Amount", "Proof", "Status", ""]}>
            {payments.map((p) => (
              <tr key={p._id} className="hover:bg-bg/60">
                <td className="px-4 py-3 text-xs text-muted">{date(p.createdAt, true)}</td>
                <td className="px-4 py-3 font-mono text-xs font-bold">{p.orderNumber}</td>
                <td className="px-4 py-3">{p.customerName}</td>
                <td className="px-4 py-3">{PAYMENT_METHODS[p.method as PaymentMethod].label}</td>
                <td className="px-4 py-3 font-mono text-xs">{p.reference}</td>
                <td className="px-4 py-3 font-bold">{money(p.amount, p.currency)}</td>
                <td className="px-4 py-3">{p.proofUrl ? <a href={p.proofUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary hover:underline">View ↗</a> : <span className="text-xs text-muted">—</span>}</td>
                <td className="px-4 py-3"><Badge tone={p.status === "confirmed" ? "success" : p.status === "rejected" ? "danger" : "info"}>{p.status}</Badge></td>
                <td className="px-4 py-3 text-right"><Link to={`/admin/orders/${p.orderId}`} className="text-xs font-semibold text-primary hover:underline">Review →</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}
