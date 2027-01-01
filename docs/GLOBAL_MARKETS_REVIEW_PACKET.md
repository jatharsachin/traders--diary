# Global Markets Journal & Direct Login — Review Packet

- **Branch:** `feat/direct-login-global-markets` (local only — NOT pushed, NOT deployed)
- **Base commit:** `60f78f7`
- **Production changes:** NONE (no live SQL, no push, no deployment, no cloud settings modified)

## 1. Feature Flags (Reversible)

| Flag | Default | Effect |
| --- | --- | --- |
| `VITE_SHOW_LANDING_PAGE` | `false` | Signed-out visitors opening `/` see `AuthScreen` in login mode (no marketing flash, no `Back to Home` loop). Legal/public info routes (`/about`, `/pricing`, `/privacy-policy`, etc.) remain accessible. Set to `true` and rebuild to restore `LandingPage`. |
| `VITE_ENABLE_GLOBAL_MARKETS` | `true` | Shows the compact `MarketScopeSelector` (`Indian Markets` \| `Perpetual Futures` \| `Forex` \| `All Markets`). Set to `false` to hide completely while retaining all stored records. |

Documented in `.env.example`.

## 2. Strict Legacy Data Isolation

- **Namespace:** All new state lives strictly under `tdp_gm_v1_<userId>_state` and `tdp_gm_v1_<userId>_queue`.
- **Zero legacy imports/writes:** `src/modules/globalMarkets/` does NOT import `useTradeStore`, `supabaseClient` trade sync, or legacy `userScopedStorage`.
- **Zero schema coupling:** `supabase/migrations/20270101_global_markets_journal.sql` creates only `gm_*` tables with owner-based RLS (`auth.uid() = user_id`), anonymous denied, and zero foreign keys/triggers touching `trades` or `traders_diary_meta`.
- **Proven via automated tests:** `src/modules/globalMarkets/__tests__/legacyIsolation.test.ts` instruments every `localStorage.setItem`, `removeItem`, and `clear()` call and verifies zero writes to any `traders_diary_*` key or `tdp_safety_snapshot_*` key and exact byte-for-byte identity across every workflow.

## 3. Shark Exchange Verification & Unverified Details

- **Checked date:** `2027-01-01`
- **Published base schedule (`sharkexchange.in/fee-structure`):** Maker `0.016%`, Taker `0.040%`, GST `18%` separately on trading fees (NOT on funding). Stored as an editable reference template — NOT auto-seeded into user storage.
- **Regulatory note (`sharkexchange.in/legal/trading-policy`):** Operated by Lightningnodes Technologies Pvt Ltd (FIU-IND VASP, VDA derivatives). NOT presented as an authorised forex dealer or traditional Gold/Silver commodity exchange.
- **Pending user confirmation / unverified:**
  - Exact venue symbols, contract multipliers, quantity steps, and tick sizes for Gold (`XAU`) and Silver (`XAG`) perpetual contracts (marked as draft/unverified in templates; auto-calc blocked until confirmed).
  - Exact CSV column headers for Shark Exchange statements (generic sample CSV template provided).

## 4. Files Added / Modified

- **New:**
  - `src/config/featureFlags.ts`
  - `.env.example`
  - `src/modules/globalMarkets/decimal.ts`
  - `src/modules/globalMarkets/types.ts`
  - `src/modules/globalMarkets/templates.ts`
  - `src/modules/globalMarkets/calculations.ts`
  - `src/modules/globalMarkets/storage.ts`
  - `src/modules/globalMarkets/csv.ts`
  - `src/modules/globalMarkets/useGlobalMarketsStore.ts`
  - `src/modules/globalMarkets/MarketScopeSelector.tsx`
  - `src/modules/globalMarkets/GlobalMarketsWorkspace.tsx`
  - `src/modules/globalMarkets/__tests__/legacyIsolation.test.ts`
  - `src/modules/globalMarkets/__tests__/calculations.test.ts`
  - `src/modules/globalMarkets/__tests__/sqlMigration.pglite.test.ts`
  - `supabase/migrations/20270101_global_markets_journal.sql` (PENDING REVIEW — NOT RUN REMOTELY)
  - `docs/GLOBAL_MARKETS_REVIEW_PACKET.md`
- **Modified:**
  - `src/App.tsx` (minimal flag-gated wiring only)

## 5. Rollback Steps

1. Set `VITE_ENABLE_GLOBAL_MARKETS=false` (and/or `VITE_SHOW_LANDING_PAGE=true`) and rebuild.
2. All `tdp_gm_v1_*` records remain safely stored locally without deletion or migration.
3. No tables to drop and no legacy database restore required.

## 6. Verification & Pending Work

- **Implemented & locally tested:** Decimal engine, Shark template, Quick Log (Bitcoin/Gold/Silver/Forex), scale-in/partial-close engine, over-close rejection, fee/GST/override/rebate/funding/swap math, IST FY rollover, wallet ledger with TDS separation, currency-safe All Markets summary, formula-safe CSV export, CSV preview with duplicate detection, JSON backup/preview/restore (rejects cross-user & legacy files), PGlite RLS test, and legacy isolation test.
- **Pending before production cloud sync:** Review & approve `supabase/migrations/20270101_global_markets_journal.sql` before applying to Supabase, and wire optional online sync queue flush once cloud schema exists.
