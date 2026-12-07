import { describe, it, expect } from 'vitest';
import { getExpiryKind } from '../expiryHelper';
import { getFinancialYear } from '../fyHelper';
import { isMatchAccount } from '../accountScope';
import { isFoDerivativeSymbol } from '../statementParser';
// @ts-expect-error untyped serverless JS module
import { isAllowedYahooUrl } from '../../../api/yahoo-proxy.js';
import type { BrokerAccount } from '../../types';

describe('Phase 2: Source-data & Edge-case Tests', () => {
  it('shifts weekly & monthly expiry earlier when scheduled day is an NSE holiday', () => {
    // 2026-03-03 (Tuesday) is Holi -> NIFTY weekly expiry shifts to Monday 2026-03-02
    expect(getExpiryKind('NIFTY 24000 CE', '2026-03-03')).toBe('none');
    expect(getExpiryKind('NIFTY 24000 CE', '2026-03-02')).toBe('weekly');

    // 2026-03-26 (Thursday) is Shri Ram Navami -> SENSEX monthly expiry shifts to Wednesday 2026-03-25
    expect(getExpiryKind('SENSEX 80000 PE', '2026-03-26')).toBe('none');
    expect(getExpiryKind('SENSEX 80000 PE', '2026-03-25')).toBe('monthly');
  });

  it('assigns Jan-Mar dates to the ending Indian FY', () => {
    expect(getFinancialYear('2026-01-15')).toBe('FY 2025-26');
    expect(getFinancialYear('2026-03-31')).toBe('FY 2025-26');
    expect(getFinancialYear('2026-04-01')).toBe('FY 2026-27');
  });

  it('handles All/Combined, multi-account, and empty account scopes safely', () => {
    const accounts: BrokerAccount[] = [
      { id: 'acc-1', accountName: 'Zerodha Main', broker: 'Zerodha', startingCapital: 100000, active: true },
      { id: 'acc-2', accountName: 'Dhan Main', broker: 'Dhan', startingCapital: 100000, active: true },
    ];
    expect(isMatchAccount('Combined', accounts, 'acc-1', 'Zerodha')).toBe(true);
    expect(isMatchAccount('acc-1', accounts, 'acc-1', 'Zerodha')).toBe(true);
    expect(isMatchAccount('acc-1', accounts, 'acc-2', 'Dhan')).toBe(false);
    expect(isMatchAccount('acc-1,acc-2', accounts, 'acc-2', 'Dhan')).toBe(true);
    expect(isMatchAccount('', accounts, 'acc-1', 'Zerodha')).toBe(true);
  });

  it('does not misclassify equity symbols with CE/PE substrings as F&O derivatives', () => {
    for (const sym of ['CEAT', 'PERSISTENT', 'PETRONET', 'CENTURYPLY', 'RELIANCE', 'ACE', 'SPICEJET']) {
      expect(isFoDerivativeSymbol(sym)).toBe(false);
    }
    expect(isFoDerivativeSymbol('NIFTY 24000 CE')).toBe(true);
    expect(isFoDerivativeSymbol('BANKNIFTY 52000 PE')).toBe(true);
  });

  it('enforces strict Yahoo Finance allow-list in api/yahoo-proxy.js', () => {
    expect(isAllowedYahooUrl('https://query1.finance.yahoo.com/v8/finance/chart/NIFTYBEES.NS')).toBe(true);
    expect(isAllowedYahooUrl('https://query2.finance.yahoo.com/v7/finance/quote?symbols=GOLDBEES.NS')).toBe(true);
    expect(isAllowedYahooUrl('http://query1.finance.yahoo.com/v8/finance/chart/NIFTYBEES.NS')).toBe(false);
    expect(isAllowedYahooUrl('https://evil.example.com/v8/finance/chart/NIFTYBEES.NS')).toBe(false);
    expect(isAllowedYahooUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
  });
});
