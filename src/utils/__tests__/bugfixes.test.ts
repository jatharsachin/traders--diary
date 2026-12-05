import { describe, it, expect } from 'vitest';
import { getTradeTaxCategory } from '../taxCategory';
import { computeRiskReward } from '../riskReward';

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
