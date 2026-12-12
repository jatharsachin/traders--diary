import { describe, expect, it } from 'vitest';
import { financialYearOptions } from './fyHelper';

describe('FY dropdown', () => {
  const current = 'FY 2026-27';
  it('keeps All and the current year without generating empty past or future years', () => {
    expect(financialYearOptions([], [], [], current)).toEqual(['All', current]);
  });

  it('keeps older records, both sides of an April boundary and journal-only years', () => {
    const groups = [[{ date: '2022-03-31', exitDate: '2022-04-01' }], [{ date: '2023-10-09' }]];
    expect(financialYearOptions(groups, ['2025-02-01', 'bad'], ['2025-W22'], current))
      .toEqual(['All', 'FY 2021-22', 'FY 2022-23', 'FY 2023-24', 'FY 2024-25', 'FY 2025-26', current]);
  });
});
