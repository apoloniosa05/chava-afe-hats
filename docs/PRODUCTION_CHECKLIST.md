# Production Launch Checklist — CHAVA HATS × AFE HATS

## 1. Implementation Status Matrix

| Area | Status | Notes |
| :--- | :--- | :--- |
| Original Storefront Identity & Home Page | **Implemented & Preserved** | Colors, fonts, logos, sections, Spanish editorial copy preserved |
| PostgreSQL Schema, RLS & Atomic Stock RPCs | **Implemented** | Located in `supabase/migrations/001_ecommerce_schema.sql` |
| Server Cart Validation, Shipping & Discount Engines | **Implemented & Unit-Tested** | Integer-cent math, server-side re-validation before Stripe |
| Hosted Stripe Checkout, Refunds & Signed Webhooks | **Implemented & Mock-Tested** | Live execution requires real Stripe credentials & webhook secret |
| Manual U.S. Shipping & Manual Tracking System | **Implemented & Tested** | Zero external carrier APIs (`Shippo`/`EasyPost`/`USPS`/`UPS`/`FedEx` excluded) |
| Stripe Tax Integration & Tax Nexus Reporting | **Implemented** | Requires owner tax nexus configuration in Stripe + Admin |
| Transactional Emails via Resend | **Implemented & Mock-Tested** | Requires verified domain & `RESEND_API_KEY` |
| Private Admin Panel (`/admin`) + MFA | **Implemented** | Protected by Supabase Auth JWT + `admin_users` RBAC + TOTP MFA |
| Store Policies & FAQ | **Implemented (Draft)** | Marked `approved_by_owner: false` until owner approves |

---

## 2. Pending Owner Configurations Before Enabling Live Sales

Complete every item below **in order** before turning on `Enable Live Checkout` in `/admin → Settings & Tax`:

1. **Run Database Migration:**
   - Execute `supabase/migrations/001_ecommerce_schema.sql` in Supabase SQL Editor.
   - Create your owner account in Supabase Auth and insert it into `public.admin_users`.
   - Enable TOTP MFA inside `/admin → Settings & Tax`.
2. **Verify Real Catalog Prices & Inventory:**
   - Confirm every cap's USD regular price, promo price (if any), and exact physical stock count in `/admin → Products`.
   - Ensure no active product has `$0` or unconfirmed stock.
3. **Configure Manual U.S. Shipping Rates & Zones:**
   - In `/admin → Shipping`, enable the exact U.S. destinations you serve (Contiguous U.S., Alaska, Hawaii, U.S. Territories).
   - Add at least one active shipping rule (e.g., flat rate, free over threshold, per-item). Checkout stays blocked until at least one active rule exists.
4. **Configure Sales Tax Nexus (Stripe Tax):**
   - Verify with a U.S. CPA which states require sales tax collection.
   - Register your origin address and active state permits in **Stripe Dashboard → Tax → Settings** AND record them in `/admin → Settings & Tax`.
   - Enable Stripe Tax in `/admin → Settings & Tax`.
5. **Review & Approve Legal Policies:**
   - Edit **Shipping Policy**, **Return & Refund Policy**, **Privacy Policy**, **Terms & Conditions**, and **FAQ** in `/admin → Settings & Tax` and mark each `Approved by Owner`.
6. **Configure Resend Verified Domain:**
   - Verify your domain DNS records in Resend, set `RESEND_API_KEY` and `STORE_EMAIL` in Vercel.
7. **Run End-to-End Test Purchase in Stripe Test Mode:**
   - On a Vercel Preview deployment (or local dev with `stripe listen`), complete one full test order with a Stripe test card (`4242...`), verify webhook confirmation, stock deduction, confirmation email, manual tracking email, and test refund.
8. **Switch Production Environment to Live Keys & Activate:**
   - Set **Live** Stripe keys (`pk_live_...`, `sk_live_...`, live `STRIPE_WEBHOOK_SECRET`) ONLY in Vercel **Production**.
   - Set `VITE_COMMERCE_MODE=live`, `VITE_SITE_URL`, and `APP_URL` to your canonical `https://` domain.
   - Check `Enable Live Checkout` in `/admin → Settings & Tax` and click **Save All Settings**.
   - Verify `public/robots.txt` allows indexing of storefront routes while blocking `/admin` and `/api/`.
