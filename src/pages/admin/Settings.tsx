import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, LifeBuoy, Save, Send, ShieldCheck, UserPlus } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { date, errorMessage, TICKET_STATUS, timeAgo } from "@/lib/utils";
import { Badge, Button, EmptyState, Field, Input, PageLoader, Select, Skeleton, Table, Textarea, Toggle } from "@/components/ui";
import { TicketStatus, Thread } from "../account/Support";
import { AdminTitle } from "./AdminLayout";

/* ======================= Settings ======================= */

export function AdminSettings() {
  useSeo({ title: "Settings · Admin", noindex: true });
  const settings = useQuery(api.admin.settings);
  const rates = useQuery(api.finance.rates);
  const newsletter = useQuery(api.admin.newsletter);
  const save = useMutation(api.admin.saveSettings);
  const setRate = useMutation(api.finance.setRate);
  const [v, setV] = useState<Record<string, string>>({});
  const [r, setR] = useState({ USD: "", EUR: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (settings) setV(settings); }, [settings]);
  useEffect(() => { if (rates) setR({ USD: String(rates.find((x) => x.currency === "USD")?.rateToDZD ?? ""), EUR: String(rates.find((x) => x.currency === "EUR")?.rateToDZD ?? "") }); }, [rates]);
  if (!settings) return <PageLoader />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await save({ values: v });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const t = (k: string) => ({ value: v[k] ?? "", onChange: (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value })) });
  const methods = [
    { k: "ccp", label: "CCP", placeholder: "Account holder: ...\nCCP number: ...\nKey (clé): ..." },
    { k: "baridimob", label: "BaridiMob", placeholder: "Account holder: ...\nRIP: 00799999..." },
    { k: "binance", label: "Binance Pay", placeholder: "Binance Pay ID: ...\nAccepted coin: USDT\nRate used: 1 USDT = ... DZD" },
  ];

  return (
    <div className="space-y-6">
      <AdminTitle title="Settings" />
      <form onSubmit={submit} className="space-y-6">
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="font-bold sm:col-span-2">Store</h2>
          <Field label="Store name"><Input {...t("store_name")} /></Field>
          <Field label="Support email"><Input type="email" {...t("support_email")} /></Field>
          <Field label="WhatsApp number" hint="International format, e.g. +213555123456"><Input {...t("whatsapp_number")} /></Field>
          <Field label="Telegram handle"><Input {...t("telegram_handle")} placeholder="@megatronshop" /></Field>
          <Field label="Announcement bar (optional)" className="sm:col-span-2"><Input {...t("announcement")} placeholder="e.g. Ramadan deals: −15% with code RAMADAN" /></Field>
          <div className="sm:col-span-2"><Toggle checked={v.demo_mode === "true"} onChange={(x) => setV((s) => ({ ...s, demo_mode: x ? "true" : "false" }))} label="Demo mode banner (turn off once your products and payment details are real)" /></div>
        </section>
        <section className="card space-y-5 p-5">
          <div>
            <h2 className="font-bold">Payment methods</h2>
            <p className="mt-1 text-sm text-muted">Shown to customers at checkout and on the order page. Payments are verified manually.</p>
          </div>
          {methods.map((m) => (
            <div key={m.k} className="rounded-2xl border border-line p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-semibold">{m.label}</p>
                <Toggle checked={v[`payment_${m.k}_enabled`] !== "false"} onChange={(x) => setV((s) => ({ ...s, [`payment_${m.k}_enabled`]: x ? "true" : "false" }))} label="Enabled" />
              </div>
              <Textarea rows={4} {...t(`payment_${m.k}_instructions`)} placeholder={m.placeholder} aria-label={`${m.label} instructions`} />
            </div>
          ))}
        </section>
        <Button type="submit" size="lg" icon={Save} loading={busy}>Save settings</Button>
      </form>

      <section className="card p-5">
        <h2 className="font-bold">Exchange rates (manual)</h2>
        <p className="mt-1 text-sm text-muted">Stored with each transaction for reference. Reports never convert or mix currencies.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(["USD", "EUR"] as const).map((c) => (
            <div key={c} className="flex items-end gap-2">
              <Field label={`1 ${c} = ? DZD`} className="flex-1"><Input type="number" value={r[c]} onChange={(e) => setR((s) => ({ ...s, [c]: e.target.value }))} /></Field>
              <Button variant="secondary" onClick={() => void setRate({ currency: c, rateToDZD: Number(r[c]) }).then(() => toast.success(`${c} rate saved`)).catch((e) => toast.error(errorMessage(e)))}>Save</Button>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Newsletter subscribers ({newsletter?.length ?? 0})</h2>
        {newsletter && newsletter.length > 0 ? (
          <>
            <textarea readOnly className="input mt-3 h-28 font-mono text-xs" value={newsletter.map((n) => n.email).join("\n")} aria-label="Subscriber emails" />
            <p className="mt-1 text-xs text-muted">Copy these into your email tool.</p>
          </>
        ) : <p className="mt-2 text-sm text-muted">No subscribers yet.</p>}
      </section>
    </div>
  );
}

/* ======================= Staff & permissions ======================= */

export function AdminStaff() {
  useSeo({ title: "Staff · Admin", noindex: true });
  const staff = useQuery(api.admin.staff);
  const logs = useQuery(api.admin.auditLogs, {});
  const setRole = useMutation(api.admin.setRole);
  const [email, setEmail] = useState("");
  const [role, setRoleV] = useState<"staff" | "admin">("staff");
  const change = async (em: string, r: "customer" | "staff" | "admin") => {
    try {
      await setRole({ email: em, role: r });
      toast.success("Role updated");
      setEmail("");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <div className="space-y-6">
      <AdminTitle title="Staff & Permissions" subtitle="Roles are stored on the server and checked on every request." />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 text-sm">
          <p className="flex items-center gap-2 font-bold"><ShieldCheck className="size-4 text-primary" /> Admin</p>
          <p className="mt-1 text-muted">Everything: products, pricing & costs, suppliers, finance, coupons, settings, staff.</p>
        </div>
        <div className="card p-5 text-sm">
          <p className="flex items-center gap-2 font-bold"><ShieldCheck className="size-4 text-muted" /> Staff</p>
          <p className="mt-1 text-muted">Orders, payment verification, delivery, inventory view, customers and support tickets. No access to costs or settings.</p>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void change(email, role); }} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <Field label="Registered user's email" className="flex-1"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="Role"><Select value={role} onChange={(e) => setRoleV(e.target.value as typeof role)} className="sm:w-36"><option value="staff">Staff</option><option value="admin">Admin</option></Select></Field>
        <Button type="submit" icon={UserPlus}>Grant role</Button>
      </form>
      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-5 py-4 font-bold">Team</h2>
        {staff === undefined ? <div className="p-5"><Skeleton className="h-20" /></div> : (
          <Table head={["Member", "Role", "Since", ""]}>
            {staff.map((s) => (
              <tr key={s._id}>
                <td className="px-4 py-3"><p className="font-semibold">{s.fullName || "—"}</p><p className="text-xs text-muted">{s.email}</p></td>
                <td className="px-4 py-3"><Badge tone={s.role === "admin" ? "primary" : "info"}>{s.role}</Badge></td>
                <td className="px-4 py-3 text-xs text-muted">{date(s.createdAt)}</td>
                <td className="px-4 py-3 text-right"><Button size="sm" variant="ghost" className="text-danger" onClick={() => window.confirm(`Remove ${s.role} role from ${s.email}?`) && void change(s.email, "customer")}>Revoke</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </section>
      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-5 py-4 font-bold">Audit log (latest 300)</h2>
        {logs === undefined ? <div className="p-5"><Skeleton className="h-40" /></div> : (
          <div className="max-h-[480px] overflow-y-auto">
            <Table head={["When", "Who", "Action", "Entity", "Details"]}>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted">{timeAgo(l.createdAt)}</td>
                  <td className="px-4 py-2.5 text-xs">{l.actor}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-muted">{l.entity}</td>
                  <td className="max-w-[320px] truncate px-4 py-2.5 font-mono text-[11px] text-muted" title={l.details}>{l.details}</td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ======================= Support tickets ======================= */

export function AdminTickets() {
  useSeo({ title: "Tickets · Admin", noindex: true });
  const [status, setStatus] = useState<"all" | keyof typeof TICKET_STATUS>("all");
  const tickets = useQuery(api.support.adminList, { status: status as "all" });
  return (
    <div>
      <AdminTitle title="Support Tickets" />
      <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="mb-4 w-56" aria-label="Status">
        <option value="all">All tickets</option>
        {Object.entries(TICKET_STATUS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
      </Select>
      <div className="card overflow-hidden">
        {tickets === undefined ? <div className="p-5"><Skeleton className="h-32" /></div> : tickets.length === 0 ? <EmptyState icon={LifeBuoy} title="No tickets" /> : (
          <Table head={["Ticket", "Customer", "Category", "Assignee", "Updated", "Status"]}>
            {tickets.map((t) => (
              <tr key={t._id} className="hover:bg-bg/60">
                <td className="px-4 py-3"><Link to={`/admin/tickets/${t._id}`} className="font-semibold hover:text-primary">{t.subject}</Link><p className="font-mono text-[11px] text-muted">{t.ticketNumber}</p></td>
                <td className="px-4 py-3 text-xs">{t.customerName || t.customerEmail}</td>
                <td className="px-4 py-3 text-xs text-muted">{t.category}</td>
                <td className="px-4 py-3 text-xs">{t.assignee ?? "—"}</td>
                <td className="px-4 py-3 text-xs text-muted">{timeAgo(t.updatedAt)}</td>
                <td className="px-4 py-3"><TicketStatus status={t.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

export function AdminTicketDetail() {
  const { ticketId } = useParams();
  const t = useQuery(api.support.adminDetail, { ticketId: ticketId as Id<"supportTickets"> });
  const reply = useMutation(api.support.adminReply);
  const update = useMutation(api.support.adminUpdate);
  const [body, setBody] = useState("");
  const [after, setAfter] = useState<keyof typeof TICKET_STATUS>("waiting_customer");
  useSeo({ title: "Ticket · Admin", noindex: true });
  if (t === undefined) return <PageLoader />;
  if (t === null) return <div className="card"><EmptyState icon={LifeBuoy} title="Ticket not found" /></div>;
  return (
    <div className="space-y-5">
      <Link to="/admin/tickets" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Tickets</Link>
      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <div className="card p-5">
          <h1 className="text-xl font-black">{t.subject}</h1>
          <p className="mt-1 text-xs text-muted">{t.ticketNumber} · {t.category} · {date(t.createdAt, true)}</p>
          <div className="mt-6"><Thread messages={t.messages} staffView /></div>
          <form onSubmit={async (e) => { e.preventDefault(); try { await reply({ ticketId: t._id, body, status: after }); setBody(""); toast.success("Reply sent"); } catch (err) { toast.error(errorMessage(err)); } }} className="mt-6 space-y-3 border-t border-line pt-5">
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply to the customer…" required aria-label="Reply" />
            <div className="flex flex-wrap items-center gap-3">
              <Select value={after} onChange={(e) => setAfter(e.target.value as typeof after)} className="w-60" aria-label="Status after reply">
                {Object.entries(TICKET_STATUS).map(([k, m]) => <option key={k} value={k}>Then set: {m.label}</option>)}
              </Select>
              <Button type="submit" icon={Send}>Send reply</Button>
            </div>
          </form>
        </div>
        <aside className="card h-fit space-y-4 p-5 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Customer</p>
            <p className="mt-1 font-semibold">{t.customer?.fullName || "—"}</p>
            <p className="text-muted">{t.customer?.email}</p>
            {t.customer?.phone && <p className="text-muted">{t.customer.phone}</p>}
          </div>
          {t.orderId && <Link to={`/admin/orders/${t.orderId}`} className="block font-semibold text-primary hover:underline">Order {t.orderNumber} →</Link>}
          <Field label="Status">
            <Select value={t.status} onChange={(e) => void update({ ticketId: t._id, status: e.target.value as keyof typeof TICKET_STATUS }).then(() => toast.success("Status updated"))}>
              {Object.entries(TICKET_STATUS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
            </Select>
          </Field>
          <Field label="Assigned to">
            <Select value={t.assignedTo ?? ""} onChange={(e) => e.target.value && void update({ ticketId: t._id, assignedTo: e.target.value as Id<"users"> }).then(() => toast.success("Assigned"))}>
              <option value="">Unassigned</option>
              {t.staff.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
            </Select>
          </Field>
        </aside>
      </div>
    </div>
  );
}
