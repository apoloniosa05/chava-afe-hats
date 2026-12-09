# CHAVA HATS × AFE HATS — U.S. E-Commerce Platform

**Concept:** *"Dos marcas, dos amigos, una familia"*  
Production-ready U.S. streetwear e-commerce storefront built on top of the original **CHAVA HATS × AFE HATS** visual identity, powered by React + TypeScript + Vite + Vercel Serverless Functions + Supabase PostgreSQL + Stripe Checkout + Stripe Tax + Resend.

---

## 1. Tech Stack

- **Frontend:** React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide React, React Router v7
- **Backend / Serverless:** Vercel Node.js Functions (Fluid Compute, Web API `Request`/`Response`, `api/` strictly capped at 10 functions)
- **Database & Auth:** Supabase PostgreSQL + Row Level Security (RLS) + Atomic `SECURITY DEFINER` Inventory RPCs + Supabase Auth (with TOTP MFA for admins) + Supabase Storage (`products` bucket)
- **Payments & Tax:** Hosted Stripe Checkout (USD; Visa, Mastercard, Amex, Discover, Apple Pay, Google Pay, Link), Stripe Refunds, Stripe Webhooks (idempotent + signature-verified), Stripe Tax (`automatic_tax`)
- **Shipping:** 100% Manual Owner-Managed Shipping Rules & Coverage Zones (Contiguous U.S., Alaska, Hawaii, U.S. Territories) — zero external carrier APIs
- **Transactional Email:** Resend with branded HTML templates and `email_logs` deduplication/retry
- **Testing:** Vitest (unit & API tests) + Playwright (E2E browser tests)

---

## 2. Local Installation & Commands

Requirements: **Node.js `>= 20.19`** and **npm `>= 10`**.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Available scripts:

```bash
npm run dev          # Vite dev server + local /api/* serverless middleware (http://localhost:5173)
npm run typecheck    # Strict TypeScript check across src/, api/, server/
npm run lint         # ESLint across frontend, tests, and server
npm run test         # Vitest unit & API integration tests
npm run test:e2e     # Playwright end-to-end browser suite
npm run build        # Production TypeScript + Vite build into dist/
```

---

## 3. Supabase Setup

1. Create a Supabase project (or open your existing project).
2. Open **SQL Editor → New Query** and run the full contents of [`supabase/migrations/001_ecommerce_schema.sql`](supabase/migrations/001_ecommerce_schema.sql).
   - This migration is idempotent and safely upgrades any existing `products`, `product_variants`, and `product_images` tables, backfilling existing stock into `public.inventory` without inventing stock.
3. **Create your first Admin Owner user:**
   - In **Supabase → Authentication → Users**, click **Add User** (email + strong password, auto-confirm enabled).
   - Copy the created user's UUID (`auth.users.id`) and run in SQL Editor:
     ```sql
     insert into public.admin_users (auth_user_id, email, full_name, role, mfa_required, active)
     values ('<AUTH_USER_UUID>', '<ADMIN_EMAIL>', 'Store Owner', 'owner', true, true);
     ```
4. **Enable MFA (Recommended):**
   - Sign in at `/admin` with your admin email/password, open **Settings & Tax → Enable MFA**, scan the QR code in 1Password / Google Authenticator / Authy, and verify the 6-digit code.
5. **Backups Strategy:**
   - Enable Supabase **Daily Automated Backups** (Pro plan: Point-in-Time Recovery) in **Database → Backups**, and periodically export orders/catalog CSVs from `/admin`.
6. **Copy Credentials:**
   - `SUPABASE_URL` / `VITE_SUPABASE_URL` → Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` → `anon` / publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` → `service_role` secret key (**server-only, never `VITE_`**)

---

## 4. Stripe & Stripe Tax Setup

1. Create or open your **Stripe** account (USD business account).
2. **Test Mode vs Live Mode:**
   - Start with **Test Mode** (`pk_test_...`, `sk_test_...`) for Vercel **Development** and **Preview** environments.
   - Switch to **Live Mode** (`pk_live_...`, `sk_live_...`) ONLY in Vercel **Production** after completing [`docs/PRODUCTION_CHECKLIST.md`](docs/PRODUCTION_CHECKLIST.md).
3. **Payment Methods:**
   - In **Stripe Dashboard → Settings → Payment Methods**, enable **Cards** (Visa, Mastercard, American Express, Discover), **Apple Pay** (verify your production domain under Apple Pay settings), **Google Pay**, and **Link**.
4. **Webhook Endpoint:**
   - In **Stripe Dashboard → Developers → Webhooks → Add endpoint**:
     - URL: `https://<your-domain>/api/webhooks/stripe`
     - Subscribe to events:
       - `checkout.session.completed`
       - `checkout.session.async_payment_succeeded`
       - `checkout.session.async_payment_failed`
       - `checkout.session.expired`
       - `payment_intent.payment_failed`
       - `charge.refunded`
       - `charge.dispute.created`
   - Copy the **Signing secret (`whsec_...`)** into `STRIPE_WEBHOOK_SECRET`.
   - For local webhook testing, run: `stripe listen --forward-to localhost:5173/api/webhooks/stripe`.
5. **Stripe Tax (U.S. Sales Tax):**
   - In **Stripe Dashboard → Tax → Settings**, configure your **origin business address** and add **only the U.S. states where your business has tax nexus / active sales tax permits**.
   - Do **not** assume nexus in every state. Consult your CPA before enabling `stripe_tax_enabled` in `/admin → Settings & Tax`.

---

## 5. Resend Email Setup

1. Create a [Resend](https://resend.com) account and add your custom domain.
2. Add the DNS records (**SPF**, **DKIM**, **DMARC**) shown by Resend until the domain status is **Verified**.
3. Create an API key (`re_...`) and set:
   - `RESEND_API_KEY=re_...`
   - `STORE_EMAIL=orders@yourdomain.com` (must belong to your verified domain)
   - `STORE_NAME=CHAVA HATS × AFE HATS`

---

## 6. Vercel Deployment & Environments

1. Import the GitHub repository into **Vercel**:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
2. Configure **Environment Variables** separately per environment (**Development**, **Preview**, **Production**):
   - Keep **Test** Stripe keys (`pk_test_`, `sk_test_`) on **Preview** and **Development**.
   - Put **Live** Stripe keys (`pk_live_`, `sk_live_`) ONLY on **Production**.
   - Never prefix secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `CRON_SECRET`) with `VITE_`.
   - Set `CRON_SECRET` to a random 32+ character string so Vercel Cron authenticates `/api/cron/release-reservations`.
   - *Note on Vercel Hobby vs Pro Cron:* `vercel.json` defines a cron schedule (`*/15 * * * *`) which requires Vercel Pro for sub-daily intervals. On Hobby, change the cron schedule to daily (`0 3 * * *`)—the server also automatically calls `release_expired_reservations()` opportunistically on catalog and cart requests so expired holds never stay stuck.

---

## 7. Admin Panel User Manual (`/admin`)

1. **Sign In (`/admin`):** Log in with your Supabase `admin_users` email/password and TOTP MFA code.
2. **Dashboard:** Review daily/weekly/monthly/annual revenue, gross vs refunded totals, pending vs shipped orders, top-selling caps, low-stock/out-of-stock alerts, and estimated profit (computed when unit cost & actual shipping cost are entered).
3. **Products & Inventory:**
   - Add new caps, edit descriptions, regular/promo prices, tax codes, status (`active`, `out_of_stock`, `hidden`, `archived`), and upload product photos directly to Supabase Storage.
   - Use **Adjust Stock** for audited manual stock changes (never deletes order history).
4. **Orders & Manual Fulfillment:**
   - Search by order number, buyer name, or email; filter by fulfillment/payment status; export CSV.
   - Inspect shipping address (one-click **Copy**), print **Packing Slip**, update fulfillment status (`Confirmed → Processing → Ready to Ship → Shipped → Delivered`).
   - Register **Carrier Name, Tracking Number, Tracking URL, ETA, and Actual Shipping Cost** manually and optionally email tracking details to the buyer.
   - Issue **Full or Partial Stripe Refunds** (with optional inventory restock) and resend failed confirmation emails.
5. **Discounts:** Create percentage, fixed USD, or free-shipping promo codes with min subtotal, usage limits, and expiration dates.
6. **Manual Shipping Rules:** Toggle U.S. destinations (Contiguous U.S., Alaska, Hawaii, U.S. Territories) and configure flat-rate, free, free-over-subtotal, per-cap, or quantity-tier rules.
7. **Settings & Tax:** Update store contact info, toggle Live Checkout (`commerce_live_enabled`), manage Stripe Tax nexus registrations, review tax collected by state, edit and approve store policies/FAQ, and audit admin actions.
