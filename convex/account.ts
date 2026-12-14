import { action, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { getAuthUserId, modifyAccountCredentials, retrieveAccount, invalidateSessions, getAuthSessionId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import { clean, currentProfile, fail, requireUser } from "./lib";

export const me = query({
  args: {},
  handler: async (ctx) => {
    const p = await currentProfile(ctx);
    if (!p) return null;
    return {
      _id: p._id,
      email: p.email,
      fullName: p.fullName ?? "",
      phone: p.phone ?? "",
      telegram: p.telegram ?? "",
      country: p.country ?? "Algeria",
      role: p.role,
      disabled: p.disabled ?? false,
      createdAt: p.createdAt,
    };
  },
});

export const updateProfile = mutation({
  args: { fullName: v.string(), phone: v.optional(v.string()), telegram: v.optional(v.string()), country: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const { profile } = await requireUser(ctx);
    const fullName = clean(a.fullName, 100);
    if (!fullName) fail("Full name is required");
    const phone = clean(a.phone, 30) || undefined;
    if (phone && !/^[+\d][\d\s-]{6,}$/.test(phone)) fail("Please enter a valid phone number");
    await ctx.db.patch(profile._id, { fullName, phone, telegram: clean(a.telegram, 60) || undefined, country: clean(a.country, 60) || undefined });
    return null;
  },
});

export const dashboard = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireUser(ctx);
    const orders = await ctx.db.query("orders").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    const notifications = await ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", userId)).order("desc").take(10);
    return {
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => ["pending_payment", "payment_review", "paid", "processing", "payment_rejected", "delivery_failed"].includes(o.status)).length,
      completedOrders: orders.filter((o) => o.status === "completed" || o.status === "delivered").length,
      unread: notifications.filter((n) => !n.read).length,
      activity: notifications,
    };
  },
});

export const markNotificationsRead = mutation({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireUser(ctx);
    const rows = await ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    for (const n of rows.filter((n) => !n.read)) await ctx.db.patch(n._id, { read: true });
    return null;
  },
});

export const _emailForUser = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", userId)).unique();
    return p?.email ?? null;
  },
});

/** Verifies the current password, then sets the new one and signs out other sessions. */
export const changePassword = action({
  args: { currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, { currentPassword, newPassword }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Please sign in");
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword))
      throw new ConvexError("New password must be at least 8 characters and contain letters and numbers");
    const email: string | null = await ctx.runQuery(internal.account._emailForUser, { userId });
    if (!email) throw new ConvexError("Account not found");
    try {
      await retrieveAccount(ctx, { provider: "password", account: { id: email, secret: currentPassword } });
    } catch {
      throw new ConvexError("Current password is incorrect");
    }
    await modifyAccountCredentials(ctx, { provider: "password", account: { id: email, secret: newPassword } });
    const sessionId = await getAuthSessionId(ctx);
    await invalidateSessions(ctx, { userId, except: sessionId ? [sessionId] : [] });
    return null;
  },
});
