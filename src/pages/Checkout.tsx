import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { z } from "zod";
import { AlertTriangle, Check, Lock, ShieldCheck } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { useCart } from "@/lib/cart";
import { useCartSummary } from "@/lib/useCartSummary";
import { cn, errorMessage, money, PAYMENT_METHODS, type PaymentMethod } from "@/lib/utils";
import { ProductIcon } from "@/components/ProductIcon";
import { Alert, Button, Field, Input, PageLoader, Select, Textarea } from "@/components/ui";
import { CouponBox } from "./Cart";

const schema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,}$/, "Enter a valid phone number (WhatsApp)"),
  telegram: z.string().trim().max(60).optional(),
  country: z.string().trim().min(2, "Select your country"),
  notes: z.string().max(1000).optional(),
});
type FormValues = z.infer<typeof schema>;

const COUNTRIES = ["Algeria", "Morocco", "Tunisia", "Libya", "Egypt", "France", "Saudi Arabia", "United Arab Emirates", "Other"];

export default function Checkout() {
  useSeo({ title: "Checkout", noindex: true });
  const navigate = useNavigate();
  const me = useQuery(api.account.me);
  const settings = useQuery(api.catalog.publicSettings);
  const createOrder = useMutation(api.orders.create);
  const { lines, coupon, clear } = useCart();
  const summary = useCartSummary();
  const [values, setValues] = useState<FormValues>({ fullName: "", email: "", phone: "", telegram: "", country: "Algeria", notes: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (me) setValues((v) => ({ ...v, fullName: v.fullName || me.fullName, email: v.email || me.email, phone: v.phone || me.phone, telegram: v.telegram || me.telegram, country: me.country || v.country }));
  }, [me]);

  if (me === undefined || settings === undefined) return <PageLoader />;
  if (lines.length === 0 && !placed) return <Navigate to="/cart" replace />;

  const s = settings.settings;
  const methods = (Object.keys(PAYMENT_METHODS) as PaymentMethod[]).filter((m) => s[`payment_${m}_enabled`] !== "false");
  const set = (k: keyof FormValues) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errs: typeof errors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as keyof FormValues] ??= issue.message;
      setErrors(errs);
      toast.error("Please check the highlighted fields");
      return;
    }
    setErrors({});
    if (!method) return toast.error("Choose a payment method");
    if (!summary.canCheckout) return toast.error("Some items in your cart can't be purchased. Review your cart.");
    setBusy(true);
    try {
      const { orderId } = await createOrder({
        items: lines.map((l) => ({ variantId: l.variantId as Id<"productVariants">, quantity: l.quantity })),
        customer: { fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone, telegram: parsed.data.telegram || undefined, country: parsed.data.country },
        notes: parsed.data.notes || undefined,
        paymentMethod: method,
        couponCode: coupon || undefined,
        saveToProfile: save,
      });
      setPlaced(true);
      clear();
      toast.success("Order placed! Complete your payment to continue.");
      navigate(`/account/orders/${orderId}?new=1`, { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-x py-8 sm:py-10">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Checkout</h1>
      <form onSubmit={submit} className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]" noValidate>
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-bold">Your information</h2>
            <p className="mt-1 text-sm text-muted">We use your phone number to deliver on WhatsApp.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errors.fullName} htmlFor="fullName">
                <Input id="fullName" autoComplete="name" value={values.fullName} onChange={set("fullName")} aria-invalid={!!errors.fullName} />
              </Field>
              <Field label="Email" error={errors.email} htmlFor="email">
                <Input id="email" type="email" autoComplete="email" value={values.email} onChange={set("email")} aria-invalid={!!errors.email} />
              </Field>
              <Field label="Phone number (WhatsApp)" error={errors.phone} htmlFor="phone">
                <Input id="phone" type="tel" autoComplete="tel" placeholder="+213 5XX XX XX XX" value={values.phone} onChange={set("phone")} aria-invalid={!!errors.phone} />
              </Field>
              <Field label="Telegram username (optional)" htmlFor="telegram">
                <Input id="telegram" placeholder="@username" value={values.telegram} onChange={set("telegram")} />
              </Field>
              <Field label="Country" error={errors.country} htmlFor="country">
                <Select id="country" value={values.country} onChange={set("country")}>
                  {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Order notes (optional)" hint="e.g. the email to invite for subscription products" className="sm:col-span-2" htmlFor="notes">
                <Textarea id="notes" rows={3} value={values.notes} onChange={set("notes")} />
              </Field>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-4 accent-primary" /> Save this information to my profile
            </label>
          </section>

          <section className="card p-6">
            <h2 className="text-lg font-bold">Payment method</h2>
            <p className="mt-1 text-sm text-muted">Payments are verified manually by our team. You'll submit your transaction reference after placing the order.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Payment method">
              {methods.map((m) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={method === m}
                  key={m}
                  onClick={() => setMethod(m)}
                  className={cn("relative rounded-2xl border-2 p-4 text-left transition", method === m ? "border-primary bg-primary-50/60" : "border-line hover:border-primary/30")}
                >
                  <span className={cn("grid size-10 place-items-center rounded-xl text-sm font-black", m === "binance" ? "bg-[#F3BA2F] text-[#1e2026]" : m === "ccp" ? "bg-[#FFD200] text-[#003B7A]" : "bg-[#003B7A] text-[#FFD200]")}>
                    {m === "ccp" ? "CCP" : m === "baridimob" ? "BM" : "B"}
                  </span>
                  <p className="mt-3 font-bold">{PAYMENT_METHODS[m].label}</p>
                  <p className="text-xs text-muted">{PAYMENT_METHODS[m].hint}</p>
                  {method === m && <Check className="absolute right-3 top-3 size-5 rounded-full bg-primary p-0.5 text-white" strokeWidth={3} />}
                </button>
              ))}
            </div>
            {method && (
              <div className="mt-4 rounded-2xl bg-bg p-4 text-sm">
                <p className="font-semibold">Payment instructions — {PAYMENT_METHODS[method].label}</p>
                <p className="mt-1.5 whitespace-pre-line text-muted">{s[`payment_${method}_instructions`] || "Instructions will be shown on your order page."}</p>
                <p className="mt-2 text-xs text-muted">Pay the exact total in <b>{summary.currency}</b> and use your order number as the payment reference when possible.</p>
              </div>
            )}
            {methods.length === 0 && <Alert tone="warning" icon={AlertTriangle}>No payment method is currently enabled. Please contact support.</Alert>}
          </section>
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Order Summary</h2>
          <ul className="mt-4 divide-y divide-line">
            {summary.rows.map((r) => (
              <li key={r.variant._id} className="flex items-center gap-3 py-3">
                <ProductIcon iconKey={r.product.iconKey} imageUrl={r.product.imageUrl} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.product.name}</p>
                  <p className="text-xs text-muted">{r.variant.name} × {r.quantity}</p>
                </div>
                <p className="text-sm font-bold">{money(r.lineTotal, r.variant.currency)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3"><CouponBox /></div>
          <dl className="mt-5 space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold">{money(summary.subtotal, summary.currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="font-semibold text-success">{summary.discount ? `−${money(summary.discount, summary.currency)}` : "—"}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-black">{money(summary.total, summary.currency)}</dd></div>
          </dl>
          <Button type="submit" size="lg" className="mt-6 w-full" loading={busy} disabled={!summary.canCheckout || !method} icon={Lock}>
            Place Order
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
            <ShieldCheck className="size-3.5" /> Final total is calculated securely on our server.
          </p>
        </aside>
      </form>
    </div>
  );
}
