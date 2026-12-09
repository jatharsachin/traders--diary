import { describe, it, expect } from 'vitest';
import {
  getFinancialYear,
  filterTradesByFY,
  parseLocalYYYYMMDD,
  formatLocalYYYYMMDD,
} from '../fyHelper';

describe('fyHelper', () => {
  it('assigns Jan-Mar dates to previous calendar year FY and Apr-Dec to current year FY', () => {
    expect(getFinancialYear('2025-01-15')).toBe('FY 2024-25');
    expect(getFinancialYear('2025-03-31')).toBe('FY 2024-25');
    expect(getFinancialYear('2025-04-01')).toBe('FY 2025-26');
    expect(getFinancialYear('2025-12-31')).toBe('FY 2025-26');
    expect(getFinancialYear('2026-03-31')).toBe('FY 2025-26');
    expect(getFinancialYear('2026-04-01')).toBe('FY 2026-27');
  });

  it('parses and formats local YYYY-MM-DD without UTC off-by-one timezone shift', () => {
    const d1 = parseLocalYYYYMMDD('2025-03-31');
    expect(d1.getFullYear()).toBe(2025);
    expect(d1.getMonth()).toBe(2); // March (0-indexed)
    expect(d1.getDate()).toBe(31);
    expect(formatLocalYYYYMMDD(d1)).toBe('2025-03-31');

    const d2 = parseLocalYYYYMMDD('2025-04-01');
    expect(formatLocalYYYYMMDD(d2)).toBe('2025-04-01');
  });

  it('filters trades by FY boundary dates using exitDate when present', () => {
    const records = [
      { id: '1', date: '2025-03-31' },
      { id: '2', date: '2025-04-01' },
      { id: '3', date: '2025-03-28', exitDate: '2025-04-02' },
    ];
    expect(filterTradesByFY(records, 'FY 2024-25').map((r) => r.id)).toEqual(['1']);
    expect(filterTradesByFY(records, 'FY 2025-26').map((r) => r.id)).toEqual(['2', '3']);
    expect(filterTradesByFY(records, 'All').length).toBe(3);
  });
});
