# TradeDiary Pro — AI Handoff

## 1. Stack & Architecture
- **Frontend**: React 19 + TypeScript + Vite 8 (`src/main.tsx`, `src/App.tsx` with `react-router-dom`).
- **State**: Zustand store (`src/store/useTradeStore.ts`) + user-scoped `localStorage` (`traders_diary_*`) + Supabase cloud sync (`src/utils/supabaseClient.ts`).
- **Backend / Supabase (`jnjmrkvslkipfqnvtero`, `ap-southeast-2`)**: Postgres 17 + RLS + commercial controls (`20261205` through `20261215` applied cleanly on live DB; 0 Edge Functions deployed yet).
- **Theme**: Dual-theme (Dark & Light) on landing page, auth screen, public legal pages, and workspace (`src/styles/{tokens,ui,landing,print}.css`).

## 2. Git & Live State
- **Branch**: `main` (pushed to `origin/main` at `https://github.com/jatharsachin/traders--diary.git`).
- **Live Hosting**: `https://tradersdiary-pro.vercel.app/` (Vercel auto-deploy).
- **Supabase Auth**: Email verification (`Confirm email`) is ON; `Site URL` (`https://tradersdiary-pro.vercel.app`) and `Redirect URLs` (`https://tradersdiary-pro.vercel.app/**`) configured.

## 3. Commercial SaaS, Pricing & Read-Only Mode Status
- **Pricing (`td_pricing('')` verified live)**:
  - **Free Trial**: `₹0`, `30 days` (no card, no auto-debit, one per eligible account).
  - **Quarterly Pro**: `₹499`, `3 calendar months` (`₹166.33/mo`).
  - **Yearly Pro**: `₹1,599` manual override, `12 calendar months` (`₹133.25/mo`, saves `₹397` / `19.89%` vs `₹1,996` annual equivalent).
- **Access States**: `OWNER_LIFETIME`, `TRIAL_ACTIVE`, `TRIAL_EXPIRED`, `SUBSCRIPTION_ACTIVE`, `SUBSCRIPTION_EXPIRED`, `COMPLIMENTARY_ACCESS`, `PAYMENT_PENDING`, `SUSPENDED`.
- **Feature Flags (Current Live Defaults)**:
  - `payment_gateway_enabled = false` (`"Payments are not available yet."`)
  - `enforcement_enabled = false` (Read-Only infrastructure & DB triggers `td_trade_limits` / `td_account_limits` installed, inactive pre-launch).
- **Owner Protection**: `OWNER_LIFETIME` (`No Expiry`, MFA `aal2` preserved, excluded from revenue/subscriber counts).
- **Existing Live DB Baseline (Read-Only Verified)**: `auth.users: 3` (`owner/admin: 1`), `trades: 396`, `traders_diary_meta: 19`, `profiles: 3`, `subscriptions: 3`.

## 4. Public Website, Legal Pages & Auth
- **Public Routes**: `/about`, `/features`, `/pricing`, `/contact`, `/privacy-policy`, `/terms-and-conditions`, `/refund-policy`, `/cancellation-policy`, `/data-retention-policy`, `/disclaimer`, `/faq` (`src/components/PublicInfoPages.tsx`, `src/components/LegalPages.tsx`, `src/config/businessInfo.ts`).
- **Compliance**: Manual trade entry only (no CSV/broker API import claims, no broker logos/names on landing, no 2FA claims on landing, no SEBI registration claim, no invented emails). Data retention stated as **90 days** after Trial expiry and **up to 1 year** after Pro expiry in Read-Only Mode.
- **Auth**: `Create Account` button + inline email verification notice (`src/components/AuthScreen.tsx`), `emailRedirectTo` set in `useTradeStore.ts`.

## 5. Verification Status
- **Checks**: `npm run typecheck` (0 errors), `npm run lint` (0 errors), `npm test -- --run` (**25 test files / 118 tests** including `sqlMigration.pglite.test.ts` and `readOnlyEnforcement.test.ts`), and `npm run build` all PASS.
- **Docs**: `docs/{LIVE_SUPABASE_AUDIT,LIVE_MIGRATION_REPORT,LIVE_MIGRATION_ROLLBACK,PRODUCTION_READINESS,READ_ONLY_ENFORCEMENT,SQL_MIGRATION_REPORT,LOCAL_TEST_REPORT}.md`.

## 6. Pending Future Steps (When Owner Purchases Domain & Razorpay)
1. Purchase custom domain (`.in` / `.com`) + configure Cloudflare Pages + dedicated support email in `src/config/businessInfo.ts`.
2. Complete Razorpay KYC, set Supabase Edge Function secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), and deploy `supabase/functions/*`.
3. Verify Test Mode checkout/webhook, then enable `payment_gateway_enabled` and `enforcement_enabled` in Admin Panel.

## 7. Absolute Data Protection Rules
- **USER DATA IS READ-ONLY**: Never add, edit, overwrite, reset, migrate, or delete existing stored trades, partial exits, bank/ledger entries, subscriptions, broker accounts, investments, strategies, notes, or settings. Never rename `localStorage` data keys. Keep `VITE_ALLOW_CLOUD_WRITE` unset in DEV.
