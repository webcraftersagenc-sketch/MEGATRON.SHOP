import { internalQuery } from "./_generated/server";
import { getSetting } from "./lib";
import { emailEnabled } from "./auth";

/**
 * Pre-launch checklist. Internal: runnable only from the CLI / dashboard.
 *   npm run check:local      (local dev deployment)
 *   npm run check:prod       (production deployment)
 * Reads configuration only. It never returns secret values.
 */
export const check = internalQuery({
  args: {},
  handler: async (ctx) => {
    const items: { ok: boolean; item: string; detail: string }[] = [];
    const add = (ok: boolean, item: string, detail: string) => items.push({ ok, item, detail });

    const siteUrl = process.env.SITE_URL ?? "";
    add(Boolean(process.env.JWT_PRIVATE_KEY), "Auth key JWT_PRIVATE_KEY", process.env.JWT_PRIVATE_KEY ? "set" : "missing: run npm run setup:auth-keys");
    add(Boolean(process.env.JWKS), "Auth key JWKS", process.env.JWKS ? "set" : "missing: run npm run setup:auth-keys");
    add(Boolean(siteUrl), "SITE_URL", siteUrl || "missing");
    add(siteUrl.startsWith("https://"), "SITE_URL uses https", siteUrl.startsWith("https://") ? "yes" : "no (fine for local, required for production)");
    add(true, "Email (Resend) for verification + password reset", emailEnabled ? "enabled" : "optional: not configured; reset page asks customers to contact support");

    const admins = await ctx.db.query("profiles").withIndex("by_role", (q) => q.eq("role", "admin")).take(10);
    add(admins.length > 0, "At least one admin account", admins.length ? `${admins.length} admin(s)` : "none: register, then npx convex run seed:makeAdmin");

    for (const [key, label] of [
      ["payment_ccp", "CCP"],
      ["payment_baridimob", "BaridiMob"],
      ["payment_binance", "Binance Pay"],
    ] as const) {
      const enabled = (await getSetting(ctx, `${key}_enabled`)) === "true";
      const text = (await getSetting(ctx, `${key}_instructions`)) ?? "";
      const configured = text.trim().length > 0 && !text.includes("NOT CONFIGURED");
      add(!enabled || configured, `${label} payment details`, !enabled ? "disabled" : configured ? "configured" : "enabled but still the placeholder: edit in Admin → Settings");
    }

    const whatsapp = (await getSetting(ctx, "whatsapp_number")) ?? "";
    add(whatsapp.trim().length > 0, "WhatsApp number", whatsapp ? "set" : "empty: set in Admin → Settings");
    const demo = (await getSetting(ctx, "demo_mode")) === "true";
    add(!demo, "Demo mode off", demo ? "ON: the demo banner is shown; turn off in Admin → Settings" : "off");

    const products = await ctx.db.query("products").withIndex("by_active", (q) => q.eq("active", true)).take(1000);
    const demoProducts = products.filter((p) => p.isDemo).length;
    add(products.length > 0, "Active products", `${products.length}`);
    add(demoProducts === 0, "No demo products for sale", demoProducts ? `${demoProducts} active product(s) still marked demo: edit or hide them` : "none");

    const failed = items.filter((i) => !i.ok).length;
    return { ready: failed === 0, failed, items };
  },
});
