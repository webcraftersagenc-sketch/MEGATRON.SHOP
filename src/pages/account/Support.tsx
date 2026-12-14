import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, FileUp, LifeBuoy, MessageSquare, Plus, Send } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { cn, date, errorMessage, TICKET_STATUS, timeAgo, uploadFile } from "@/lib/utils";
import { Badge, Button, ButtonLink, EmptyState, Field, Input, PageLoader, Select, Skeleton, Textarea } from "@/components/ui";

const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain"];

export function TicketStatus({ status }: { status: string }) {
  const m = TICKET_STATUS[status as keyof typeof TICKET_STATUS] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={m.tone} dot>{m.label}</Badge>;
}

export function Thread({ messages, staffView }: { messages: { _id: string; body: string; fromStaff: boolean; createdAt: number; attachmentUrl: string | null }[]; staffView?: boolean }) {
  return (
    <ul className="space-y-4">
      {messages.map((m) => {
        const mine = staffView ? m.fromStaff : !m.fromStaff;
        return (
          <li key={m._id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] rounded-2xl px-4 py-3 text-sm", mine ? "rounded-br-md bg-primary text-white" : "rounded-bl-md bg-bg ring-1 ring-line")}>
              <p className={cn("mb-1 text-[11px] font-semibold", mine ? "text-white/70" : "text-muted")}>{m.fromStaff ? "MEGATRON Support" : staffView ? "Customer" : "You"} · {timeAgo(m.createdAt)}</p>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              {m.attachmentUrl && <a href={m.attachmentUrl} target="_blank" rel="noreferrer" className={cn("mt-2 inline-block text-xs font-semibold underline", mine ? "text-white" : "text-primary")}>View attachment</a>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Tickets() {
  useSeo({ title: "Support", noindex: true });
  const tickets = useQuery(api.support.mine);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Support</h1>
        <ButtonLink to="/account/support/new" icon={Plus}>New ticket</ButtonLink>
      </div>
      <div className="card overflow-hidden">
        {tickets === undefined ? <div className="space-y-3 p-5">{[0, 1].map((i) => <Skeleton key={i} className="h-14" />)}</div> : tickets.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="No tickets yet" text="Have a question or a problem with an order? Open a ticket and our team will reply here." action={<ButtonLink to="/account/support/new">Open a ticket</ButtonLink>} />
        ) : (
          <ul className="divide-y divide-line">
            {tickets.map((t) => (
              <li key={t._id}>
                <Link to={`/account/support/${t._id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-bg/60">
                  <MessageSquare className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{t.subject}</p>
                    <p className="text-xs text-muted">{t.ticketNumber} · {t.category} · updated {timeAgo(t.updatedAt)}</p>
                  </div>
                  <TicketStatus status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function NewTicket() {
  useSeo({ title: "New ticket", noindex: true });
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const categories = useQuery(api.support.categories) ?? [];
  const orders = useQuery(api.orders.mine, { filter: "all" }) ?? [];
  const create = useMutation(api.support.create);
  const getUploadUrl = useMutation(api.orders.generateUploadUrl);
  const [v, setV] = useState({ subject: "", category: "Order issue", body: "", orderId: params.get("order") ?? "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (file && (file.size > 5 * 1024 * 1024 || !ALLOWED.includes(file.type))) return toast.error("Attachment must be PNG, JPG, WEBP, PDF or TXT under 5 MB");
    setBusy(true);
    try {
      const attachmentId = file ? ((await uploadFile(await getUploadUrl(), file)) as Id<"_storage">) : undefined;
      const id = await create({ subject: v.subject, category: v.category, body: v.body, orderId: (v.orderId || undefined) as Id<"orders"> | undefined, attachmentId });
      toast.success("Ticket created. We'll reply soon.");
      navigate(`/account/support/${id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/account/support" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Support</Link>
      <form onSubmit={submit} className="card space-y-4 p-6">
        <h1 className="text-xl font-black">Open a support ticket</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="cat">
            <Select id="cat" value={v.category} onChange={(e) => setV((s) => ({ ...s, category: e.target.value }))}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Related order (optional)" htmlFor="ord">
            <Select id="ord" value={v.orderId} onChange={(e) => setV((s) => ({ ...s, orderId: e.target.value }))}>
              <option value="">None</option>
              {orders.map((o) => <option key={o._id} value={o._id}>{o.orderNumber} — {o.items.map((i) => i.productName).join(", ")}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Subject" htmlFor="sub"><Input id="sub" value={v.subject} onChange={(e) => setV((s) => ({ ...s, subject: e.target.value }))} required maxLength={140} /></Field>
        <Field label="Describe the problem" htmlFor="body"><Textarea id="body" rows={6} value={v.body} onChange={(e) => setV((s) => ({ ...s, body: e.target.value }))} required maxLength={4000} /></Field>
        <Field label="Evidence (optional)" hint="PNG, JPG, WEBP, PDF or TXT · max 5 MB">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-line bg-bg/60 px-4 py-3 text-sm hover:border-primary/40">
            <FileUp className="size-5 text-primary" /> <span className="truncate">{file ? file.name : "Attach a file…"}</span>
            <input type="file" className="sr-only" accept={ALLOWED.join(",")} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        <Button type="submit" loading={busy} icon={Send}>Submit ticket</Button>
      </form>
    </div>
  );
}

export function TicketDetail() {
  const { ticketId } = useParams();
  const ticket = useQuery(api.support.mineDetail, { ticketId: ticketId as Id<"supportTickets"> });
  const reply = useMutation(api.support.reply);
  const close = useMutation(api.support.closeMine);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  useSeo({ title: ticket ? ticket.subject : "Ticket", noindex: true });
  if (ticket === undefined) return <PageLoader />;
  if (ticket === null) return <div className="card"><EmptyState icon={LifeBuoy} title="Ticket not found" /></div>;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reply({ ticketId: ticket._id, body });
      setBody("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/account/support" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Support</Link>
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-black">{ticket.subject}</h1>
            <p className="mt-1 text-xs text-muted">{ticket.ticketNumber} · {ticket.category} · opened {date(ticket.createdAt, true)}</p>
          </div>
          <div className="flex items-center gap-2">
            <TicketStatus status={ticket.status} />
            {ticket.status !== "closed" && <Button size="sm" variant="outline" onClick={() => void close({ ticketId: ticket._id }).then(() => toast.success("Ticket closed"))}>Close ticket</Button>}
          </div>
        </div>
        <div className="mt-6"><Thread messages={ticket.messages} /></div>
        {ticket.status !== "closed" ? (
          <form onSubmit={send} className="mt-6 flex flex-col gap-2 border-t border-line pt-5 sm:flex-row">
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" rows={2} className="min-h-12 flex-1" required aria-label="Reply" />
            <Button type="submit" loading={busy} icon={Send} className="sm:self-end">Send</Button>
          </form>
        ) : (
          <p className="mt-6 border-t border-line pt-5 text-sm text-muted">This ticket is closed. Open a new ticket if you need more help.</p>
        )}
      </div>
    </div>
  );
}
