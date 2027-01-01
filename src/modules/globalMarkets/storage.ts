/**
 * Strictly isolated persistence adapter for the Global Markets Journal.
 * Namespace: `tdp_gm_v1_<userId>_state` and `tdp_gm_v1_<userId>_queue`.
 * NEVER reads, writes, or deletes ANY legacy `traders_diary_*` key.
 * NEVER calls `localStorage.clear()`.
 */

import { isValidDecimalString } from './decimal';
import type { GlobalMarketsBackupEnvelope, GlobalMarketsStateData, PendingSyncOp } from './types';

export const GM_STORAGE_PREFIX = 'tdp_gm_v1_';
export const GM_BACKUP_FORMAT = 'tradediary_global_markets_backup' as const;
export const MAX_LOGO_BYTES = 128 * 1024;
const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/webp', 'image/jpeg']);

export function getGmStateKey(userId: string): string {
  const safeId = userId.trim();
  if (!safeId) throw new Error('Authenticated userId is required for Global Markets storage.');
  return `${GM_STORAGE_PREFIX}${safeId}_state`;
}

export function getGmQueueKey(userId: string): string {
  const safeId = userId.trim();
  if (!safeId) throw new Error('Authenticated userId is required for Global Markets sync queue.');
  return `${GM_STORAGE_PREFIX}${safeId}_queue`;
}

export function createEmptyGmState(userId: string): GlobalMarketsStateData {
  return {
    schemaVersion: 1,
    userId,
    accounts: [],
    contracts: [],
    positions: [],
    fills: [],
    cashEvents: [],
    fxRates: [],
    importBatches: [],
    preferences: {
      defaultMarketScope: 'indian',
      displayTimezone: 'Asia/Kolkata',
    },
    sync: {
      status: 'local_only',
      pendingOpsCount: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function readGmState(userId: string, storage: Storage = localStorage): GlobalMarketsStateData {
  const raw = storage.getItem(getGmStateKey(userId));
  if (raw === null) return createEmptyGmState(userId);
  const parsed = JSON.parse(raw) as GlobalMarketsStateData;
  if (!parsed || parsed.schemaVersion !== 1 || parsed.userId !== userId || !parsed.sync || !parsed.preferences ||
      ![parsed.accounts, parsed.positions, parsed.fills, parsed.cashEvents, parsed.contracts, parsed.fxRates, parsed.importBatches].every(Array.isArray)) {
    throw new Error('Invalid perpetual journal. Local records preserved.');
  }
  return parsed;
}

export function writeGmState(state: GlobalMarketsStateData, storage: Storage = localStorage): { ok: boolean; error?: string } {
  const key = getGmStateKey(state.userId);
  if (!key.startsWith(GM_STORAGE_PREFIX)) {
    return { ok: false, error: 'Refused write outside isolated Global Markets namespace.' };
  }
  try {
    storage.setItem(key, JSON.stringify(state));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Failed to persist Global Markets data.' };
  }
}

export function readGmQueue(userId: string, storage: Storage = localStorage): PendingSyncOp[] {
  const raw = storage.getItem(getGmQueueKey(userId));
  if (raw === null) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('Invalid pending changes. Local records preserved.');
  return parsed;
}

export function writeGmQueue(userId: string, queue: PendingSyncOp[], storage: Storage = localStorage): boolean {
  try {
    storage.setItem(getGmQueueKey(userId), JSON.stringify(queue));
    return true;
  } catch {
    return false;
  }
}

export function buildGmBackupEnvelope(state: GlobalMarketsStateData): GlobalMarketsBackupEnvelope {
  return {
    format: GM_BACKUP_FORMAT,
    schemaVersion: 1,
    ownerUserId: state.userId,
    exportedAtUtc: new Date().toISOString(),
    data: state,
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  envelope?: GlobalMarketsBackupEnvelope;
  summary?: {
    accounts: number;
    contracts: number;
    positions: number;
    fills: number;
    cashEvents: number;
    exportedAtUtc: string;
  };
}

/**
 * Strictly validates a Global Markets JSON backup.
 * Rejects legacy TradeDiary backups, malformed JSON, wrong schema versions, and cross-user files.
 */
export function validateGmBackupJson(rawJson: string, expectedUserId: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Invalid JSON file.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup payload must be a JSON object.' };
  }
  const obj = parsed as Partial<GlobalMarketsBackupEnvelope> & Record<string, unknown>;
  if ('trades' in obj || 'traders_diary_trades' in obj) {
    return { valid: false, error: 'Legacy Indian-market backups are rejected here. Use the Global Markets backup file only.' };
  }
  if (obj.format !== GM_BACKUP_FORMAT || obj.schemaVersion !== 1 || !obj.data) {
    return { valid: false, error: 'Unrecognized Global Markets backup format or unsupported schema version.' };
  }
  if (!obj.ownerUserId || obj.ownerUserId !== expectedUserId || obj.data.userId !== expectedUserId) {
    return { valid: false, error: 'Cross-user backup rejected: this file belongs to a different account.' };
  }
  const d = obj.data;
  const lists = [d.accounts, d.contracts, d.positions, d.fills, d.cashEvents, d.fxRates, d.importBatches];
  if (d.schemaVersion !== 1 || !d.preferences || !['indian','forex','perpetual_futures','all'].includes(d.preferences.defaultMarketScope) ||
      lists.some(rows => !Array.isArray(rows) || rows.some(r => !r || typeof r.id !== 'string' || !r.id) ||
        new Set(rows.map(r => r.id)).size !== rows.length)) {
    return { valid: false, error: 'Missing or invalid journal records.' };
  }
  const accounts = new Set(d.accounts.map(a => a.id));
  if (d.accounts.some(a => a.userId !== expectedUserId || !Array.isArray(a.feeHistory) || !a.feeHistory.length) ||
      [...d.positions, ...d.cashEvents, ...d.fills, ...d.importBatches].some(row =>
        row.userId !== expectedUserId || !accounts.has(row.accountId)) ||
      d.fxRates.some(r => !r.fromCurrency || !r.toCurrency || !isValidDecimalString(r.rate) || !r.asOfUtc) ||
      d.cashEvents.some(e => !isValidDecimalString(e.amount) || !e.currency) ||
      d.positions.some(p => !p.contractSnapshot || !p.currency || !p.openedAtUtc || !Array.isArray(p.tags) ||
        !Array.isArray(p.editHistory) || ![p.avgEntryPrice, p.totalOpenedUnits, p.remainingUnits, p.realizedGross, p.realizedNet,
          p.realizedFees, p.realizedTaxes, p.realizedRebates, p.realizedFunding, p.realizedSwaps, p.realizedOtherCosts].every(isValidDecimalString))) {
    return { valid: false, error: 'Backup contains inconsistent records or accounts.' };
  }
  return {
    valid: true,
    envelope: obj as GlobalMarketsBackupEnvelope,
    summary: {
      accounts: obj.data.accounts?.length ?? 0,
      contracts: obj.data.contracts?.length ?? 0,
      positions: obj.data.positions?.length ?? 0,
      fills: obj.data.fills?.length ?? 0,
      cashEvents: obj.data.cashEvents?.length ?? 0,
      exportedAtUtc: obj.exportedAtUtc || '',
    },
  };
}

export function validateLogoUpload(file: { type: string; size: number }): { valid: boolean; error?: string } {
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return { valid: false, error: 'Only PNG, WebP, or JPEG images are allowed.' };
  }
  if (file.size <= 0 || file.size > MAX_LOGO_BYTES) {
    return { valid: false, error: `Logo must be smaller than ${Math.round(MAX_LOGO_BYTES / 1024)} KB.` };
  }
  return { valid: true };
}
