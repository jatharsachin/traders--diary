# TradeDiary Pro — Combined Polish & Features Plan

## 1. Existing Status & Skip Map
- **Dark-only enforcement**: `SKIP - already exists` (`src/styles/tokens.css`, `src/utils/uiTheme.ts`)
- **Logo / favicon generation**: `SKIP - already exists` (`scripts/generate-icons.mjs`, `public/*`, `index.html`, `public/manifest.json`)
- **taxationSummary / taxRules**: `SKIP - already exists` (`src/utils/taxationSummary.ts`, `src/data/taxRules.ts`, `docs/TAX_SOURCES.md`)
- **Global account scope utilities**: `SKIP - already exists` (`src/utils/accountScope.ts`, `src/components/AccountFilterDropdown.tsx`) — needs consistent wiring across all screens + Setup × Broker matrix
- **Indian currency formatter**: `SKIP - already exists` (`src/utils/indianCurrency.ts`) — needs consistent `₹` / `Rs` unification across UI
- **Density toggle**: `SKIP - already exists` (`src/utils/uiDensity.ts`, `tdp_ui_density` in `ProfileSettingsModal.tsx`)
- **Mobile trade cards (<640px)**: `SKIP - already exists` (`src/components/TradeTable.tsx` `.trade-cards-mobile`) — enhance for grouped spread rows & DayBook
- **Broker logos**: `SKIP - already exists` (`src/utils/brandLogos.ts`, `src/components/BrokerBadge.tsx`) — audit all usages & unknown fallback
- **DateRangePicker**: `SKIP - already exists` (`src/components/ui/DateRangePicker.tsx`)
- **SyncStatusBadge**: `SKIP - already exists` (`src/components/ui/SyncStatusBadge.tsx`)
- **WeeklyJournalModal**: `SKIP - already exists` (`src/components/WeeklyJournalModal.tsx`) — enhance structured summary + `tdp_weekly_reviews`
- **MistakesJournal**: `SKIP - already exists` (`src/components/MistakesJournal.tsx`)
- **ContractNotesManager**: `SKIP - already exists` (`src/components/ContractNotesManager.tsx`) — add reconciliation vs logged trades
- **Help sections**: `src/components/Help.tsx` — needs update for new features
- **Investments quote sync**: `src/store/useTradeStore.ts` (`syncAllInvestmentPrices`), `src/components/AccountManager.tsx` (Investments tab), `src/utils/yahooSymbolMap.ts`, `api/yahoo-proxy.js` — needs separate `tdp_market_quotes_cache` + batching + stale/suspicious badges
- **Account-wide filtering**: Partial — wire consistently across Dashboard, Logs, DayBook, Calendar, Ledger, Taxation, Setups

## 2. Exact File Map
- **Dashboard**: `src/components/Dashboard.tsx`, `src/components/dashboard/*`
- **Logs / TradeTable**: `src/components/TradeTable.tsx`
- **DayBook**: `src/components/DayBook.tsx`
- **Calendar**: `src/components/TradingCalendar.tsx`
- **Investments tab**: `src/components/AccountManager.tsx` (`syncAllInvestmentPrices` in `src/store/useTradeStore.ts`)
- **Taxation**: `src/components/Taxation.tsx`, `src/utils/taxationSummary.ts`, `src/data/taxRules.ts`
- **Help**: `src/components/Help.tsx`
- **Account filter / global scope**: `src/App.tsx`, `src/components/AccountFilterDropdown.tsx`, `src/utils/accountScope.ts`
- **Broker logos**: `src/utils/brandLogos.ts`, `src/components/BrokerBadge.tsx`
- **Yahoo / investment proxy**: `api/yahoo-proxy.js`, `src/utils/yahooSymbolMap.ts`
- **Service worker / PWA cache**: No SW file; `public/manifest.json` + `index.html`

## 3. Phases Checklist
- [x] Phase 1: Current state audit and skip map
- [x] Phase 2: Remaining source-data bug fixes (holidays, MCX lots, broker schedules, edge tests, proxy headers/tests)
- [x] Phase 3: Professional dark theme polish & consistent currency formatter
- [x] Phase 4: Global broker/account scope, setup×broker matrix, person-wise tax
- [x] Phase 5: Logs & DayBook declutter (parent/child spread rows, density, mobile cards)
- [x] Phase 6: Dashboard restructure & space management
- [x] Phase 7: Calendar improvement
- [x] Phase 8: Investments live price sync (`tdp_market_quotes_cache`, batching, 60s cache, stale/suspicious badges)
- [x] Phase 9: Broker logos & brand assets audit
- [x] Phase 10: Help & guide update
- [x] Phase 11: Useful features (Advance tax, Risk guard, Contract note reconciliation, Analytics, Weekly review, Monthly goal, Trade replay, Break-even calc, Notes/tags search)
- [x] Phase 12: Technical & performance cleanup (store-map, storage size warning, safe splits)
- [x] Phase 13: Security & read-only DB audit
- [x] Phase 14: Final QA, screenshots (`390x844`, `844x390`, `1366x768`, `1920x1080`), docs & release

## DECISIONS
- Tagged `backup-before-combined-master` on `main` (`f3992c7`); working on `master/combined-polish`.
- No service worker exists in repo (`public/manifest.json` only); will add visible app version in Settings/footer instead of introducing a risky SW cache.

## COULD NOT DO
- (none yet)

## NEEDS OFFICIAL SOURCE
- MCX lot sizes (`CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`) in `src/data/lotSizes.ts`: kept `null` because direct `mcxindia.com` contract specs were not returned by search.
- Tiered broker schedules (`Groww`, `Angel One`, `Kotak Neo`) in `src/data/chargeRates.ts`: kept `null` with `needsReviewNote` (`Needs CA/Broker review`).

## COUNT LOG
- Baseline (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2
- Phase 2 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 3 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 4 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 5 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 6 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 7 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 8 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 9-10 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 11 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 12 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)
- Phase 13 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged; 0 hardcoded secrets in src/api/scripts; RLS migration `supabase/migrations/20261205_fix_rls.sql` verified read-only)
- Phase 14 (`src/utils/__tests__/fixtures/legacy-storage.json`): trades=2, ledger=2, subscriptions=1, accounts=2 (unchanged)

## SCREENSHOT LOG
- Phase 3 (`docs/ui-shots/combined/phase3-{390x844,1366x768,1920x1080}.png`): 0 overflow, 0 console errors.
- Phase 14 (`docs/ui-shots/combined/final-{390x844,844x390,1366x768,1920x1080}.png`): 0 overflow, 0 console/page errors.
