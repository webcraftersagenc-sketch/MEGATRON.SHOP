import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { Email } from "@convex-dev/auth/providers/Email";
import type { MutationCtx } from "./_generated/server";

/**
 * Email delivery is OPTIONAL. When AUTH_RESEND_KEY + AUTH_EMAIL_FROM are set on the
 * deployment, sign-up requires an emailed verification code and password reset is enabled.
 * Without them, accounts work with email + password only (no verification, no reset).
 */
const RESEND_KEY = process.env.AUTH_RESEND_KEY;
const EMAIL_FROM = process.env.AUTH_EMAIL_FROM ?? "MEGATRON.SHOP <onboarding@resend.dev>";
export const emailEnabled = Boolean(RESEND_KEY);

function randomCode(length = 8) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 10).toString()).join("");
}

function otpProvider(id: string, subject: string, intro: string) {
  return Email({
    id,
    apiKey: RESEND_KEY,
    maxAge: 60 * 20,
    async generateVerificationToken() {
      return randomCode(8);
    },
    async sendVerificationRequest({ identifier: email, token }) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [email],
          subject,
          text: `${intro}\n\nYour code: ${token}\n\nThis code expires in 20 minutes. If you did not request it, ignore this email.\n\n— MEGATRON.SHOP`,
        }),
      });
      if (!res.ok) throw new Error("Could not send email: " + (await res.text()));
    },
  });
}

const passwordProvider = Password({
  profile(params) {
    const email = String(params.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email address");
    const name = params.name ? String(params.name).trim().slice(0, 80) : undefined;
    const out: { email: string; name?: string } = { email };
    if (name) out.name = name;
    return out as { email: string };
  },
  validatePasswordRequirements(password: string) {
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      throw new Error("Password must be at least 8 characters and contain letters and numbers");
    }
  },
  ...(emailEnabled
    ? {
        verify: otpProvider("resend-verify", "Verify your MEGATRON.SHOP account", "Welcome to MEGATRON.SHOP!"),
        reset: otpProvider("resend-reset", "Reset your MEGATRON.SHOP password", "We received a password reset request."),
      }
    : {}),
});

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [passwordProvider],
  callbacks: {
    async afterUserCreatedOrUpdated(rawCtx, { userId }) {
      const ctx = rawCtx as unknown as MutationCtx;
      const existing = await ctx.db
        .query("profiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      if (existing) return;
      const user = await ctx.db.get(userId);
      await ctx.db.insert("profiles", {
        userId,
        email: (user?.email as string | undefined) ?? "",
        fullName: (user?.name as string | undefined) ?? undefined,
        role: "customer", // never trust client input for roles
        createdAt: Date.now(),
      });
    },
  },
});
