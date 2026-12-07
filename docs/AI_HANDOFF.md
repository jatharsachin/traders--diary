# TradeDiary Pro — AI Handoff

## 1. Stack & Architecture
- **Frontend**: React 19 + TypeScript + Vite 8 (`src/main.tsx`, `src/App.tsx` with `react-router-dom`).
- **State**: Zustand store (`src/store/useTradeStore.ts`) reading `localStorage` (`traders_diary_*` keys) + optional Supabase cloud sync (`src/utils/supabaseClient.ts`).
- **Backend / Proxy**: Supabase Postgres + Auth (RLS in `supabase/migrations/20261205_fix_rls.sql`) and Vercel proxy `api/yahoo-proxy.js` (Yahoo Finance allow-list, 60 req/min rate-limit, `Cache-Control`).
- **UI**: Dark-only tokenized CSS (`src/styles/tokens.css`, `src/styles/ui.css`, `src/styles/print.css`) + `src/components/ui/`.

## 2. Git State
- **Current branch**: `main` (merged from `master/combined-polish`, pushed to `origin/main`).
- **Backup tags on `main`**: `backup-before-master-plan`, `backup-before-ui`, `backup-before-ui-v3`, `backup-before-combined-master`.

## 3. Completed Work Summary
- **Bug Fixes (`BUG-01` to `BUG-12` + Phase 2)**: Fixed option/F&O detection, partial-exit math, local `YYYY-MM-DD` STCG/LTCG, RLS (`trades`, `traders_diary_meta`, `contact_submissions`), lot sizes, expiry rules, R:R, `groupId` spread grouping, Yahoo proxy allow-list + cache/rate-limit, NSE 2025-26 holidays, and Fyers/Upstox schedules.
- **UI & Pro Features**: Dark-only terminal polish, unified `₹` (`src/utils/indianCurrency.ts`), global account scope + Setup × Broker matrix (`src/utils/setupMatrix.ts`), hedged spread parent/child rows (`TradeTable.tsx`), Dashboard section tabs (`Dashboard.tsx`), mobile calendar list default (`TradingCalendar.tsx`), Investments quote cache (`src/utils/marketQuotesCache.ts`, `tdp_market_quotes_cache`), Advance Tax, Risk Guard (`tdp_risk_guard`), Monthly Goal (`tdp_monthly_goal`), Instrument Lifetime P&L, Monthly Charges Leakage (`src/utils/proFeatures.ts`), updated `Help.tsx`, read-only `localStorage` estimator (`ProfileSettingsModal.tsx`), and footer `v2026.12` (`App.tsx`).

## 4. Current Theme Status
- **Dark-only**: Light theme CSS & `ThemeToggle` are removed from UI; `uiTheme.ts` enforces `'dark'`. Print mode (`src/styles/print.css`) uses white only inside `@media print`.

## 5. Key File Paths
- Store & Sync: `src/store/useTradeStore.ts`, `src/utils/supabaseClient.ts` (see `CODEBASE_MEMORY.md` `## Store Split Map (Future)`)
- Taxation & Pro: `src/components/Taxation.tsx`, `src/components/taxation/ItrHelperCard.tsx`, `src/utils/taxEngine.ts`, `src/utils/taxationSummary.ts`, `src/utils/proFeatures.ts`, `src/data/{chargeRates,lotSizes,expiryCalendar,taxRules}.ts`
- Dashboard & Views: `src/components/Dashboard.tsx`, `src/components/TradeTable.tsx`, `src/components/TradingCalendar.tsx`, `src/components/AccountManager.tsx`, `src/components/StrategyManager.tsx`, `src/components/Help.tsx`
- Design & Entry: `src/styles/{tokens,ui,print}.css`, `index.html`, `public/manifest.json`, `src/App.tsx`

## 6. Tests & Last Known Pass Count
- 11 test files in `src/utils/__tests__/`: `taxEngine` (27), `taxationSummary` (10), `bugfixes` (10), `safetyLayer` (5), `phase2Fixes` (5), `accountScope` (5), `proFeatures` (4), `fyHelper` (3), `marketQuotesCache` (3), `indianCurrency` (2), `setupMatrix` (1).
- **Last run**: **75 / 75 passing** (`npm test`), `npm run typecheck`, `npm run lint` (0 errors), and `npm run build` all PASS.

## 7. Open Items
- **COULD NOT DO**: Authenticated live browser screenshots (requires real Supabase login; real account never used) and live DB SQL execution (forbidden by data safety rules).
- **NEEDS OFFICIAL SOURCE**: MCX lot sizes (`CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`) remain `null` in `src/data/lotSizes.ts`.
- **NEEDS CA REVIEW**: Tiered broker schedules (`Groww`, `Angel One`, `Kotak Neo`) remain `null` with `needsReviewNote` in `src/data/chargeRates.ts`; Advance Tax estimates in `Taxation.tsx` are advisory.

## 8. Absolute Data & Theme Rules
- **USER DATA IS READ-ONLY**: Never add, edit, overwrite, reset, migrate, or delete stored trades, partial exits, bank/ledger entries, subscriptions, broker accounts, investments, strategies, notes, or settings. Never rename `localStorage` data keys. Keep DEV cloud-write guard on.
- **DARK-ONLY**: Never reintroduce light theme.
