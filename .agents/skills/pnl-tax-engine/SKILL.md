---
name: pnl-tax-engine
description: "Indian market P&L, brokerage, charges, holding period, and R:R calculation rules. Use when editing taxEngine.ts, Taxation.tsx, or computeTradeCalculations. Do NOT use for UI layout or Supabase sync."
---

Read data-protection first. Its rules override this skill.

# P&L & Indian Tax Engine Rules

- **Option Detection**: Detect options by `optionType` (`'CE'` or `'PE'`) first, then by a strict regex on a symbol ending with strike + `CE`/`PE` (e.g. `/\b\d+(?:\.\d+)?\s*(CE|PE)$/i`). NEVER detect by `entryPrice < 3000` or substring `.includes('CE')`/`.includes('PE')` (breaks `CEAT`, `PERSISTENT`, low-priced futures).
- **Partial Exits**: Exact sell/exit value = `sum(leg.qty * leg.price)` over legs with `qty > 0` and `price > 0`. Ignore empty legs (`qty <= 0` or `price <= 0`) everywhere, including brokerage leg counts.
- **Charges**: No strategy name may override or alter brokerage/charges; always use the configured `BrokerChargesConfig` and official rates.
- **Holding Period**: Short (`SELL`) trades have no long-term/short-term capital gains holding period classification.
- **Risk-to-Reward (R:R)**: Uses trade direction (`+1` for `BUY`, `-1` for `SELL`) and returns `null` when `stopLoss` is missing/`0` or risk is `0`.
- **Rounding**: Round ONLY the final monetary/ratio output value, never intermediate terms.
- **Official Data**: Rates, lot sizes, and expiry calendars live in `src/data/` with source URLs and fetch dates, and are never invented.
