export interface SafetySnapshotCounts {
  trades: number;
  bankTransactions: number;
  subscriptions: number;
  brokerAccounts: number;
}

export interface SafetySnapshotSummary {
  key: string;
  date: string;
  createdAt: string;
  counts: SafetySnapshotCounts;
  totalKeys: number;
}

interface StoredSafetySnapshot {
  version: 1;
  date: string;
  createdAt: string;
  data: Record<string, string>;
}

const SNAPSHOT_PREFIX = 'tdp_safety_snapshot_';
const MAX_SNAPSHOTS = 7;

function getLocalTodayYYYYMMDD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function safeArrayCount(raw: string | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function countFromDataMap(data: Record<string, string>): SafetySnapshotCounts {
  let trades = 0;
  let bankTransactions = 0;
  let subscriptions = 0;
  let brokerAccounts = 0;

  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith('traders_diary_trades')) trades += safeArrayCount(v);
    else if (k.startsWith('traders_diary_bank_transactions')) bankTransactions += safeArrayCount(v);
    else if (k.startsWith('traders_diary_subscription_expenses')) subscriptions += safeArrayCount(v);
    else if (k.startsWith('traders_diary_broker_accounts')) brokerAccounts += safeArrayCount(v);
  }

  return { trades, bankTransactions, subscriptions, brokerAccounts };
}

const fields = [
  'trades', 'bank_transactions', 'subscription_expenses', 'broker_accounts', 'bank_accounts',
  'adjustments', 'broker_charges', 'contract_notes', 'daily_notes', 'weekly_retrospectives',
  'investments', 'notradedays', 'setups', 'user_name', 'user_avatar', 'locked_fys', 'selected_fy',
  'active_account', 'active_brokers', 'selected_accounts', 'default_broker', 'strategies',
  'capital', 'pnl_visibility', 'custom_lot_sizes', 'draft_trade', 'last_logged_product', 'last_logged_segment', 'seen_notifs', 'dismissed_notifs',
];

function ownsKey(key: string, userId?: string) {
  const suffix = userId ? '_' + userId : '';
  if (fields.some(field => key === 'traders_diary_' + field + suffix)) return true;
  return !!userId && ['advance_tax', 'tds_credits', 'tax_expenses'].some(field =>
    key.startsWith('traders_diary_' + field + suffix + '_'));

}

function prefix(userId?: string) {
  return SNAPSHOT_PREFIX + (userId ? userId + '_' : '');
}

function matches(key: string, userId?: string) {
  return key.startsWith(prefix(userId)) && /^\d{4}-\d{2}-\d{2}$/.test(key.slice(prefix(userId).length));
}

// Older snapshots can contain multiple accounts. Never expose or replay another account's keys.
function scopedData(data: Record<string, string>, userId?: string) {
  return Object.fromEntries(Object.entries(data).filter(([key, value]) => ownsKey(key, userId) && typeof value === 'string'));
}

export function createStartupSafetySnapshot(storage: Storage = localStorage, userId?: string): SafetySnapshotSummary | null {
  try {
    const data: Record<string, string> = {};
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || !ownsKey(key, userId)) continue;
      const val = storage.getItem(key);
      if (val !== null) data[key] = val;
    }
    if (!Object.keys(data).length) return null;

    const today = getLocalTodayYYYYMMDD();
    const snapshotKey = `${prefix(userId)}${today}`;
    // Keep the first recovery point of the day across refreshes and restores.
    if (storage.getItem(snapshotKey) !== null) {
      return listSafetySnapshots(storage, userId).find(s => s.key === snapshotKey) ?? null;
    }
    const payload: StoredSafetySnapshot = {
      version: 1,
      date: today,
      createdAt: new Date().toISOString(),
      data,
    };

    // setItem is atomic. Never sacrifice a working backup to make space for a failed write.
    storage.setItem(snapshotKey, JSON.stringify(payload));

    // Prune older snapshots beyond MAX_SNAPSHOTS (only ever touch SNAPSHOT_PREFIX keys)
    const snapshotKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && matches(k, userId)) {
        if (!userId) {
          // Never prune a legacy backup containing other accounts.
          const old = JSON.parse(storage.getItem(k) || '{}');
          if (!old.data || Object.keys(old.data).some(field => !ownsKey(field))) continue;
        }
        snapshotKeys.push(k);
      }
    }
    snapshotKeys.sort((a, b) => b.localeCompare(a)); // newest YYYY-MM-DD first
    for (const oldKey of snapshotKeys.slice(MAX_SNAPSHOTS)) {
      storage.removeItem(oldKey);
    }

    return {
      key: snapshotKey,
      date: today,
      createdAt: payload.createdAt,
      counts: countFromDataMap(data),
      totalKeys: Object.keys(data).length,
    };
  } catch (e) {
    console.error('Failed to create startup safety snapshot:', e);
    return null;
  }
}

export function listSafetySnapshots(storage: Storage = localStorage, userId?: string): SafetySnapshotSummary[] {
  const summaries: SafetySnapshotSummary[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || (!matches(key, userId) && !matches(key))) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as StoredSafetySnapshot;
        if (!parsed || typeof parsed.data !== 'object') continue;
        parsed.data = scopedData(parsed.data, userId);
        if (!Object.keys(parsed.data).length) continue;
        summaries.push({
          key,
          date: parsed.date || key.replace(SNAPSHOT_PREFIX, ''),
          createdAt: parsed.createdAt || '',
          counts: countFromDataMap(parsed.data),
          totalKeys: Object.keys(parsed.data).length,
        });
      } catch {
        // Ignore malformed snapshot entry
      }
    }
  } catch (e) {
    console.error('Failed to list safety snapshots:', e);
  }

  return summaries.sort((a, b) => b.date.localeCompare(a.date));
}

export function restoreFromSafetySnapshot(
  snapshotKey: string,
  confirmation: { confirmPhrase?: string } | undefined,
  storage: Storage = localStorage,
  userId?: string
): SafetySnapshotCounts {
  if (confirmation?.confirmPhrase !== 'DELETE MY DATA') {
    throw new Error('Safety snapshot restore requires confirmation phrase "DELETE MY DATA".');
  }
  if (!matches(snapshotKey, userId) && !matches(snapshotKey)) {
    throw new Error('Invalid safety snapshot key.');
  }

  const raw = storage.getItem(snapshotKey);
  if (!raw) {
    throw new Error('Selected safety snapshot was not found.');
  }

  const parsed = JSON.parse(raw) as StoredSafetySnapshot;
  if (!parsed || typeof parsed.data !== 'object') {
    throw new Error('Selected safety snapshot is corrupted.');
  }

  const data = scopedData(parsed.data, userId);
  if (!Object.keys(data).length) throw new Error('No snapshot for this account.');
  writeLocalBatch(data, storage);
  return countFromDataMap(data);
}

export function writeLocalBatch(data: Record<string, string>, storage: Storage = localStorage) {
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of Object.entries(data)) {
      const old = storage.getItem(key);
      storage.setItem(key, value);
      previous.set(key, old);
    }
  } catch (error) {
    for (const [key, old] of [...previous].reverse()) {
      if (old === null) storage.removeItem(key);
      else storage.setItem(key, old);
    }
    throw error;
  }
}
