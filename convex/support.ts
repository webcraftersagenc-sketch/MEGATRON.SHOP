import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { ticketStatus } from "./schema";
import { audit, cleanRequired, fail, notify, randomToken, rateLimit, requireStaff, requireUser } from "./lib";

const CATEGORIES = ["Order issue", "Payment", "Delivery", "Account", "Product question", "Other"];
const MAX_ATTACHMENT = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain"];

async function checkAttachment(ctx: MutationCtx, id?: Id<"_storage">) {
  if (!id) return;
  const meta = await ctx.db.system.get(id);
  if (!meta) fail("Attachment not found");
  if (meta.size > MAX_ATTACHMENT || !ALLOWED.includes(meta.contentType ?? "")) {
    await ctx.storage.delete(id);
    fail("Attachments must be PNG, JPG, WEBP, PDF or TXT under 5 MB");
  }
}

async function messagesFor(ctx: QueryCtx, ticketId: Id<"supportTickets">) {
  const msgs = await ctx.db.query("supportMessages").withIndex("by_ticket", (q) => q.eq("ticketId", ticketId)).collect();
  return await Promise.all(
    msgs.map(async (m) => ({
      _id: m._id,
      body: m.body,
      fromStaff: m.fromStaff,
      createdAt: m.createdAt,
      attachmentUrl: m.attachmentId ? await ctx.storage.getUrl(m.attachmentId) : null,
    })),
  );
}

export const categories = query({ args: {}, handler: async () => CATEGORIES });

/* ---------- customer ---------- */

export const create = mutation({
  args: { subject: v.string(), category: v.string(), body: v.string(), orderId: v.optional(v.id("orders")), attachmentId: v.optional(v.id("_storage")) },
  handler: async (ctx, a) => {
    const { userId } = await requireUser(ctx);
    await rateLimit(ctx, `ticket:${userId}`, 5, 60 * 60 * 1000);
    if (!CATEGORIES.includes(a.category)) fail("Choose a valid category");
    if (a.orderId) {
      const o = await ctx.db.get(a.orderId);
      if (!o || o.userId !== userId) fail("Order not found");
    }
    await checkAttachment(ctx, a.attachmentId);
    const now = Date.now();
    const ticketId = await ctx.db.insert("supportTickets", {
      ticketNumber: `T-${randomToken(6)}`,
      userId,
      subject: cleanRequired(a.subject, "Subject", 140),
      category: a.category,
      orderId: a.orderId,
      status: "open",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("supportMessages", { ticketId, authorId: userId, fromStaff: false, body: cleanRequired(a.body, "Message", 4000), attachmentId: a.attachmentId, createdAt: now });
    return ticketId;
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireUser(ctx);
    return await ctx.db.query("supportTickets").withIndex("by_user", (q) => q.eq("userId", userId)).order("desc").collect();
  },
});

export const mineDetail = query({
  args: { ticketId: v.id("supportTickets") },
  handler: async (ctx, { ticketId }) => {
    const { userId } = await requireUser(ctx);
    const t = await ctx.db.get(ticketId);
    if (!t || t.userId !== userId) return null;
    return { ...t, messages: await messagesFor(ctx, ticketId) };
  },
});

export const reply = mutation({
  args: { ticketId: v.id("supportTickets"), body: v.string(), attachmentId: v.optional(v.id("_storage")) },
  handler: async (ctx, a) => {
    const { userId } = await requireUser(ctx);
    await rateLimit(ctx, `ticketmsg:${userId}`, 30, 60 * 60 * 1000);
    const t = await ctx.db.get(a.ticketId);
    if (!t || t.userId !== userId) fail("Ticket not found");
    if (t.status === "closed") fail("This ticket is closed. Please open a new one.");
    await checkAttachment(ctx, a.attachmentId);
    await ctx.db.insert("supportMessages", { ticketId: t._id, authorId: userId, fromStaff: false, body: cleanRequired(a.body, "Message", 4000), attachmentId: a.attachmentId, createdAt: Date.now() });
    await ctx.db.patch(t._id, { status: t.status === "waiting_customer" || t.status === "resolved" ? "open" : t.status, updatedAt: Date.now() });
    return null;
  },
});

export const closeMine = mutation({
  args: { ticketId: v.id("supportTickets") },
  handler: async (ctx, { ticketId }) => {
    const { userId } = await requireUser(ctx);
    const t = await ctx.db.get(ticketId);
    if (!t || t.userId !== userId) fail("Ticket not found");
    await ctx.db.patch(ticketId, { status: "closed", updatedAt: Date.now() });
    return null;
  },
});

/* ---------- staff ---------- */

export const adminList = query({
  args: { status: v.optional(v.union(v.literal("all"), ticketStatus)) },
  handler: async (ctx, { status }) => {
    await requireStaff(ctx);
    let rows: Doc<"supportTickets">[] =
      status && status !== "all"
        ? await ctx.db.query("supportTickets").withIndex("by_status", (q) => q.eq("status", status)).order("desc").collect()
        : await ctx.db.query("supportTickets").order("desc").take(500);
    rows = rows.sort((a, b) => b.updatedAt - a.updatedAt);
    return await Promise.all(
      rows.map(async (t) => {
        const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", t.userId)).unique();
        const a = t.assignedTo ? await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", t.assignedTo!)).unique() : null;
        return { ...t, customerEmail: p?.email ?? "", customerName: p?.fullName ?? "", assignee: a?.fullName || a?.email };
      }),
    );
  },
});

export const adminDetail = query({
  args: { ticketId: v.id("supportTickets") },
  handler: async (ctx, { ticketId }) => {
    await requireStaff(ctx);
    const t = await ctx.db.get(ticketId);
    if (!t) return null;
    const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", t.userId)).unique();
    const order = t.orderId ? await ctx.db.get(t.orderId) : null;
    const staff = [
      ...(await ctx.db.query("profiles").withIndex("by_role", (q) => q.eq("role", "admin")).collect()),
      ...(await ctx.db.query("profiles").withIndex("by_role", (q) => q.eq("role", "staff")).collect()),
    ].map((s) => ({ userId: s.userId, name: s.fullName || s.email }));
    return { ...t, customer: p ? { email: p.email, fullName: p.fullName, phone: p.phone } : null, orderNumber: order?.orderNumber, messages: await messagesFor(ctx, ticketId), staff };
  },
});

export const adminReply = mutation({
  args: { ticketId: v.id("supportTickets"), body: v.string(), status: v.optional(ticketStatus) },
  handler: async (ctx, a) => {
    const { userId } = await requireStaff(ctx);
    const t = await ctx.db.get(a.ticketId);
    if (!t) fail("Ticket not found");
    await ctx.db.insert("supportMessages", { ticketId: t._id, authorId: userId, fromStaff: true, body: cleanRequired(a.body, "Message", 4000), createdAt: Date.now() });
    await ctx.db.patch(t._id, { status: a.status ?? "waiting_customer", updatedAt: Date.now(), assignedTo: t.assignedTo ?? userId });
    await notify(ctx, t.userId, `Support reply: ${t.subject}`, "Our team replied to your support ticket.", `/account/support/${t._id}`);
    return null;
  },
});

export const adminUpdate = mutation({
  args: { ticketId: v.id("supportTickets"), status: v.optional(ticketStatus), assignedTo: v.optional(v.id("users")) },
  handler: async (ctx, a) => {
    const { userId } = await requireStaff(ctx);
    const t = await ctx.db.get(a.ticketId);
    if (!t) fail("Ticket not found");
    const patch: Partial<Doc<"supportTickets">> = { updatedAt: Date.now() };
    if (a.status) patch.status = a.status;
    if (a.assignedTo) patch.assignedTo = a.assignedTo;
    await ctx.db.patch(t._id, patch);
    await audit(ctx, userId, "ticket.updated", "ticket", t._id, a);
    return null;
  },
});
