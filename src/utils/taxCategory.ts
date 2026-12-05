import type { Trade } from '../types';
import { parseLocalYYYYMMDD } from './fyHelper';

export type TaxCategory = 'STCG' | 'LTCG' | 'SPECULATIVE' | 'NON_SPECULATIVE';

export function getTradeTaxCategory(t: Pick<Trade, 'segment' | 'product' | 'action' | 'holdingType' | 'date' | 'exitDate'>): TaxCategory {
  if (t.segment === 'Equity' && t.product === 'Delivery') {
    // Short trades have no capital-gains holding period
    if (t.action === 'SELL') {
      return 'STCG';
    }
    if (t.holdingType === 'Long Term') return 'LTCG';
    if (!t.holdingType && t.exitDate && t.date) {
      const start = parseLocalYYYYMMDD(t.date);
      const end = parseLocalYYYYMMDD(t.exitDate);
      const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (days >= 365) return 'LTCG';
    }
    return 'STCG';
  }
  if (t.segment === 'Equity' && t.product === 'Intraday') {
    return 'SPECULATIVE';
  }
  return 'NON_SPECULATIVE';
}
