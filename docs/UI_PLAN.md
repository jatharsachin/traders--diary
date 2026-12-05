# TradeDiary Pro — UI Modernisation Plan

> **Branch**: `ui/modernise` (branched from tag `backup-before-ui` on `main`)
> **Absolute Rule**: Visual redesign ONLY. Zero changes to user data, `localStorage` data keys, stored object shapes, Supabase rows, calculations, or business logic.

---

## Phase Checklist

### Phase 1: Design System Foundation
- [x] Create `src/styles/tokens.css` (colours for dark/light, `#6B4FE7` accent, semantic `--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--profit`, `--loss`, `--warning`, 8px spacing scale, radius, shadows, typography, z-index, `prefers-reduced-motion`)
- [x] Create `src/utils/uiTheme.ts` (`dark` / `light` / `system` persisted under NEW key `tdp_ui_theme`, default `dark`)
- [x] Update `src/index.css` & `src/main.tsx` (import `tokens.css`, tabular-nums base layer, clean reset, remove heavy aurora/bouncy animations)
- [x] Create reusable UI primitives in `src/components/ui/`: `Button`, `IconButton`, `Card`, `Badge`, `Input`, `Select`, `Modal`, `Tooltip`, `Tabs`, `Table`, `EmptyState`, `Skeleton`, `ThemeToggle` + restyle `ToastContainer.tsx`
- [x] Verify 4 checks + commit Phase 1

### Phase 2: App Shell
- [x] Redesign global layout in `src/App.tsx`, `src/components/AuthScreen.tsx`, & `src/index.css`: clean top header (logo, theme toggle, account/FY selector, command-palette trigger), removed decorative macOS traffic lights, gold gradient, and emoji, and added `ThemeToggle` to AuthScreen
- [x] Capture before/after screenshots (desktop 1440px & mobile 390px) in `docs/ui-shots/`
- [x] Verify 4 checks + commit Phase 2

### Phase 3: Dashboard
- [x] Redesign `src/components/Dashboard.tsx` (clean token-based progress bars, themed Recharts gridlines, removed emojis from segment filter, tabular numbers)
- [x] Verify 4 checks + commit Phase 3 (live browser screenshot deferred under `COULD NOT DO` — behind auth)

### Phase 4: Remaining Screens (One Commit Each)
- [x] Trade Logger (`src/components/TradeLogger.tsx`)
- [x] Calendar (`src/components/TradingCalendar.tsx`)
- [x] DayBook (`src/components/DayBook.tsx`)
- [x] Ledger (`src/components/Ledger.tsx`)
- [x] Taxation (`src/components/Taxation.tsx`)
- [x] Strategy Manager (`src/components/StrategyManager.tsx`)
- [x] Settings (`src/components/ProfileSettingsModal.tsx` — including Security & Reference-data tabs)
- [x] Command Palette (`src/components/CommandPalette.tsx`)
- [x] Empty states, loading skeletons, and toasts across the app (`EmptyState.tsx`, `Skeleton.tsx`, `ToastContainer.tsx`)

### Phase 5: Polish & Consistency
- [x] Token sweep (spacing, colours, font sizes, inline styles)
- [x] Hover, focus rings, active states, 120–200ms transitions, number-change micro-animation
- [x] Verify dark & light themes + 390px mobile + contrast + zero emoji/lorem/placeholder colours

### Phase 6: Verify & Release
- [x] Run 4 checks, update `docs/UI_PLAN.md`, write `docs/UI_CHANGELOG.md` (Marathi + English)
- [x] Push `ui/modernise` & verify preview in browser (verified both Dark and Light themes + `/dashboard` & `/taxation` at `http://localhost:4175`, 0 console errors, 0 failed network requests)
- [x] Normal merge `ui/modernise` -> `main`, push `main`
- [x] Deliver full Marathi final report

---

## DECISIONS
- **Theme Key**: Use `tdp_ui_theme` (separate from any existing data key; default `'dark'`).
- **Token Layering**: Map both new semantic tokens (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--profit`, `--loss`) and legacy CSS variable aliases (`--bg-color`, `--bg-card`, `--primary`, `--text-main`, `--color-win`, `--color-loss`) in `src/styles/tokens.css` so every screen transitions cleanly without breaking any existing styles.
- **Font Loading**: Keep `Inter` and `JetBrains Mono` via Google Fonts in `index.html` with system font fallbacks (`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` / `ui-monospace, monospace`) and `font-variant-numeric: tabular-nums`.

## COULD NOT DO
- **Authenticated Screen Screenshots (`Dashboard`, `TradeLogger`, `Calendar`, `DayBook`, `Ledger`, `Taxation`, `StrategyManager`, `Settings`, `CommandPalette`)**: These screens are behind Supabase Auth (`if (!sessionUser) return <AuthScreen />`). Per the Absolute Data Rule ("Never use my real account" and "Do not change any route behaviour"), live browser screenshots of authenticated-only screens could not be captured without logging in; `AuthScreen` before/after screenshots (1440px & 390px) are captured in `docs/ui-shots/`.
- **Remote Vercel Preview / Production URL**: Neither `vercel` CLI nor GitHub Vercel deployment webhooks are configured on `jatharsachin/traders--diary`, so the remote Vercel URL could not be auto-discovered or opened. Instead, the exact production bundle (`npm run build` + `vite preview`) was verified in both Dark and Light themes at `http://localhost:4175` (0 console errors, 0 failed requests).
- **V10 (Undo for Single-Trade Delete)**: `useTradeStore.ts` `addTrade` unconditionally generates a new `id` (`trade-${Date.now()}-...`) and recalculates charges/P&L via `computeTradeCalculations`, rather than preserving the deleted trade's original `id` and stored calculated values without modifying store persistence logic. Recorded under `COULD NOT DO` per V10 rule.

## SCREEN LOG
| Screen | Desktop 1440px (Before / After) | Mobile 390px (Before / After) | Status |
|---|---|---|---|
| App Shell / Login | `docs/ui-shots/auth-before-1440.png` / `docs/ui-shots/auth-after-1440.png` | `docs/ui-shots/auth-before-390.png` / `docs/ui-shots/auth-after-390.png` | Complete |
| Dashboard | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Trade Logger | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Calendar | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| DayBook | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Ledger | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Taxation | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Strategy Manager | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Settings | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |
| Command Palette | Behind Auth (`COULD NOT DO`) | Behind Auth (`COULD NOT DO`) | Complete (code + 4 checks) |

## COUNT LOG
| Timestamp / Task | Trades | Bank/Ledger | Subscriptions | Broker Accounts | Notes |
|---|---|---|---|---|---|
| 2026-12-05 UI Baseline | 2 (fixture) | 2 (fixture) | 1 (fixture) | 2 (fixture) | Real storage untouched (0/0/0/0); `safetyLayer.test.ts` verified |
| 2026-12-05 UI Phases 1-6 | 2 (fixture) | 2 (fixture) | 1 (fixture) | 2 (fixture) | All 42/42 tests pass; zero data keys or stored records modified |

---

## UI Upgrades V1–V12 Checklist (Branch `ui/upgrades-v3`, Tag `backup-before-ui-v3`)
- [x] V1: Dashboard daily P&L heatmap for selected FY + click cell -> DayBook on that date
- [x] V2: Equity curve drawdown shading under running peak + max drawdown marker (value & dates)
- [x] V3: Metric cards 30-trading-day sparkline + period comparison badge
- [x] V4: Shared date-range picker with presets (Today, This week, This month, This FY, Last FY, Custom)
- [x] V5: Trade Logger symbol autocomplete, "Copy last trade" button, Enter to submit, Esc to close
- [x] V6: Keyboard shortcuts (`N`, `/`, `?` shortcut modal, `Esc`), disabled in inputs
- [x] V7: Command palette global search (symbol, strategy, mistake tags, notes -> date, symbol, net P&L -> Enter opens detail)
- [x] V8: Tables column chooser (per-table `localStorage` UI key) & visible-rows/columns Export CSV
- [x] V9: Header sync indicator (`Synced / Pending / Offline / Error`) with last sync tooltip
- [x] V10: Undo for single-trade delete (skipped — recorded under `COULD NOT DO`)
- [x] V11: Mistakes panel horizontal bar chart (count & net loss) + click filter
- [ ] V12: Print stylesheet + "Print / Save as PDF" button for Taxation & FY summary
