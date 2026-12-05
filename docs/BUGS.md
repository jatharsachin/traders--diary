# TradeDiary Pro — Bug Registry

> Audited during Phase 4. Only real bugs verified against actual source lines are listed.

---

## BUG-01 — Option detection via `entryPrice < 3000` and substring `includes('CE')`/`includes('PE')`
- **Status**: `FIXED`
- **Severity**: `critical`
- **Location**: `src/utils/taxEngine.ts:75-83`, `src/store/useTradeStore.ts:237` (caller doesn't pass `optionType`)
- **What we saw**:
  ```ts
  symUpper.includes('CE') || symUpper.includes('PE') || ... || (!symUpper.includes('FUT') && entryPrice < 3000)
  ```
- **Example how it breaks**: A stock future under ₹3000 without `FUT` in its symbol, or an Equity/F&O symbol like `CEAT` (`includes('CE')`) or `PERSISTENT` (`includes('PE')`), is misclassified as an Option and charged 0.1% option STT + 0.03553% option exchange transaction fee instead of Equity/Futures rates.

---

## BUG-02 — Partial exits sell value uses `qty * rounded average price` instead of exact sum of legs
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/store/useTradeStore.ts:300-311`, `src/utils/taxEngine.ts:47-49`
- **What we saw**: `computeTradeCalculations` computes `effectiveExitPrice = totalPartialVal / totalPartialQty`, and `taxEngine.ts` computes `sellValue = qty * (sellPrice || 0)` instead of summing `leg.qty * leg.price` across valid partial exit legs (`qty > 0 && price > 0`), and `TradeLogger.tsx` rounds average exit price to 2 decimals (`Math.round((weightedSum / totalQty) * 100) / 100`).
- **Example how it breaks**: Partial exits of 25 @ 100.15 + 25 @ 102.40 produce `avg = 101.28` (rounded), making `50 * 101.28 = 5064.00` instead of exact `2503.75 + 2560.00 = 5063.75`.

---

## BUG-03 — Flat-fee brokerage counts empty partial-exit legs (`qty === 0`) and assumes 1 entry order
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/utils/taxEngine.ts:58, 117-124, 150-155, 177-182`
- **What we saw**: `const exitLegsCount = partialExits && partialExits.length > 0 ? partialExits.length : 1;`
- **Example how it breaks**: If `partialExits` contains an unremoved blank row `[{ qty: 50, price: 120 }, { qty: 0, price: 0 }]`, `exitLegsCount` is `2`, charging `₹20 * (1 + 2) = ₹60` brokerage instead of `₹40`.

---

## BUG-04 — Hardcoded strategy `'vaccum grid'` overrides configured brokerage
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/utils/taxEngine.ts:202-205`
- **What we saw**:
  ```ts
  const isVaccumGrid = strategy?.toLowerCase().trim() === 'vaccum grid';
  if (isVaccumGrid) {
    brokerage = 20 * (1 + exitLegsCount);
  }
  ```
- **Example how it breaks**: An Equity Delivery or Futures trade tagged with strategy `Vaccum Grid` on a zero-brokerage broker (Kotak Neo / Dhan Delivery) gets forced to ₹40+ brokerage, ignoring `chargesConfig`.

---

## BUG-05 — Holding period uses `new Date(string)` (IST shift) & applies STCG/LTCG to short trades
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/components/Taxation.tsx:17-26`
- **What we saw**:
  ```ts
  if (t.segment === 'Equity' && t.product === 'Delivery') {
    if (t.holdingType === 'Long Term') return 'LTCG';
    if (!t.holdingType && t.exitDate && t.date) {
      const days = (new Date(t.exitDate).getTime() - new Date(t.date).getTime()) / (1000 * 60 * 60 * 24);
      if (days >= 365) return 'LTCG';
    }
    return 'STCG';
  }
  ```
- **Example how it breaks**: `new Date('2025-04-01')` parses as UTC midnight, shifting to IST and risking off-by-one-day boundaries; additionally, a `SELL` (short) trade has no capital-gains holding period and should not be classified as LTCG/STCG.

---

## BUG-06 — `scripts/setup-db.js` permissive `USING (true)` policy and missing `user_id`
- **Status**: `FIXED` (resolved in Phase 3 commit `bae4e8e`)
- **Severity**: `critical`
- **Location**: `scripts/setup-db.js`
- **What we saw**: Previously created `public.trades` without `user_id` and with `FOR ALL USING (true) WITH CHECK (true)`. Updated in Phase 3 to match `supabaseClient.ts` lowercase columns, include `user_id`, and enforce `auth.uid() = user_id` RLS policies.

---

## BUG-07 — `checkIfExpiryDay` marks 2 weekdays per index, ignores holidays, and `includes('NIFTY')` matches `BANKNIFTY`/`FINNIFTY`
- **Status**: `FIXED`
- **Severity**: `medium`
- **Location**: `src/store/useTradeStore.ts:199-216`
- **What we saw**:
  ```ts
  if (sym.includes('NIFTY') || sym.includes('BANKNIFTY') ...) { return dayOfWeek === 4 || dayOfWeek === 2; }
  ```
- **Example how it breaks**: `sym.includes('NIFTY')` matches `BANKNIFTY`, `FINNIFTY`, and `MIDCPNIFTY`; every Tuesday AND Thursday is marked as expiry for all NSE indices regardless of weekly/monthly schedule or market holidays.

---

## BUG-08 — `actualRR` sign/meaningless value when `stopLoss` is 0; `target` unused for planned R:R
- **Status**: `FIXED`
- **Severity**: `medium`
- **Location**: `src/store/useTradeStore.ts:340-343`
- **What we saw**:
  ```ts
  const riskPoints = (stopLoss && stopLoss > 0) ? Math.abs(entryPrice - stopLoss) : 0;
  const rewardPoints = action === 'BUY' ? (effectiveExitPrice - entryPrice) : (entryPrice - effectiveExitPrice);
  const actualRR = riskPoints > 0 ? rewardPoints / riskPoints : 0;
  ```
- **Example how it breaks**: Returns `0` (indistinguishable from breakeven) when `stopLoss` is `0`/missing instead of `null`; also uses `Math.abs(entryPrice - stopLoss)` even if a `SELL` trade has `stopLoss < entryPrice` (invalid/inverted SL) or `BUY` has `stopLoss > entryPrice` (trailing SL), instead of directional validation & `plannedRR` using `target`.

---

## BUG-09 — `groupHedgedTrades` merges unrelated trades when `entryTime` is empty
- **Status**: `FIXED`
- **Severity**: `medium`
- **Location**: `src/utils/tradeGrouping.ts:90-98` (and leg1 branch below line 100)
- **What we saw**:
  ```ts
  (other.entryTime === t.entryTime || !t.entryTime || !other.entryTime)
  ```
- **Example how it breaks**: Two unrelated trades on the same date, account, and strategy with missing `entryTime` merge into one spread. Should group explicitly by optional `groupId`.

---

## BUG-10 — Lot sizes are fixed constants, not date-aware, and `includes('GOLD')` matches `GOLDM`
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/components/TradeLogger.tsx:51-110` (`DEFAULT_LOT_SIZES`, `guessLotSize`)
- **What we saw**: `guessLotSize` uses fixed constants without `effectiveFrom` dates, so historical trades (e.g., NIFTY lot size 25/50/75 vs 65) get wrong lot sizes; and substring checks must match exact root (`GOLDM` vs `GOLD`) longest-key first.

---

## Additional Bugs Found in Audit (BUG-11+)

### BUG-11 — `statementParser.ts` misclassifies `CEAT` / `PERSISTENT` / `PETRONET` as `F&O`
- **Status**: `FIXED`
- **Severity**: `high`
- **Location**: `src/utils/statementParser.ts:66, 405, 488`
- **What we saw**:
  ```ts
  if (symUpper.includes('FUT') || symUpper.includes('CE') || symUpper.includes('PE') || /\d{2}[A-Z]{3}/.test(symUpper)) {
    segment = 'F&O';
  }
  ```
- **Example how it breaks**: Importing an Equity Delivery trade for `CEAT` (`includes('CE')`) or `PERSISTENT` (`includes('PE')`) sets `segment = 'F&O'`.

### BUG-12 — `api/yahoo-proxy.js` has open SSRF (no Yahoo Finance host allow-list)
- **Status**: `FIXED`
- **Severity**: `critical`
- **Location**: `api/yahoo-proxy.js:8-19`
- **What we saw**: `const decodedUrl = decodeURIComponent(url); const res = await fetch(decodedUrl, { headers });`
- **Example how it breaks**: Any caller can pass `?url=https://evil.example` or internal metadata URLs and the serverless proxy will fetch and return it without validating the hostname against `query1.finance.yahoo.com` / `query2.finance.yahoo.com`.
