import { describe, it, expect } from 'vitest';
import { isMatchAccount } from '../accountScope';
import type { BrokerAccount } from '../../types';

const ACCOUNTS: BrokerAccount[] = [
  { id: 'acc-dhan-1', broker: 'Dhan', accountName: 'Dhan Sachin', startingCapital: 100000, active: true },
  { id: 'acc-dhan-2', broker: 'Dhan', accountName: 'Dhan Rupali', startingCapital: 100000, active: true },
  { id: 'acc-zerodha-1', broker: 'Zerodha', accountName: 'Zerodha Main', startingCapital: 200000, active: true },
];

describe('accountScope (isMatchAccount)', () => {
  it('matches all records when activeAccountId is Combined, null, undefined, or empty', () => {
    expect(isMatchAccount('Combined', ACCOUNTS, 'acc-dhan-1', 'Dhan')).toBe(true);
    expect(isMatchAccount(null, ACCOUNTS, 'acc-dhan-1', 'Dhan')).toBe(true);
    expect(isMatchAccount(undefined, ACCOUNTS, 'acc-zerodha-1', 'Zerodha')).toBe(true);
    expect(isMatchAccount('', ACCOUNTS, 'acc-dhan-2', 'Dhan')).toBe(true);
    expect(isMatchAccount(',,', ACCOUNTS, 'acc-dhan-2', 'Dhan')).toBe(true);
  });

  it('strictly isolates single account even when two accounts share the same broker', () => {
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, 'acc-dhan-1', 'Dhan')).toBe(true);
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, 'acc-dhan-2', 'Dhan')).toBe(false);
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, 'acc-zerodha-1', 'Zerodha')).toBe(false);
  });

  it('matches multiple comma-separated account IDs', () => {
    expect(isMatchAccount('acc-dhan-1,acc-zerodha-1', ACCOUNTS, 'acc-dhan-1', 'Dhan')).toBe(true);
    expect(isMatchAccount('acc-dhan-1,acc-zerodha-1', ACCOUNTS, 'acc-zerodha-1', 'Zerodha')).toBe(true);
    expect(isMatchAccount('acc-dhan-1,acc-zerodha-1', ACCOUNTS, 'acc-dhan-2', 'Dhan')).toBe(false);
  });

  it('returns false for unknown account IDs', () => {
    expect(isMatchAccount('acc-unknown', ACCOUNTS, 'acc-dhan-1', 'Dhan')).toBe(false);
    expect(isMatchAccount('acc-unknown', ACCOUNTS, null, 'Dhan')).toBe(false);
  });

  it('uses brokerName fallback only when accId is missing on legacy records', () => {
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, undefined, 'Dhan')).toBe(true);
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, null, 'Zerodha')).toBe(false);
    expect(isMatchAccount('acc-dhan-1', ACCOUNTS, undefined, undefined)).toBe(false);
  });
});
