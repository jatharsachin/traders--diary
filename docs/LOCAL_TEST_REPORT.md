# Local Test Report

## 1. Automated Verification Summary (All Run Locally)
- `npm run typecheck` (`tsc -b --noEmit`): **PASSED** (0 errors)
- `npm run lint` (`eslint src`): **PASSED** (0 errors, 231 pre-existing warnings)
- `npm test -- --run` (Vitest): **PASSED — 25 test files, 116 tests**
  - Includes `src/utils/__tests__/sqlMigration.pglite.test.ts` (2 PGlite PostgreSQL integration tests covering Scenarios A/B/C/D, idempotent re-runs, rollback, IST/UTC calendar months, `INSERT`/`UPDATE`/`DELETE` Read-Only triggers, and `payment_gateway_enabled = false` order guard).
  - Includes `src/utils/__tests__/readOnlyEnforcement.test.ts` (4 tests covering `OWNER_LIFETIME`, `enforcementEnabled = false` default, blocking all store write paths without data loss when `enforcementEnabled = true`, allowed exports, and `₹499` / `₹1,599` pricing).
- `npm run build` (`vite build`): **PASSED**
- Fixture Data Safety Check (`src/utils/__tests__/fixtures/legacy-storage.json`): `trades: 2, ledger: 2, subscriptions: 1, accounts: 2` (unchanged).

## 2. Untested / Local Emulation Limitations
- Live Supabase Auth, PostgREST HTTP layer, and live `auth.mfa_factors` `aal2` JWT claims cannot be fully emulated in PGlite (PGlite uses synthetic `auth.uid()` / `auth.jwt()` test stubs).
- Live Razorpay Checkout & Webhooks are intentionally disabled and out of scope.
- Browser visual smoke check on deployed Vercel host was not run (local-only workflow).
