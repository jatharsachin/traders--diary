# Commercial rollout

Git deployment alone does not enable billing. Test in a separate Supabase project with synthetic users and Razorpay test keys first.

1. Verify a restorable backup, the existing diary schema and user-scoped RLS for trades and traders_diary_meta. Confirm the types and policies match the migrations. Never import the old browser admin demo.
2. Use the trusted Supabase Auth admin interface to assign app_metadata.role of owner to the owner and admin only to authorized staff. Enroll and verify a second factor for staff. Refresh sessions. Email and editable profile fields do not grant privileges.
3. Schedule a coordinated release with clients signed out. Apply 20261212_saas_commercial.sql once if absent, then 20261213_commercial_controls.sql. The latter creates missing commercial profiles and subscription rows, preserves existing subscriptions and installs restrictive session policies. Older clients cannot register sessions. Do not leave old clients running with these policies.
4. Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET in server secrets only. Deploy create-razorpay-order, verify-razorpay-payment, refund-payment, verify-entitlement and razorpay-webhook with the included config. Only the signed webhook accepts requests without a Supabase bearer token. Subscribe to payment.captured, order.paid, refund.created, refund.processed and refund.failed. Use a dedicated merchant integration.
5. Build with VITE_COMMERCIAL_MODE=true and set VITE_SITE_URL in the build environment to the public HTTPS home page for sitemap generation. Existing personal installs without the RPC retain diary access unless commercial mode is required. Pricing, admin and inquiries require the backend.
6. Verify trial limits, MFA, two devices, cross-account isolation, export, inquiry receipt, discount expiry, duplicate payment events, renewal and a full refund before enabling live keys. Renewals are manual. Reconcile ambiguous pending refunds in the provider dashboard before any retry. Handle partial refunds and legacy orders separately.
7. If checks fail, pause checkout and keep writes paused. Restore the previous client and database policies together using the tested rollback plan. Reconcile pending payments before resuming. Do not reset or reseed the diary.

Unscoped legacy browser data is left in place. Verify ownership separately before any manual recovery. Expiry never schedules a journal purge.
