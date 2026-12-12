import { expect, it } from 'vitest';
import type { Trade } from '../types';
import { analyzeTrades } from './tradeAnalytics';

function trade(netPnL: number, day: number, strategy = 'Trend') {
  return { netPnL, date: '2026-04-01', exitDate: '2026-04-0' + day, strategy, entryTime: '9:20' } as Trade;
}

it('measures drawdown in exit order without mutating the diary', () => {
  const input = Object.freeze([trade(-30, 3), trade(100, 1), trade(-20, 2), trade(0, 4), trade(50, 5)]);
  const { total } = analyzeTrades(input, 'strategy');
  expect(total).toEqual({
    count: 5, net: 100, wins: 2, losses: 2, longestLoss: 2, drawdown: 50,
    winRate: 40, expectancy: 20, profitFactor: 3, payoff: 3, recovery: 2,
  });
  expect(input[0].netPnL).toBe(-30);
});

it('filters invalid amounts before taking the last exits and groups missing labels', () => {
  const input = [trade(1, 1), trade(-3, 2, ''), trade(4, 3), trade(NaN, 4)];
  const result = analyzeTrades(input, 'strategy', 2);
  expect(result.skipped).toBe(1);
  expect(result.total.drawdown).toBe(3);
  expect(result.rows.map(r => r.name)).toEqual(['Unspecified', 'Trend']);
  expect(analyzeTrades(input, 'hour').rows[0].name).toBe('09:00');
  expect(analyzeTrades(input, 'weekday', 1).rows[0].name).toBe('Fri');
});

it('distinguishes undefined ratios from zero and counts flat trades', () => {
  expect(analyzeTrades([], 'symbol').total.expectancy).toBeNull();
  expect(analyzeTrades([trade(0, 1), trade(5, 2)], 'strategy').total).toMatchObject({
    profitFactor: null, recovery: null, payoff: null, winRate: 50,
  });
  expect(analyzeTrades([trade(-2, 1)], 'strategy').total.profitFactor).toBe(0);
});
