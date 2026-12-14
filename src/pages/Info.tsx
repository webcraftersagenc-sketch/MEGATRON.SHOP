import { Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { Compass, Headphones, LifeBuoy, Mail, MessageCircle, Send, ShieldCheck, Sparkles, Wallet, Zap } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { whatsappLink } from "@/lib/utils";
import { FAQ, HowItWorks } from "@/components/store/HomeSections";
import { ButtonLink, EmptyState } from "@/components/ui";

function PageHeader({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <section className="hero-glow">
      <div className="container-x py-14 sm:py-20">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary-100/70 px-4 py-1.5 text-sm font-semibold text-primary">
          <Sparkles className="size-4" /> {eyebrow}
        </span>
        <h1 className="mt-4 max-w-3xl text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">{text}</p>
      </div>
    </section>
  );
}

export function About() {
  useSeo({ title: "About", description: "MEGATRON.SHOP is a digital products marketplace for AI tools, subscriptions, software, e-books and courses, with local payment options." });
  const values = [
    { icon: Zap, title: "Fast & simple", text: "A clean catalog, a short checkout and clear order tracking from payment to delivery." },
    { icon: Wallet, title: "Local payments", text: "Pay with CCP or BaridiMob in dinars, or with Binance Pay — no international card required." },
    { icon: ShieldCheck, title: "Honest & secure", text: "Payments are verified by a real person. Your delivery details are visible only to you." },
    { icon: Headphones, title: "Real support", text: "Every order comes with ticket support and WhatsApp assistance." },
  ];
  return (
    <>
      <PageHeader eyebrow="About MEGATRON.SHOP" title="Your digital partner for premium tools and knowledge" text="We make it easy to get the AI tools, subscriptions, software, prompt vaults, e-books and masterclasses you need — paid locally, delivered digitally, supported by real people." />
      <div className="container-x space-y-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v) => (
            <div key={v.title} className="card p-6">
              <v.icon className="size-8 text-primary" />
              <h2 className="mt-4 text-base font-bold">{v.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{v.text}</p>
            </div>
          ))}
        </div>
        <HowItWorks />
        <p className="text-xs text-muted">Product names, logos and brands mentioned on this website are the property of their respective owners. MEGATRON.SHOP is an independent store and is not affiliated with, endorsed by or sponsored by them.</p>
      </div>
    </>
  );
}

export function Support() {
  useSeo({ title: "Support & FAQ", description: "Get help with your MEGATRON.SHOP order: FAQs, support tickets, WhatsApp and email." });
  const data = useQuery(api.catalog.publicSettings);
  const s = data?.settings ?? {};
  const wa = whatsappLink(s.whatsapp_number, "Hello MEGATRON.SHOP, I need help with my order.");
  const channels = [
    { icon: LifeBuoy, title: "Support ticket", text: "Best for order issues — attach screenshots and follow replies in your account.", href: "/account/support/new", label: "Open a ticket", internal: true },
    ...(wa ? [{ icon: MessageCircle, title: "WhatsApp", text: `Chat with us at ${s.whatsapp_number}.`, href: wa, label: "Message us", internal: false }] : []),
    ...(s.telegram_handle ? [{ icon: Send, title: "Telegram", text: `Reach us at ${s.telegram_handle}.`, href: `https://t.me/${s.telegram_handle.replace("@", "")}`, label: "Open Telegram", internal: false }] : []),
    ...(s.support_email ? [{ icon: Mail, title: "Email", text: s.support_email, href: `mailto:${s.support_email}`, label: "Send email", internal: false }] : []),
  ];
  return (
    <>
      <PageHeader eyebrow="Support" title="How can we help?" text="Find quick answers below, or contact our team. For anything about an order, a support ticket is the fastest way to get help." />
      <div className="container-x grid gap-8 lg:grid-cols-[1fr_380px]">
        <section>
          <h2 className="mb-4 text-xl font-extrabold">Frequently Asked Questions</h2>
          <FAQ />
        </section>
        <aside className="space-y-3">
          <h2 className="mb-4 text-xl font-extrabold">Contact us</h2>
          {channels.map((c) => (
            <div key={c.title} className="card flex gap-4 p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary"><c.icon className="size-5" /></span>
              <div className="min-w-0">
                <p className="font-bold">{c.title}</p>
                <p className="mt-0.5 break-words text-sm text-muted">{c.text}</p>
                {c.internal ? (
                  <Link to={c.href} className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">{c.label} →</Link>
                ) : (
                  <a href={c.href} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">{c.label} →</a>
                )}
              </div>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}

export function Terms() {
  useSeo({ title: "Terms & Refund Policy" });
  return (
    <div className="container-x max-w-3xl py-14">
      <h1 className="text-4xl font-black tracking-tight">Terms & Refund Policy</h1>
      <p className="mt-2 text-sm text-muted">Template — the store owner should review and adapt these terms to their business and local law.</p>
      <div className="card mt-8 space-y-6 p-8 text-sm leading-relaxed text-ink/80">
        <section>
          <h2 className="mb-2 text-base font-bold text-ink">1. Orders & payment</h2>
          <p>Orders are confirmed after our team manually verifies your payment (CCP, BaridiMob or Binance Pay). Submitting a false or reused transaction reference leads to order cancellation.</p>
        </section>
        <section>
          <h2 className="mb-2 text-base font-bold text-ink">2. Delivery</h2>
          <p>Digital products are delivered to your order page and, where applicable, on WhatsApp. Delivery times depend on the product type and start after payment verification.</p>
        </section>
        <section>
          <h2 className="mb-2 text-base font-bold text-ink">3. Refunds</h2>
          <p>If we cannot deliver a product, or a delivered product does not work as described and cannot be replaced, you are entitled to a refund. Requests must be made through a support ticket with supporting evidence.</p>
        </section>
        <section>
          <h2 className="mb-2 text-base font-bold text-ink">4. Your account</h2>
          <p>Keep your login details private. You are responsible for activity on your account. Delivery details are visible only to you and our authorized staff.</p>
        </section>
        <section>
          <h2 className="mb-2 text-base font-bold text-ink">5. Trademarks</h2>
          <p>Third-party product names and trademarks belong to their respective owners. MEGATRON.SHOP is not affiliated with them unless stated otherwise.</p>
        </section>
      </div>
    </div>
  );
}

export function NotFound() {
  useSeo({ title: "Page not found", noindex: true });
  return (
    <div className="container-x py-16">
      <div className="card">
        <EmptyState icon={Compass} title="Page not found" text="The page you're looking for doesn't exist or was moved." action={<ButtonLink to="/">Back to home</ButtonLink>} />
      </div>
    </div>
  );
}
