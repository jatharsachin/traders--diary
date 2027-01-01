import { planError } from './reporting';
/**
 * Isolated Zustand store for Global Markets Journal (Perpetual Futures & Forex).
 * ZERO imports from legacy `useTradeStore`, `supabaseClient` trade sync, or `userScopedStorage`.
 * All persistence stays strictly inside `tdp_gm_v1_<userId>_*`.
 */

import { create } from 'zustand';
import { isValidDecimalString, mulDec, absDec, addDec, cmpDec, subDec, toDecimalString } from './decimal';
import {
  applyFillToPosition,
  calculateFillCharges,
  previewRoundTrip,
  type SimpleRoundTripInput,
} from './calculations';
import {
  buildGmBackupEnvelope,
  createEmptyGmState,
  readGmQueue,
  getGmStateKey,
  readGmState,
  validateGmBackupJson,
  writeGmQueue,
  writeGmState,
} from './storage';
import { flushGmSyncQueue, pullGmCloudSnapshot } from './cloudSync';
import type {
  CashEvent,
  ContractSpec,
  FeeScheduleVersion,
  FillRecord,
  FxRateEntry,
  GlobalAccount,
  GlobalMarketsStateData,
  ImportBatch,
  LiquidityRole,
  MarginMode,
  MarketScope,
  PendingSyncOp,
  PositionDirection,
  PositionRecord,
} from './types';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

interface GlobalMarketsStore extends GlobalMarketsStateData {
  filters: { account: string; fy: string };
  setFilters: (update: Partial<GlobalMarketsStore['filters']>) => void;
  activeScope: MarketScope;
  loadedForUser: string | null;
  lastActionError: string | null;
  inFlightSave: boolean;

  setActiveScope: (scope: MarketScope) => void;
  loadForUser: (userId: string) => void;
  unloadUser: () => void;
  clearError: () => void;

  // Accounts & Fee Schedules
  saveAccount: (account: Omit<GlobalAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'version'> & { id?: string }) => { ok: boolean; id?: string; error?: string };
  archiveAccount: (accountId: string, archived: boolean) => void;
  addFeeScheduleVersion: (accountId: string, schedule: Omit<FeeScheduleVersion, 'id' | 'version'>) => void;

  // Contracts
  saveContract: (contract: Omit<ContractSpec, 'id' | 'version'> & { id?: string }) => { ok: boolean; id?: string; error?: string };

  // Quick round-trip entry
  logSimpleRoundTrip: (input: SimpleRoundTripInput & {
    accountId: string;
    openedAtUtc: string;
    closedAtUtc: string;
    sourceTimezone: string;
    marginMode?: MarginMode;
    stopLoss?: string;
    target?: string;
    strategy?: string;
    tags?: string[];
    notes?: string;
    psychology?: string;
    screenshotRefs?: string[];
    executionIdEntry?: string;
    executionIdExit?: string;
  }) => { ok: boolean; positionId?: string; error?: string };

  // Advanced multi-fill entry
  openPositionWithFill: (params: {
    accountId: string;
    contract: ContractSpec;
    direction: PositionDirection;
    rawQty: string;
    price: string;
    executedAtUtc: string;
    sourceTimezone: string;
    liquidity: LiquidityRole;
    leverage?: string;
    marginMode?: MarginMode;
    actualMargin?: string;
    actualFee?: string;
    actualTax?: string;
    rebate?: string;
    otherCost?: string;
    executionId?: string;
    stopLoss?: string;
    target?: string;
    strategy?: string;
    tags?: string[];
    notes?: string;
    screenshotRefs?: string[];
  }) => { ok: boolean; positionId?: string; error?: string };

  addFillToPosition: (params: {
    positionId: string;
    effect: 'add' | 'reduce' | 'close' | 'liquidation';
    signedFunding?: string;
    rawQty: string;
    price: string;
    executedAtUtc: string;
    sourceTimezone: string;
    liquidity: LiquidityRole;
    actualFee?: string;
    actualTax?: string;
    rebate?: string;
    otherCost?: string;
    executionId?: string;
    notes?: string;
  }) => { ok: boolean; error?: string };

  editPositionNotes: (positionId: string, patch: { strategy?: string; notes?: string; psychology?: string; tags?: string[]; reason: string }) => void;
  updatePositionMarkPrice: (positionId: string, markPrice: string, asOfUtc?: string) => void;
  deletePosition: (positionId: string) => void;

  // Cash events & FX
  addCashEvent: (event: Omit<CashEvent, 'id' | 'userId' | 'createdAt' | 'version'>) => { ok: boolean; error?: string };
  deleteCashEvent: (eventId: string) => void;
  addFxRate: (rate: Omit<FxRateEntry, 'id'>) => void;

  // Import batch undo
  undoImportBatch: (batchId: string) => void;
  recordImportBatch: (batch: Omit<ImportBatch, 'id' | 'userId' | 'importedAtUtc'>, fills: FillRecord[], cashEvents: CashEvent[], positions: PositionRecord[]) => void;

  // Backup / Restore (Global Markets only)
  exportBackupJson: () => string;
  previewBackup: (rawJson: string) => ReturnType<typeof validateGmBackupJson>;
  restoreFromBackup: (rawJson: string, mode: 'replace_gm_only' | 'merge') => { ok: boolean; error?: string };

  // Preferences
  setDisplayTimezone: (tz: 'Asia/Kolkata' | 'UTC') => void;

  // Cloud Sync (gm_* tables only; honors VITE_ALLOW_CLOUD_WRITE)
  syncNow: () => Promise<void>;
}

function fundingEvents(p: PositionRecord, amount: string, time: string, timezone: string, now: string): CashEvent[] {
  const sign = cmpDec(amount, '0');
  if (!sign) return [];
  return [{
    id: makeId('gm_ce'), userId: p.userId, accountId: p.accountId, positionId: p.id,
    type: sign > 0 ? 'funding_received' : 'funding_paid', amount, currency: p.currency,
    occurredAtUtc: time, sourceTimezone: timezone, isActual: true, reason: 'Recorded with trade',
    createdAt: now, version: 1,
  }];
}

const collections = {
  accounts: 'account', contracts: 'contract', positions: 'position', fills: 'fill',
  cashEvents: 'cash_event', fxRates: 'fx_rate', importBatches: 'import_batch',
} as const;

// Only queue records changed by this action. Loading or pulling never backfills old logs.
function changes(cur: GlobalMarketsStateData, next: Partial<GlobalMarketsStateData>): PendingSyncOp[] {
  const ops: PendingSyncOp[] = [];
  for (const field of Object.keys(collections) as (keyof typeof collections)[]) {
    const rows = next[field];
    if (!rows || rows === cur[field]) continue;
    const before = new Map<string, { id: string }>(cur[field].map(row => [row.id, row] as const));
    for (const row of rows) {
      const prev = before.get(row.id);
      before.delete(row.id);
      if (prev === row) continue;
      ops.push({ id: makeId('op'), entity: collections[field], action: 'upsert', entityId: row.id,
        payload: row, version: 'version' in row ? row.version : 1, queuedAtUtc: new Date().toISOString(), retries: 0 });
    }
    for (const id of before.keys()) {
      ops.unshift({ id: makeId('op'), entity: collections[field], action: 'delete', entityId: id,
        version: 1, queuedAtUtc: new Date().toISOString(), retries: 0 });
    }
  }
  return ops;
}

function snapshotData(state: GlobalMarketsStore): GlobalMarketsStateData {
  return {
    schemaVersion: 1,
    userId: state.userId,
    accounts: state.accounts,
    contracts: state.contracts,
    positions: state.positions,
    fills: state.fills,
    cashEvents: state.cashEvents,
    fxRates: state.fxRates,
    importBatches: state.importBatches,
    preferences: state.preferences,
    sync: state.sync,
    updatedAt: state.updatedAt,
  };
}

function persistState(get: () => GlobalMarketsStore, set: (partial: Partial<GlobalMarketsStore>) => void,
  next: Partial<GlobalMarketsStateData>, queueChanges = true) {
  const cur = get();
  if (!cur.userId) return;
  const ops = queueChanges ? changes(cur, next) : [];
  let previous: PendingSyncOp[];
  try {
    previous = readGmQueue(cur.userId);
    const saved = localStorage.getItem(getGmStateKey(cur.userId));
    if (saved !== null && JSON.parse(saved).updatedAt !== cur.updatedAt) {
      set({ lastActionError: 'Journal changed in another tab. Reload before saving.' });
      return;
    }
  } catch {
    set({ lastActionError: 'Cannot read the local journal. No changes saved.' });
    return;
  }
  const merged = { ...snapshotData(cur), ...next, userId: cur.userId, updatedAt: new Date().toISOString() };
  if (ops.length) merged.sync = { ...cur.sync, status: cur.sync.status === 'pending' ? 'pending' : 'local_only', pendingOpsCount: previous.length + ops.length };
  const fail = (error: string) => set({ lastActionError: error, sync: { ...cur.sync, status: 'failed', lastError: error } });
  if (ops.length && !writeGmQueue(cur.userId, [...previous, ...ops])) return fail('Could not store pending changes. Free local space.');
  const res = writeGmState(merged);
  if (!res.ok) {
    if (ops.length) writeGmQueue(cur.userId, previous);
    return fail(res.error || 'Failed to persist locally.');
  }
  set({ ...merged, lastActionError: null });
}

export const useGlobalMarketsStore = create<GlobalMarketsStore>((set, get) => ({
  ...createEmptyGmState(''),
  activeScope: 'indian',
  loadedForUser: null,
  lastActionError: null,
  inFlightSave: false,

  filters: { account: '', fy: '' },
  setFilters: update => set(state => ({filters: {...state.filters, ...update}})),
  setActiveScope: (scope) => {
    if (scope !== 'indian' && scope !== 'perpetual_futures') return;
    if (get().activeScope !== scope) set({ activeScope: scope, filters: {account: '', fy: ''} });
  },

  loadForUser: (userId) => {
    const safeId = userId.trim();
    if (!safeId) return;
    if (get().loadedForUser === safeId) return;
    let loaded: GlobalMarketsStateData;
    let queue: PendingSyncOp[];
    try {
      loaded = readGmState(safeId);
      queue = readGmQueue(safeId);
    } catch {
      get().unloadUser();
      set({ lastActionError: 'Cannot load the perpetual journal. Your saved records have been preserved.' });
      return;
    }
    set({
      ...loaded,
      loadedForUser: safeId,
      filters: {account: '', fy: ''},
      activeScope: loaded.preferences.defaultMarketScope === 'perpetual_futures' ? 'perpetual_futures' : 'indian',
      lastActionError: null,
      inFlightSave: false,
      sync: {
        ...loaded.sync,
        status: queue.length > 0 || loaded.sync.status === 'pending' ? 'local_only' : loaded.sync.status,
        pendingOpsCount: queue.length,
      },
    });
  },

  unloadUser: () => {
    set({
      ...createEmptyGmState(''),
      activeScope: 'indian',
      loadedForUser: null,
      lastActionError: null,
      inFlightSave: false,
    });
  },

  clearError: () => set({ lastActionError: null }),

  saveAccount: (input) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    if (input.marketType !== 'perpetual_futures' || !input.feeHistory.some(f => f.id === input.activeFeeScheduleId && f.marketType === input.marketType && f.currency === input.accountCurrency))
      return { ok: false, error: 'Select a perpetual exchange and matching fee currency.' };
    if (!input.venueName.trim() || !input.nickname.trim()) {
      return { ok: false, error: 'Venue name and account nickname are required.' };
    }
    const now = new Date().toISOString();
    const existing = input.id ? cur.accounts.find((a) => a.id === input.id) : undefined;
    const id = existing ? existing.id : makeId('gm_acc');
    const record: GlobalAccount = {
      ...input,
      id,
      userId: cur.userId,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      version: existing ? existing.version + 1 : 1,
    };
    const accounts = existing
      ? cur.accounts.map((a) => (a.id === id ? record : a))
      : [...cur.accounts, record];
    // Ensure only one default per market type
    const normalizedAccounts = record.isDefault
      ? accounts.map((a) => (a.marketType === record.marketType && a.id !== id && a.isDefault ? { ...a, isDefault: false, version: a.version + 1, updatedAt: now } : a))
      : accounts;
    persistState(get, set, {
      accounts: normalizedAccounts,
    });
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true, id };
  },

  archiveAccount: (accountId, archived) => {
    const cur = get();
    if (!cur.userId) return;
    const now = new Date().toISOString();
    const accounts = cur.accounts.map((a) =>
      a.id === accountId ? { ...a, archived, isDefault: archived ? false : a.isDefault, updatedAt: now, version: a.version + 1 } : a
    );
    persistState(get, set, { accounts });
  },

  addFeeScheduleVersion: (accountId, schedule) => {
    const cur = get();
    if (!cur.accounts.some(a=>a.id===accountId && !a.archived && a.userId===cur.userId && a.accountCurrency===schedule.currency && a.marketType===schedule.marketType) ||
        [schedule.makerPct,schedule.takerPct,schedule.feeTaxPct,schedule.metalMakerPct,schedule.metalTakerPct].some(v=>v!==undefined && (!isValidDecimalString(v)||cmpDec(v,'0')<0||cmpDec(v,'100')>0)))
      return set({lastActionError:'Invalid fee schedule.'});
    if (!cur.userId) return;
    const now = new Date().toISOString();
    const accounts = cur.accounts.map((a) => {
      if (a.id !== accountId) return a;
      const nextVersion = Math.max(0, ...a.feeHistory.map((f) => f.version)) + 1;
      const newSched: FeeScheduleVersion = { ...schedule, id: makeId('gm_fee'), version: nextVersion };
      return {
        ...a,
        activeFeeScheduleId: newSched.id,
        feeHistory: [...a.feeHistory, newSched],
        updatedAt: now,
        version: a.version + 1,
      };
    });
    persistState(get, set, { accounts });
  },

  saveContract: (input) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    if (input.marketType !== 'perpetual_futures' || input.contractType !== 'linear_perpetual')
      return { ok: false, error: 'Only linear perpetual contracts are supported.' };
    if (!input.underlying.trim() || !input.venueSymbol.trim()) {
      return { ok: false, error: 'Underlying and venue symbol are required.' };
    }
    const existing = input.id ? cur.contracts.find((c) => c.id === input.id) : undefined;
    const id = existing ? existing.id : makeId('gm_ctr');
    const record: ContractSpec = {
      ...input,
      id,
      version: existing ? existing.version + 1 : 1,
    };
    const contracts = existing
      ? cur.contracts.map((c) => (c.id === id ? record : c))
      : [...cur.contracts, record];
    persistState(get, set, { contracts });
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true, id };
  },

  logSimpleRoundTrip: (input) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    if (cur.inFlightSave) return { ok: false, error: 'Save already in progress.' };
    set({ inFlightSave: true });
    try {
      const account = cur.accounts.find((a) => a.id === input.accountId && a.userId === cur.userId);
      if (!account) return { ok: false, error: 'Selected account not found.' };
      if (account.archived) return { ok: false, error: 'Cannot log new trades in an archived account.' };

      if (account.marketType !== 'perpetual_futures' || input.contract.contractType !== 'linear_perpetual' || input.signedSwap ||
          account.marketType !== input.contract.marketType || account.accountCurrency !== input.contract.settlementCurrency)
        return { ok: false, error: 'Contract market or settlement currency does not match the account.' };
      if (!Number.isFinite(Date.parse(input.openedAtUtc)) || !Number.isFinite(Date.parse(input.closedAtUtc)) ||
          Date.parse(input.closedAtUtc) < Date.parse(input.openedAtUtc)) return { ok: false, error: 'Invalid entry or exit time.' };
      const ids = [input.executionIdEntry, input.executionIdExit].filter(Boolean);
      if (new Set(ids).size !== ids.length || cur.fills.some(f => f.accountId === account.id && f.executionId && ids.includes(f.executionId)))
        return { ok: false, error: 'Duplicate execution ID.' };
      if (input.feeSchedule.marketType !== account.marketType || input.feeSchedule.id !== account.activeFeeScheduleId)
        return { ok: false, error: 'The fee schedule changed. Review the trade again.' };
      const invalid = planError(input.direction,input.entryPrice,input.stopLoss,input.target);
      if (invalid) return {ok:false,error:invalid};
      const preview = previewRoundTrip(input);
      if (!preview.valid) return { ok: false, error: preview.errors.join(' ') };

      const now = new Date().toISOString();
      const positionId = makeId('gm_pos');
      const entryFill: FillRecord = {
        id: makeId('gm_fill'),
        positionId,
        accountId: account.id,
        userId: cur.userId,
        executionId: input.executionIdEntry,
        executedAtUtc: input.openedAtUtc,
        sourceTimezone: input.sourceTimezone,
        side: input.direction === 'long' ? 'buy' : 'sell',
        effect: 'open',
        rawQty: input.rawQty,
        baseUnits: preview.baseUnits,
        price: input.entryPrice,
        notional: preview.entryNotional,
        liquidity: input.entryLiquidity,
        leverage: input.leverage,
        marginMode: input.marginMode,
        feeEstimated: preview.entryCharges!.feeEstimated,
        feeActual: input.actualEntryFee,
        feeCurrency: input.feeSchedule.currency || input.contract.settlementCurrency,
        feeSource: input.actualEntryFee ? 'manual_override' : 'estimated',
        feeTaxEstimated: preview.entryCharges!.feeTaxEstimated,
        feeTaxActual: input.actualTotalTax ? '0' : undefined,
        contractSnapshot: input.contract,
        feeSnapshot: input.feeSchedule,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      const exitFill: FillRecord = {
        id: makeId('gm_fill'),
        positionId,
        accountId: account.id,
        userId: cur.userId,
        executionId: input.executionIdExit,
        executedAtUtc: input.closedAtUtc,
        sourceTimezone: input.sourceTimezone,
        side: input.direction === 'long' ? 'sell' : 'buy',
        effect: 'close',
        rawQty: input.rawQty,
        baseUnits: preview.baseUnits,
        price: input.exitPrice,
        notional: preview.exitNotional,
        liquidity: input.exitLiquidity,
        leverage: input.leverage,
        marginMode: input.marginMode,
        feeEstimated: preview.exitCharges!.feeEstimated,
        feeActual: input.actualExitFee,
        feeCurrency: input.feeSchedule.currency || input.contract.settlementCurrency,
        feeSource: input.actualExitFee ? 'manual_override' : 'estimated',
        feeTaxEstimated: preview.exitCharges!.feeTaxEstimated,
        feeTaxActual: input.actualTotalTax,
        rebate: preview.rebate,
        otherCost: preview.otherCost,
        contractSnapshot: input.contract,
        feeSnapshot: input.feeSchedule,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };

      const position: PositionRecord = {
        id: positionId,
        accountId: account.id,
        userId: cur.userId,
        marketType: input.contract.marketType,
        contractId: input.contract.id,
        contractSnapshot: input.contract,
        direction: input.direction,
        status: 'closed',
        openedAtUtc: input.openedAtUtc,
        closedAtUtc: input.closedAtUtc,
        totalOpenedUnits: preview.baseUnits,
        remainingUnits: '0',
        avgEntryPrice: input.entryPrice,
        realizedGross: preview.grossPnL,
        realizedFees: preview.totalFees,
        realizedTaxes: preview.feeTax,
        realizedRebates: preview.rebate,
        realizedFunding: preview.funding,
        realizedSwaps: preview.swap,
        realizedOtherCosts: preview.otherCost,
        realizedNet: preview.netPnL,
        currency: input.contract.settlementCurrency || account.accountCurrency,
        leverage: input.leverage,
        marginMode: input.marginMode,
        plannedStopLoss: input.stopLoss,
        plannedTarget: input.target,
        plannedRisk: preview.plannedRisk,
        realizedR: preview.realizedR,
        strategy: input.strategy,
        tags: input.tags || [],
        psychology: input.psychology,
        notes: input.notes,
        screenshotRefs: input.screenshotRefs || [],
        editHistory: [],
        createdAt: now,
        updatedAt: now,
        version: 1,
      };

      const newCashEvents = fundingEvents(position, preview.funding, input.closedAtUtc, input.sourceTimezone, now);
      persistState(get, set, {
        positions: [position, ...cur.positions],
        fills: [...cur.fills, entryFill, exitFill],
        cashEvents: [...cur.cashEvents, ...newCashEvents],
      });
      if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true, positionId };
    } finally {
      set({ inFlightSave: false });
    }
  },

  openPositionWithFill: (params) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    const account = cur.accounts.find((a) => a.id === params.accountId && a.userId === cur.userId);
    if (!account) return { ok: false, error: 'Selected account not found.' };
    if (account.archived) return { ok: false, error: 'Cannot open positions in an archived account.' };
    const feeSchedule = account.feeHistory.find((f) => f.id === account.activeFeeScheduleId) || account.feeHistory[0];
    if (!feeSchedule) return { ok: false, error: 'No fee schedule configured for account.' };
    if (account.marketType !== 'perpetual_futures' || params.contract.contractType !== 'linear_perpetual' ||
        params.contract.marketType !== account.marketType || params.contract.settlementCurrency !== account.accountCurrency)
      return { ok: false, error: 'Contract market or settlement currency does not match the account.' };
    if (!Number.isFinite(Date.parse(params.executedAtUtc)) ||
        (params.executionId && cur.fills.some(f => f.accountId === account.id && f.executionId === params.executionId)))
      return { ok: false, error: 'Invalid time or duplicate execution ID.' };

    const invalid = planError(params.direction,params.price,params.stopLoss,params.target);
    if (invalid) return {ok:false,error:invalid};
    const calc = calculateFillCharges({
      contract: params.contract,
      feeSchedule,
      rawQty: params.rawQty,
      price: params.price,
      liquidity: params.liquidity,
      leverage: params.leverage,
      actualFee: params.actualFee,
      actualTax: params.actualTax,
      rebate: params.rebate,
      otherCost: params.otherCost,
    });
    if (!calc.valid) return { ok: false, error: calc.errors.join(' ') };

    const now = new Date().toISOString();
    const positionId = makeId('gm_pos');
    const fill: FillRecord = {
      id: makeId('gm_fill'),
      positionId,
      accountId: account.id,
      userId: cur.userId,
      executionId: params.executionId,
      executedAtUtc: params.executedAtUtc,
      sourceTimezone: params.sourceTimezone,
      side: params.direction === 'long' ? 'buy' : 'sell',
      effect: 'open',
      rawQty: params.rawQty,
      baseUnits: calc.baseUnits,
      price: params.price,
      notional: calc.notional,
      liquidity: params.liquidity,
      leverage: params.leverage,
      marginMode: params.marginMode,
      actualMargin: params.actualMargin,
      feeEstimated: calc.feeEstimated,
      feeActual: params.actualFee,
      feeCurrency: feeSchedule.currency || params.contract.settlementCurrency,
      feeSource: calc.feeSource,
      feeTaxEstimated: calc.feeTaxEstimated,
      feeTaxActual: params.actualTax,
      rebate: calc.rebate,
      otherCost: calc.otherCost,
      contractSnapshot: params.contract,
      feeSnapshot: feeSchedule,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    const realizedNet = toDecimalString(
      subDec(calc.rebate, addDec(addDec(calc.feeEffective, calc.feeTaxEffective), calc.otherCost))
    );
    const position: PositionRecord = {
      id: positionId,
      accountId: account.id,
      userId: cur.userId,
      marketType: params.contract.marketType,
      contractId: params.contract.id,
      contractSnapshot: params.contract,
      direction: params.direction,
      status: 'open',
      openedAtUtc: params.executedAtUtc,
      totalOpenedUnits: calc.baseUnits,
      remainingUnits: calc.baseUnits,
      avgEntryPrice: params.price,
      realizedGross: '0',
      realizedFees: calc.feeEffective,
      realizedTaxes: calc.feeTaxEffective,
      realizedRebates: calc.rebate,
      realizedFunding: '0',
      realizedSwaps: '0',
      realizedOtherCosts: calc.otherCost,
      realizedNet,
      currency: params.contract.settlementCurrency || account.accountCurrency,
      leverage: params.leverage,
      marginMode: params.marginMode,
      plannedStopLoss: params.stopLoss,
      plannedTarget: params.target,
      plannedRisk: params.stopLoss ? toDecimalString(mulDec(mulDec(absDec(subDec(params.stopLoss,params.price)),calc.baseUnits),params.contract.settlementRate || '1')) : undefined,
      strategy: params.strategy,
      tags: params.tags || [],
      notes: params.notes,
      screenshotRefs: params.screenshotRefs || [],
      editHistory: [],
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    persistState(get, set, {
      positions: [position, ...cur.positions],
      fills: [...cur.fills, fill],
    });
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true, positionId };
  },

  addFillToPosition: (params) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    const pos = cur.positions.find((p) => p.id === params.positionId && p.userId === cur.userId);
    if (!pos) return { ok: false, error: 'Position not found.' };
    if (pos.marketType !== 'perpetual_futures' || pos.contractSnapshot.contractType !== 'linear_perpetual') return { ok: false, error: 'Unsupported position.' };
    if (pos.status !== 'open') return { ok: false, error: 'Position is already closed.' };
    const when = Date.parse(params.executedAtUtc);
    if (!Number.isFinite(when) || when < Date.parse(pos.openedAtUtc) ||
        cur.fills.some(f => f.positionId === pos.id && Date.parse(f.executedAtUtc) > when))
      return { ok: false, error: 'Fill must follow the previous execution.' };
    if (params.executionId && cur.fills.some(f => f.accountId === pos.accountId && f.executionId === params.executionId))
      return { ok: false, error: 'Duplicate execution ID.' };
    const account = cur.accounts.find((a) => a.id === pos.accountId && a.userId === cur.userId);
    if (!account) return { ok: false, error: 'Account not found.' };
    const feeSchedule = account.feeHistory.find((f) => f.id === account.activeFeeScheduleId) || account.feeHistory[0];
    if (!feeSchedule) return { ok: false, error: 'No fee schedule configured.' };

    const calc = calculateFillCharges({
      contract: pos.contractSnapshot,
      feeSchedule,
      rawQty: params.rawQty,
      price: params.price,
      liquidity: params.liquidity,
      actualFee: params.actualFee,
      actualTax: params.actualTax,
      rebate: params.rebate,
      otherCost: params.otherCost,
    });
    if (!calc.valid) return { ok: false, error: calc.errors.join(' ') };

    const now = new Date().toISOString();
    const side: 'buy' | 'sell' =
      params.effect === 'add'
        ? pos.direction === 'long'
          ? 'buy'
          : 'sell'
        : pos.direction === 'long'
        ? 'sell'
        : 'buy';
    const fill: FillRecord = {
      id: makeId('gm_fill'),
      positionId: pos.id,
      accountId: pos.accountId,
      userId: cur.userId,
      executionId: params.executionId,
      executedAtUtc: params.executedAtUtc,
      sourceTimezone: params.sourceTimezone,
      side,
      effect: params.effect,
      rawQty: params.rawQty,
      baseUnits: calc.baseUnits,
      price: params.price,
      notional: calc.notional,
      liquidity: params.liquidity,
      feeEstimated: calc.feeEstimated,
      feeActual: params.actualFee,
      feeCurrency: feeSchedule.currency || pos.currency,
      feeSource: calc.feeSource,
      feeTaxEstimated: calc.feeTaxEstimated,
      feeTaxActual: params.actualTax,
      rebate: calc.rebate,
      otherCost: calc.otherCost,
      contractSnapshot: pos.contractSnapshot,
      feeSnapshot: feeSchedule,
      notes: params.notes,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    if (params.effect === 'reduce' && cmpDec(calc.baseUnits, pos.remainingUnits) >= 0)
      return { ok: false, error: 'Partial exit must leave some units open. Use Close Full to exit completely.' };
    if ((params.effect === 'close' || params.effect === 'liquidation') && cmpDec(calc.baseUnits, pos.remainingUnits) !== 0)
      return { ok: false, error: 'Close requires all remaining units. Use Reduce for a partial exit.' };
    const funding = params.signedFunding?.trim() || '0';
    if (!isValidDecimalString(funding)) return { ok: false, error: 'Invalid funding amount.' };
    const realizedFunding = toDecimalString(addDec(pos.realizedFunding, funding));
    const applied = applyFillToPosition({ ...pos, realizedFunding }, fill);
    if (applied.error) return { ok: false, error: applied.error };

    const updatedPos: PositionRecord = {
      ...pos,
      ...applied.position,
      realizedFunding,
      closedAtUtc: applied.position.status !== 'open' ? params.executedAtUtc : pos.closedAtUtc,
      updatedAt: now,
      version: pos.version + 1,
    };
    persistState(get, set, {
      positions: cur.positions.map((p) => (p.id === pos.id ? updatedPos : p)),
      fills: [...cur.fills, fill],
      cashEvents: [...cur.cashEvents, ...fundingEvents(pos, funding, params.executedAtUtc, params.sourceTimezone, now)],
    });
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true };
  },

  editPositionNotes: (positionId, patch) => {
    const cur = get();
    if (!cur.userId) return;
    const now = new Date().toISOString();
    const positions = cur.positions.map((p) => {
      if (p.id !== positionId || p.userId !== cur.userId) return p;
      const fields = Object.keys(patch).filter((k) => k !== 'reason').join(', ');
      return {
        ...p,
        strategy: patch.strategy ?? p.strategy,
        notes: patch.notes ?? p.notes,
        psychology: patch.psychology ?? p.psychology,
        tags: patch.tags ?? p.tags,
        editHistory: [...p.editHistory, { editedAtUtc: now, reason: patch.reason || 'Manual edit', fieldSummary: fields }],
        updatedAt: now,
        version: p.version + 1,
      };
    });
    persistState(get, set, { positions });
  },

  updatePositionMarkPrice: (positionId, markPrice, asOfUtc) => {
    const cur = get();
    if (!cur.userId) return;
    const now = new Date().toISOString();
    if (!isValidDecimalString(markPrice) || cmpDec(markPrice, '0') <= 0) return;
    const positions = cur.positions.map(p => p.id === positionId && p.userId === cur.userId
      ? { ...p, markPrice: markPrice.trim(), markPriceAsOfUtc: asOfUtc || now, updatedAt: now, version: p.version + 1 }
      : p);
    persistState(get, set, { positions });
  },

  deletePosition: (positionId) => {
    const cur = get();
    if (!cur.userId) return;
    const positions = cur.positions.filter((p) => p.id !== positionId);
    const fills = cur.fills.filter((f) => f.positionId !== positionId);
    const cashEvents = cur.cashEvents.filter((c) => c.positionId !== positionId);
    persistState(get, set, { positions, fills, cashEvents });
  },

  addCashEvent: (event) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    if (event.type.startsWith('swap_') || !cur.accounts.some(a => a.id === event.accountId && !a.archived && a.userId === cur.userId &&
        a.marketType === 'perpetual_futures' && a.accountCurrency === event.currency) || !isValidDecimalString(event.amount) ||
        !Number.isFinite(Date.parse(event.occurredAtUtc))) return { ok: false, error: 'Invalid account, time or wallet amount.' };
    const sign = cmpDec(event.amount, '0');
    if (!sign || (sign > 0 && ['withdrawal','transfer_out','funding_paid','swap_paid','liquidation_fee','conversion_cost','tds_withholding'].includes(event.type)) ||
        (sign < 0 && ['deposit','transfer_in','funding_received','swap_received'].includes(event.type)))
      return { ok: false, error: 'Use positive amounts for inflows and negative amounts for outflows.' };
    if (event.positionId) {
      const pos=cur.positions.find(p=>p.id===event.positionId && p.accountId===event.accountId && p.userId===cur.userId);
      if (!pos || !event.type.startsWith('funding_') || pos.currency!==event.currency ||
          Date.parse(event.occurredAtUtc)<Date.parse(pos.openedAtUtc) ||
          (pos.closedAtUtc && Date.parse(event.occurredAtUtc)>Date.parse(pos.closedAtUtc)))
        return {ok:false,error:'Choose a position open at this funding time.'};
      if (cur.cashEvents.some(e=>e.positionId===event.positionId && e.type===event.type &&
          Date.parse(e.occurredAtUtc)===Date.parse(event.occurredAtUtc) && cmpDec(e.amount,event.amount)===0))
        return {ok:false,error:'This payment is already linked to the trade.'};
    }
    const record: CashEvent = {
      ...event,
      separateFunding: !!event.positionId,
      id: makeId('gm_ce'),
      userId: cur.userId,
      createdAt: new Date().toISOString(),
      version: 1,
    };
    persistState(get, set, { cashEvents: [record, ...cur.cashEvents] });
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true };
  },

  deleteCashEvent: (eventId) => {
    const cur = get();
    if (!cur.userId) return;
    const cashEvents = cur.cashEvents.filter((e) => e.id !== eventId);
    persistState(get, set, { cashEvents });
  },

  addFxRate: (rate) => {
    const cur = get();
    if (!cur.userId) return;
    if (!rate.fromCurrency.trim() || !isValidDecimalString(rate.rate) || cmpDec(rate.rate, '0') <= 0)
      return set({ lastActionError: 'Enter a currency and a positive exchange rate.' });
    const record: FxRateEntry = { ...rate, id: makeId('gm_fx') };
    persistState(get, set, { fxRates: [record, ...cur.fxRates] });
  },

  recordImportBatch: (batch, fills, cashEvents, positions) => {
    const cur = get();
    const account = cur.accounts.find(a => a.id === batch.accountId && a.userId === cur.userId && !a.archived);
    if (!cur.userId || account?.marketType !== 'perpetual_futures' ||
        [...positions, ...fills, ...cashEvents].some(r => r.userId !== cur.userId || r.accountId !== account.id) ||
        positions.some(p => p.marketType !== account.marketType || p.contractSnapshot.contractType !== 'linear_perpetual' ||
          p.currency !== account.accountCurrency || cur.positions.some(old => old.id === p.id)) ||
        fills.some(f => !positions.some(p => p.id === f.positionId)) ||
        cashEvents.some(e => e.currency !== account.accountCurrency || !e.type.startsWith('funding_'))) {
      set({lastActionError: 'Import must contain only perpetual contracts and funding for the selected account.'});
      return;
    }
    const id = makeId('gm_imp');
    const rec: ImportBatch = { ...batch, id, userId: cur.userId, importedAtUtc: new Date().toISOString() };
    persistState(get, set, {
      positions: [...positions, ...cur.positions],
      importBatches: [rec, ...cur.importBatches],
      fills: [...cur.fills, ...fills.map((f) => ({ ...f, importBatchId: id }))],
      cashEvents: [...cur.cashEvents, ...cashEvents.map((c) => ({ ...c, importBatchId: id }))],
    });
  },

  undoImportBatch: (batchId) => {
    const cur = get();
    if (!cur.userId) return;
    const linked = new Set(cur.fills.filter(f => f.importBatchId === batchId).map(f => f.positionId));
    if (cur.positions.some(p => linked.has(p.id) && p.version > 1) ||
        cur.cashEvents.some(e=>e.positionId && linked.has(e.positionId) && e.importBatchId!==batchId) ||
        cur.fills.some(f => linked.has(f.positionId) && f.importBatchId !== batchId)) {
      return set({ lastActionError: 'Cannot undo a batch after its positions have been edited.' });
    }
    persistState(get, set, {
      positions: cur.positions.filter(p => !linked.has(p.id)),
      importBatches: cur.importBatches.filter((b) => b.id !== batchId),
      fills: cur.fills.filter((f) => f.importBatchId !== batchId),
      cashEvents: cur.cashEvents.filter((c) => c.importBatchId !== batchId),
    });
  },

  exportBackupJson: () => {
    const env = buildGmBackupEnvelope(snapshotData(get()));
    return JSON.stringify(env, null, 2);
  },

  previewBackup: (rawJson) => {
    return validateGmBackupJson(rawJson, get().userId);
  },

  restoreFromBackup: (rawJson, mode) => {
    const cur = get();
    const validation = validateGmBackupJson(rawJson, cur.userId);
    if (!validation.valid || !validation.envelope) {
      return { ok: false, error: validation.error || 'Backup validation failed.' };
    }
    const incoming = validation.envelope.data;
    if (mode === 'replace_gm_only') {
      if (readGmQueue(cur.userId).length || cur.sync.status === 'pending')
        return { ok: false, error: 'Finish syncing pending changes before replacing a local backup.' };
      persistState(get, set, {
        accounts: incoming.accounts, contracts: incoming.contracts, positions: incoming.positions,
        fills: incoming.fills, cashEvents: incoming.cashEvents, fxRates: incoming.fxRates,
        importBatches: incoming.importBatches, preferences: incoming.preferences,
        userId: cur.userId,
        sync: { ...cur.sync, status: 'local_only' },
      }, false);
    } else {
      const mergeById = <T extends { id: string }>(existing: T[], next: T[]) => {
        const map = new Map<string, T>();
        for (const item of existing) map.set(item.id, item);
        for (const item of next) if (!map.has(item.id)) map.set(item.id, item);
        return [...map.values()];
      };
      persistState(get, set, {
        accounts: mergeById(cur.accounts, incoming.accounts),
        contracts: mergeById(cur.contracts, incoming.contracts),
        positions: mergeById(cur.positions, incoming.positions),
        fills: mergeById(cur.fills, incoming.fills),
        cashEvents: mergeById(cur.cashEvents, incoming.cashEvents),
        fxRates: mergeById(cur.fxRates, incoming.fxRates),
        importBatches: mergeById(cur.importBatches, incoming.importBatches),
      });
    }
    if (get().lastActionError) return { ok: false, error: get().lastActionError! };
    return { ok: true };
  },

  setDisplayTimezone: (tz) => {
    const cur = get();
    persistState(get, set, { preferences: { ...cur.preferences, displayTimezone: tz } });
  },

  syncNow: async () => {
    const cur = get();
    if (!cur.userId || cur.sync.status === 'pending') return;
    const owner = cur.userId;
    set({ sync: { ...cur.sync, status: 'pending', lastError: undefined } });
    try {
      const pushed = await flushGmSyncQueue(owner);
      if (get().userId !== owner) return;
      if (pushed.status === 'failed') throw new Error(pushed.error || 'Upload failed.');
      const remote = pushed.status === 'synced' ? await pullGmCloudSnapshot(owner) : null;
      const current = get();
      if (current.userId !== owner) return;
      if (!remote && pushed.status === 'synced') throw new Error('Cloud download failed.');
      const pending = readGmQueue(owner).length;
      const patch: Partial<GlobalMarketsStateData> = {};
      // Do not resurrect pending deletes or overwrite edits made during the request.
      if (remote && !pending) {
        for (const key of Object.keys(collections) as (keyof typeof collections)[]) {
          const rows = new Map<string, { id: string; version?: number }>();
          for (const row of current[key]) rows.set(row.id, row);
          for (const row of remote[key] ?? []) {
            const old = rows.get(row.id);
            if (!old || ('version' in row && row.version > (old.version ?? 0))) rows.set(row.id, row);
          }
          Object.assign(patch, { [key]: [...rows.values()] });
        }
      }
      persistState(get, set, { ...patch, sync: {
        status: pending ? 'local_only' : pushed.status, pendingOpsCount: pending,
        lastSyncedAt: remote && !pending ? new Date().toISOString() : current.sync.lastSyncedAt,
      } }, false);
    } catch (error) {
      if (get().userId === owner) set({ sync: { ...get().sync, status: 'failed', pendingOpsCount: get().sync.pendingOpsCount,
        lastError: error instanceof Error ? error.message : 'Sync failed.' } });
    }
  },
}));
