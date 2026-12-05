import type { TradeAction } from '../types';

export function computeRiskReward(
  action: TradeAction,
  entryPrice: number,
  exitPrice: number,
  stopLoss?: number,
  target?: number
): { actualRR: number | null; plannedRR: number | null } {
  if (!stopLoss || stopLoss <= 0) {
    return { actualRR: null, plannedRR: null };
  }
  const dir = action === 'BUY' ? 1 : -1;
  const risk = Math.abs(entryPrice - stopLoss);
  if (risk <= 0) {
    return { actualRR: null, plannedRR: null };
  }

  const actualReward = dir * (exitPrice - entryPrice);
  const actualRR = Math.round((actualReward / risk) * 100) / 100;

  let plannedRR: number | null = null;
  if (target && target > 0) {
    const plannedReward = dir * (target - entryPrice);
    plannedRR = Math.round((plannedReward / risk) * 100) / 100;
  }

  return { actualRR, plannedRR };
}
