import { describe, it, expect } from 'vitest';
import { getTradeTaxCategory } from '../taxCategory';
import { computeRiskReward } from '../riskReward';
import { groupHedgedTrades } from '../tradeGrouping';
import { getExpiryKind } from '../expiryHelper';
import { getLotSize, extractSymbolRoot } from '../lotSizeHelper';
import type { Trade } from '../../types';

describe('BUG-05: Holding period uses parseLocalYYYYMMDD & excludes short trades from LTCG', () => {
  it('never classifies a short (SELL) Equity Delivery trade as LTCG', () => {
    expect(
      getTradeTaxCategory({
        segment: 'Equity',
        product: 'Delivery',
        action: 'SELL',
        holdingType: 'Long Term',
        date: '2024-01-01',
        exitDate: '2026-01-01',
      })
    ).toBe('STCG');
  });

  it('classifies BUY Equity Delivery held >= 365 local calendar days as LTCG', () => {
    expect(
      getTradeTaxCategory({
        segment: 'Equity',
        product: 'Delivery',
        action: 'BUY',
        date: '2025-04-01',
        exitDate: '2026-04-01',
      })
    ).toBe('LTCG');
  });
});

describe('BUG-08: Directional R:R and plannedRR', () => {
  it('returns null when stopLoss is 0 or risk is 0', () => {
    expect(computeRiskReward('BUY', 100, 120, 0, 130)).toEqual({ actualRR: null, plannedRR: null });
    expect(computeRiskReward('SELL', 100, 80, 100, 70)).toEqual({ actualRR: null, plannedRR: null });
  });

  it('computes directional actualRR and plannedRR for BUY and SELL trades', () => {
    expect(computeRiskReward('BUY', 100, 120, 90, 130)).toEqual({ actualRR: 2, plannedRR: 3 });
    expect(computeRiskReward('SELL', 100, 80, 110, 70)).toEqual({ actualRR: 2, plannedRR: 3 });
    expect(computeRiskReward('SELL', 100, 110, 110, 70)).toEqual({ actualRR: -1, plannedRR: 3 });
  });
});

describe('BUG-09: Group spreads strictly by groupId', () => {
  const baseTrade = (overrides: Partial<Trade>): Trade => ({
    id: 't1',
    date: '2026-06-01',
    entryTime: '',
    exitTime: '10:00',
    segment: 'F&O',
    product: 'Intraday',
    action: 'SELL',
    symbol: 'NIFTY 24000 CE',
    qty: 65,
    entryPrice: 100,
    exitPrice: 80,
    slippagePoints: 0,
    stopLoss: 0,
    target: 0,
    strategy: 'Iron Condor',
    rulesFollowed: [],
    emotion: 'Calm',
    mistake: 'None',
    notes: 'Same strategy note',
    isExpiryDay: false,
    durationMinutes: 45,
    grossPnL: 1300,
    brokerage: 40,
    taxes: 10,
    netPnL: 1250,
    roi: 10,
    actualRR: null,
    brokerAccountId: 'acc-1',
    ...overrides,
  });

  it('does NOT merge unrelated trades without groupId even when entryTime is empty', () => {
    const t1 = baseTrade({ id: 't1', action: 'SELL', symbol: 'NIFTY 24000 CE' });
    const t2 = baseTrade({ id: 't2', action: 'BUY', symbol: 'NIFTY 24200 CE' });
    const grouped = groupHedgedTrades([t1, t2]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].isHedgedSpread).toBe(false);
    expect(grouped[1].isHedgedSpread).toBe(false);
  });

  it('groups two trades sharing the same groupId', () => {
    const t1 = baseTrade({ id: 't1', action: 'SELL', groupId: 'spread-1' });
    const t2 = baseTrade({ id: 't2', action: 'BUY', groupId: 'spread-1' });
    const grouped = groupHedgedTrades([t1, t2]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].isHedgedSpread).toBe(true);
  });
});

describe('BUG-07: Official expiry calendar & longest-key match', () => {
  it('distinguishes BANKNIFTY (monthly-only Tuesday) from NIFTY (weekly + monthly Tuesday)', () => {
    // 2026-12-08 is a non-last Tuesday; 2026-12-29 is the last Tuesday of Dec 2026
    expect(getExpiryKind('NIFTY 24000 CE', '2026-12-08')).toBe('weekly');
    expect(getExpiryKind('NIFTY 24000 CE', '2026-12-29')).toBe('monthly');
    expect(getExpiryKind('BANKNIFTY 52000 CE', '2026-12-08')).toBe('none');
    expect(getExpiryKind('BANKNIFTY 52000 CE', '2026-12-29')).toBe('monthly');
    // Thursday is NOT an NSE expiry anymore, it is BSE SENSEX weekly/monthly
    expect(getExpiryKind('NIFTY 24000 CE', '2026-12-10')).toBe('none');
    expect(getExpiryKind('SENSEX 80000 CE', '2026-12-10')).toBe('weekly');
    expect(getExpiryKind('SENSEX 80000 CE', '2026-12-31')).toBe('monthly');
  });
});

describe('BUG-10: Date-aware getLotSize & exact symbol root matching', () => {
  it('distinguishes GOLDM from GOLD and BANKNIFTY from NIFTY', () => {
    expect(extractSymbolRoot('GOLDM FUT')).toBe('GOLDM');
    expect(extractSymbolRoot('GOLD FUT')).toBe('GOLD');
    expect(extractSymbolRoot('BANKNIFTY 52000 CE')).toBe('BANKNIFTY');
    expect(getLotSize('NIFTY 24000 CE', '2026-12-05')).toBe(65);
    expect(getLotSize('BANKNIFTY 52000 CE', '2026-12-05')).toBe(30);
    expect(getLotSize('SENSEX 80000 CE', '2026-12-05')).toBe(20);
  });
});

describe('BUG-12: Yahoo proxy host allow-list', () => {
  it('allows only https Yahoo Finance hosts and rejects arbitrary URLs', async () => {
    // @ts-expect-error untyped serverless JS module
    const mod = await import('../../../api/yahoo-proxy.js');
    expect(mod.isAllowedYahooUrl('https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI')).toBe(true);
    expect(mod.isAllowedYahooUrl('https://query2.finance.yahoo.com/v7/finance/quote')).toBe(true);
    expect(mod.isAllowedYahooUrl('https://evil.example.com/steal')).toBe(false);
    expect(mod.isAllowedYahooUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
  });
});

describe('BUG-11: statementParser F&O vs Equity detection', () => {
  it('does not misclassify CEAT or PERSISTENT as F&O', async () => {
    const { isFoDerivativeSymbol } = await import('../statementParser');
    expect(isFoDerivativeSymbol('CEAT')).toBe(false);
    expect(isFoDerivativeSymbol('PERSISTENT')).toBe(false);
    expect(isFoDerivativeSymbol('NIFTY 24000 CE')).toBe(true);
    expect(isFoDerivativeSymbol('NIFTY26DEC24000CE')).toBe(true);
    expect(isFoDerivativeSymbol('SBIN FUT')).toBe(true);
  });
});
