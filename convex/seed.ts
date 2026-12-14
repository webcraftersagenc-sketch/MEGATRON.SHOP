import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";

/**
 * DEMO SEED DATA. Run once with:  npx convex run seed:run
 * All products are flagged isDemo=true and the store starts in demo mode.
 * Prices, suppliers and payment instructions are placeholders — edit everything in /admin.
 */

type P = {
  slug: string;
  name: string;
  short: string;
  cat: string;
  icon: string;
  badge?: Doc<"products">["badge"];
  featured?: boolean;
  delivery: Doc<"products">["deliveryType"];
  plans: { name: string; days?: number; price: number; original?: number; stock?: number }[];
  features: string[];
  qty?: boolean;
};

const CATEGORIES = [
  { name: "Subscriptions", slug: "subscriptions", icon: "crown" },
  { name: "AI Tools", slug: "ai-tools", icon: "cpu" },
  { name: "Design & Creativity", slug: "design-creativity", icon: "palette" },
  { name: "Productivity", slug: "productivity", icon: "briefcase" },
  { name: "Education", slug: "education", icon: "graduation-cap" },
  { name: "Development", slug: "development", icon: "code" },
  { name: "Entertainment", slug: "entertainment", icon: "play" },
  { name: "Others", slug: "others", icon: "more-horizontal" },
];

const PRODUCTS: P[] = [
  { slug: "chatgpt-plus", name: "ChatGPT Plus", short: "Advanced AI assistant", cat: "ai-tools", icon: "chatgpt", badge: "popular", featured: true, delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 90000 }, { name: "3 Months", days: 90, price: 255000, original: 270000 }],
    features: ["Access to the latest GPT models", "Image generation & file analysis", "Priority access at peak times", "Works on web, iOS and Android"] },
  { slug: "canva-pro", name: "Canva Pro", short: "Premium design tool", cat: "design-creativity", icon: "canva", badge: "best_seller", featured: true, delivery: "subscription_invite",
    plans: [{ name: "1 Year", days: 365, price: 60000, original: 75000 }],
    features: ["100M+ premium templates, photos & elements", "Background remover & Magic Studio", "Brand kits and 1TB cloud storage", "Invitation to your own email"] },
  { slug: "claude-pro", name: "Claude Pro", short: "Powerful AI assistant", cat: "ai-tools", icon: "claude", featured: true, delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 90000 }],
    features: ["More usage than the free plan", "Access to the latest Claude models", "Projects for organizing chats and documents", "Great for writing, analysis and code"] },
  { slug: "microsoft-365", name: "Office 365 Plus 1 Year", short: "Office apps & 1TB cloud", cat: "productivity", icon: "microsoft365", featured: true, delivery: "license_key",
    plans: [{ name: "1 Year — 1 user", days: 365, price: 70000 }],
    features: ["Word, Excel, PowerPoint, Outlook", "1TB OneDrive cloud storage", "Install on PC, Mac, tablet and phone", "Delivered as a license key"], qty: true },
  { slug: "capcut-pro", name: "CapCut Pro", short: "Pro video editor", cat: "design-creativity", icon: "capcut", featured: true, delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 40000 }, { name: "1 Year", days: 365, price: 380000 }],
    features: ["Premium effects, filters and transitions", "No watermark exports", "AI tools: auto captions, background removal", "Cloud storage for projects"] },
  { slug: "duolingo-super", name: "Duolingo Super", short: "Learn languages faster", cat: "education", icon: "duolingo", featured: true, delivery: "subscription_invite",
    plans: [{ name: "1 Year", days: 365, price: 40000 }],
    features: ["No ads", "Unlimited hearts", "Personalized practice", "Family plan invitation"] },
  { slug: "gemini-advanced", name: "Google Gemini Pro", short: "Google's most capable AI", cat: "ai-tools", icon: "gemini", badge: "new", delivery: "subscription_invite",
    plans: [{ name: "1 Month", days: 30, price: 85000 }],
    features: ["Gemini advanced models", "Integration with Gmail, Docs and more", "2TB Google storage", "Invitation to your Google account"] },
  { slug: "perplexity-pro", name: "Perplexity Pro", short: "AI answer engine", cat: "ai-tools", icon: "perplexity", delivery: "gift_link",
    plans: [{ name: "1 Year", days: 365, price: 120000 }],
    features: ["Pro searches with cited sources", "Choice of leading AI models", "File and image upload", "Delivered as a gift link"] },
  { slug: "figma-professional", name: "Figma Professional", short: "Collaborative UI design", cat: "design-creativity", icon: "figma", delivery: "subscription_invite",
    plans: [{ name: "1 Year", days: 365, price: 150000 }],
    features: ["Unlimited files and projects", "Team libraries and Dev Mode", "Version history", "Invitation to your team"] },
  { slug: "gamma-pro", name: "Gamma Pro", short: "AI presentations", cat: "productivity", icon: "gamma", delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 45000 }],
    features: ["Unlimited AI generation", "Remove Gamma branding", "Export to PDF & PowerPoint", "Custom fonts and themes"] },
  { slug: "lovable-pro", name: "Lovable Pro", short: "Build apps with AI", cat: "development", icon: "lovable", badge: "hot", delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 60000 }],
    features: ["More monthly AI credits", "Private projects", "Custom domains", "GitHub sync"] },
  { slug: "notion-plus", name: "Notion Plus", short: "All-in-one workspace", cat: "productivity", icon: "notion", delivery: "subscription_invite",
    plans: [{ name: "1 Year", days: 365, price: 55000 }],
    features: ["Unlimited blocks and file uploads", "30-day page history", "Notion AI add-on compatible", "Invitation to your workspace"] },
  { slug: "github-copilot-pro", name: "GitHub Copilot Pro", short: "AI pair programmer", cat: "development", icon: "copilot", delivery: "subscription_invite",
    plans: [{ name: "1 Month", days: 30, price: 35000 }],
    features: ["AI code completion in your editor", "Copilot Chat", "Works with VS Code, JetBrains and more"] },
  { slug: "spotify-premium", name: "Spotify Premium", short: "Ad-free music", cat: "entertainment", icon: "spotify", delivery: "account",
    plans: [{ name: "1 Month", days: 30, price: 15000 }, { name: "12 Months", days: 365, price: 150000 }],
    features: ["Ad-free listening", "Offline downloads", "Unlimited skips", "High-quality audio"] },
  { slug: "playstation-plus", name: "PlayStation Plus Essential", short: "Online play & monthly games", cat: "entertainment", icon: "playstation", delivery: "license_key",
    plans: [{ name: "3 Months", days: 90, price: 65000, stock: 0 }],
    features: ["Online multiplayer", "Monthly games", "Cloud saves", "Delivered as a voucher code"], qty: true },
  { slug: "youtube-premium", name: "YouTube Premium", short: "Ad-free YouTube & Music", cat: "subscriptions", icon: "youtube", delivery: "subscription_invite",
    plans: [{ name: "1 Month", days: 30, price: 20000 }],
    features: ["No ads", "Background play", "Downloads", "YouTube Music Premium included"] },
  { slug: "windows-11-pro", name: "Windows 11 Pro", short: "Retail license key", cat: "others", icon: "windows", delivery: "license_key",
    plans: [{ name: "Lifetime key", price: 30000, stock: 0 }],
    features: ["Genuine activation key", "Upgrade from Home", "BitLocker & Remote Desktop", "Delivered as a license key"], qty: true },
  { slug: "master-prompt-vault", name: "Master Prompt Vault 15,000+", short: "15,000+ master prompt packs", cat: "others", icon: "vault", badge: "best_seller", delivery: "instant",
    plans: [{ name: "Lifetime access", price: 4900, original: 9900 }],
    features: ["15,000+ curated prompts", "Marketing, sales, coding & design packs", "Works with any AI assistant", "Lifetime updates"] },
  { slug: "ecommerce-ebooks", name: "E-Commerce E-Book Bundle", short: "Start & scale an online store", cat: "education", icon: "ebook", delivery: "instant",
    plans: [{ name: "Full bundle", price: 3900 }],
    features: ["Store setup & product research", "Ads and conversion playbooks", "Supplier & fulfillment guides", "PDF format"] },
  { slug: "high-income-masterclass", name: "High-Income Skills Masterclass", short: "Video courses & resources", cat: "education", icon: "masterclass", badge: "new", delivery: "manual",
    plans: [{ name: "Full access", price: 9900 }],
    features: ["Copywriting, freelancing & digital marketing", "Step-by-step video lessons", "Worksheets and templates", "Access link delivered on WhatsApp"] },
];

const DELIVERY_TEXT: Record<Doc<"products">["deliveryType"], string> = {
  instant: "After your payment is confirmed, the download link appears on your order page and is sent on WhatsApp.",
  manual: "Our team prepares your order after payment confirmation and delivers it on WhatsApp and on your order page.",
  gift_link: "You receive a gift/activation link. Open it while signed in to your own account to activate.",
  license_key: "You receive a license key on your order page. Redeem it on the official website or app.",
  subscription_invite: "We send an invitation to the email you provide in your order notes. Accept it to activate.",
  account: "You receive account access details on your order page. Do not change the account email or password.",
  custom: "We will contact you to complete your custom order.",
};

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (await ctx.db.query("categories").first()) return "Already seeded — skipping.";
    const now = Date.now();
    const catIds = new Map<string, Id<"categories">>();
    for (const [i, c] of CATEGORIES.entries()) {
      catIds.set(c.slug, await ctx.db.insert("categories", { ...c, sortOrder: i, active: true }));
    }
    const supplierId = await ctx.db.insert("suppliers", {
      name: "Demo Supplier (replace me)",
      contactName: "—",
      notes: "Placeholder supplier created by the demo seed. Replace with your real supplier.",
      status: "active",
      createdAt: now,
    });

    for (const [i, p] of PRODUCTS.entries()) {
      const productId = await ctx.db.insert("products", {
        slug: p.slug,
        name: p.name,
        shortDescription: p.short,
        description: `${p.name} — ${p.short}. Demo listing: review the description, plans and price in the admin dashboard before selling.`,
        categoryId: catIds.get(p.cat)!,
        iconKey: p.icon,
        features: p.features,
        requirements: ["A valid email address", "A WhatsApp number to receive delivery updates"],
        terms: "Digital products are delivered after manual payment verification. Refunds are handled case by case if a product cannot be delivered. Third-party product names belong to their respective owners; MEGATRON.SHOP is not affiliated with them.",
        deliveryType: p.delivery,
        deliveryInstructions: DELIVERY_TEXT[p.delivery],
        badge: p.badge,
        featured: p.featured ?? false,
        active: true,
        isDemo: true,
        allowQuantity: p.qty ?? false,
        sortOrder: i,
        supplierId,
        createdAt: now - (PRODUCTS.length - i) * 3600_000,
        updatedAt: now,
      });
      for (const [j, plan] of p.plans.entries()) {
        const purchasePrice = Math.round(plan.price * 0.8);
        const variantId = await ctx.db.insert("productVariants", {
          productId,
          name: plan.name,
          durationDays: plan.days,
          currency: "DZD",
          price: plan.price,
          originalPrice: plan.original,
          purchasePrice,
          additionalCosts: 100,
          commissionType: "manual",
          commissionValue: plan.price - purchasePrice - 100,
          supplierId,
          stock: plan.stock,
          lowStockThreshold: 3,
          maxPerOrder: p.qty ? 5 : 1,
          sortOrder: j,
          active: true,
        });
        await ctx.db.insert("supplierProducts", { supplierId, variantId, purchasePrice, currency: "DZD", updatedAt: now });
      }
    }

    const settings: Record<string, string> = {
      store_name: "MEGATRON.SHOP",
      support_email: "",
      whatsapp_number: "",
      telegram_handle: "",
      demo_mode: "true",
      announcement: "",
      payment_ccp_enabled: "true",
      payment_ccp_instructions: "⚠ NOT CONFIGURED — set your CCP account number, key and account holder name in Admin → Settings before accepting orders.",
      payment_baridimob_enabled: "true",
      payment_baridimob_instructions: "⚠ NOT CONFIGURED — set your BaridiMob RIP and account holder name in Admin → Settings before accepting orders.",
      payment_binance_enabled: "true",
      payment_binance_instructions: "⚠ NOT CONFIGURED — set your Binance Pay ID and accepted coin (e.g. USDT) in Admin → Settings before accepting orders.",
    };
    for (const [key, value] of Object.entries(settings)) await ctx.db.insert("storeSettings", { key, value });

    await ctx.db.insert("coupons", { code: "WELCOME10", type: "percentage", value: 10, minPurchase: 0, maxUses: 100, usedCount: 0, active: true, createdAt: now });
    return `Seeded ${CATEGORIES.length} categories and ${PRODUCTS.length} demo products.`;
  },
});

/** Promote a registered user to admin. Only runnable from the CLI/dashboard:
 *  npx convex run seed:makeAdmin '{"email":"you@example.com"}' */
export const makeAdmin = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const p = await ctx.db
      .query("profiles")
      .withIndex("by_email", (q) => q.eq("email", email.trim().toLowerCase()))
      .unique();
    if (!p) throw new Error(`No account for ${email}. Register on the website first.`);
    await ctx.db.patch(p._id, { role: "admin" });
    await ctx.db.insert("auditLogs", { action: "user.role", entity: "profile", entityId: p._id, details: JSON.stringify({ to: "admin", via: "cli" }), createdAt: Date.now() });
    return `${email} is now an admin.`;
  },
});
