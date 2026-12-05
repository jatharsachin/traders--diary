import { describe, it, expect } from 'vitest';
import { calculateIndianTaxesAndBrokerage, isOptionContract } from '../taxEngine';
import referenceTrades from './fixtures/reference-trades.json';
import type { Segment, Product, TradeAction } from '../../types';

describe('Option Contract Detection (BUG-01)', () => {
  it('detects options strictly by optionType or trailing strike+CE/PE, never by price or substring', () => {
    expect(isOptionContract('CE', 'SBIN')).toBe(true);
    expect(isOptionContract('None', 'NIFTY 23000 CE')).toBe(false);
    expect(isOptionContract(undefined, 'NIFTY 23000 CE')).toBe(true);
    expect(isOptionContract(undefined, 'CEAT')).toBe(false);
    expect(isOptionContract(undefined, 'PERSISTENT')).toBe(false);
    expect(isOptionContract(undefined, 'SBIN JUL')).toBe(false);
  });
});

describe('Partial Exit Exact Leg Sum (BUG-02)', () => {
  it('uses exact sum of valid partial exit legs instead of qty * rounded exitPrice', () => {
    const res = calculateIndianTaxesAndBrokerage(
      'F&O',
      'Intraday',
      'BUY',
      5000,
      100,
      101.28, // rounded average of 2500*100.15 + 2500*102.40
      undefined,
      true,
      [
        { qty: 2500, price: 100.15 },
        { qty: 2500, price: 102.40 },
        { qty: 0, price: 0 },
      ],
      undefined,
      'NIFTY 24000 CE',
      'CE'
    );
    // Exact sellValue = 506375 -> STT = 506375 * 0.0015 = 759.56 (not 759.60 from 506400)
    expect(res.stt).toBe(759.56);
  });
});

describe('Reference Trades Tax & Brokerage Suite (25 Hand-Calculated Trades)', () => {
  it.each(referenceTrades)('$id: $label', (t) => {
    const isOpt = t.optionType === 'CE' || t.optionType === 'PE';
    const res = calculateIndianTaxesAndBrokerage(
      t.segment as Segment,
      t.product as Product,
      t.action as TradeAction,
      t.qty,
      t.entryPrice,
      t.exitPrice,
      undefined,
      t.segment === 'F&O' ? isOpt : undefined,
      t.partialExits,
      t.strategy,
      t.symbol
    );

    const gross =
      t.action === 'BUY'
        ? (t.exitPrice - t.entryPrice) * t.qty
        : (t.entryPrice - t.exitPrice) * t.qty;
    const netPnL = Math.round((gross - res.totalCharges) * 100) / 100;

    expect(Math.abs(res.brokerage - t.expectedBrokerage)).toBeLessThanOrEqual(1);
    expect(Math.abs(res.totalCharges - t.expectedCharges)).toBeLessThanOrEqual(1);
    expect(Math.abs(netPnL - t.expectedNetPnL)).toBeLessThanOrEqual(1);
  });
});
