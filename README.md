# MEGATRON.SHOP — Digital Products Marketplace

A digital-goods store built with **Vite + React + TypeScript + Tailwind CSS** on a **Convex** backend (database, auth, file storage, server functions). It sells AI subscriptions, prompt vaults, e-books and courses. Customers pay by **CCP, BaridiMob or Binance Pay**, the team verifies each payment by hand, and delivery goes to the order page and WhatsApp.

> The design uses no photos or image files. The hero laptop, phone and earbuds, the app tiles and all product art are drawn with CSS and inline SVG. Product glyphs are original, simplified drawings, not official logos.

---

## 1. Quick start (local)

Requirements: Node 20+.

```bash
npm install

# 1) Create or link a Convex deployment. This writes .env.local with VITE_CONVEX_URL.
npx convex dev            # log in when asked; keep this terminal running

# 2) In a second terminal, generate auth keys and set them on the deployment (run once per deployment)
npm run setup:auth-keys -- http://localhost:5173

# 3) Load the demo catalog (20 products, 8 categories, settings, coupon WELCOME10)
npx convex run seed:run

# 4) Start the frontend
npm run dev:frontend      # http://localhost:5173
```

`npm run dev` runs the frontend and `convex dev` together.

### Create your admin account
1. Register on the website (`/register`) with your email.
2. Promote yourself. This only works from the CLI or the Convex dashboard and can never be done from the browser:
   ```bash
   npx convex run seed:makeAdmin '{"email":"you@example.com"}'
   ```
3. Open `/admin`. To add more admins or staff, use **Admin → Staff & Permissions**.

### Before going live (Admin → Settings)
- Enter your real **CCP / BaridiMob / Binance Pay** details. The seed fills them with clearly marked `⚠ NOT CONFIGURED` placeholders.
- Set your **WhatsApp number**, support email and Telegram.
- Review every product, plan, price and supplier. All seeded products are flagged **Demo**.
- Turn **Demo mode** off to remove the banner.

---

## 2. Configuration

| Where | Variable | Purpose |
|---|---|---|
| `.env.local` (written by `convex dev`) | `VITE_CONVEX_URL` | Frontend → Convex URL |
| `.env.local` (optional) | `VITE_SITE_URL` | Canonical / Open Graph base URL |
| Convex env (`npx convex env set`) | `JWT_PRIVATE_KEY`, `JWKS` | Auth token signing (set by `npm run setup:auth-keys`) |
| Convex env | `SITE_URL` | Your frontend URL |
| Convex env (optional) | `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM` | Turns on **email verification at sign-up** and **password reset by email** through [Resend](https://resend.com) |

Without `AUTH_RESEND_KEY`, accounts work with email and password only. The "Forgot password" page then says honestly that reset is not enabled and points to support. Nothing is faked.

No secrets are in the frontend code. The Convex deploy key and the auth private key stay on the server.

---

## 3. Deployment (going live)

The live site has two parts: the **Convex production backend** and a **static frontend** on Vercel (recommended) or Netlify. Both config files are ready: `vercel.json` and `netlify.toml`. Each sets the build command, SPA routing and **security headers**: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy and COOP.

**Step 1: Convex account and production deployment (once)**
```bash
npx convex login        # opens the browser; sign in or create a free Convex account
npx convex dev          # choose "create a new project"; this links the folder to your Convex project
```
`npx convex dev` gives you a cloud **development** deployment for testing. Production is created on the first deploy.

**Step 2: Push code to GitHub, then create the site on Vercel**
1. Push this folder to a private GitHub repository. `.gitignore` already excludes `.env.local` and `node_modules`.
2. In the Convex dashboard → your project → **Production** → Settings → **Generate Production Deploy Key**, with the `deployment:deploy` permission.
3. Vercel → New Project → import the repository. Under Environment Variables, add `CONVEX_DEPLOY_KEY` = that key, for **Production only**.
4. Deploy. `vercel.json` already sets the build command to `npx convex deploy --cmd 'npm run build'`. That command pushes the backend and builds the frontend with the right `VITE_CONVEX_URL` automatically.

(Netlify: same steps. `netlify.toml` already holds the build command, so add `CONVEX_DEPLOY_KEY` in Site settings.)

**Step 3: Configure the production backend (once, from your computer)**
```bash
npm run setup:auth-keys -- https://your-domain.com --prod     # JWT keys + SITE_URL on PRODUCTION
npx convex run --prod seed:run                                 # optional: categories, settings, demo catalog
# register your account on the live site, then:
npx convex run --prod seed:makeAdmin '{"email":"you@example.com"}'
```

**Step 4: Fill in the store in /admin**, then run the launch check:
```bash
npm run check:prod
```
`check:prod` lists everything that is still missing: auth keys, https SITE_URL, an admin account, real CCP / BaridiMob / Binance details (not the placeholders), WhatsApp number, demo mode off and no demo products for sale. Launch when it says `"ready": true`.

**Step 5: Domain and SEO**
- Add your domain in Vercel → Domains (HTTPS is automatic). If the domain changes, re-run step 3's `setup:auth-keys` with the new URL.
- Replace `https://megatron.shop` in `public/robots.txt` and `public/sitemap.xml` if your domain is different.

**Safety notes for production**
- Never run `npm run test:e2e` against production. It creates test accounts and orders.
- `seed:makeAdmin`, `seed:run` and `readiness:check` are internal functions. They can only be run by someone holding your Convex login or deploy key, never from the website (the test suite checks this).
- Keep `CONVEX_DEPLOY_KEY` only in Vercel/Netlify settings. Never put it in the code or in a `VITE_` variable.
- Right after sign-in, Convex Auth briefly swaps the login token. Reloading during that fraction of a second shows a browser "Leave site?" prompt. This is intentional: it prevents users from being signed out.

---

## 4. Architecture

```
convex/                    ← backend (all business rules are enforced here)
  schema.ts                database schema: 24 app tables + auth tables, with indexes
  auth.ts / auth.config.ts / http.ts   Convex Auth (password, optional email OTP)
  lib.ts                   requireUser / requireStaff / requireAdmin, audit log, rate limiter, sanitising
  catalog.ts               PUBLIC catalog (strips cost and supplier fields), settings, newsletter
  orders.ts                customer: create order, coupon preview, upload, submit payment, cancel, confirm
  orderFlow.ts             status machine, stock reserve/release, coupon evaluation
  adminOrders.ts           staff: confirm/reject payment, process, deliver (+ auto-assign keys), complete, cancel, refund
  adminCatalog.ts          admin: products, plans/pricing/commission, categories
  suppliers.ts / inventory.ts / coupons.ts / finance.ts / support.ts / admin.ts / account.ts
  seed.ts                  demo data + makeAdmin (internal: CLI only)
src/
  components/              UI kit, layout (navbar, footer, mobile nav), ProductIcon (SVG art), store sections
  pages/                   storefront, auth, cart, checkout
  pages/account/           customer dashboard (overview, orders, order detail + payment, profile, tickets)
  pages/admin/             admin dashboard (all 14 sections)
scripts/
  generate-auth-keys.mjs   sets the auth keys on your deployment
  e2e-workflow.mjs         end-to-end business + security test against a real deployment
convex/readiness.ts        pre-launch checklist (npm run check:local / check:prod)
vercel.json / netlify.toml hosting: build command, SPA routing, security headers
```

### About the "SQL migrations / RLS" items in the brief
The brief was written for Supabase, but you asked for **Convex**, which is not SQL. The equivalents are:
- **Schema and migrations:** `convex/schema.ts` is the typed schema. `npx convex deploy` validates existing data against it and applies it.
- **Row Level Security:** the browser never queries tables directly. It can only call server functions, and every function checks access before touching data. `requireUser` returns only rows owned by the caller, and `requireStaff` / `requireAdmin` read the role **from the database on every call**. The client's own idea of its role is never used.
- **Transactions:** every Convex mutation is an ACID transaction. Order creation, stock reservation and coupon use either all commit or none do.

### Security summary
- Passwords are hashed by Convex Auth (Scrypt) and never stored in plain text. Changing a password signs out the other sessions.
- Roles (`customer` / `staff` / `admin`) live only in `profiles.role`. Admin can only be bootstrapped through an internal CLI function.
- Public catalog responses drop purchase price, extra costs, commission and supplier fields. The test suite checks this.
- Delivery content and payment proofs are returned only to the order's owner and to staff. In admin lists, license keys are masked, and every "reveal" is written to the audit log.
- Uploads are limited to PNG, JPG, WEBP, PDF (and TXT for tickets) up to 5 MB, checked on the server. Rejected files are deleted.
- Prices, totals and coupons are always recomputed on the server. The cart only stores ids and quantities.
- Database-backed rate limits cover orders, payment submissions, uploads, tickets and newsletter sign-ups. Convex Auth also rate-limits failed sign-ins.
- An audit log records every order status change, price change, role change, stock adjustment and secret reveal.
- No payment is ever auto-confirmed. There is no fake payment gateway.

### Order workflow
`Pending Payment → Payment Review → Paid → Processing → Delivered → Completed`, plus `Payment Rejected` (the customer can resubmit), `Cancelled`, `Refunded` and `Delivery Failed`. The server rejects any transition outside this map.

Stock is **reserved when the order is placed**. It is released on rejection or cancellation, and on refund only if the item was never delivered (or the admin chooses to restock).

### Financial engine
- Each plan stores its selling price, supplier purchase price, additional costs and commission (fixed, percentage of cost, or a manual amount). The editor shows **Gross = selling − purchase** and **Net = selling − purchase − additional costs**, plus a suggested price (purchase + costs + commission).
- Order items keep a snapshot of their costs, so later price edits don't change past profit.
- Every money event is a row in the ledger (`financialTransactions`) in its **original currency**: sale (when payment is confirmed), refund, expense, or supplier payment. Each row records the manual exchange rate at that moment for reference.
- Reports are **always grouped by currency**. Totals in different currencies are never added together. A cart with mixed currencies is blocked at checkout.
- Supplier payments are tracked as cash flow only. Their cost is already counted when the sale is confirmed, so it is not counted twice.

---

## 5. Testing report

All of the following were run for real in this workspace against a local Convex deployment.

**`npm run test:e2e`** (`scripts/e2e-workflow.mjs`): **64 / 64 checks pass.** It uses real sign-ups through Convex Auth and real function calls. It covers:
registration and sign-in (wrong password rejected) · customers blocked from admin functions · public catalog leaks no cost or supplier fields · category filter · server-side coupon validation · server-computed totals · out-of-stock and over-quantity orders blocked · payment submission (stays "submitted", never auto-verified) · **customers cannot see each other's orders, deliveries or tickets** · admin promotion only through the CLI · confirm payment → paid · illegal status transitions blocked · processing → delivered → customer confirms → completed · full status history · notifications · **revenue and net profit in reports change by exactly the order total and its margin** · license keys: add 3 keys → stock 3, order 2 → stock 1, reject → stock 3, resubmit → stock 1, deliver → 2 keys assigned, secrets masked · refund lowers revenue · support ticket thread · **security attacks**: signed-out visitors cannot order, upload or read orders; a customer cannot make themselves admin, edit payment details, read finance or suppliers, confirm their own payment, or set their own price; internal functions (makeAdmin, seed, readiness) cannot be called from the web; staff can work orders but cannot read finance or change roles; disabled accounts are locked out.

**Browser (headless Chrome, real UI clicks):**
- Customer: register → redirect to account → product page → Buy Now → checkout (validation, BaridiMob) → place order → order page → submit transaction reference → "Under review".
- Admin: sign in → `/admin` → open the order → confirm payment → start processing → deliver (modal) → mark completed. The overview and reports show the updated figures.
- Every admin page (all 14 sections), the homepage and the mobile homepage loaded with **zero console errors**.
- **Production build with the real security headers** from `vercel.json`: the full customer → admin → delivery flow, all 14 admin pages and the store/account pages ran with **zero CSP violations and zero console errors**.
- `npm run typecheck` and `npm run build` pass. `npm audit` finds 0 vulnerabilities.

Re-run the suite against any **non-production** deployment with `npm run test:e2e`. It creates test accounts and orders.

---

## 6. Known limitations

- **Email:** sign-up verification and password reset by email need a Resend key (`AUTH_RESEND_KEY`). Without it, password reset goes through support. Order status updates appear in the customer's account (notifications) and through the WhatsApp links. No email or SMS is sent automatically.
- **WhatsApp:** delivery "via WhatsApp" means staff send the message. The app gives one-click `wa.me` links with the order prefilled. There is no WhatsApp API integration.
- **Payment proof links:** proofs are only returned to the owner and staff, but Convex storage URLs are unguessable *bearer* links. Anyone who is given the exact URL can open it.
- **Scale:** the admin overview and reports compute totals on the fly. That works well for thousands of orders. Past roughly 10k orders, add pre-aggregated counters (for example `@convex-dev/aggregate`).
- **Exchange rates** are entered manually and stored for reference only. Reports never convert currencies.
- **Logos:** product art is made of original SVG glyphs, not official brand logos. Swap in approved assets only if you have the rights.
- **"100% Guaranteed WhatsApp Delivery"** is your marketing copy (Master Vaults section, `src/components/store/HomeSections.tsx`). Make sure you can honour it, or soften it.
- `AGENTS.md` and `CLAUDE.md` in the project root were generated by the Convex CLI (guidance for AI coding tools). You can delete them.
