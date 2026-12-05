import { describe, it, expect } from 'vitest';
import { computeTaxSummary } from '../taxationSummary';
import type { Trade } from '../../types';

const makeTrade = (overrides: Partial<Trade>): Trade => ({
  id: 't-1',
  date: '2025-06-15',
  entryTime: '09:30',
  exitTime: '15:00',
  segment: 'F&O',
  product: 'Intraday',
  action: 'BUY',
  symbol: 'NIFTY 24000 CE',
  qty: 100,
  entryPrice: 100,
  exitPrice: 120,
  slippagePoints: 0,
  stopLoss: 0,
  target: 0,
  strategy: 'Test',
  rulesFollowed: [],
  emotion: 'Calm',
  mistake: 'None',
  notes: '',
  isExpiryDay: false,
  durationMinutes: 60,
  grossPnL: 2065,
  brokerage: 40,
  taxes: 25,
  netPnL: 2000,
  roi: 10,
  actualRR: null,
  ...overrides,
});

describe('taxationSummary baseline snapshots (Step A)', () => {
  it('Scenario 1: FY 2025-26 F&O profit ₹8,00,000 (within ₹12L 87A rebate)', () => {
    const trades = [
      makeTrade({
        id: 's1-1',
        date: '2025-07-10',
        segment: 'F&O',
        product: 'Intraday',
        optionType: 'CE',
        symbol: 'NIFTY 24500 CE',
        qty: 100,
        entryPrice: 100,
        exitPrice: 180,
        netPnL: 800000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2025-26', 0, 0, 0);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 800000,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 20000,
          "cess": 0,
          "effectiveRate": 0,
          "marginalRelief": 0,
          "rebate87A": 20000,
          "surcharge": 0,
          "tiers": [
            {
              "chunk": 400000,
              "label": "₹0 - ₹4,00,000",
              "ratePct": 0,
              "tax": 0,
            },
            {
              "chunk": 400000,
              "label": "₹4,00,001 - ₹8,00,000",
              "ratePct": 5,
              "tax": 20000,
            },
          ],
          "totalTax": 0,
        },
        "effectiveTaxableLtcg": 0,
        "effectiveTaxableStcg": 0,
        "grossTaxableBusiness": 800000,
        "isAdvanceTaxApplicable": false,
        "isBudget2025Plus": true,
        "ltcgExemptionUsed": 0,
        "ltcgNet": 0,
        "ltcgTax": 0,
        "netTaxPayableOrRefund": 0,
        "netTaxableBusiness": 800000,
        "nonSpeculativeNet": 800000,
        "optionSalePremiumTurnover": 18000,
        "rebate87ANeedsCaReview": false,
        "rebateLimit": 1200000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": true,
        "setOffAgainstLtcg": 0,
        "setOffAgainstStcg": 0,
        "speculativeNet": 0,
        "stcgNet": 0,
        "stcgTax": 0,
        "totalBrokerage": 40,
        "totalCapitalGainsBaseTax": 0,
        "totalCapitalGainsTax": 0,
        "totalEstimatedTax": 0,
        "totalGovtTaxes": 25,
        "totalIcaiTurnover": 818000,
        "totalTaxableIncome": 800000,
        "tradesCount": 1,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 0,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 0,
        "unabsorbedStcl": 0,
      }
    `);
  });

  // Updated per Finance (No. 2) Act 2024 (docs/TAX_SOURCES.md): pre-23 Jul 2024 STCG is 15%
  it('Scenario 2: FY 2024-25 mixed STCG + LTCG (pre & post 23 Jul 2024) + Intraday', () => {
    const trades = [
      makeTrade({
        id: 's2-1',
        date: '2024-05-10',
        exitDate: '2024-06-15',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'INFY',
        netPnL: 100000,
      }),
      makeTrade({
        id: 's2-2',
        date: '2023-04-01',
        exitDate: '2024-08-10',
        segment: 'Equity',
        product: 'Delivery',
        holdingType: 'Long Term',
        symbol: 'TCS',
        netPnL: 250000,
      }),
      makeTrade({
        id: 's2-3',
        date: '2024-09-01',
        segment: 'Equity',
        product: 'Intraday',
        symbol: 'RELIANCE',
        netPnL: 50000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2024-25', 0, 10000, 2000);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 0,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 0,
          "cess": 0,
          "effectiveRate": 0,
          "marginalRelief": 0,
          "rebate87A": 0,
          "surcharge": 0,
          "tiers": [
            {
              "chunk": 50000,
              "label": "₹0 - ₹3,00,000",
              "ratePct": 0,
              "tax": 0,
            },
          ],
          "totalTax": 0,
        },
        "effectiveTaxableLtcg": 125000,
        "effectiveTaxableStcg": 100000,
        "grossTaxableBusiness": 50000,
        "isAdvanceTaxApplicable": true,
        "isBudget2025Plus": false,
        "ltcgExemptionUsed": 125000,
        "ltcgNet": 250000,
        "ltcgTax": 15625,
        "netTaxPayableOrRefund": 19850,
        "netTaxableBusiness": 50000,
        "nonSpeculativeNet": 0,
        "optionSalePremiumTurnover": 0,
        "rebate87ANeedsCaReview": true,
        "rebateLimit": 700000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": false,
        "setOffAgainstLtcg": 0,
        "setOffAgainstStcg": 0,
        "speculativeNet": 50000,
        "stcgNet": 100000,
        "stcgTax": 15000,
        "totalBrokerage": 120,
        "totalCapitalGainsBaseTax": 30625,
        "totalCapitalGainsTax": 31850,
        "totalEstimatedTax": 31850,
        "totalGovtTaxes": 75,
        "totalIcaiTurnover": 0,
        "totalTaxableIncome": 275000,
        "tradesCount": 3,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 0,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 0,
        "unabsorbedStcl": 0,
      }
    `);
  });

  // Updated per Finance Act 2023 / incometax.gov.in (docs/TAX_SOURCES.md): FY 2023-24 slabs (3/6/9/12/15L) and STCG 15%
  it('Scenario 3: FY 2023-24 business ₹10,00,000 + STCG ₹2,00,000', () => {
    const trades = [
      makeTrade({
        id: 's3-1',
        date: '2023-11-10',
        segment: 'F&O',
        product: 'Intraday',
        symbol: 'BANKNIFTY FUT',
        netPnL: 1000000,
      }),
      makeTrade({
        id: 's3-2',
        date: '2023-12-01',
        exitDate: '2024-01-10',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'HDFCBANK',
        netPnL: 200000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2023-24', 0, 0, 0);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 1000000,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 60000,
          "cess": 2400,
          "effectiveRate": 6.239999999999999,
          "marginalRelief": 0,
          "rebate87A": 0,
          "surcharge": 0,
          "tiers": [
            {
              "chunk": 300000,
              "label": "₹0 - ₹3,00,000",
              "ratePct": 0,
              "tax": 0,
            },
            {
              "chunk": 300000,
              "label": "₹3,00,001 - ₹6,00,000",
              "ratePct": 5,
              "tax": 15000,
            },
            {
              "chunk": 300000,
              "label": "₹6,00,001 - ₹9,00,000",
              "ratePct": 10,
              "tax": 30000,
            },
            {
              "chunk": 100000,
              "label": "₹9,00,001 - ₹12,00,000",
              "ratePct": 15,
              "tax": 15000,
            },
          ],
          "totalTax": 62400,
        },
        "effectiveTaxableLtcg": 0,
        "effectiveTaxableStcg": 200000,
        "grossTaxableBusiness": 1000000,
        "isAdvanceTaxApplicable": true,
        "isBudget2025Plus": false,
        "ltcgExemptionUsed": 0,
        "ltcgNet": 0,
        "ltcgTax": 0,
        "netTaxPayableOrRefund": 93600,
        "netTaxableBusiness": 1000000,
        "nonSpeculativeNet": 1000000,
        "optionSalePremiumTurnover": 0,
        "rebate87ANeedsCaReview": true,
        "rebateLimit": 700000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": true,
        "setOffAgainstLtcg": 0,
        "setOffAgainstStcg": 0,
        "speculativeNet": 0,
        "stcgNet": 200000,
        "stcgTax": 30000,
        "totalBrokerage": 80,
        "totalCapitalGainsBaseTax": 30000,
        "totalCapitalGainsTax": 31200,
        "totalEstimatedTax": 93600,
        "totalGovtTaxes": 50,
        "totalIcaiTurnover": 1000000,
        "totalTaxableIncome": 1200000,
        "tradesCount": 2,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 0,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 0,
        "unabsorbedStcl": 0,
      }
    `);
  });

  it('Scenario 4: F&O loss offsetting STCG & LTCG under Sec 71(2)', () => {
    const trades = [
      makeTrade({
        id: 's4-1',
        date: '2025-07-01',
        segment: 'F&O',
        product: 'Intraday',
        symbol: 'NIFTY FUT',
        netPnL: -300000,
      }),
      makeTrade({
        id: 's4-2',
        date: '2025-08-01',
        exitDate: '2025-09-01',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'SBIN',
        netPnL: 200000,
      }),
      makeTrade({
        id: 's4-3',
        date: '2024-01-01',
        exitDate: '2025-09-01',
        segment: 'Equity',
        product: 'Delivery',
        holdingType: 'Long Term',
        symbol: 'ITC',
        netPnL: 300000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2025-26', 0, 0, 0);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 300000,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 0,
          "cess": 0,
          "effectiveRate": 0,
          "marginalRelief": 0,
          "rebate87A": 0,
          "surcharge": 0,
          "tiers": [],
          "totalTax": 0,
        },
        "effectiveTaxableLtcg": 75000,
        "effectiveTaxableStcg": 0,
        "grossTaxableBusiness": 0,
        "isAdvanceTaxApplicable": false,
        "isBudget2025Plus": true,
        "ltcgExemptionUsed": 125000,
        "ltcgNet": 300000,
        "ltcgTax": 9375,
        "netTaxPayableOrRefund": 9750,
        "netTaxableBusiness": 0,
        "nonSpeculativeNet": -300000,
        "optionSalePremiumTurnover": 0,
        "rebate87ANeedsCaReview": true,
        "rebateLimit": 1200000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": false,
        "setOffAgainstLtcg": 100000,
        "setOffAgainstStcg": 200000,
        "speculativeNet": 0,
        "stcgNet": 200000,
        "stcgTax": 0,
        "totalBrokerage": 120,
        "totalCapitalGainsBaseTax": 9375,
        "totalCapitalGainsTax": 9750,
        "totalEstimatedTax": 9750,
        "totalGovtTaxes": 75,
        "totalIcaiTurnover": 300000,
        "totalTaxableIncome": 75000,
        "tradesCount": 3,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 0,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 0,
        "unabsorbedStcl": 0,
      }
    `);
  });

  it('Scenario 5: Speculative loss & LTCL cannot offset F&O profit or STCG', () => {
    const trades = [
      makeTrade({
        id: 's5-1',
        date: '2025-05-01',
        segment: 'Equity',
        product: 'Intraday',
        symbol: 'TATAMOTORS',
        netPnL: -100000,
      }),
      makeTrade({
        id: 's5-2',
        date: '2025-06-01',
        segment: 'F&O',
        product: 'Intraday',
        symbol: 'NIFTY FUT',
        netPnL: 400000,
      }),
      makeTrade({
        id: 's5-3',
        date: '2024-01-01',
        exitDate: '2025-06-10',
        segment: 'Equity',
        product: 'Delivery',
        holdingType: 'Long Term',
        symbol: 'WIPRO',
        netPnL: -50000,
      }),
      makeTrade({
        id: 's5-4',
        date: '2025-06-15',
        exitDate: '2025-07-01',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'LT',
        netPnL: 150000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2025-26', 0, 0, 0);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 400000,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 0,
          "cess": 0,
          "effectiveRate": 0,
          "marginalRelief": 0,
          "rebate87A": 0,
          "surcharge": 0,
          "tiers": [
            {
              "chunk": 400000,
              "label": "₹0 - ₹4,00,000",
              "ratePct": 0,
              "tax": 0,
            },
          ],
          "totalTax": 0,
        },
        "effectiveTaxableLtcg": 0,
        "effectiveTaxableStcg": 150000,
        "grossTaxableBusiness": 400000,
        "isAdvanceTaxApplicable": true,
        "isBudget2025Plus": true,
        "ltcgExemptionUsed": 0,
        "ltcgNet": -50000,
        "ltcgTax": 0,
        "netTaxPayableOrRefund": 31200,
        "netTaxableBusiness": 400000,
        "nonSpeculativeNet": 400000,
        "optionSalePremiumTurnover": 0,
        "rebate87ANeedsCaReview": true,
        "rebateLimit": 1200000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": true,
        "setOffAgainstLtcg": 0,
        "setOffAgainstStcg": 0,
        "speculativeNet": -100000,
        "stcgNet": 150000,
        "stcgTax": 30000,
        "totalBrokerage": 160,
        "totalCapitalGainsBaseTax": 30000,
        "totalCapitalGainsTax": 31200,
        "totalEstimatedTax": 31200,
        "totalGovtTaxes": 100,
        "totalIcaiTurnover": 400000,
        "totalTaxableIncome": 550000,
        "tradesCount": 4,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 50000,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 100000,
        "unabsorbedStcl": 0,
      }
    `);
  });

  it('Scenario 6: High income > ₹2.5Cr with surcharge (CG capped at 15%)', () => {
    const trades = [
      makeTrade({
        id: 's6-1',
        date: '2025-07-01',
        segment: 'F&O',
        product: 'Intraday',
        symbol: 'NIFTY FUT',
        netPnL: 22000000,
      }),
      makeTrade({
        id: 's6-2',
        date: '2025-08-01',
        exitDate: '2025-09-01',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'RELIANCE',
        netPnL: 5000000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2025-26', 0, 0, 0);
    expect(res).toMatchInlineSnapshot(`
      {
        "absolutePnlTurnover": 22000000,
        "auditStatus": "Not likely",
        "businessTaxCalc": {
          "baseTax": 6180000,
          "cess": 309000,
          "effectiveRate": 36.518181818181816,
          "marginalRelief": 0,
          "rebate87A": 0,
          "surcharge": 1545000,
          "tiers": [
            {
              "chunk": 400000,
              "label": "₹0 - ₹4,00,000",
              "ratePct": 0,
              "tax": 0,
            },
            {
              "chunk": 400000,
              "label": "₹4,00,001 - ₹8,00,000",
              "ratePct": 5,
              "tax": 20000,
            },
            {
              "chunk": 400000,
              "label": "₹8,00,001 - ₹12,00,000",
              "ratePct": 10,
              "tax": 40000,
            },
            {
              "chunk": 400000,
              "label": "₹12,00,001 - ₹16,00,000",
              "ratePct": 15,
              "tax": 60000,
            },
            {
              "chunk": 400000,
              "label": "₹16,00,001 - ₹20,00,000",
              "ratePct": 20,
              "tax": 80000,
            },
            {
              "chunk": 400000,
              "label": "₹20,00,001 - ₹24,00,000",
              "ratePct": 25,
              "tax": 100000,
            },
            {
              "chunk": 19600000,
              "label": "Above ₹24,00,000",
              "ratePct": 30,
              "tax": 5880000,
            },
          ],
          "totalTax": 8034000,
        },
        "effectiveTaxableLtcg": 0,
        "effectiveTaxableStcg": 5000000,
        "grossTaxableBusiness": 22000000,
        "isAdvanceTaxApplicable": true,
        "isBudget2025Plus": true,
        "ltcgExemptionUsed": 0,
        "ltcgNet": 0,
        "ltcgTax": 0,
        "netTaxPayableOrRefund": 9230000,
        "netTaxableBusiness": 22000000,
        "nonSpeculativeNet": 22000000,
        "optionSalePremiumTurnover": 0,
        "rebate87ANeedsCaReview": true,
        "rebateLimit": 1200000,
        "recommendedItr": "ITR-3 (Business + Trading)",
        "requiresAudit": false,
        "requiresBooksOfAccounts": true,
        "setOffAgainstLtcg": 0,
        "setOffAgainstStcg": 0,
        "speculativeNet": 0,
        "stcgNet": 5000000,
        "stcgTax": 1000000,
        "totalBrokerage": 80,
        "totalCapitalGainsBaseTax": 1000000,
        "totalCapitalGainsTax": 1196000,
        "totalEstimatedTax": 9230000,
        "totalGovtTaxes": 50,
        "totalIcaiTurnover": 22000000,
        "totalTaxableIncome": 27000000,
        "tradesCount": 2,
        "turnoverMethodNeedsCaReview": true,
        "unabsorbedLtcl": 0,
        "unabsorbedNonSpecLoss": 0,
        "unabsorbedSpecLoss": 0,
        "unabsorbedStcl": 0,
      }
    `);
  });
});

describe('Step C confirmed tax fixes', () => {
  it('does not treat CEAT or PERSISTENT futures/stocks as options in turnover', () => {
    const trades = [
      makeTrade({
        id: 'opt-1',
        segment: 'F&O',
        product: 'Intraday',
        optionType: 'None',
        symbol: 'CEAT',
        action: 'SELL',
        qty: 100,
        entryPrice: 3000,
        exitPrice: 2950,
        netPnL: 5000,
      }),
      makeTrade({
        id: 'opt-2',
        segment: 'F&O',
        product: 'Intraday',
        optionType: undefined,
        symbol: 'PERSISTENT',
        action: 'BUY',
        qty: 50,
        entryPrice: 4000,
        exitPrice: 4100,
        netPnL: 5000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2025-26', 0, 0, 0);
    expect(res.optionSalePremiumTurnover).toBe(0);
  });

  it('uses FY 2023-24 slabs (3L/6L/9L/12L/15L) and 15% STCG / 10% LTCG / 1L exemption', () => {
    const trades = [
      makeTrade({
        id: 'fy23-1',
        date: '2023-11-10',
        segment: 'F&O',
        product: 'Intraday',
        symbol: 'NIFTY FUT',
        netPnL: 1000000,
      }),
      makeTrade({
        id: 'fy23-2',
        date: '2023-12-01',
        exitDate: '2024-01-10',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'HDFCBANK',
        netPnL: 200000,
      }),
      makeTrade({
        id: 'fy23-3',
        date: '2022-01-01',
        exitDate: '2024-02-10',
        segment: 'Equity',
        product: 'Delivery',
        holdingType: 'Long Term',
        symbol: 'TCS',
        netPnL: 150000,
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2023-24', 0, 0, 0);
    // 0-3L:0, 3-6L:15k, 6-9L:30k, 9-10L:15k => 60,000 base biz tax
    expect(res.businessTaxCalc.baseTax).toBe(60000);
    // STCG 2L * 15% = 30,000
    expect(res.stcgTax).toBe(30000);
    // LTCG 1.5L - 1L exemption = 50,000 * 10% = 5,000
    expect(res.ltcgExemptionUsed).toBe(100000);
    expect(res.ltcgTax).toBe(5000);
    expect(res.rebate87ANeedsCaReview).toBe(true);
  });

  it('splits FY 2024-25 STCG/LTCG rates at 23 July 2024', () => {
    const trades = [
      makeTrade({
        id: 'fy24-pre',
        date: '2024-05-10',
        exitDate: '2024-06-15',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'INFY',
        netPnL: 100000, // pre-23 Jul => 15% = 15,000
      }),
      makeTrade({
        id: 'fy24-post',
        date: '2024-08-01',
        exitDate: '2024-09-01',
        segment: 'Equity',
        product: 'Delivery',
        symbol: 'SBIN',
        netPnL: 100000, // post-23 Jul => 20% = 20,000
      }),
    ];
    const res = computeTaxSummary(trades, 'FY 2024-25', 0, 0, 0);
    expect(res.stcgTax).toBe(35000);
  });

  it('returns auditStatus badge ("Not likely" vs "Likely - check with CA")', () => {
    const smallTrades = [makeTrade({ id: 'a1', netPnL: 500000 })];
    const bigTrades = [makeTrade({ id: 'a2', netPnL: 120000000 })];
    expect(computeTaxSummary(smallTrades, 'FY 2025-26', 0, 0, 0).auditStatus).toBe('Not likely');
    expect(computeTaxSummary(bigTrades, 'FY 2025-26', 0, 0, 0).auditStatus).toBe('Likely - check with CA');
  });
});
