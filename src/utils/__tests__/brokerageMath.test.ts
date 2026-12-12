import { describe, it, expect } from 'vitest';
import { calculateIndicativeBrokerage } from '../brokerageMath';

describe('calculateIndicativeBrokerage', () => {
  it('computes F&O Options charges, break-even points, and net P&L accurately', () => {
    const res = calculateIndicativeBrokerage({
      segment: 'F&O Options',
      buyPrice: 120,
      sellPrice: 135,
      quantity: 150,
      brokeragePerOrder: 20,
    });
    expect(res.grossPnL).toBe(2250);
    expect(res.brokerage).toBe(40);
    expect(res.totalCharges).toBeGreaterThan(40);
    expect(res.breakEvenPoints).toBeCloseTo(res.totalCharges / 150, 4);
    expect(res.netPnL).toBeCloseTo(res.grossPnL - res.totalCharges, 4);
  });

  it('handles zero quantity safely without NaN', () => {
    const res = calculateIndicativeBrokerage({
      segment: 'Equity Intraday',
      buyPrice: 100,
      sellPrice: 105,
      quantity: 0,
    });
    expect(res.totalCharges).toBe(0);
    expect(res.breakEvenPoints).toBe(0);
    expect(res.netPnL).toBe(0);
  });
});
