# TradeDiary Pro — AI Handoff

## 1. Stack & Architecture
- **Frontend**: React 19 + TypeScript + Vite 8 (`src/main.tsx`, `src/App.tsx` with `react-router-dom`).
- **State**: Zustand store (`src/store/useTradeStore.ts`) reading `localStorage` (`traders_diary_*` keys) + optional Supabase cloud sync (`src/utils/supabaseClient.ts`).
- **Backend / Proxy**: Supabase Postgres + Auth (RLS enforced on `trades` & `traders_diary_meta`) and Vercel serverless proxy `api/yahoo-proxy.js` (allow-listed to Yahoo Finance hosts).
- **UI**: Tokenized CSS (`src/styles/tokens.css`, `src/styles/ui.css`, `src/styles/print.css`) + reusable primitives in `src/components/ui/`.

## 2. Git State
- **Current branch**: `main` (pushed & up to date with `origin/main`).
- **Latest commit**: `0823830` (`chore: remove Google Drive backup option and related code`).
- **Uncommitted changes**: None (`git status --short` clean).
- **Backup tags on `main`**: `backup-before-master-plan`, `backup-before-ui`, `backup-before-ui-v3`.

## 3. Bug Fixes Completed (`BUG-01` to `BUG-12`)
- `BUG-01`: Replaced `< 3000` / `includes('CE'|'PE')` option heuristic with `isOptionContract` + `optionType` & sourced `STATUTORY_RATES` (`src/utils/taxEngine.ts`).
- `BUG-02`: Partial-exit sell value uses exact sum of valid legs (`qty > 0 && price > 0`) instead of `qty * roundedAvg` (`src/utils/taxEngine.ts`, `src/store/useTradeStore.ts`).
- `BUG-03`: Flat-fee brokerage leg count ignores blank `partialExits` rows (`qty === 0`) (`src/utils/taxEngine.ts`).
- `BUG-04`: Removed hardcoded `'vaccum grid'` brokerage override (`src/utils/taxEngine.ts`).
- `BUG-05`: Extracted `src/utils/taxCategory.ts` with local `YYYY-MM-DD` parsing and excluded `SELL` (short) trades from `LTCG` (`src/components/Taxation.tsx`).
- `BUG-06`: Updated `scripts/setup-db.js` & `supabase/migrations/20261205_fix_rls.sql` with `user_id` and `auth.uid() = user_id` RLS; live DB verified via `supabase_mcp`.
- `BUG-07`: Extracted `src/utils/expiryHelper.ts` with longest-key-first matching & `src/data/expiryCalendar.ts` rules.
- `BUG-08`: Extracted `src/utils/riskReward.ts` returning `null` when SL=0/invalid and directional `actualRR` + `plannedRR`.
- `BUG-09`: Multi-leg grouping in `src/utils/tradeGrouping.ts` uses explicit optional `groupId` instead of empty `entryTime`.
- `BUG-10`: Extracted `src/utils/lotSizeHelper.ts` (date-aware lookup, longest-key-first) backed by `src/data/lotSizes.ts`.
- `BUG-11`: Added `isFoDerivativeSymbol` in `src/utils/statementParser.ts` so `CEAT`/`PERSISTENT`/`PETRONET` stay `Equity`.
- `BUG-12`: Added `isAllowedYahooUrl` allow-list (`query1.finance.yahoo.com`, `query2.finance.yahoo.com`) in `api/yahoo-proxy.js`.

## 4. UI Work Completed (`ui/modernise` & `ui/upgrades-v3`)
- **Design System**: `src/styles/tokens.css`, `src/styles/ui.css`, `src/components/ui/` (`Button`, `IconButton`, `Card`, `Badge`, `Input`, `Select`, `Modal`, `Tooltip`, `Tabs`, `Table`, `EmptyState`, `Skeleton`, `DateRangePicker`, `SyncStatusBadge`, `ThemeToggle`).
- **V1–V9, V11–V12**: Heatmap click -> `DayBook` (`TradingHeatmap.tsx`, `DayBook.tsx`); equity drawdown shading & max DD marker (`EquityCurveChart.tsx`); 30-day `Sparkline` & month badge (`NetPnLPrimaryCard.tsx`); shared `DateRangePicker`; `TradeLogger` symbol `datalist` + "Copy last trade" + `Enter` submit + `Esc` close; global shortcuts (`N`, `/`, `?` modal, `Esc`); `CommandPalette` search across mistakes & notes; `TradeTable` column chooser (`tdp_ui_cols_trades`) & visible-rows/columns CSV export; header `SyncStatusBadge`; `MistakesJournal` horizontal bar chart + click filter; `print.css` + "Print / Save as PDF" in `Taxation.tsx`.
- **Removals**: Removed Google Drive backup (`0823830`) and Telegram/Dhan Direct Connect earlier; local JSON/CSV export & daily `tdp_safety_snapshot_*` remain.

## 5. Current Theme Status
- **App is dark-only per latest instruction**, though light-theme CSS variables (`[data-theme="light"]` in `src/styles/tokens.css`), `src/utils/uiTheme.ts` (`tdp_ui_theme`), and `<ThemeToggle />` in `src/App.tsx` / `src/components/AuthScreen.tsx` still exist in code (defaulting to `'dark'`). Print mode (`src/styles/print.css`) applies white background only inside `@media print`.

## 6. Current Implementations (One-Line Each)
- **Dashboard**: `src/components/Dashboard.tsx` (with `src/components/dashboard/{NetPnLPrimaryCard,EquityCurveChart,TradingHeatmap,RecentTradingDaysStrip,BrokerPerformanceSection,Sparkline}.tsx`) — FY KPIs, drawdown-shaded equity curve, 30-day sparkline, and DayBook-linked heatmap.
- **Taxation**: `src/components/Taxation.tsx` (with `src/utils/taxEngine.ts` & `src/utils/taxCategory.ts`) — Indian FY tax slabs (Sec 115BAC), STCG/LTCG/F&O/Speculative categorization, and print/PDF view.
- **Logo**: `src/assets/tradediary_logo.webp` imported in `src/App.tsx` and `src/components/AuthScreen.tsx`.
- **Favicon**: `public/favicon.svg` linked in `index.html`.

## 7. Key File Paths
- Store: `src/store/useTradeStore.ts`
- Taxation & Data: `src/components/Taxation.tsx`, `src/utils/taxEngine.ts`, `src/data/{chargeRates,lotSizes,expiryCalendar}.ts`
- Dashboard: `src/components/Dashboard.tsx`, `src/components/dashboard/*`
- Design Tokens & Print: `src/styles/tokens.css`, `src/styles/ui.css`, `src/styles/print.css`
- Entry & PWA: `index.html`, `public/manifest.json`, `src/main.tsx`, `src/App.tsx`

## 8. Tests & Last Known Pass Count
- `src/utils/__tests__/taxEngine.test.ts` (27 tests)
- `src/utils/__tests__/bugfixes.test.ts` (10 tests)
- `src/utils/__tests__/safetyLayer.test.ts` (5 tests)
- **Last run**: **42 / 42 passing** (`npm test`), plus `npm run typecheck`, `npm run lint` (0 errors), and `npm run build` all PASS on `main` (`0823830`).

## 9. Open Items
- **COULD NOT DO**:
  - Phase 0 live `PreToolUse` hook interception mid-session (`.agents/plugins/tradediary-guard/check-guard.mjs` works standalone).
  - Remote Vercel preview/production URL auto-verification (no `vercel` CLI or GitHub webhook; local `vite preview` verified with 0 console/network errors).
  - Authenticated-screen live browser screenshots (behind Supabase Auth; real account never used).
  - **V10 (Undo Delete)**: Skipped because `addTrade` generates a new `id` and recalculates stored fields.
- **NEEDS A NUMBER** (kept `null` / `[]`):
  - Broker schedules in `src/data/chargeRates.ts`: `Groww`, `Angel One`, `Upstox`, `Fyers`, `Kotak Neo`.
  - MCX lot sizes in `src/data/lotSizes.ts`: `CRUDEOILM`, `CRUDEOIL`, `GOLDM`, `GOLD`, `SILVERM`, `SILVER`.
  - `OFFICIAL_MARKET_HOLIDAYS` in `src/data/expiryCalendar.ts` (`[]`).
- **NEEDS REVIEW**: Optional Supabase Auth "Leaked Password Protection" warning in Supabase Dashboard; existing `ThemeToggle` / `[data-theme="light"]` cleanup if strict dark-only removal is desired later.

## 10. Absolute Data & Theme Rules
- **USER DATA IS READ-ONLY**: Never add, edit, modify, overwrite, reset, migrate, or delete stored trades, partial exits, bank/ledger entries, subscriptions, broker accounts, strategies, capital, notes, settings, or stored calculated values. Never rename `localStorage` data keys. Keep DEV cloud writes blocked (`isCloudWriteAllowed()`).
- **DARK-ONLY**: The app is dark-only; do not add a light theme.

## 11. Non-Reversible Decisions
- Never mutate or auto-migrate legacy records inside `useTradeStore.ts` `load*` functions.
- Never estimate or invent regulatory tax/lot/holiday numbers; use official sources with URL & fetch date, or `null`.
- Destructive actions (`clearFYData`, `bulkImportTrades` overwrite, `resetToMockData`, `restoreFromSafetySnapshot`) require `"DELETE MY DATA"`.
- Keep ESLint `react-hooks/rules-of-hooks: 'off'` scoped only to `src/components/TradingCalendar.tsx` (prevents ESLint hang).
- Use `tdp_ui_cols_trades` and `tdp_ui_theme` (UI-only keys), never existing `traders_diary_*` data keys.
