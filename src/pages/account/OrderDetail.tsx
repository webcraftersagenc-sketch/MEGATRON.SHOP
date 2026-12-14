import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Copy, FileUp, LifeBuoy, MessageCircle, PackageCheck, PackageX, PartyPopper, Receipt, X } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { cn, date, DELIVERY_LABEL, errorMessage, money, ORDER_STATUS, PAYMENT_METHODS, uploadFile, whatsappLink, WORKFLOW, type OrderStatus, type PaymentMethod } from "@/lib/utils";
import { ProductIcon } from "@/components/ProductIcon";
import { Alert, Badge, Button, ButtonLink, EmptyState, Field, Input, PageLoader, StatusBadge } from "@/components/ui";

function Timeline({ status }: { status: OrderStatus }) {
  const off = ["payment_rejected", "cancelled", "refunded", "delivery_failed"].includes(status);
  const idx = WORKFLOW.indexOf(status);
  return (
    <ol className="flex items-start overflow-x-auto pb-2 no-scrollbar">
      {WORKFLOW.map((s, i) => {
        const done = !off && i <= idx;
        return (
          <li key={s} className="flex min-w-[96px] flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1", i === 0 ? "opacity-0" : done ? "bg-primary" : "bg-line")} />
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold", done ? "bg-primary text-white" : "bg-line text-muted", i === idx && !off && "ring-4 ring-primary/20")}>
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn("h-0.5 flex-1", i === WORKFLOW.length - 1 ? "opacity-0" : !off && i < idx ? "bg-primary" : "bg-line")} />
            </div>
            <span className={cn("mt-2 text-[11px] font-semibold", done ? "text-ink" : "text-muted")}>{ORDER_STATUS[s].label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function CopyText({ text }: { text: string }) {
  return (
    <button
      onClick={() => {
        void navigator.clipboard.writeText(text);
        toast.success("Copied");
      }}
      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-primary ring-1 ring-line hover:bg-primary-50"
    >
      <Copy className="size-3.5" /> Copy
    </button>
  );
}

function PaymentForm({ orderId, rejected }: { orderId: Id<"orders">; rejected: boolean }) {
  const submit = useMutation(api.orders.submitPayment);
  const getUploadUrl = useMutation(api.orders.generateUploadUrl);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reference.trim()) return toast.error("Enter your transaction reference");
    if (file && (file.size > 5 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type)))
      return toast.error("Proof must be a PNG, JPG, WEBP or PDF under 5 MB");
    setBusy(true);
    try {
      let proofStorageId: Id<"_storage"> | undefined;
      if (file) proofStorageId = (await uploadFile(await getUploadUrl(), file)) as Id<"_storage">;
      await submit({ orderId, reference: reference.trim(), proofStorageId });
      toast.success("Payment submitted! We'll verify it shortly.");
      setReference("");
      setFile(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {rejected && <Alert tone="danger" icon={AlertTriangle} title="Your previous payment could not be verified">Check the note below, then submit a correct transaction reference.</Alert>}
      <Field label="Transaction reference" hint="The transaction / receipt number from CCP, BaridiMob or Binance" htmlFor="ref">
        <Input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 0123456789" required />
      </Field>
      <Field label="Payment proof (optional)" hint="Screenshot or receipt — PNG, JPG, WEBP or PDF, max 5 MB. Only you and our staff can see it.">
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-line bg-bg/60 px-4 py-3.5 text-sm transition hover:border-primary/40">
          <FileUp className="size-5 text-primary" />
          <span className="min-w-0 flex-1 truncate">{file ? file.name : "Choose a file…"}</span>
          {file && (
            <button type="button" onClick={(e) => { e.preventDefault(); setFile(null); }} className="rounded-full p-1 text-muted hover:bg-white" aria-label="Remove file">
              <X className="size-4" />
            </button>
          )}
          <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
      </Field>
      <Button type="submit" loading={busy} icon={Receipt} className="w-full sm:w-auto">Submit payment</Button>
    </form>
  );
}

export default function OrderDetail() {
  const { orderId } = useParams();
  const [params] = useSearchParams();
  const order = useQuery(api.orders.mineDetail, { orderId: orderId as Id<"orders"> });
  const settings = useQuery(api.catalog.publicSettings);
  const cancel = useMutation(api.orders.cancelMine);
  const confirm = useMutation(api.orders.confirmReceived);
  const [busy, setBusy] = useState<string | null>(null);
  useSeo({ title: order ? `Order ${order.orderNumber}` : "Order", noindex: true });

  if (order === undefined) return <PageLoader />;
  if (order === null)
    return <div className="card"><EmptyState icon={PackageX} title="Order not found" text="This order doesn't exist or doesn't belong to your account." action={<ButtonLink to="/account/orders">My orders</ButtonLink>} /></div>;

  const s = settings?.settings ?? {};
  const method = order.paymentMethod as PaymentMethod;
  const needsPayment = order.status === "pending_payment" || order.status === "payment_rejected";
  const wa = whatsappLink(s.whatsapp_number, `Hello! About my order ${order.orderNumber} (${money(order.total, order.currency)}).`);
  const lastRejected = [...order.payments].reverse().find((p) => p.status === "rejected");

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> My orders</Link>

      {params.get("new") && needsPayment && (
        <Alert tone="success" icon={PartyPopper} title="Order placed successfully!">Complete your payment using the instructions below, then submit your transaction reference.</Alert>
      )}

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Order</p>
            <h1 className="mt-0.5 flex items-center gap-2 font-mono text-xl font-bold">{order.orderNumber} <CopyText text={order.orderNumber} /></h1>
            <p className="mt-1 text-sm text-muted">Placed {date(order.createdAt, true)}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <div className="mt-6"><Timeline status={order.status} /></div>
        {order.status === "payment_review" && <p className="mt-3 text-sm text-muted">We received your payment reference and are verifying it. You'll be notified once it's confirmed.</p>}
        {order.cancelReason && <p className="mt-3 text-sm text-muted">Cancelled: {order.cancelReason}</p>}
        {order.refundReason && <p className="mt-3 text-sm text-muted">Refunded: {order.refundReason}</p>}
      </div>

      {needsPayment && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-bold">
              Pay with {PAYMENT_METHODS[method].label}
              <Badge tone="primary">{money(order.total, order.currency)}</Badge>
            </h2>
            <div className="mt-4 rounded-2xl bg-bg p-4">
              <p className="whitespace-pre-line text-sm leading-relaxed">{s[`payment_${method}_instructions`] || "Payment instructions are not configured yet. Please contact support."}</p>
            </div>
            <ul className="mt-4 space-y-1.5 text-sm text-muted">
              <li>• Send exactly <b className="text-ink">{money(order.total, order.currency)}</b>.</li>
              <li>• Use <b className="font-mono text-ink">{order.orderNumber}</b> as the payment note/reference when possible.</li>
              <li>• Keep your receipt — you'll need the transaction number.</li>
            </ul>
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-bold">Submit your payment</h2>
            {lastRejected?.reviewNote && order.status === "payment_rejected" && <p className="mb-3 rounded-xl bg-danger/5 p-3 text-sm text-[#b42318]">Note from our team: {lastRejected.reviewNote}</p>}
            <PaymentForm orderId={order._id} rejected={order.status === "payment_rejected"} />
          </section>
        </div>
      )}

      {order.deliveries.length > 0 && (
        <section className="card border-success/30 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-bold"><PackageCheck className="size-5 text-success" /> Your delivery</h2>
          <div className="mt-4 space-y-3">
            {order.deliveries.map((d) => (
              <div key={d._id} className="rounded-2xl bg-success/5 p-4 ring-1 ring-success/20">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted">{date(d.createdAt, true)} · via {d.channel}</span>
                  <CopyText text={d.content} />
                </div>
                <pre className="whitespace-pre-wrap break-words font-mono text-sm">{d.content}</pre>
                {d.instructions && <p className="mt-3 whitespace-pre-line border-t border-success/20 pt-3 text-sm text-muted">{d.instructions}</p>}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Keep these details private. Never share them publicly.</p>
          {order.status === "delivered" && (
            <Button className="mt-4" variant="success" icon={CheckCircle2} loading={busy === "confirm"} onClick={() => run("confirm", () => confirm({ orderId: order._id }), "Thanks! Order marked as completed.")}>
              I received my order
            </Button>
          )}
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-6">
          <h2 className="font-bold">Items</h2>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((i) => (
              <li key={i._id} className="flex items-center gap-3 py-3">
                <ProductIcon iconKey={i.iconKey} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{i.productName}</p>
                  <p className="text-xs text-muted">{i.variantName} × {i.quantity} · {DELIVERY_LABEL[i.deliveryType]}</p>
                </div>
                <p className="text-sm font-bold">{money(i.unitPrice * i.quantity, i.currency)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(order.subtotal, order.currency)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount {order.couponCode && `(${order.couponCode})`}</dt><dd className="text-success">−{money(order.discount, order.currency)}</dd></div>}
            <div className="flex justify-between text-base font-black"><dt>Total</dt><dd>{money(order.total, order.currency)}</dd></div>
          </dl>
          {order.deliveryInstructions.some((d) => d.text) && (
            <div className="mt-5 rounded-2xl bg-bg p-4 text-sm">
              <p className="font-semibold">How delivery works</p>
              {order.deliveryInstructions.map((d) => <p key={d.name} className="mt-1.5 text-muted"><b className="text-ink">{d.name}:</b> {d.text}</p>)}
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="text-sm font-bold">Payments</h2>
            {order.payments.length === 0 ? <p className="mt-2 text-sm text-muted">No payment submitted yet.</p> : (
              <ul className="mt-3 space-y-3">
                {order.payments.map((p) => (
                  <li key={p._id} className="rounded-xl bg-bg p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs">{p.reference}</span>
                      <Badge tone={p.status === "confirmed" ? "success" : p.status === "rejected" ? "danger" : "info"}>{p.status === "submitted" ? "Under review" : p.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">{date(p.createdAt, true)}</p>
                    {p.proofUrl && <a href={p.proofUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-primary hover:underline">View proof</a>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card space-y-2 p-5">
            <h2 className="mb-1 text-sm font-bold">Need help?</h2>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-sm font-semibold text-white hover:bg-[#1ebe5b]"><MessageCircle className="size-4" /> WhatsApp us</a>}
            <ButtonLink to={`/account/support/new?order=${order._id}`} variant="outline" size="sm" icon={LifeBuoy} className="w-full">Open a ticket</ButtonLink>
            {needsPayment && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-danger hover:bg-danger/5"
                loading={busy === "cancel"}
                onClick={() => window.confirm("Cancel this order?") && run("cancel", () => cancel({ orderId: order._id }), "Order cancelled")}
              >
                Cancel order
              </Button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
