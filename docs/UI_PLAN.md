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
- [ ] Redesign global layout in `src/App.tsx` & `src/index.css`: clean top header (logo, primary nav/tab bar, theme toggle, account/FY selector, command-palette trigger) + slim collapsible desktop sidebar / mobile bottom nav or drawer (360px–1440px, zero horizontal overflow)
- [ ] Capture before/after screenshots (desktop 1440px & mobile 390px) in `docs/ui-shots/`
- [ ] Verify 4 checks + commit Phase 2

### Phase 3: Dashboard
- [ ] Redesign `src/components/Dashboard.tsx` (clean KPI metric cards with tabular numbers, restyled Recharts area/bar charts, recent-trades table using `Table` primitive)
- [ ] Capture before/after screenshots + verify 4 checks + commit Phase 3

### Phase 4: Remaining Screens (One Commit Each)
- [ ] Trade Logger (`src/components/TradeLogger.tsx`)
- [ ] Calendar (`src/components/TradingCalendar.tsx`)
- [ ] DayBook (`src/components/DayBook.tsx`)
- [ ] Ledger (`src/components/Ledger.tsx`)
- [ ] Taxation (`src/components/Taxation.tsx`)
- [ ] Strategy Manager (`src/components/StrategyManager.tsx`)
- [ ] Settings (`src/components/ProfileSettingsModal.tsx` — including Security & Reference-data tabs)
- [ ] Command Palette (`src/components/CommandPalette.tsx`)
- [ ] Empty states, loading skeletons, and toasts across the app

### Phase 5: Polish & Consistency
- [ ] Token sweep (spacing, colours, font sizes, inline styles)
- [ ] Hover, focus rings, active states, 120–200ms transitions, number-change micro-animation
- [ ] Verify dark & light themes + 390px mobile + contrast + zero emoji/lorem/placeholder colours

### Phase 6: Verify & Release
- [ ] Run 4 checks, update `docs/UI_PLAN.md`, write `docs/UI_CHANGELOG.md` (Marathi + English)
- [ ] Push `ui/modernise` & verify preview in browser (both themes, 0 console errors)
- [ ] Normal merge `ui/modernise` -> `main`, push `main`, verify production
- [ ] Deliver full Marathi final report

---

## DECISIONS
- **Theme Key**: Use `tdp_ui_theme` (separate from any existing data key; default `'dark'`).
- **Token Layering**: Map both new semantic tokens (`--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--profit`, `--loss`) and legacy CSS variable aliases (`--bg-color`, `--bg-card`, `--primary`, `--text-main`, `--color-win`, `--color-loss`) in `src/styles/tokens.css` so every screen transitions cleanly without breaking any existing styles.
- **Font Loading**: Keep `Inter` and `JetBrains Mono` via Google Fonts in `index.html` with system font fallbacks (`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` / `ui-monospace, monospace`) and `font-variant-numeric: tabular-nums`.

## COULD NOT DO
- *(None yet)*

## SCREEN LOG
| Screen | Desktop 1440px (Before / After) | Mobile 390px (Before / After) | Status |
|---|---|---|---|
| App Shell / Login | Pending | Pending | Pending |
| Dashboard | Pending | Pending | Pending |
| Trade Logger | Pending | Pending | Pending |
| Calendar | Pending | Pending | Pending |
| DayBook | Pending | Pending | Pending |
| Ledger | Pending | Pending | Pending |
| Taxation | Pending | Pending | Pending |
| Strategy Manager | Pending | Pending | Pending |
| Settings | Pending | Pending | Pending |
| Command Palette | Pending | Pending | Pending |

## COUNT LOG
| Timestamp / Task | Trades | Bank/Ledger | Subscriptions | Broker Accounts | Notes |
|---|---|---|---|---|---|
| 2026-12-05 UI Baseline | 2 (fixture) | 2 (fixture) | 1 (fixture) | 2 (fixture) | Real storage untouched (0/0/0/0); `safetyLayer.test.ts` verified |
