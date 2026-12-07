import { describe, it, expect } from 'vitest';
import {
  computeAdvanceTaxSchedule,
  evaluateRiskGuard,
  reconcileContractNotes,
  buildInstrumentLifetimeStats,
  calculateBreakEvenPoints,
} from '../proFeatures';
import type { Trade } from '../../types';

const makeTrade = (overrides: Partial<Trade>): Trade => ({
  id: 't-1',
  date: '2026-06-10',
  entryTime: '09:30',
  exitTime: '10:00',
  segment: 'F&O',
  product: 'Intraday',
  action: 'BUY',
  symbol: 'NIFTY 24000 CE',
  qty: 65,
  entryPrice: 100,
  exitPrice: 110,
  slippagePoints: 0,
  stopLoss: 90,
  target: 120,
  strategy: 'Breakout',
  rulesFollowed: [],
  emotion: 'Calm',
  mistake: 'None',
  notes: '',
  isExpiryDay: false,
  durationMinutes: 30,
  grossPnL: 650,
  brokerage: 40,
  taxes: 15,
  netPnL: 595,
  roi: 9,
  actualRR: null,
  ...overrides,
});

describe('Phase 11: Pro Features', () => {
  it('computes Advance Tax schedule only when estimated tax >= 10,000', () => {
    expect(computeAdvanceTaxSchedule(9500)).toEqual([]);
    const sched = computeAdvanceTaxSchedule(100000);
    expect(sched.map((s) => s.cumulativePct)).toEqual([15, 45, 75, 100]);
    expect(sched[0].cumulativeAmount).toBe(15000);
  });

  it('evaluates Risk Guard warnings without blocking', () => {
    const trades = [
      makeTrade({ id: '1', netPnL: -6000, brokerage: 40, taxes: 20 }),
      makeTrade({ id: '2', netPnL: -5000, brokerage: 40, taxes: 20 }),
    ];
    const warnings = evaluateRiskGuard(trades, {
      maxDailyLoss: 10000,
      maxTradesPerDay: 1,
      maxDailyCharges: 100,
    });
    expect(warnings.length).toBe(3);
  });

  it('reconciles contract notes against logged trades (matched, mismatched, missing)', () => {
    const trades = [
      makeTrade({ id: '1', date: '2026-06-10', symbol: 'INFY', netPnL: 1000 }),
      makeTrade({ id: '2', date: '2026-06-10', symbol: 'TCS', netPnL: 500 }),
    ];
    const res = reconcileContractNotes(
      [
        { date: '2026-06-10', symbol: 'INFY', netPnL: 1002 },
        { date: '2026-06-10', symbol: 'TCS', netPnL: 900 },
        { date: '2026-06-10', symbol: 'SBIN', netPnL: 300 },
      ],
      trades
    );
    expect(res.matched.length).toBe(1);
    expect(res.mismatched.length).toBe(1);
    expect(res.missing.length).toBe(1);
  });

  it('computes instrument lifetime stats and break-even points', () => {
    const stats = buildInstrumentLifetimeStats([
      makeTrade({ id: '1', symbol: 'NIFTY', netPnL: 2000 }),
      makeTrade({ id: '2', symbol: 'NIFTY', netPnL: -1000 }),
    ]);
    expect(stats[0].trades).toBe(2);
    expect(stats[0].winRate).toBe(50);

    const be = calculateBreakEvenPoints({
      segment: 'F&O',
      product: 'Intraday',
      action: 'BUY',
      symbol: 'NIFTY 24000 CE',
      qty: 65,
      price: 100,
      optionType: 'CE',
    });
    expect(be.totalCharges).toBeGreaterThan(0);
    expect(be.pointsRequired).toBeGreaterThan(0);
  });
});
