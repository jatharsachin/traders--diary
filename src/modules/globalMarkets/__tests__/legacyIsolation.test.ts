import { describe, it, expect, beforeEach } from 'vitest';
import { useGlobalMarketsStore } from '../useGlobalMarketsStore';
import { PERP_QUICK_PICK_TEMPLATES, SHARK_EXCHANGE_FEE_SCHEDULE } from '../templates';
import { GM_STORAGE_PREFIX, validateGmBackupJson } from '../storage';

class InstrumentedStorage implements Storage {
  private map = new Map<string, string>();
  public attemptedWrites: string[] = [];
  public attemptedRemoves: string[] = [];
  public clearCalls = 0;

  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.attemptedWrites.push(key);
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.attemptedRemoves.push(key);
    this.map.delete(key);
  }
  clear(): void {
    this.clearCalls += 1;
    this.map.clear();
  }
  snapshot(): Record<string, string> {
    return Object.fromEntries(this.map.entries());
  }
  resetLog(): void {
    this.attemptedWrites = [];
    this.attemptedRemoves = [];
    this.clearCalls = 0;
  }
}

const LEGACY_KEYS = {
  'traders_diary_trades_user-a': JSON.stringify([
    {
      id: 'legacy-t1',
      date: '2026-12-23',
      symbol: 'NIFTY 25350 PE',
      qty: 650,
      entryPrice: 141,
      exitPrice: 108.9,
      grossPnL: -20865,
      brokerage: 40,
      taxes: 202,
      netPnL: -21107,
    },
  ]),
  'traders_diary_broker_accounts_user-a': JSON.stringify([{ id: 'acc-1', broker: 'Dhan', label: 'Primary' }]),
  'traders_diary_bank_transactions_user-a': JSON.stringify([{ id: 'bt-1', type: 'deposit', amount: 500000 }]),
  'traders_diary_subscription_expenses_user-a': JSON.stringify([{ id: 'sub-1', amount: 1599 }]),
  'traders_diary_contract_notes_user-a': JSON.stringify([{ id: 'cn-2026-12-23', brokerage: 240, taxes: 800 }]),
  'traders_diary_daily_notes_user-a': JSON.stringify([{ date: '2026-12-23', note: 'Follow discipline' }]),
  'tdp_safety_snapshot_2026-12-23': JSON.stringify({ version: 1, data: { note: 'untouched' } }),
};

describe('Global Markets — Strict Legacy Data Isolation', () => {
  let storage: InstrumentedStorage;

  beforeEach(() => {
    storage = new InstrumentedStorage();
    for (const [k, v] of Object.entries(LEGACY_KEYS)) {
      storage.setItem(k, v);
    }
    storage.resetLog();
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    useGlobalMarketsStore.getState().unloadUser();
  });

  it('performs ZERO writes, removes, or clears on legacy keys across all Global Markets workflows', () => {
    const store = useGlobalMarketsStore.getState();
    store.loadForUser('user-a');

    // Create Shark Exchange account
    const accRes = useGlobalMarketsStore.getState().saveAccount({
      venueId: 'shark_exchange',
      venueName: 'Shark Exchange',
      nickname: 'Main Futures',
      marketType: 'perpetual_futures',
      accountCurrency: 'USDT',
      timezone: 'Asia/Kolkata',
      isDefault: true,
      archived: false,
      activeFeeScheduleId: SHARK_EXCHANGE_FEE_SCHEDULE.id,
      feeHistory: [SHARK_EXCHANGE_FEE_SCHEDULE],
    });
    expect(accRes.ok).toBe(true);

    // Log a BTC perpetual round-trip
    const btcTemplate = PERP_QUICK_PICK_TEMPLATES[0];
    const logRes = useGlobalMarketsStore.getState().logSimpleRoundTrip({
      accountId: accRes.id!,
      contract: btcTemplate,
      feeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
      direction: 'long',
      rawQty: '0.01',
      entryPrice: '60000',
      exitPrice: '61000',
      entryLiquidity: 'maker',
      exitLiquidity: 'taker',
      leverage: '10',
      signedFunding: '-0.50',
      openedAtUtc: '2027-01-02T09:15:00Z',
      closedAtUtc: '2027-01-02T12:00:00Z',
      sourceTimezone: 'Asia/Kolkata',
    });
    expect(logRes.ok).toBe(true);

    // Record wallet cash event & FX rate
    useGlobalMarketsStore.getState().addCashEvent({
      accountId: accRes.id!,
      type: 'deposit',
      amount: '1000',
      currency: 'USDT',
      occurredAtUtc: '2027-01-01T10:00:00Z',
      sourceTimezone: 'Asia/Kolkata',
      isActual: true,
    });
    useGlobalMarketsStore.getState().addFxRate({
      fromCurrency: 'USDT',
      toCurrency: 'INR',
      rate: '88',
      asOfUtc: '2027-01-02T12:00:00Z',
      source: 'Manual test',
      kind: 'reporting',
    });

    // Export backup, validate, and switch users
    const backup = useGlobalMarketsStore.getState().exportBackupJson();
    expect(validateGmBackupJson(backup, 'user-a').valid).toBe(true);
    expect(validateGmBackupJson(backup, 'user-b').valid).toBe(false);

    // Reject legacy backup
    expect(validateGmBackupJson(JSON.stringify({ trades: [{ id: 'legacy-t1' }] }), 'user-a').valid).toBe(false);

    // Switch to user-b and verify complete isolation
    useGlobalMarketsStore.getState().loadForUser('user-b');
    expect(useGlobalMarketsStore.getState().accounts.length).toBe(0);
    expect(useGlobalMarketsStore.getState().positions.length).toBe(0);

    // Assert zero calls to localStorage.clear()
    expect(storage.clearCalls).toBe(0);

    // Assert EVERY write/remove stayed strictly inside `tdp_gm_v1_`
    for (const k of storage.attemptedWrites) {
      expect(k.startsWith(GM_STORAGE_PREFIX)).toBe(true);
    }
    for (const k of storage.attemptedRemoves) {
      expect(k.startsWith(GM_STORAGE_PREFIX)).toBe(true);
    }

    // Assert exact byte-for-byte identity of ALL legacy keys
    const finalSnap = storage.snapshot();
    for (const [k, expected] of Object.entries(LEGACY_KEYS)) {
      expect(finalSnap[k]).toBe(expected);
    }
  });
});
