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

/**
 * Creates a daily safety snapshot of all `traders_diary_*` localStorage keys
 * into `tdp_safety_snapshot_<YYYY-MM-DD>`. Keeps the last 7 snapshots and
 * only ever deletes old `tdp_safety_snapshot_*` keys (never user data keys).
 */
export function createStartupSafetySnapshot(storage: Storage = localStorage): SafetySnapshotSummary | null {
  try {
    const data: Record<string, string> = {};
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      if (key.startsWith('traders_diary_') && !key.startsWith(SNAPSHOT_PREFIX)) {
        const val = storage.getItem(key);
        if (val !== null) {
          data[key] = val;
        }
      }
    }

    const today = getLocalTodayYYYYMMDD();
    const snapshotKey = `${SNAPSHOT_PREFIX}${today}`;
    const payload: StoredSafetySnapshot = {
      version: 1,
      date: today,
      createdAt: new Date().toISOString(),
      data,
    };

    storage.setItem(snapshotKey, JSON.stringify(payload));

    // Prune older snapshots beyond MAX_SNAPSHOTS (only ever touch SNAPSHOT_PREFIX keys)
    const snapshotKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(SNAPSHOT_PREFIX)) {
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

export function listSafetySnapshots(storage: Storage = localStorage): SafetySnapshotSummary[] {
  const summaries: SafetySnapshotSummary[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || !key.startsWith(SNAPSHOT_PREFIX)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as StoredSafetySnapshot;
        if (!parsed || typeof parsed.data !== 'object') continue;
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
  storage: Storage = localStorage
): SafetySnapshotCounts {
  if (confirmation?.confirmPhrase !== 'DELETE MY DATA') {
    throw new Error('Safety snapshot restore requires confirmation phrase "DELETE MY DATA".');
  }
  if (!snapshotKey.startsWith(SNAPSHOT_PREFIX)) {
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

  for (const [k, v] of Object.entries(parsed.data)) {
    if (k.startsWith('traders_diary_')) {
      storage.setItem(k, v);
    }
  }

  return countFromDataMap(parsed.data);
}
