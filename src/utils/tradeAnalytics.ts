import type { Trade } from '../types';
import { parseLocalYYYYMMDD } from './fyHelper';

export const dimensions = {
  strategy: 'Strategy', symbol: 'Instrument', weekday: 'Exit weekday',
  hour: 'Entry hour', emotion: 'Emotion', direction: 'Direction', segment: 'Segment',
} as const;
export type Dimension = keyof typeof dimensions;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function label(t: Trade, by: Dimension) {
  switch (by) {
    case 'weekday': {
      const date = t.exitDate || t.date;
      return date ? weekdays[parseLocalYYYYMMDD(date).getDay()] : undefined;
    }
    case 'hour': {
      const hour = /^(\d{1,2}):[0-5]\d/.exec(t.entryTime)?.[1];
      return hour && Number(hour) < 24 ? hour.padStart(2, '0') + ':00' : undefined;
    }
    case 'direction': return t.action;
    default: return t[by]?.trim();
  }
}

function summarize(values: number[]) {
  let wins = 0, losses = 0, gains = 0, pain = 0, peak = 0, drawdown = 0;
  let streak = 0, longestLoss = 0;
  for (const pnl of values) {
    if (pnl > 0) { gains += pnl; wins++; }
    if (pnl < 0) { pain -= pnl; losses++; }
    streak = pnl < 0 ? streak + 1 : 0;
    longestLoss = Math.max(longestLoss, streak);
    peak = Math.max(peak, gains - pain);
    drawdown = Math.max(drawdown, peak - (gains - pain));
  }
  const count = values.length;
  const net = gains - pain;
  return {
    count, net, wins, losses, longestLoss, drawdown,
    winRate: count ? wins / count * 100 : null,
    expectancy: count ? net / count : null,
    profitFactor: pain ? gains / pain : null,
    payoff: wins && losses ? (gains / wins) / (pain / losses) : null,
    recovery: drawdown ? net / drawdown : null,
  };
}

export function analyzeTrades(trades: readonly Trade[], by: Dimension, limit = 0) {
  const valid = trades.filter(t => Number.isFinite(t.netPnL));
  valid.sort((a, b) => (a.exitDate || a.date || '').localeCompare(b.exitDate || b.date || '')
    || (a.exitTime || '').padStart(5, '0').localeCompare((b.exitTime || '').padStart(5, '0')));
  const sample = limit > 0 ? valid.slice(-limit) : valid;
  const groups = new Map<string, number[]>();
  for (const t of sample) {
    const key = label(t, by) || 'Unspecified';
    const group = groups.get(key) ?? [];
    group.push(t.netPnL);
    groups.set(key, group);
  }
  return {
    skipped: trades.length - valid.length,
    total: summarize(sample.map(t => t.netPnL)),
    rows: Array.from(groups, ([name, values]) => ({ name, ...summarize(values) })),
  };
}
