import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  CreditCard,
  Crown,
  Gem,
  Headphones,
  LifeBuoy,
  MessageCircle,
  MousePointerClick,
  PackageCheck,
  Receipt,
  Rocket,
  ShieldCheck,
  Timer,
  Wallet,
} from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { cn, errorMessage, whatsappLink } from "@/lib/utils";
import { ProductIcon } from "../ProductIcon";
import { CategoryIcon } from "../CategoryIcon";
import { Button, SectionTitle } from "../ui";

export function CategoryBar({ active, onSelect }: { active: string; onSelect: (slug: string) => void }) {
  const categories = useQuery(api.catalog.categories);
  const items = [{ slug: "all", name: "All Products", icon: "all" }, ...(categories ?? [])];
  return (
    <div className="rounded-[22px] border border-white bg-[#EEF2FA]/90 p-2 shadow-card backdrop-blur">
      <div className="no-scrollbar flex items-stretch overflow-x-auto" role="tablist" aria-label="Product categories">
        {items.map((c, i) => {
          const isActive = active === c.slug;
          return (
            <div key={c.slug} className="flex flex-1 items-center">
              {i > 0 && <span className="h-10 w-px shrink-0 bg-ink/10" aria-hidden />}
              <button
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(c.slug)}
                className={cn(
                  "mx-1 flex min-w-[112px] flex-1 flex-col items-center gap-1.5 rounded-2xl px-3 py-3 text-[13.5px] font-medium transition",
                  isActive ? "bg-primary-100/80 text-ink shadow-[inset_0_0_0_1px_rgba(8,102,255,.08)]" : "text-ink hover:bg-white/70",
                )}
              >
                <CategoryIcon icon={c.icon} className={cn("size-[22px]", isActive ? "text-primary" : "text-ink")} strokeWidth={2.1} />
                <span className="whitespace-nowrap">{c.name}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FeaturePanel() {
  const items = [
    { icon: Rocket, title: "Instant Delivery", text: "Get your product quickly" },
    { icon: ShieldCheck, title: "Secure & Reliable", text: "Your data is safe with us" },
    { icon: Headphones, title: "Professional Support", text: "We're here to help you" },
    { icon: Gem, title: "Best Prices", text: "More value for your money" },
  ];
  return (
    <aside className="flex flex-col justify-between rounded-2xl border border-line bg-white px-5 py-3 shadow-card">
      {items.map((it, i) => (
        <div key={it.title} className={cn("flex items-center gap-3.5 py-4", i > 0 && "border-t border-line")}>
          <it.icon className="size-8 shrink-0 fill-primary/90 text-primary" strokeWidth={1.6} />
          <div>
            <p className="text-[15px] font-bold leading-tight text-ink">{it.title}</p>
            <p className="mt-1 text-[12.5px] text-ink/75">{it.text}</p>
          </div>
        </div>
      ))}
    </aside>
  );
}

export function JoinBanner() {
  return (
    <section className="relative overflow-hidden rounded-[22px] bg-[#070d1f] px-6 py-7 text-white shadow-[0_20px_50px_rgba(7,13,31,.25)] sm:px-12">
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 120% at 70% 50%, rgba(8,102,255,.35), transparent 60%), radial-gradient(40% 80% at 100% 0%, rgba(124,58,237,.3), transparent 70%)" }} />
      <div className="relative flex flex-col items-center gap-6 lg:flex-row lg:gap-10">
        <div className="flex items-center gap-6">
          <Crown className="hidden size-14 shrink-0 fill-[#3b82f6] text-[#60a5fa] sm:block" strokeWidth={1.4} />
          <span className="hidden h-12 w-px bg-white/20 sm:block" />
          <div className="text-center sm:text-left">
            <h2 className="text-2xl font-medium tracking-tight">
              Join <span className="font-extrabold">MEGATRON.SHOP</span> Today!
            </h2>
            <p className="mt-1 text-[15px] text-white/75">Discover a world of digital products with unbeatable prices.</p>
          </div>
        </div>
        <Link to="/products" className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-primary/80 px-7 text-[15px] font-semibold transition hover:bg-primary lg:ml-auto">
          Start Shopping <ArrowRight className="size-4" />
        </Link>
        <div className="flex items-center gap-5">
          {["playstation", "windows", "adobe", "spotify"].map((k) => (
            <ProductIcon key={k} iconKey={k} size={54} rounded={k === "spotify" ? 0.5 : 0.22} />
          ))}
        </div>
        <p className="font-hand text-[34px] font-bold leading-[0.9] text-white" style={{ transform: "rotate(-8deg)" }}>
          Your Digital
          <br />
          <span className="ml-6">Partner</span>
        </p>
      </div>
    </section>
  );
}

export function MasterVaults() {
  const items = [
    { icon: "chatgpt", title: "AI Subscriptions", text: "ChatGPT, Claude, Gemini, Perplexity & more" },
    { icon: "vault", title: "15,000+ Master Prompt Packs", text: "Marketing, sales, coding and design vaults" },
    { icon: "ebook", title: "E-Commerce E-Books", text: "Launch and scale your online store" },
    { icon: "masterclass", title: "High-Income Masterclasses", text: "Skills that pay: copywriting, freelancing, ads" },
  ];
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-line bg-white p-6 shadow-card sm:p-10">
      <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
            <Gem className="size-3.5" /> Master Vaults
          </span>
          <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Instant Premium Digital Goods, <span className="text-primary">AI Accounts & Master Vaults</span>
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
            Get instant access to AI Subscriptions, 15,000+ Master Prompt Packs, E-Commerce E-Books, and High-Income Masterclasses with 100% Guaranteed WhatsApp Delivery.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/categories/ai-tools" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-btn hover:bg-primary-600">
              Explore AI Tools <ArrowRight className="size-4" />
            </Link>
            <Link to="/products/master-prompt-vault" className="inline-flex h-11 items-center gap-2 rounded-xl border border-ink/15 px-5 text-sm font-semibold hover:bg-bg">
              Prompt Vault
            </Link>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <div key={it.title} className="flex gap-3.5 rounded-2xl border border-line bg-bg/60 p-4">
              <ProductIcon iconKey={it.icon} size={44} />
              <div>
                <p className="text-sm font-bold">{it.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{it.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WhyChoose() {
  const items = [
    { icon: Timer, title: "Fast Order Processing", text: "Orders are reviewed and processed as soon as your payment is verified." },
    { icon: Wallet, title: "Secure Payment Options", text: "Pay locally with CCP or BaridiMob, or with Binance Pay. No card details stored." },
    { icon: Receipt, title: "Transparent Pricing", text: "The price you see is the price you pay — in your currency, with no hidden fees." },
    { icon: LifeBuoy, title: "Customer Assistance", text: "Support tickets and WhatsApp help for every order, before and after delivery." },
  ];
  return (
    <section>
      <SectionTitle icon={BadgeCheck} title="Why Choose MEGATRON?" subtitle="A simple, honest way to buy digital products in Algeria." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[#5b8cff] text-white shadow-btn">
              <it.icon className="size-6" />
            </div>
            <h3 className="mt-5 text-base font-bold">{it.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{it.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { icon: MousePointerClick, title: "Choose your product", text: "Browse the catalog and add the plan you need to your cart." },
    { icon: CreditCard, title: "Pay with CCP, BaridiMob or Binance", text: "Follow the payment instructions and submit your transaction reference." },
    { icon: BadgeCheck, title: "We verify your payment", text: "Our team checks the payment manually and confirms your order." },
    { icon: PackageCheck, title: "Receive your delivery", text: "Delivery details appear on your order page and are sent on WhatsApp." },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-24">
      <SectionTitle icon={Rocket} title="How It Works" subtitle="From cart to delivery in four simple steps." />
      <ol className="grid gap-4 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="card relative p-6">
            <span className="absolute right-5 top-5 text-4xl font-black text-primary/10">0{i + 1}</span>
            <s.icon className="size-7 text-primary" />
            <h3 className="mt-4 text-[15px] font-bold">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export const FAQ_ITEMS = [
  { q: "How do I pay for my order?", a: "At checkout, choose CCP, BaridiMob or Binance Pay. You will see the payment details for the method you chose. After paying, submit your transaction reference (and optionally a screenshot) on your order page." },
  { q: "How long does delivery take?", a: "Delivery starts once our team has verified your payment. Instant products are released right after verification; manual products depend on the product and are usually handled the same day. You can follow every step on your order page." },
  { q: "Is payment verified automatically?", a: "No. Payments are verified manually by our team to protect you and us. Your order shows “Payment Review” until it is confirmed." },
  { q: "Where do I receive my product?", a: "Delivery details (keys, links, invitations or access instructions) appear on your order page in your account, and we also contact you on WhatsApp using the phone number you provide." },
  { q: "What if something goes wrong?", a: "Open a support ticket from your account and attach any evidence. If a product cannot be delivered, we offer a replacement or refund according to our terms." },
  { q: "Do I need an account?", a: "Yes — an account lets you track your orders, see delivery details securely and contact support about a specific order." },
];

export function FAQ({ items = FAQ_ITEMS }: { items?: typeof FAQ_ITEMS }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
      {items.map((it, i) => (
        <div key={it.q}>
          <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold sm:px-6" aria-expanded={open === i}>
            {it.q}
            <ChevronDown className={cn("size-5 shrink-0 text-muted transition-transform", open === i && "rotate-180 text-primary")} />
          </button>
          {open === i && <p className="-mt-1 px-5 pb-5 text-sm leading-relaxed text-muted sm:px-6">{it.a}</p>}
        </div>
      ))}
    </div>
  );
}

export function SupportAndNewsletter() {
  const data = useQuery(api.catalog.publicSettings);
  const subscribe = useMutation(api.catalog.subscribeNewsletter);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const wa = whatsappLink(data?.settings.whatsapp_number, "Hello MEGATRON.SHOP, I need help with...");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await subscribe({ email });
      toast.success(r.already ? "You're already subscribed." : "Subscribed! Thanks for joining.");
      setEmail("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="card flex flex-col justify-between gap-6 p-7">
        <div>
          <Headphones className="size-9 text-primary" strokeWidth={1.7} />
          <h3 className="mt-4 text-xl font-extrabold tracking-tight">Customer Support</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">Questions about a product or an order? Open a ticket from your account or message us directly.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/account/support/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-btn hover:bg-primary-600">
            <LifeBuoy className="size-4" /> Open a ticket
          </Link>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-white hover:bg-[#1ebe5b]">
              <MessageCircle className="size-4" /> WhatsApp
            </a>
          )}
        </div>
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[#3d5afe] p-7 text-white shadow-lift">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/10" />
        <h3 className="text-xl font-extrabold tracking-tight">Get new products & deals first</h3>
        <p className="mt-2 text-sm text-white/80">Subscribe to the MEGATRON.SHOP newsletter. No spam — unsubscribe anytime.</p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="nl-email" className="sr-only">Email address</label>
          <input
            id="nl-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12 flex-1 rounded-xl border border-white/20 bg-white/15 px-4 text-sm text-white outline-none placeholder:text-white/60 focus:bg-white/20"
          />
          <Button type="submit" variant="outline" loading={busy} className="h-12 border-white bg-white text-primary hover:bg-white/90">
            Subscribe
          </Button>
        </form>
      </div>
    </section>
  );
}
