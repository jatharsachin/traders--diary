---
name: tradediary-core
description: "Core architecture conventions for TradeDiary Pro (React, Vite, Zustand, dates, FY, money math). Use when adding features, hooks, utilities, or modifying Trade types. Do NOT use for database RLS/sync or tax calculation formulas."
---

Read data-protection first. Its rules override this skill.

# TradeDiary Core Architecture

- **Stack**: React 19, TypeScript, Vite 8, Zustand (`src/store/useTradeStore.ts`), Supabase JS, Vitest.
- **No new side logic in `App.tsx`**: Place side-effect logic and tickers in `src/hooks/` and pure helpers in `src/utils/`.
- **Dates**: Parse `YYYY-MM-DD` strings ONLY via `parseLocalYYYYMMDD` (never `new Date(dateStr)`, which shifts dates in IST/UTC).
- **Financial Year**: Compute Indian FY (`Apr 1 - Mar 31`) ONLY via `getFinancialYear` in `src/utils/fyHelper.ts`.
- **Money Math**: All brokerage, regulatory charges, and P&L calculations live ONLY in `src/utils/taxEngine.ts` and `computeTradeCalculations`.
- **Trade Schema Evolution**: Any new field added to `Trade` in `src/types.ts` must ALWAYS be optional (`?`) with safe fallbacks for existing records.
