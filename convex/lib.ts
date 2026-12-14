import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;
export type Role = Doc<"profiles">["role"];

export function fail(message: string): never {
  throw new ConvexError(message);
}

export async function currentProfile(ctx: Ctx): Promise<Doc<"profiles"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** Any signed-in, non-disabled user. */
export async function requireUser(ctx: Ctx): Promise<{ userId: Id<"users">; profile: Doc<"profiles"> }> {
  const userId = await getAuthUserId(ctx);
  if (!userId) fail("Please sign in to continue");
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!profile) fail("Account profile not found");
  if (profile.disabled) fail("This account is disabled");
  return { userId, profile };
}

/** Role is read from the database on every call — never from the client. */
export async function requireRole(ctx: Ctx, roles: Role[]) {
  const res = await requireUser(ctx);
  if (!roles.includes(res.profile.role)) fail("You do not have permission to do this");
  return res;
}
export const requireStaff = (ctx: Ctx) => requireRole(ctx, ["admin", "staff"]);
export const requireAdmin = (ctx: Ctx) => requireRole(ctx, ["admin"]);

export async function audit(
  ctx: MutationCtx,
  actorId: Id<"users"> | undefined,
  action: string,
  entity: string,
  entityId: string,
  details?: unknown,
) {
  await ctx.db.insert("auditLogs", {
    actorId,
    action,
    entity,
    entityId,
    details: details === undefined ? undefined : JSON.stringify(details).slice(0, 4000),
    createdAt: Date.now(),
  });
}

export async function notify(ctx: MutationCtx, userId: Id<"users">, title: string, body: string, link?: string) {
  await ctx.db.insert("notifications", { userId, title, body, link, read: false, createdAt: Date.now() });
}

/** Fixed-window rate limiter stored in the database (transactional with the mutation). */
export async function rateLimit(ctx: MutationCtx, key: string, max: number, windowMs: number) {
  const now = Date.now();
  const row = await ctx.db
    .query("rateLimits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (!row || now - row.windowStart > windowMs) {
    if (row) await ctx.db.patch(row._id, { windowStart: now, count: 1 });
    else await ctx.db.insert("rateLimits", { key, windowStart: now, count: 1 });
    return;
  }
  if (row.count >= max) {
    const wait = Math.ceil((windowMs - (now - row.windowStart)) / 60000);
    fail(`Too many attempts. Please try again in ${wait} minute(s).`);
  }
  await ctx.db.patch(row._id, { count: row.count + 1 });
}

export function clean(s: string | undefined, max = 500): string | undefined {
  if (s === undefined) return undefined;
  // strip control chars and angle brackets (React escapes output anyway; this keeps stored data tidy)
  const out = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[<>]/g, "").trim();
  return out.slice(0, max);
}

export function cleanRequired(s: string, field: string, max = 500): string {
  const out = clean(s, max) ?? "";
  if (!out) fail(`${field} is required`);
  return out;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function randomToken(len: number) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function getSetting(ctx: Ctx, key: string): Promise<string | undefined> {
  const row = await ctx.db
    .query("storeSettings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  return row?.value;
}

export async function rateToDZD(ctx: Ctx, currency: Doc<"orders">["currency"]) {
  if (currency === "DZD") return 1;
  const r = await ctx.db
    .query("exchangeRates")
    .withIndex("by_currency", (q) => q.eq("currency", currency))
    .unique();
  return r?.rateToDZD;
}

/** Commission amount derived from a variant's commission settings. */
export function commissionAmount(v: Pick<Doc<"productVariants">, "commissionType" | "commissionValue" | "purchasePrice" | "additionalCosts" | "price">) {
  if (v.commissionType === "percentage") return round2(((v.purchasePrice + v.additionalCosts) * v.commissionValue) / 100);
  if (v.commissionType === "fixed") return v.commissionValue;
  return v.commissionValue; // manual custom amount
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export const ACTIVE_ORDER_STATUSES = ["pending_payment", "payment_review", "paid", "processing"] as const;
