import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  createStartupSafetySnapshot,
  listSafetySnapshots,
  restoreFromSafetySnapshot,
  writeLocalBatch,
} from '../safetySnapshot';
import { parseTradeFromCloud, syncTradeToCloud } from '../supabaseClient';
import { useTradeStore } from '../../store/useTradeStore';
import legacyFixture from './fixtures/legacy-storage.json';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('Phase 1 Safety Layer', () => {
  beforeEach(() => {
    const mem = createMemoryStorage();
    vi.stubGlobal('localStorage', mem);
  });

  it('loads an old-shape cloud trade record unchanged without mutating fields', () => {
    const legacyRow = {
      id: 'legacy-1',
      date: '2024-06-10',
      entrytime: '09:30',
      exittime: '10:15',
      segment: 'F&O',
      product: 'Intraday',
      action: 'BUY',
      symbol: 'NIFTY 23000 CE',
      qty: 50,
      entryprice: 120,
      exitprice: 145,
      netpnl: 1180,
      brokerage: 40,
      taxes: 30,
      notes: 'Old note without metadata delimiter',
      tags: ['#breakout'],
    };

    const setItemSpy = vi.spyOn(localStorage, 'setItem');
    const parsed = parseTradeFromCloud(legacyRow);

    expect(parsed.id).toBe('legacy-1');
    expect(parsed.netPnL).toBe(1180);
    expect(parsed.brokerage).toBe(40);
    expect(parsed.taxes).toBe(30);
    expect(parsed.broker).toBe('Other');
    expect(parsed.notes).toBe('Old note without metadata delimiter');
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('throws on bulk destructive actions unless confirmation phrase DELETE MY DATA is provided', () => {
    const store = useTradeStore.getState();

    expect(() => store.clearFYData('FY 2025-26')).toThrow(/DELETE MY DATA/);
    expect(() => store.bulkImportTrades([], true)).toThrow(/DELETE MY DATA/);
    expect(() => store.resetToMockData()).toThrow(/DELETE MY DATA/);
    expect(() =>
      restoreFromSafetySnapshot('tdp_safety_snapshot_2026-12-05', { confirmPhrase: 'WRONG' })
    ).toThrow(/DELETE MY DATA/);
  });

  it('creates daily safety snapshots, keeps at most 7, and never deletes user data keys', () => {
    const initial: Record<string, string> = {
      traders_diary_trades: JSON.stringify([{ id: 't1' }, { id: 't2' }]),
      traders_diary_bank_transactions: JSON.stringify([{ id: 'b1' }]),
      traders_diary_subscription_expenses: JSON.stringify([{ id: 's1' }]),
      traders_diary_broker_accounts: JSON.stringify([{ id: 'a1' }]),
    };

    // Seed 8 older snapshots
    for (let day = 1; day <= 8; day++) {
      const dd = String(day).padStart(2, '0');
      initial[`tdp_safety_snapshot_2025-01-${dd}`] = JSON.stringify({
        version: 1,
        date: `2025-01-${dd}`,
        createdAt: `2025-01-${dd}T00:00:00.000Z`,
        data: { traders_diary_trades: '[]' },
      });
    }

    const storage = createMemoryStorage(initial);
    const created = createStartupSafetySnapshot(storage);

    expect(created).not.toBeNull();
    expect(created?.counts).toEqual({
      trades: 2,
      bankTransactions: 1,
      subscriptions: 1,
      brokerAccounts: 1,
    });

    const snapshots = listSafetySnapshots(storage);
    expect(snapshots.length).toBe(7);

    // Original user data keys remain intact
    expect(storage.getItem('traders_diary_trades')).toBe(initial.traders_diary_trades);
    expect(storage.getItem('traders_diary_bank_transactions')).toBe(initial.traders_diary_bank_transactions);
  });

  it('never deletes cloud rows when local trade storage is empty', async () => {
    const warnSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    await expect(syncTradeToCloud('delete', { id: 'cloud-trade-1' })).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('loads legacy fixture trades, bank entries, subscriptions and broker accounts without mutating records or counts', async () => {
    const seededStorage = createMemoryStorage({
      traders_diary_trades: JSON.stringify(legacyFixture.trades),
      traders_diary_bank_transactions: JSON.stringify(legacyFixture.bankTransactions),
      traders_diary_subscription_expenses: JSON.stringify(legacyFixture.subscriptionExpenses),
      traders_diary_broker_accounts: JSON.stringify(legacyFixture.brokerAccounts),
    });

    vi.stubGlobal('localStorage', seededStorage);
    const setItemSpy = vi.spyOn(seededStorage, 'setItem');

    vi.resetModules();
    const { useTradeStore: freshStore } = await import('../../store/useTradeStore');
    const state = freshStore.getState();

    // Counts remain exact (2 trades, 2 bank entries, 1 subscription, 2 broker accounts)
    expect(state.trades).toHaveLength(legacyFixture.trades.length);
    expect(state.bankTransactions).toHaveLength(legacyFixture.bankTransactions.length);
    expect(state.subscriptionExpenses).toHaveLength(legacyFixture.subscriptionExpenses.length);
    expect(state.brokerAccounts).toHaveLength(legacyFixture.brokerAccounts.length);

    // Saved values remain untouched
    expect(state.trades[0].netPnL).toBe(1187.5);
    expect(state.trades[0].brokerage).toBe(40);
    expect(state.trades[0].taxes).toBe(22.5);
    expect(state.trades[1].netPnL).toBe(635);
    expect(state.bankTransactions[0].amount).toBe(100000);
    expect(state.subscriptionExpenses[0].amount).toBe(1495);
    expect(state.brokerAccounts[0].startingCapital).toBe(100000);

    // Loading never writes to storage
    expect(setItemSpy).not.toHaveBeenCalled();
  });
});

it('keeps the last working backup when quota is exhausted', () => {
  const old = 'tdp_safety_snapshot_2020-01-01';
  const storage = createMemoryStorage({ [old]: 'intact', traders_diary_trades: '[]' });
  vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(createStartupSafetySnapshot(storage)).toBeNull();
  expect(storage.getItem(old)).toBe('intact');
  log.mockRestore();
});

it('isolates both new snapshots and old multi-account backups', () => {
  const legacy = 'tdp_safety_snapshot_2020-01-01';
  const data = {
    traders_diary_trades_a: '[1]', traders_diary_trades_b: '[2,3]',
    traders_diary_tax_expenses_a_FY_ALL: '150', traders_diary_tax_expenses_b_FY_ALL: '600'
  };
  const storage = createMemoryStorage({ ...data, [legacy]: JSON.stringify({ data, date: '2020-01-01' }) });
  const a = createStartupSafetySnapshot(storage, 'a')!;
  const b = createStartupSafetySnapshot(storage, 'b')!;
  expect(storage.getItem(a.key)).not.toContain('trades_b');
  expect(storage.getItem(a.key)).toContain('tax_expenses_a_FY_ALL');
  expect(storage.getItem(a.key)).not.toContain('tax_expenses_b_FY_ALL');
  expect(listSafetySnapshots(storage, 'a').map(s => s.counts.trades)).toEqual([1, 1]);
  const confirm = { confirmPhrase: 'DELETE MY DATA' };
  expect(() => restoreFromSafetySnapshot(b.key, confirm, storage, 'a')).toThrow();
  storage.setItem('traders_diary_trades_b', '[]');
  restoreFromSafetySnapshot(legacy, confirm, storage, 'a');
  expect(storage.getItem('traders_diary_trades_b')).toBe('[]');
});

it('reverts earlier local writes when a later field cannot fit', () => {
  const storage = createMemoryStorage({ trades: 'old' });
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === 'bank') throw new Error('quota');
    write(key, value);
  };
  expect(() => writeLocalBatch({ trades: 'new', account: 'new', bank: 'new' }, storage)).toThrow('quota');
  expect(storage.getItem('trades')).toBe('old');
  expect(storage.getItem('account')).toBeNull();
});

it('keeps the original daily recovery point on a second startup', () => {
  const storage = createMemoryStorage({ traders_diary_trades_a: '[1]' });
  const first = createStartupSafetySnapshot(storage, 'a')!;
  storage.setItem('traders_diary_trades_a', '[]');
  expect(createStartupSafetySnapshot(storage, 'a')).toEqual(first);
});
