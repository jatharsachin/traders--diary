# TradeDiary Pro — Production Readiness Report (Pre-Razorpay)

## 1. Changes Implemented
- **Server-Authoritative Pricing (`₹499` / `₹1,599`)**:
  - Updated `src/utils/subscriptionEntitlements.ts`, `src/utils/priceQuote.ts`, `src/components/landing/PricingSection.tsx`, `src/components/landing/ComparisonTable.tsx`, `src/components/SubscriptionModal.tsx`, and `supabase/migrations/20261214_final_subscription_rules.sql` to use:
    - **Free Trial**: `₹0`, `30 days`
    - **Quarterly Pro**: `₹499`, `3 calendar months` (`₹166.33/mo` effective)
    - **Yearly Pro**: `₹1,599` manual override, `12 calendar months` (`₹133.25/mo` effective, `₹397` / `19.89%` savings vs `₹1,996` annual equivalent)
  - Removed automatic promotional coupon pre-activation (`getQuote(code = '')`).
- **Pre-Razorpay Payment Safety**:
  - `payment_gateway_enabled` defaults to `false` in `20261214_final_subscription_rules.sql`, `SubscriptionModal.tsx`, and `AdminPanel.tsx`.
  - When disabled, checkout displays `"Payments are not available yet."` and blocks order creation.
- **Public Legal, Compliance & SEO Routes**:
  - Added `src/config/businessInfo.ts` centralizing owner-confirmable business details without inventing GSTIN, addresses, or support emails.
  - Added `src/components/PublicInfoPages.tsx` + `src/App.tsx` routing & `public/robots.txt` + `public/sitemap.xml` for `/about`, `/features`, `/pricing`, `/contact`, `/privacy-policy`, `/terms-and-conditions`, `/refund-policy`, `/cancellation-policy`, `/data-retention-policy`, `/disclaimer`, `/faq`, and a custom 404 page, with `noindex, nofollow` on private workspace routes.
- **My Subscription & Read-Only Enforcement**:
  - Upgraded `src/components/SubscriptionModal.tsx` with Owner `Lifetime Pro / No Expiry / Protected Owner` view, trial/subscription dates, remaining days, renewal preview, coupon application, and genuine `payments` table history.
  - Added `canPerformAction` Read-Only guards to `editTrade`, `deleteTrade`, and `saveDailyNote` in `src/store/useTradeStore.ts` (enforcement remains `false` by default until explicitly enabled).
- **Email Templates**:
  - Added `src/utils/emailTemplates.ts` covering all 11 lifecycle & billing templates without sending real emails.

## 2. Bugs Fixed
- Fixed `PricingSection.tsx` and `ComparisonTable.tsx` null-quote handling so public `/pricing` and landing views always display consistent commercial pricing (`₹499` / `₹1,599`).
- Fixed `priceQuote.ts` default coupon auto-apply (`LAUNCH20` is no longer auto-applied).
- Fixed `AdminPanel.tsx` checkbox defaults (`autoCalculateYearly` and `paymentGatewayEnabled` default to `false`).
- Fixed `td_admin_change` in `20261214_final_subscription_rules.sql` so every editable Pricing Control field persists to `platform_pricing`.

## 3. Remaining Blockers Before Live Commercial Launch

Keep enforcement and payments disabled. The admin-only installation omitted the diary triggers and restrictive session policies. Compare deployed objects with the migration history before any rollout. Do not replay the original commercial migration over an existing installation. Verify all write paths including imports, deletes, notes and offline sync before enabling enforcement. The new migration does not grant permanent access to existing trial users. Decide eligibility separately before enabling restrictions.

The final rules migration uses a distinct version from the commercial controls migration. It is a one-time upgrade of td_access. Check for a previous td_access_base before deployment and reconcile any partially applied migrations in staging.

1. Owner confirmation of placeholder fields in `src/config/businessInfo.ts`.
2. Review and manual execution of `supabase/migrations/20261214_final_subscription_rules.sql` on Supabase.
3. Razorpay KYC/merchant setup, webhook secret, and Edge Function deployment (deferred to separate Razorpay phase).
4. Optional email provider SMTP/API wiring in Supabase Auth / Edge Functions.

## 4. Database Migrations Requiring Approval
- `supabase/migrations/20261212_saas_commercial.sql` (if not yet applied)
- `supabase/migrations/20261213_commercial_controls.sql` (if not yet applied)
- `supabase/migrations/20261214_final_subscription_rules.sql` (pending staging review, leaves existing subscription rows unchanged, keeps `payment_gateway_enabled = false` and `enforcement_enabled = false`)

## 5. Environment Variables Required
- **Frontend (`.env` / hosting)**:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_COMMERCIAL_MODE=true` (when launching commercially; omit or `false` for personal install)
- **Supabase Edge Functions (Secrets — never in frontend)**:
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (when enabling payments later)

## 6. Deployment Sequence (For Future Release)
1. Back up Supabase database (`pg_dump` / Supabase snapshot).
2. Review and apply `supabase/migrations/20261214_final_subscription_rules.sql`.
3. Verify `platform_pricing` (`499`, `1599`, `payment_gateway_enabled = false`, `enforcement_enabled = false`) and Owner `app_metadata.role = 'owner'`.
4. Deploy frontend to Cloudflare Pages or Vercel (`npm run build`).
5. Smoke-test public routes, auth, MFA, Admin Panel, and Read-Only behavior on a test account.

## 7. Rollback Plan
- **Frontend**: Re-deploy previous git commit (`8e9471e` or prior tag) from hosting dashboard.
- **Database**: Toggle `enforcement_enabled = false` and `payment_gateway_enabled = false` in `platform_pricing` (feature switches only, not a schema rollback).

## 8. Owner Configuration Checklist
- [ ] Confirm legal entity / proprietor name in `src/config/businessInfo.ts`
- [ ] Confirm registered business address & jurisdiction city
- [ ] Confirm official support email & support hours
- [ ] Confirm GSTIN (if applicable)
- [ ] Verify Owner account `app_metadata.role = 'owner'` and MFA (`aal2`) enabled in Supabase Auth

## 9. Razorpay Readiness Checklist (Separate Future Phase)
- [ ] Complete Razorpay merchant KYC & obtain Live/Test API keys
- [ ] Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in Supabase Secrets
- [ ] Deploy Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `verify-entitlement`, `refund-payment`)
- [ ] Register Razorpay webhook URL for `payment.captured`, `order.paid`, `refund.processed`, `refund.failed`
- [ ] Test end-to-end checkout in Razorpay Test Mode, then toggle `payment_gateway_enabled = true` in Admin Panel

## 10. Estimated Recurring Infrastructure Costs (Initial Launch)
- **Supabase Free Tier**: ₹0/month (up to 50,000 MAU, 500 MB DB)
- **Cloudflare Pages** (recommended for commercial static hosting): ₹0/month
- **Email (Supabase Auth built-in / free-tier transactional SMTP)**: ₹0/month at initial volume
- **Razorpay**: ₹0 fixed monthly fee; standard transaction fee (~2% + GST per captured payment)
- **Custom Domain** (optional): ~₹800–₹1,500/year

## 11. Features Requiring Manual Verification
- Direct URL refresh on all 11 public routes (`/about` .. `/faq`) and `/unknown-404` on deployed host
- Supabase Auth signup, email verification, password reset, and Owner MFA (`aal2`) login
- Dark & Light theme contrast on Landing Page, Public Pages, My Subscription, and Admin Panel
- Mobile (`390x844`) and Desktop (`1366x768`, `1920x1080`) layout verification
