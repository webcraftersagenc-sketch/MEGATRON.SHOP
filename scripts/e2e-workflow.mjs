// End-to-end business workflow test against a REAL Convex deployment (local or cloud dev).
// Usage: node scripts/e2e-workflow.mjs        (reads VITE_CONVEX_URL from .env.local)
// It creates test accounts with random emails and real orders. Do NOT run against production.
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const api = anyApi;
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const URL_ = process.env.CONVEX_URL ?? env.VITE_CONVEX_URL;
const convexCli = fileURLToPath(new URL("../node_modules/convex/bin/main.js", import.meta.url));

let passed = 0;
let failed = 0;
function check(name, cond, extra = "") {
  if (cond) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ✖ ${name} ${extra}`);
  }
}
async function expectError(name, fn, match) {
  try {
    await fn();
    check(name, false, "(no error thrown)");
  } catch (e) {
    const msg = String(e?.data ?? e?.message ?? e);
    check(name, match ? msg.includes(match) : true, `(got: ${msg.slice(0, 120)})`);
  }
}

const rand = Math.random().toString(36).slice(2, 8);
async function signUp(email, name) {
  const c = new ConvexHttpClient(URL_);
  const res = await c.action(api.auth.signIn, { provider: "password", params: { email, password: "Test12345", name, flow: "signUp" } });
  if (!res?.tokens?.token) throw new Error("sign-up did not return a token: " + JSON.stringify(res));
  c.setAuth(res.tokens.token);
  return c;
}

console.log(`\nMEGATRON.SHOP workflow test → ${URL_}\n`);

console.log("1. Registration & authentication");
const customer = await signUp(`customer-${rand}@test.local`, "Test Customer");
const me = await customer.query(api.account.me, {});
check("customer registered and profile created", me?.email === `customer-${rand}@test.local`);
check("new account role is customer", me?.role === "customer");
await expectError("customer cannot read admin overview", () => customer.query(api.admin.overview, { currency: "DZD", days: 7 }), "permission");
await expectError("customer cannot confirm payments", () => customer.mutation(api.adminOrders.list, {}), "");
const signIn = await new ConvexHttpClient(URL_).action(api.auth.signIn, { provider: "password", params: { email: `customer-${rand}@test.local`, password: "Test12345", flow: "signIn" } });
check("sign-in with password returns a session token", Boolean(signIn?.tokens?.token));
await expectError("sign-in with wrong password fails", () =>
  new ConvexHttpClient(URL_).action(api.auth.signIn, { provider: "password", params: { email: `customer-${rand}@test.local`, password: "Wrong12345", flow: "signIn" } }),
);

console.log("\n2. Browsing (public catalog)");
const anon = new ConvexHttpClient(URL_);
const products = await anon.query(api.catalog.products, {});
check("catalog lists products", products.length >= 12, `(${products.length})`);
const json = JSON.stringify(products) + JSON.stringify(await anon.query(api.catalog.product, { slug: "chatgpt-plus" }));
check("public catalog never exposes purchase price / supplier", !/purchasePrice|additionalCosts|supplierId|commission/.test(json));
const aiTools = await anon.query(api.catalog.products, { categorySlug: "ai-tools" });
check("category filter works", aiTools.length > 0 && aiTools.every((p) => p.category.slug === "ai-tools"));
const chatgpt = await anon.query(api.catalog.product, { slug: "chatgpt-plus" });
const variant = chatgpt.variants[0];
check("product details page data loads", chatgpt.features.length > 0 && variant.price > 0);

console.log("\n3. Checkout");
const preview = await customer.query(api.orders.previewCoupon, { code: "welcome10", subtotal: variant.price, currency: "DZD" });
check("coupon validated server-side", preview.ok && preview.discount === variant.price * 0.1);
const bad = await customer.query(api.orders.previewCoupon, { code: "NOPE", subtotal: variant.price, currency: "DZD" });
check("invalid coupon rejected", bad.ok === false);
const customerInfo = { fullName: "Test Customer", email: `customer-${rand}@test.local`, phone: "+213555000111", country: "Algeria" };
const { orderId, orderNumber } = await customer.mutation(api.orders.create, {
  items: [{ variantId: variant._id, quantity: 1 }],
  customer: customerInfo,
  paymentMethod: "baridimob",
  couponCode: "WELCOME10",
  saveToProfile: true,
});
check("order created", Boolean(orderId) && orderNumber.startsWith("MS-"));
let detail = await customer.query(api.orders.mineDetail, { orderId });
check("order starts as pending_payment", detail.status === "pending_payment");
check("total computed on server (price − 10%)", detail.total === variant.price * 0.9, `(${detail.total})`);
check("customer order view hides cost data", !/unitPurchasePrice|unitAdditionalCosts/.test(JSON.stringify(detail)));
await expectError("client cannot order an unavailable product", () =>
  customer.mutation(api.orders.create, { items: [{ variantId: variant._id, quantity: 3 }], customer: customerInfo, paymentMethod: "ccp" }),
);

console.log("\n4. Payment submission");
await customer.mutation(api.orders.submitPayment, { orderId, reference: "BM-TEST-123456" });
detail = await customer.query(api.orders.mineDetail, { orderId });
check("payment submitted → payment_review", detail.status === "payment_review");
check("payment recorded as submitted (not auto-verified)", detail.payments[0]?.status === "submitted");

console.log("\n5. Isolation between customers");
const other = await signUp(`other-${rand}@test.local`, "Other Customer");
check("another customer cannot read this order", (await other.query(api.orders.mineDetail, { orderId })) === null);
await expectError("another customer cannot submit payment on it", () => other.mutation(api.orders.submitPayment, { orderId, reference: "x" }), "not found");

console.log("\n6. Admin verification & fulfilment");
const admin = await signUp(`admin-${rand}@test.local`, "Test Admin");
await expectError("fresh account is not admin", () => admin.query(api.admin.overview, { currency: "DZD", days: 7 }), "permission");
execFileSync(process.execPath, [convexCli, "run", "seed:makeAdmin", JSON.stringify({ email: `admin-${rand}@test.local` })], { stdio: "pipe" });
check("admin promoted via CLI (server-side only)", (await admin.query(api.account.me, {})).role === "admin");
const before = await admin.query(api.finance.report, {});
const dzdBefore = before.summary.find((s) => s.currency === "DZD") ?? { revenue: 0, netProfit: 0, orders: 0 };

await admin.mutation(api.adminOrders.confirmPayment, { orderId, note: "Verified in BaridiMob app" });
check("admin confirmed payment → paid", (await customer.query(api.orders.mineDetail, { orderId })).status === "paid");
await expectError("invalid transition (paid → completed) blocked", () => admin.mutation(api.adminOrders.markCompleted, { orderId }), "Cannot change");
await admin.mutation(api.adminOrders.startProcessing, { orderId });
await admin.mutation(api.adminOrders.deliver, { orderId, content: "Login: demo@example.com\nPassword: (demo)", channel: "website", useInventory: false });
detail = await customer.query(api.orders.mineDetail, { orderId });
check("order delivered", detail.status === "delivered");
check("customer sees delivery content", detail.deliveries[0]?.content.includes("demo@example.com"));
check("other customer still cannot see delivery", (await other.query(api.orders.mineDetail, { orderId })) === null);
await customer.mutation(api.orders.confirmReceived, { orderId });
detail = await customer.query(api.orders.mineDetail, { orderId });
check("customer confirmed → completed", detail.status === "completed");
check("status history recorded", detail.history.map((h) => h.status).join(">") === "pending_payment>payment_review>paid>processing>delivered>completed", detail.history.map((h) => h.status).join(">"));
const dash = await customer.query(api.account.dashboard, {});
check("customer notified on paid, processing, delivered", dash.activity.length === 3, `(${dash.activity.length})`);

console.log("\n7. Financial reports");
const adminOrder = await admin.query(api.adminOrders.get, { orderId });
const after = await admin.query(api.finance.report, {});
const dzd = after.summary.find((s) => s.currency === "DZD");
check("revenue increased by order total", Math.round(dzd.revenue - dzdBefore.revenue) === Math.round(adminOrder.total), `(${dzd.revenue - dzdBefore.revenue} vs ${adminOrder.total})`);
check("net profit = total − (purchase + additional costs)", Math.round(dzd.netProfit - dzdBefore.netProfit) === Math.round(adminOrder.total - adminOrder.cost));
check("cost snapshot matches seeded purchase price + 100", adminOrder.cost === Math.round(variant.price * 0.8) + 100, `(${adminOrder.cost})`);
const ov = await admin.query(api.admin.overview, { currency: "DZD", days: 7 });
check("admin overview reflects database", ov.metrics.totalOrders >= 1 && ov.metrics.revenue >= adminOrder.total);

console.log("\n8. License-key inventory flow");
let win = await anon.query(api.catalog.product, { slug: "windows-11-pro" });
let wv = win.variants[0];
// make the test repeatable: void keys left over from earlier runs, then zero the stock
for (const it of (await admin.query(api.inventory.variantDetail, { variantId: wv._id })).items.filter((i) => i.status === "available"))
  await admin.mutation(api.inventory.voidItem, { itemId: it._id, reason: "test reset" });
const leftover = (await anon.query(api.catalog.product, { slug: "windows-11-pro" })).variants[0].stockLeft;
if (leftover > 0) await admin.mutation(api.inventory.adjustStock, { variantId: wv._id, delta: -leftover, reason: "test reset" });
win = await anon.query(api.catalog.product, { slug: "windows-11-pro" });
wv = win.variants[0];
check("tracked product starts out of stock", wv.available === false);
await expectError("out-of-stock product cannot be ordered", () =>
  customer.mutation(api.orders.create, { items: [{ variantId: wv._id, quantity: 1 }], customer: customerInfo, paymentMethod: "ccp" }), "out of stock");
await admin.mutation(api.inventory.addItems, { variantId: wv._id, kind: "license_key", secrets: `KEY-AAAA-${rand}\nKEY-BBBB-${rand}\nKEY-CCCC-${rand}` });
check("adding 3 keys sets stock to 3", (await anon.query(api.catalog.product, { slug: "windows-11-pro" })).variants[0].stockLeft === 3);
const o2 = await customer.mutation(api.orders.create, { items: [{ variantId: wv._id, quantity: 2 }], customer: customerInfo, paymentMethod: "ccp" });
check("ordering 2 reserves stock (3 → 1)", (await anon.query(api.catalog.product, { slug: "windows-11-pro" })).variants[0].stockLeft === 1);
await customer.mutation(api.orders.submitPayment, { orderId: o2.orderId, reference: "CCP-998877" });
await admin.mutation(api.adminOrders.rejectPayment, { orderId: o2.orderId, note: "Amount not received" });
check("rejected payment releases stock (1 → 3)", (await anon.query(api.catalog.product, { slug: "windows-11-pro" })).variants[0].stockLeft === 3);
await customer.mutation(api.orders.submitPayment, { orderId: o2.orderId, reference: "CCP-998878" });
check("resubmission re-reserves stock (3 → 1)", (await anon.query(api.catalog.product, { slug: "windows-11-pro" })).variants[0].stockLeft === 1);
await admin.mutation(api.adminOrders.confirmPayment, { orderId: o2.orderId });
await admin.mutation(api.adminOrders.deliver, { orderId: o2.orderId, channel: "website", useInventory: true });
const d2 = await customer.query(api.orders.mineDetail, { orderId: o2.orderId });
check("2 keys delivered from inventory", (d2.deliveries[0].content.match(/KEY-/g) ?? []).length === 2);
const inv = await admin.query(api.inventory.variantDetail, { variantId: wv._id });
check("admin inventory list masks secrets", inv.items.every((i) => !i.masked.includes(rand)));

console.log("\n9. Refund");
const r0 = (await admin.query(api.finance.report, {})).summary.find((s) => s.currency === "DZD");
await admin.mutation(api.adminOrders.refund, { orderId: o2.orderId, reason: "Key did not activate", restock: false });
const r1 = (await admin.query(api.finance.report, {})).summary.find((s) => s.currency === "DZD");
const o2total = (await admin.query(api.adminOrders.get, { orderId: o2.orderId })).total;
check("refund reduces revenue by order total", Math.round(r0.revenue - r1.revenue) === Math.round(o2total));
check("refund status recorded", (await customer.query(api.orders.mineDetail, { orderId: o2.orderId })).status === "refunded");

console.log("\n10. Support tickets");
const tId = await customer.mutation(api.support.create, { subject: "Question", category: "Order issue", body: "Hello, testing.", orderId });
await admin.mutation(api.support.adminReply, { ticketId: tId, body: "Hi! We're on it." });
const t = await customer.query(api.support.mineDetail, { ticketId: tId });
check("ticket thread has customer + staff messages", t.messages.length === 2 && t.messages[1].fromStaff && t.status === "waiting_customer");
check("other customer cannot read ticket", (await other.query(api.support.mineDetail, { ticketId: tId })) === null);

console.log("\n11. Security attacks");
const evil = new ConvexHttpClient(URL_); // not signed in
await expectError("signed-out visitor cannot list their orders", () => evil.query(api.orders.mine, {}), "sign in");
await expectError("signed-out visitor cannot get an upload URL", () => evil.mutation(api.orders.generateUploadUrl, {}), "sign in");
await expectError("signed-out visitor cannot place an order", () =>
  evil.mutation(api.orders.create, { items: [{ variantId: variant._id, quantity: 1 }], customer: customerInfo, paymentMethod: "ccp" }), "sign in");
await expectError("customer cannot make themselves admin", () => customer.mutation(api.admin.setRole, { email: `customer-${rand}@test.local`, role: "admin" }), "permission");
await expectError("customer cannot change store settings / payment details", () =>
  customer.mutation(api.admin.saveSettings, { values: { payment_ccp_instructions: "send money to attacker" } }), "permission");
await expectError("customer cannot read finance reports", () => customer.query(api.finance.report, {}), "permission");
await expectError("customer cannot read suppliers", () => customer.query(api.suppliers.list, {}), "permission");
await expectError("customer cannot confirm their own payment", () => customer.mutation(api.adminOrders.confirmPayment, { orderId }), "permission");
await expectError("customer cannot set their own price (extra fields rejected)", () =>
  customer.mutation(api.orders.create, { items: [{ variantId: variant._id, quantity: 1, price: 1 }], customer: customerInfo, paymentMethod: "ccp" }));
await expectError("internal admin-promotion function is not callable from the web", () => customer.mutation(api.seed.makeAdmin, { email: `customer-${rand}@test.local` }));
await expectError("internal seed function is not callable from the web", () => evil.mutation(api.seed.run, {}));
await expectError("internal readiness check is not callable from the web", () => evil.query(api.readiness.check, {}));
// staff role: can work orders, but not money or settings
await admin.mutation(api.admin.setRole, { email: `other-${rand}@test.local`, role: "staff" });
check("staff can open the order queue", Array.isArray(await other.query(api.adminOrders.list, {})));
await expectError("staff cannot read finance reports", () => other.query(api.finance.report, {}), "permission");
await expectError("staff cannot change roles", () => other.mutation(api.admin.setRole, { email: `other-${rand}@test.local`, role: "admin" }), "permission");
await admin.mutation(api.admin.setRole, { email: `other-${rand}@test.local`, role: "customer" });
// disabled account is locked out server-side
const otherProfile = await other.query(api.account.me, {});
await admin.mutation(api.admin.setCustomerDisabled, { profileId: otherProfile._id, disabled: true });
await expectError("disabled account is blocked", () => other.query(api.orders.mine, {}), "disabled");
await admin.mutation(api.admin.setCustomerDisabled, { profileId: otherProfile._id, disabled: false });
check("re-enabled account works again", Array.isArray(await other.query(api.orders.mine, {})));

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
