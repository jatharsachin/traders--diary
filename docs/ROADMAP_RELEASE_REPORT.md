# TradeDiary Pro — Roadmap Fixes, UI Enhancements & Features Release Report

**Branch:** `roadmap/bugs-ui-features` -> `main` (Tag backup: `backup-before-roadmap-fixes`)  
**Release Date:** 2026-12-07

## 1. Completed Phases (1–8)
- **Phase 1**: Audited repo and created `docs/ROADMAP_FIXES_PLAN.md`.
- **Phase 2 (Bug Fixes)**: Added `src/utils/__tests__/accountScope.test.ts` (5 tests) and `src/utils/__tests__/fyHelper.test.ts` (3 tests); verified `BUG-07` (`expiryHelper.ts`), `BUG-10` (`lotSizeHelper.ts`), `FY 2024-25` pre/post 23-Jul-2024 split (`taxationSummary.test.ts`), `statementParser` (`CEAT`/`PERSISTENT`), `tradeGrouping` (`TradeTable.tsx`), and `api/yahoo-proxy.js` allow-list.
- **Phase 3 (UI Enhancements)**:
  - Dashboard click-to-filter on KPI cards (`Dashboard.tsx` -> Logs/DayBook/Calendar; limitation: opens target tab with its own filters rather than mutating store filters).
  - Portfolio Concentration Heatmap (`Dashboard.tsx` Performance tab, active holdings).
  - Non-blocking Duplicate Trade Warning (`TradeLogger.tsx`).
  - Compact Quick Entry Mode toggle (`tdp_quick_entry_mode`) with `More` toggle (`TradeLogger.tsx`).
  - Calendar Custom Date Range Select + live summary (`TradingCalendar.tsx`).
  - DayBook Notes (`tdp_daybook_notes`, saved only on user click in `DayBook.tsx`).
- **Phase 4 (Features)**:
  - Chronological Trade Replay & Daily Summary with user-click Copy (`DayBook.tsx`).
  - Live Break-Even Calculator pill (`TradeLogger.tsx` + `calculateBreakEvenPoints`).
  - User-created Trade Templates (`tdp_trade_templates` in `TradeLogger.tsx`; symbol/segment/account/setup only, no default templates).
  - ITR Helper & CA Summary (`src/components/taxation/ItrHelperCard.tsx` in `Taxation.tsx`, marked *Estimate Only — Verify with CA*).
  - Broker PDF Report print button (`BrokerPerformanceSection.tsx`).
- **Phase 5 (Technical Cleanup)**: Extracted `ItrHelperCard.tsx` from `Taxation.tsx`; verified `Store Split Map (Future)`, `localStorage` estimator, and `App.tsx` hooks.
- **Phase 6 (Security)**: Read-only audit confirmed 0 hardcoded secrets/private keys in `src/`, `api/`, `scripts/`, `20261205_fix_rls.sql` RLS policies, and `yahoo-proxy.js` allow-list + rate-limit.
- **Phase 7 (Help H1–H8)**: Updated `src/components/Help.tsx` with DayBook Notes, Trade Templates, Quick Entry, Break-Even, ITR Helper, and Broker PDF (`v2026.12`).
- **Phase 8 (Final QA & Release)**: Verified responsive preview (`390x844`, `844x390`, `1366x768`, `1920x1080`), 0 console/page errors, 0 horizontal overflow, and all 4 checks.

## 2. Skipped (Already Existed)
- `BUG-07` expiry dates, `BUG-10` lot sizes, `FY 2024-25` rate split, `tradeGrouping` UI, `yahoo-proxy` allow-list, Streaks, Instrument-wise P&L, Drawdown Alert, Charges Leakage, Notes Search (`CommandPalette`), `App.tsx` hooks, `Store Split Map (Future)`, `localStorage` size warning, and `20261205_fix_rls.sql`.

## 3. COULD NOT DO
- Authenticated live dashboard screenshots in preview (behind Supabase Auth; real account never used).
- Direct SQL execution against Supabase (prohibited by data safety rules).

## 4. NEEDS OFFICIAL SOURCE
- MCX lot sizes (`CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`) in `src/data/lotSizes.ts` remain `null`.

## 5. NEEDS CA REVIEW
- Tiered broker schedules (`Groww`, `Angel One`, `Kotak Neo`) in `src/data/chargeRates.ts` remain `null` with `needsReviewNote`.
- ITR Helper & Advance Tax estimates in `Taxation.tsx` are advisory; verify with a CA before filing.

## 6. COUNT LOG (`src/utils/__tests__/fixtures/legacy-storage.json`)
- Baseline through Phase 8: `trades=2, ledger=2, subscriptions=1, accounts=2` (unchanged).

## 7. TESTS & BUILD
- `npm run typecheck`: PASS
- `npm run lint`: PASS (0 errors)
- `npm test`: PASS (11 files, 75/75 tests)
- `npm run build`: PASS
