import { describe, it, expect } from 'vitest';
import { formatIndianTable, formatIndianCard } from '../indianCurrency';

describe('indianCurrency display formatters', () => {
  it('formats table numbers with Rs and Indian grouping', () => {
    expect(formatIndianTable(125000)).toBe('Rs 1,25,000');
    expect(formatIndianTable(-45200)).toBe('-Rs 45,200');
    expect(formatIndianTable(0)).toBe('Rs 0');
  });

  it('formats card numbers in L / Cr with full tooltip string', () => {
    expect(formatIndianCard(125000)).toEqual({ short: '1.25L', full: 'Rs 1,25,000' });
    expect(formatIndianCard(24000000)).toEqual({ short: '2.4Cr', full: 'Rs 2,40,00,000' });
    expect(formatIndianCard(-150000)).toEqual({ short: '-1.5L', full: '-Rs 1,50,000' });
    expect(formatIndianCard(8500)).toEqual({ short: 'Rs 8,500', full: 'Rs 8,500' });
  });
});
