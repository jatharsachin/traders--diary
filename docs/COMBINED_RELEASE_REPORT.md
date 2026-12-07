# TradeDiary Pro — Combined Release Report

**Branch:** `master/combined-polish` -> `main` (Tag backup: `backup-before-combined-master`)  
**Release Date:** 2026-12-07  
**App Version:** `v2026.12`

## 1. Completed Phases (1–14)
- **Phase 1**: Current state audit, skip map, and exact file map (`docs/COMBINED_PLAN.md`).
- **Phase 2**: Official NSE 2025-26 holidays (`src/data/expiryCalendar.ts`), Fyers & Upstox schedules + `needsReviewNote` for Groww/Angel One/Kotak Neo (`src/data/chargeRates.ts`), rate-limit + `Cache-Control` in `api/yahoo-proxy.js`, and `src/utils/__tests__/phase2Fixes.test.ts`.
- **Phase 3**: Dark terminal polish (`src/styles/ui.css`, `src/index.css`), unified `₹` formatter (`src/utils/indianCurrency.ts`), and responsive screenshots (`phase3-*.png`).
- **Phase 4**: Setup × Broker/Account Matrix (`src/utils/setupMatrix.ts`, `StrategyManager.tsx`), person-wise owner badge (`Taxation.tsx`), removed duplicate broker filter (`Dashboard.tsx`).
- **Phase 5**: Hedged spread parent/child rows (`groupHedgedTrades`), secondary-info expand rows, and `check charges` badge (`TradeTable.tsx`).
- **Phase 6**: `Overview | Performance | Discipline | Review` section tabs, `Reports` dropdown, compact Weekly Review strip, removed duplicate `Streak (Days)` card (`Dashboard.tsx`).
- **Phase 7**: Compact empty calendar days & mobile (`<640px`) default `row` list mode (`TradingCalendar.tsx`).
- **Phase 8**: Separate 60s quote cache `tdp_market_quotes_cache` (`src/utils/marketQuotesCache.ts`), batch v7 + v8 fallback, `Fresh`/`Stale`/`Manual`/`Failed` badges & `>40%` split/source warning (`AccountManager.tsx`) without mutating stored `investments`.
- **Phase 9 & 10**: Audited `brandLogos.ts` (100% local `data:image/svg+xml`) & `BrokerBadge.tsx` (`Other` fallback); updated `Help.tsx` (removed stale personal names, added `11. Pro Features & Safety`).
- **Phase 11**: Created `src/utils/proFeatures.ts` and wired Advance Tax (`Taxation.tsx`), Risk Guard (`tdp_risk_guard`) & Monthly Goal (`tdp_monthly_goal`) (`ProfileSettingsModal.tsx`, `Dashboard.tsx`), Instrument Lifetime P&L, and Monthly Charges Leakage (`Dashboard.tsx`).
- **Phase 12**: Documented `Store Split Map (Future)` & IndexedDB note (`CODEBASE_MEMORY.md`), added read-only `localStorage` usage estimator (`ProfileSettingsModal.tsx`), and added footer `v2026.12` (`App.tsx`).
- **Phase 13**: Read-only security & DB audit — 0 hardcoded `service_role`/private keys/passwords in `src/`, `api/`, `scripts/`; verified `supabase/migrations/20261205_fix_rls.sql` enforces `auth.uid() = user_id` on `trades`, `traders_diary_meta`, and `contact_submissions` (no SQL executed).
- **Phase 14**: Final responsive QA (`390x844`, `844x390`, `1366x768`, `1920x1080`), updated `CHANGELOG.md`, `AI_HANDOFF.md`, and this report.

## 2. Skipped (Already Existed)
- Dark-only theme (`tokens.css`, `uiTheme.ts`), logo/favicon (`scripts/generate-icons.mjs`, `public/*`), `taxationSummary.ts` / `taxRules.ts`, `accountScope.ts`, `uiDensity.ts` (`tdp_ui_density`), `DateRangePicker.tsx`, `SyncStatusBadge.tsx`, `WeeklyJournalModal.tsx`, `MistakesJournal.tsx`, `ContractNotesManager.tsx`, and `CommandPalette.tsx` notes/tags/symbol search.

## 3. COULD NOT DO
- Live authenticated dashboard screenshots in preview (behind Supabase Auth; real account never used per data safety rules).
- Direct SQL execution against Supabase (prohibited by data safety rules).

## 4. NEEDS OFFICIAL SOURCE
- MCX lot sizes (`CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`) in `src/data/lotSizes.ts` remain `null` until verified directly from `mcxindia.com`.

## 5. NEEDS CA REVIEW
- Tiered broker schedules (`Groww`, `Angel One`, `Kotak Neo`) in `src/data/chargeRates.ts` remain `null` with `needsReviewNote`.
- Advance Tax quarterly estimates in `Taxation.tsx` are advisory; consult a CA before filing.

## 6. COUNT LOG (`src/utils/__tests__/fixtures/legacy-storage.json`)
- Baseline through Phase 14: `trades=2, ledger=2, subscriptions=1, accounts=2` (0 mutations across all 14 phases).

## 7. SCREENSHOTS (`docs/ui-shots/combined/`)
- Phase 3: `phase3-390x844.png`, `phase3-1366x768.png`, `phase3-1920x1080.png` (0 overflow, 0 console errors).
- Phase 14 (Final): `final-390x844.png`, `final-844x390.png`, `final-1366x768.png`, `final-1920x1080.png` (0 horizontal overflow, 0 console/page errors).

## 8. TESTS & BUILD
- `npm run typecheck`: PASS
- `npm run lint`: PASS (0 errors)
- `npm test`: PASS (9 files, 67/67 tests)
- `npm run build`: PASS
