import { describe, it, expect } from 'vitest';
import { getTradeTaxCategory } from '../taxCategory';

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
