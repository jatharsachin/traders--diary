# TradeDiary Pro — Roadmap Fixes, UI Enhancements & Features Plan

## Phase 1: Current State Audit

### Phase 2: Bug Fixes
- **A. BUG-07 expiry dates**: `ALREADY EXISTS` (`src/utils/expiryHelper.ts`, `src/data/expiryCalendar.ts`, `src/utils/__tests__/phase2Fixes.test.ts`).
- **B. BUG-10 lot sizes**: `ALREADY EXISTS` (`src/utils/lotSizeHelper.ts`, `src/data/lotSizes.ts`; MCX values `null` under `NEEDS OFFICIAL SOURCE`).
- **C. FY 2024-25 tax rate split**: `ALREADY EXISTS` (`src/data/taxRules.ts` `rateChangeDate: '2024-07-23'`, `src/utils/taxationSummary.ts` `computeRateSplitTax`, `taxationSummary.test.ts`) — verify/add explicit pre/post 23-Jul-2024 test coverage.
- **D. statementParser edge cases**: `NEEDS REVIEW` (`src/utils/statementParser.ts`, `bugfixes.test.ts`) — add `CEAT`/`PERSISTENT`/`PETRONET` and broker edge-format tests.
- **E. tradeGrouping UI**: `ALREADY EXISTS` (`src/utils/tradeGrouping.ts`, `src/components/TradeTable.tsx` parent/child spread rows).
- **F. Yahoo proxy allow-list**: `ALREADY EXISTS` (`api/yahoo-proxy.js`, `src/utils/__tests__/phase2Fixes.test.ts`).
- **G. accountScope**: `DONE` — added `src/utils/__tests__/accountScope.test.ts` (5 tests: Combined/empty, strict single-account isolation, multi-account, unknown account, legacy broker fallback).
- **H. fyHelper**: `DONE` — added `src/utils/__tests__/fyHelper.test.ts` (3 tests: Jan-Mar FY, 31 Mar / 1 Apr boundary, timezone-safe local parsing/formatting).

### Phase 3: UI Enhancements
- **A. Dashboard click-to-filter**: `DONE` — wired Dashboard KPI cards to open Logs/DayBook/Calendar (`Dashboard.tsx`; opens closest view without mutating store filters).
- **B. Streaks**: `ALREADY EXISTS` (`src/components/Dashboard.tsx`, `src/components/TradingCalendar.tsx`).
- **C. Portfolio heatmap**: `DONE` — added Portfolio Concentration Heatmap (`Dashboard.tsx` Performance tab, active holdings).
- **D. Duplicate trade warning**: `DONE` — non-blocking warning in `src/components/TradeLogger.tsx` when same date + symbol + account + similar qty/price exists.
- **E. Quick entry mode**: `DONE` — compact Quick Entry toggle (`tdp_quick_entry_mode`) in `src/components/TradeLogger.tsx` using existing save path (`More` reveals advanced fields).
- **F. Calendar range select**: `DONE` — custom date-range selection summary (net P&L, trades, win rate, charges) in `src/components/TradingCalendar.tsx`.
- **G. DayBook notes**: `DONE` — day-level notes under `tdp_daybook_notes` in `src/components/DayBook.tsx` (user-saved only).

### Phase 4: Features
- **F1. Trade replay**: `DONE` — chronological day-level trade replay view in `src/components/DayBook.tsx`.
- **F2. Instrument-wise P&L**: `ALREADY EXISTS` (`src/utils/proFeatures.ts` `computeInstrumentLifetimePnL`, `src/components/Dashboard.tsx`).
- **F3. Drawdown alert**: `ALREADY EXISTS` (`src/utils/proFeatures.ts` `tdp_risk_guard`, `src/components/Dashboard.tsx`).
- **F4. Charges leakage**: `ALREADY EXISTS` (`src/utils/proFeatures.ts` `computeMonthlyChargesLeakage`, `src/components/Dashboard.tsx`).
- **F5. Break-even calculator**: `DONE` — wired `calculateBreakEvenPoints` live strip in `TradeLogger.tsx`.
- **F6. Notes search**: `ALREADY EXISTS` (`src/components/CommandPalette.tsx`).
- **F7. Trade templates**: `DONE` — user-created templates under `tdp_trade_templates` in `src/components/TradeLogger.tsx` (prefill symbol/segment/account/setup only; no auto defaults).
- **F8. ITR helper**: `DONE` — CA-friendly ITR summary card & print/export in `src/components/taxation/ItrHelperCard.tsx` ("Estimate only, verify with CA").
- **F9. Broker report PDF**: `DONE` — print/save-as-PDF button in `src/components/dashboard/BrokerPerformanceSection.tsx`.
- **F10. Daily summary**: `DONE` — in-app daily summary + user-click copy in `src/components/DayBook.tsx`.

### Phase 5: Technical Cleanup
- **A. useTradeStore split**: `ALREADY EXISTS` (`CODEBASE_MEMORY.md` `## Store Split Map (Future)`).
- **B. Taxation.tsx split**: `DONE` — extracted `src/components/taxation/ItrHelperCard.tsx` without altering calculations.
- **C. App.tsx hooks**: `ALREADY EXISTS` (`useNiftyTicker`, `useNotifications`, `useBackupPrompt`).
- **D. Service worker cache**: `ALREADY EXISTS` (no SW file; `public/manifest.json` + footer `v2026.12` prevents stale cache lock-in).
- **E. IndexedDB**: `ALREADY EXISTS` (`localStorage` size warning in `ProfileSettingsModal.tsx` + future plan in `CODEBASE_MEMORY.md`).

### Phase 6: Security
- **A. RLS SQL**, **B. contact_submissions RLS**, **C. Proxy rate limiting**, **D. Secrets**: `DONE` — verified read-only (`supabase/migrations/20261205_fix_rls.sql`, `api/yahoo-proxy.js`, 0 hardcoded secrets).

### Phase 7: Help Section H1-H8
- **H1–H8**: `DONE` (`src/components/Help.tsx`) — added DayBook Notes, Trade Templates, Quick Entry, Break-Even, ITR Helper, and Broker PDF (`v2026.12`).

## DECISIONS
- Tagged `backup-before-roadmap-fixes` on `main` (`b7c9768`); working on `roadmap/bugs-ui-features`.
- Reuse existing `proFeatures.ts`, `taxationSummary.ts`, `accountScope.ts`, and `fyHelper.ts` without modifying stored user data or existing `traders_diary_*` keys.

## COULD NOT DO
- (none yet)

## NEEDS OFFICIAL SOURCE
- MCX lot sizes (`CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`) in `src/data/lotSizes.ts` remain `null`.

## NEEDS CA REVIEW
- Tiered broker schedules (`Groww`, `Angel One`, `Kotak Neo`) in `src/data/chargeRates.ts` remain `null` with `needsReviewNote`; ITR Helper / Advance Tax estimates are advisory.

## COUNT LOG
- Baseline (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2
- Phase 2–8 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
