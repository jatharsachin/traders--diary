import { describe, it, expect } from 'vitest';
import {
  applyFillToPosition,
  calculateFillCharges,
  classifyGlobalSession,
  computeUnrealizedPnL,
  computeWalletBalance,
  convertCurrencyTotalsToInr,
  estimateIsolatedLiquidationPrice,
  formatApproxInr,
  getIstFinancialYear,
  previewRoundTrip,
  summarizePositionsByCurrency,
  toIstDateString,
} from '../calculations';
import { FOREX_TEMPLATES, PERP_QUICK_PICK_TEMPLATES, SHARK_EXCHANGE_FEE_SCHEDULE } from '../templates';
import { csvEscapeCell, GENERIC_SAMPLE_CSV, previewCsvImport } from '../csv';
import { validateLogoUpload } from '../storage';
import type { CashEvent, ContractSpec, FeeScheduleVersion, PositionRecord } from '../types';

describe('Global Markets — Exact Decimal Acceptance Tests', () => {
  it('calculates BTC long 0.01 @ 60000->61000 identically at 1x and 10x leverage with Shark fees, GST, funding and override', () => {
    const btc = PERP_QUICK_PICK_TEMPLATES[0];
    const at1x = previewRoundTrip({
      contract: btc,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      direction: 'long',
      rawQty: '0.01',
      entryPrice: '60000',
      exitPrice: '61000',
      entryLiquidity: 'maker',
      exitLiquidity: 'taker',
      leverage: '1',
    });
    const at10x = previewRoundTrip({
      contract: btc,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      direction: 'long',
      rawQty: '0.01',
      entryPrice: '60000',
      exitPrice: '61000',
      entryLiquidity: 'maker',
      exitLiquidity: 'taker',
      leverage: '10',
    });

    expect(at1x.valid).toBe(true);
    expect(at1x.grossPnL).toBe('10');
    expect(at10x.grossPnL).toBe('10'); // Leverage NEVER multiplies P&L
    expect(at1x.entryFee).toBe('0.096');
    expect(at1x.exitFee).toBe('0.244');
    expect(at1x.totalFees).toBe('0.34');
    expect(at1x.feeTax).toBe('0.0612');
    expect(at1x.netPnL).toBe('9.5988');
    expect(at1x.estimatedMargin).toBe('600');
    expect(at10x.estimatedMargin).toBe('60');

    // Funding paid 0.50 -> 9.0988 (no GST on funding)
    const withFunding = previewRoundTrip({
      contract: btc,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      direction: 'long',
      rawQty: '0.01',
      entryPrice: '60000',
      exitPrice: '61000',
      entryLiquidity: 'maker',
      exitLiquidity: 'taker',
      signedFunding: '-0.50',
    });
    expect(withFunding.feeTax).toBe('0.0612');
    expect(withFunding.netPnL).toBe('9.0988');

    // Actual fee override replaces estimate cleanly
    const overridden = previewRoundTrip({
      contract: btc,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      direction: 'long',
      rawQty: '0.01',
      entryPrice: '60000',
      exitPrice: '61000',
      entryLiquidity: 'maker',
      exitLiquidity: 'taker',
      actualEntryFee: '0.10',
      actualExitFee: '0.20',
    });
    expect(overridden.entryFee).toBe('0.1');
    expect(overridden.exitFee).toBe('0.2');
    expect(overridden.totalFees).toBe('0.3');
    expect(overridden.feeTax).toBe('0.054');
    expect(overridden.netPnL).toBe('9.646');
  });

  it('handles synthetic metal short (2 contracts x 5 units from 32 to 30 = 20 gross)', () => {
    const metal: ContractSpec = {
      ...PERP_QUICK_PICK_TEMPLATES[1],
      venueSymbol: 'SYNTH-XAU-PERP',
      unitsPerContract: '5',
      settlementMethod: 'cash_linear',
      verified: true,
    };
    const zeroFee: FeeScheduleVersion = { ...SHARK_EXCHANGE_FEE_SCHEDULE, makerPct: '0', takerPct: '0', feeTaxPct: '0' };
    const res = previewRoundTrip({
      contract: metal,
      feeSchedule: zeroFee,
      direction: 'short',
      rawQty: '2',
      entryPrice: '32',
      exitPrice: '30',
      entryLiquidity: 'taker',
      exitLiquidity: 'taker',
    });
    expect(res.valid).toBe(true);
    expect(res.baseUnits).toBe('10');
    expect(res.grossPnL).toBe('20');
  });

  it('handles scale-ins, weighted average entry, partial closes and rejects over-closing', () => {
    let pos: {
      direction: 'long' | 'short';
      status: 'open' | 'closed' | 'liquidated';
      totalOpenedUnits: string;
      remainingUnits: string;
      avgEntryPrice: string;
      realizedGross: string;
      realizedFees: string;
      realizedTaxes: string;
      realizedRebates: string;
      realizedFunding: string;
      realizedSwaps: string;
      realizedOtherCosts: string;
    } = {
      direction: 'long',
      status: 'open',
      totalOpenedUnits: '2',
      remainingUnits: '2',
      avgEntryPrice: '100',
      realizedGross: '0',
      realizedFees: '0',
      realizedTaxes: '0',
      realizedRebates: '0',
      realizedFunding: '0',
      realizedSwaps: '0',
      realizedOtherCosts: '0',
    };

    // Scale in 1 unit @ 130 -> avg = 110, remaining = 3
    const addRes = applyFillToPosition(pos, {
      effect: 'add',
      baseUnits: '1',
      price: '130',
      feeEstimated: '0',
      feeTaxEstimated: '0',
    });
    expect(addRes.error).toBeUndefined();
    expect(addRes.position.avgEntryPrice).toBe('110');
    expect(addRes.position.remainingUnits).toBe('3');
    pos = { ...pos, ...addRes.position };

    // Close 1 @ 120 -> realizes +10, leaves 2 @ 110
    const close1 = applyFillToPosition(pos, {
      effect: 'reduce',
      baseUnits: '1',
      price: '120',
      feeEstimated: '0',
      feeTaxEstimated: '0',
    });
    expect(close1.closedGrossDelta).toBe('10');
    expect(close1.position.avgEntryPrice).toBe('110');
    expect(close1.position.remainingUnits).toBe('2');
    pos = { ...pos, ...close1.position };

    // Reject over-closing 3 units when only 2 remain
    const overClose = applyFillToPosition(pos, {
      effect: 'close',
      baseUnits: '3',
      price: '105',
      feeEstimated: '0',
      feeTaxEstimated: '0',
    });
    expect(overClose.error).toBeDefined();

    // Close remaining 2 @ 105 -> total gross = 0
    const close2 = applyFillToPosition(pos, {
      effect: 'close',
      baseUnits: '2',
      price: '105',
      feeEstimated: '0',
      feeTaxEstimated: '0',
    });
    expect(close2.closedGrossDelta).toBe('-10');
    expect(close2.position.realizedGross).toBe('0');
    expect(close2.position.status).toBe('closed');
  });

  it('calculates EUR/USD long 0.10 lots x 100,000 from 1.1000 to 1.1010 = USD 10 gross, -4 comm, -1 swap = USD 5 net', () => {
    const eurUsd = FOREX_TEMPLATES[0];
    const fxFee: FeeScheduleVersion = {
      id: 'fx-test',
      version: 1,
      label: 'FX Test',
      marketType: 'forex',
      marketTab: 'Standard',
      commissionMode: 'per_lot_round_trip',
      makerPct: '0',
      takerPct: '0',
      fixedFee: '40', // $40/lot round-trip => $4 for 0.10 lots
      minFee: '0',
      feeTaxPct: '0',
      taxInclusive: false,
      currency: 'USD',
      roundingDecimals: 4,
      checkedDate: '2027-01-01',
      effectiveFrom: '2027-01-01',
      verified: true,
    };
    const res = previewRoundTrip({
      contract: eurUsd,
      feeSchedule: fxFee,
      direction: 'long',
      rawQty: '0.10',
      entryPrice: '1.1000',
      exitPrice: '1.1010',
      entryLiquidity: 'unknown',
      exitLiquidity: 'unknown',
      signedSwap: '-1',
    });
    expect(res.valid).toBe(true);
    expect(res.baseUnits).toBe('10000');
    expect(res.grossPnL).toBe('10');
    expect(res.totalFees).toBe('4');
    expect(res.swap).toBe('-1');
    expect(res.netPnL).toBe('5');
  });

  it('enforces tax-inclusive fee flag (no double GST), invalid qty step, and missing contract specs', () => {
    const inclusiveFee: FeeScheduleVersion = { ...SHARK_EXCHANGE_FEE_SCHEDULE, taxInclusive: true };
    const btc = { ...PERP_QUICK_PICK_TEMPLATES[0], qtyStep: '0.001', minQty: '0.001' };

    const inc = calculateFillCharges({
      contract: btc,
      feeSchedule: inclusiveFee,
      rawQty: '0.01',
      price: '60000',
      liquidity: 'maker',
    });
    expect(inc.valid).toBe(true);
    expect(inc.feeTaxEstimated).toBe('0');

    const badStep = calculateFillCharges({
      contract: btc,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      rawQty: '0.0105',
      price: '60000',
      liquidity: 'maker',
    });
    expect(badStep.valid).toBe(false);
    expect(badStep.errors[0]).toMatch(/multiple of step/i);

    const goldDraft = { ...PERP_QUICK_PICK_TEMPLATES[1], settlementMethod: 'cash_linear' as const };
    const missing = calculateFillCharges({
      contract: goldDraft,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      rawQty: '1',
      price: '2600',
      liquidity: 'taker',
    });
    expect(missing.valid).toBe(false);
    expect(missing.errors[0]).toMatch(/unitsPerContract/i);
  });

  it('handles IST FY rollover (March 31 / April 1), missing FX rates, wallet TDS separation, and zero-loss profit factor', () => {
    // 2027-03-31 19:00 UTC = 2027-04-01 00:30 IST => FY 2027-28
    expect(toIstDateString('2027-03-31T18:29:00Z')).toBe('2027-03-31');
    expect(getIstFinancialYear('2027-03-31')).toBe('FY 2026-27');
    expect(toIstDateString('2027-03-31T18:30:00Z')).toBe('2027-04-01');
    expect(getIstFinancialYear('2027-04-01')).toBe('FY 2027-28');

    const conv = convertCurrencyTotalsToInr(
      [
        { currency: 'INR', netPnL: '1000' },
        { currency: 'USD', netPnL: '10' },
      ],
      []
    );
    expect(conv.complete).toBe(false);
    expect(conv.excludedCount).toBe(1);
    expect(conv.excludedCurrencies).toEqual(['USD']);
    expect(conv.totalInr).toBe('1000');

    const walletEvents: CashEvent[] = [
      { id: '1', accountId: 'a', userId: 'u', type: 'deposit', amount: '1000', currency: 'USDT', occurredAtUtc: '2027-01-01T00:00:00Z', sourceTimezone: 'UTC', isActual: true, createdAt: '', version: 1 },
      { id: '2', accountId: 'a', userId: 'u', type: 'tds_withholding', amount: '-10', currency: 'USDT', occurredAtUtc: '2027-01-02T00:00:00Z', sourceTimezone: 'UTC', isActual: true, createdAt: '', version: 1 },
      { id: '3', accountId: 'a', userId: 'u', type: 'deposit', amount: '500', currency: 'USD', occurredAtUtc: '2027-01-02T00:00:00Z', sourceTimezone: 'UTC', isActual: true, createdAt: '', version: 1 },
    ];
    const wallet = computeWalletBalance(walletEvents, 'USDT');
    expect(wallet.balance).toBe('990');
    expect(wallet.tdsWithheld).toBe('-10');
    expect(wallet.excludedDifferentCurrency).toBe(1);

    const mockPos: PositionRecord[] = [
      {
        id: 'p1', accountId: 'a', userId: 'u', marketType: 'perpetual_futures', contractId: 'c1',
        contractSnapshot: PERP_QUICK_PICK_TEMPLATES[0], direction: 'long', status: 'closed',
        openedAtUtc: '2027-01-01T00:00:00Z', closedAtUtc: '2027-01-01T01:00:00Z',
        totalOpenedUnits: '1', remainingUnits: '0', avgEntryPrice: '100',
        realizedGross: '50', realizedFees: '0', realizedTaxes: '0', realizedRebates: '0',
        realizedFunding: '0', realizedSwaps: '0', realizedOtherCosts: '0', realizedNet: '50',
        currency: 'USDT', tags: [], screenshotRefs: [], editHistory: [], createdAt: '', updatedAt: '', version: 1,
      },
    ];
    const sum = summarizePositionsByCurrency(mockPos);
    expect(sum[0].profitFactor).toBeNull();
    expect(sum[0].winRatePct).toBe('100');
  });

  it('escapes spreadsheet formula injection, detects CSV duplicates, and validates logo uploads', () => {
    expect(csvEscapeCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvEscapeCell('+100')).toBe("'+100");
    expect(csvEscapeCell('-cmd')).toBe("'-cmd");
    expect(csvEscapeCell('@evil')).toBe("'@evil");

    const preview = previewCsvImport(
      GENERIC_SAMPLE_CSV + '\n2027-01-02T09:15:00Z,BTCUSDT,buy,0.01,60000,maker,0.096,0.01728,SYNTH-EXEC-001,fill',
      {
        timestamp: 'timestamp_utc',
        symbol: 'symbol',
        side: 'side',
        qty: 'qty',
        price: 'price',
        liquidity: 'liquidity',
        fee: 'fee',
        tax: 'tax',
        executionId: 'execution_id',
        rowType: 'row_type',
      },
      [],
      [],
      'acc-1'
    );
    expect(preview.validCount).toBe(3);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.errorCount).toBe(0);

    expect(validateLogoUpload({ type: 'image/png', size: 1024 }).valid).toBe(true);
    expect(validateLogoUpload({ type: 'image/svg+xml', size: 1024 }).valid).toBe(false);
    expect(validateLogoUpload({ type: 'image/png', size: 512 * 1024 }).valid).toBe(false);
  });

  it('estimates isolated liquidation price, classifies 24x7 sessions, computes unrealized P&L and dual-currency INR view', () => {
    // 10x isolated long @ 60000 => ~54000 (10% away); cross returns undefined
    const liqLong = estimateIsolatedLiquidationPrice('long', '60000', '10', 'isolated');
    expect(liqLong?.price).toBe('54000');
    expect(liqLong?.distancePct).toBe('10');
    expect(estimateIsolatedLiquidationPrice('long', '60000', '10', 'cross')).toBeUndefined();

    // 24x7 session buckets
    expect(classifyGlobalSession('2027-01-02T10:00:00Z')).toBe('Weekend (Sat-Sun)'); // Saturday
    expect(classifyGlobalSession('2027-01-04T04:00:00Z')).toBe('Asian (00-08 UTC)'); // Monday
    expect(classifyGlobalSession('2027-01-04T10:00:00Z')).toBe('London (08-13 UTC)');
    expect(classifyGlobalSession('2027-01-04T16:00:00Z')).toBe('New York (13-21 UTC)');

    // Unrealized P&L on open position
    const openPos: PositionRecord = {
      id: 'op1', accountId: 'a', userId: 'u', marketType: 'perpetual_futures', contractId: 'c1',
      contractSnapshot: PERP_QUICK_PICK_TEMPLATES[0], direction: 'long', status: 'open',
      openedAtUtc: '2027-01-04T10:00:00Z', totalOpenedUnits: '0.01', remainingUnits: '0.01',
      avgEntryPrice: '60000', markPrice: '61500', realizedGross: '0', realizedFees: '0',
      realizedTaxes: '0', realizedRebates: '0', realizedFunding: '0', realizedSwaps: '0',
      realizedOtherCosts: '0', realizedNet: '0', currency: 'USDT', tags: [], screenshotRefs: [],
      editHistory: [], createdAt: '', updatedAt: '', version: 1,
    };
    expect(computeUnrealizedPnL(openPos)).toBe('15');

    // Dual-currency approx INR
    const fxRates = [{ id: 'fx1', fromCurrency: 'USDT', toCurrency: 'INR', rate: '88', asOfUtc: '2027-01-04T10:00:00Z', source: 'manual', kind: 'reporting' as const }];
    expect(formatApproxInr('10', 'USDT', fxRates)).toBe('≈ ₹880');
    expect(formatApproxInr('10', 'EUR', fxRates)).toBeUndefined();
  });
});
