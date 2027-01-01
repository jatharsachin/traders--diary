/**
 * Isolated Zustand store for Global Markets Journal (Perpetual Futures & Forex).
 * ZERO imports from legacy `useTradeStore`, `supabaseClient` trade sync, or `userScopedStorage`.
 * All persistence stays strictly inside `tdp_gm_v1_<userId>_*`.
 */

import { create } from 'zustand';
import { addDec, cmpDec, subDec, toDecimalString } from './decimal';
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
  }) => { ok: boolean; positionId?: string; error?: string };

  addFillToPosition: (params: {
    positionId: string;
    effect: 'add' | 'reduce' | 'close' | 'liquidation';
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
  recordImportBatch: (batch: Omit<ImportBatch, 'id' | 'userId' | 'importedAtUtc'>, fills: FillRecord[], cashEvents: CashEvent[]) => void;

  // Backup / Restore (Global Markets only)
  exportBackupJson: () => string;
  previewBackup: (rawJson: string) => ReturnType<typeof validateGmBackupJson>;
  restoreFromBackup: (rawJson: string, mode: 'replace_gm_only' | 'merge') => { ok: boolean; error?: string };

  // Preferences
  setDisplayTimezone: (tz: 'Asia/Kolkata' | 'UTC') => void;

  // Cloud Sync (gm_* tables only; honors VITE_ALLOW_CLOUD_WRITE)
  syncNow: () => Promise<void>;
}

function enqueueOp(
  userId: string,
  entity: PendingSyncOp['entity'],
  action: PendingSyncOp['action'],
  entityId: string,
  version: number,
  payload?: unknown
): number {
  const queue = readGmQueue(userId);
  queue.push({
    id: makeId('op'),
    entity,
    action,
    entityId,
    payload,
    version,
    queuedAtUtc: new Date().toISOString(),
    retries: 0,
  });
  writeGmQueue(userId, queue);
  return queue.length;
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

function persistState(get: () => GlobalMarketsStore, set: (partial: Partial<GlobalMarketsStore>) => void, next: Partial<GlobalMarketsStateData>) {
  const cur = get();
  if (!cur.userId) return;
  const merged: GlobalMarketsStateData = {
    ...snapshotData(cur),
    ...next,
    userId: cur.userId,
    updatedAt: new Date().toISOString(),
  };
  const res = writeGmState(merged);
  if (!res.ok) {
    set({ ...next, lastActionError: res.error || 'Failed to persist locally.', sync: { ...merged.sync, status: 'failed', lastError: res.error } });
    return;
  }
  set({ ...next, updatedAt: merged.updatedAt, lastActionError: null });
}

export const useGlobalMarketsStore = create<GlobalMarketsStore>((set, get) => ({
  ...createEmptyGmState(''),
  activeScope: 'indian',
  loadedForUser: null,
  lastActionError: null,
  inFlightSave: false,

  setActiveScope: (scope) => {
    set({ activeScope: scope });
    const cur = get();
    if (cur.userId) {
      persistState(get, set, { preferences: { ...cur.preferences, defaultMarketScope: scope } });
    }
  },

  loadForUser: (userId) => {
    const safeId = userId.trim();
    if (!safeId) return;
    if (get().loadedForUser === safeId) return;
    const loaded = readGmState(safeId);
    const queue = readGmQueue(safeId);
    set({
      ...loaded,
      loadedForUser: safeId,
      activeScope: loaded.preferences.defaultMarketScope === 'forex' ? 'perpetual_futures' : (loaded.preferences.defaultMarketScope || 'indian'),
      lastActionError: null,
      inFlightSave: false,
      sync: {
        ...loaded.sync,
        status: queue.length > 0 ? 'local_only' : loaded.sync.status,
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
      ? accounts.map((a) => (a.marketType === record.marketType && a.id !== id ? { ...a, isDefault: false } : a))
      : accounts;
    const pendingOpsCount = enqueueOp(cur.userId, 'account', 'upsert', id, record.version, record);
    persistState(get, set, {
      accounts: normalizedAccounts,
      sync: { ...cur.sync, status: 'local_only', pendingOpsCount },
    });
    return { ok: true, id };
  },

  archiveAccount: (accountId, archived) => {
    const cur = get();
    if (!cur.userId) return;
    const now = new Date().toISOString();
    const accounts = cur.accounts.map((a) =>
      a.id === accountId ? { ...a, archived, isDefault: archived ? false : a.isDefault, updatedAt: now, version: a.version + 1 } : a
    );
    const updated = accounts.find((a) => a.id === accountId);
    const pendingOpsCount = updated ? enqueueOp(cur.userId, 'account', 'upsert', accountId, updated.version, updated) : cur.sync.pendingOpsCount;
    persistState(get, set, { accounts, sync: { ...cur.sync, pendingOpsCount } });
  },

  addFeeScheduleVersion: (accountId, schedule) => {
    const cur = get();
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
    const pendingOpsCount = enqueueOp(cur.userId, 'contract', 'upsert', id, record.version, record);
    persistState(get, set, { contracts, sync: { ...cur.sync, pendingOpsCount } });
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
        feeEstimated: preview.entryFee,
        feeActual: input.actualEntryFee,
        feeCurrency: input.feeSchedule.currency || input.contract.settlementCurrency,
        feeSource: input.actualEntryFee ? 'manual_override' : 'estimated',
        feeTaxEstimated: '0',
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
        feeEstimated: preview.exitFee,
        feeActual: input.actualExitFee,
        feeCurrency: input.feeSchedule.currency || input.contract.settlementCurrency,
        feeSource: input.actualExitFee ? 'manual_override' : 'estimated',
        feeTaxEstimated: preview.feeTax,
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

      const newCashEvents: CashEvent[] = [];
      if (cmpDec(preview.funding, '0') !== 0) {
        newCashEvents.push({
          id: makeId('gm_ce'),
          accountId: account.id,
          userId: cur.userId,
          positionId,
          type: cmpDec(preview.funding, '0') > 0 ? 'funding_received' : 'funding_paid',
          amount: preview.funding,
          currency: position.currency,
          occurredAtUtc: input.closedAtUtc,
          sourceTimezone: input.sourceTimezone,
          isActual: true,
          reason: 'Recorded with round-trip trade',
          createdAt: now,
          version: 1,
        });
      }
      if (cmpDec(preview.swap, '0') !== 0) {
        newCashEvents.push({
          id: makeId('gm_ce'),
          accountId: account.id,
          userId: cur.userId,
          positionId,
          type: cmpDec(preview.swap, '0') > 0 ? 'swap_received' : 'swap_paid',
          amount: preview.swap,
          currency: position.currency,
          occurredAtUtc: input.closedAtUtc,
          sourceTimezone: input.sourceTimezone,
          isActual: true,
          reason: 'Recorded with forex round-trip trade',
          createdAt: now,
          version: 1,
        });
      }

      const pendingOpsCount = enqueueOp(cur.userId, 'position', 'upsert', positionId, 1, position);
      persistState(get, set, {
        positions: [position, ...cur.positions],
        fills: [...cur.fills, entryFill, exitFill],
        cashEvents: [...cur.cashEvents, ...newCashEvents],
        sync: { ...cur.sync, status: 'local_only', pendingOpsCount },
      });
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
      strategy: params.strategy,
      tags: params.tags || [],
      notes: params.notes,
      screenshotRefs: [],
      editHistory: [],
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    const pendingOpsCount = enqueueOp(cur.userId, 'position', 'upsert', positionId, 1, position);
    persistState(get, set, {
      positions: [position, ...cur.positions],
      fills: [...cur.fills, fill],
      sync: { ...cur.sync, pendingOpsCount },
    });
    return { ok: true, positionId };
  },

  addFillToPosition: (params) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    const pos = cur.positions.find((p) => p.id === params.positionId && p.userId === cur.userId);
    if (!pos) return { ok: false, error: 'Position not found.' };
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

    const applied = applyFillToPosition(pos, fill);
    if (applied.error) return { ok: false, error: applied.error };

    const updatedPos: PositionRecord = {
      ...pos,
      ...applied.position,
      closedAtUtc: applied.position.status !== 'open' ? params.executedAtUtc : pos.closedAtUtc,
      updatedAt: now,
      version: pos.version + 1,
    };
    const pendingOpsCount = enqueueOp(cur.userId, 'position', 'upsert', pos.id, updatedPos.version, updatedPos);
    persistState(get, set, {
      positions: cur.positions.map((p) => (p.id === pos.id ? updatedPos : p)),
      fills: [...cur.fills, fill],
      sync: { ...cur.sync, pendingOpsCount },
    });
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
    const positions = cur.positions.map((p) =>
      p.id === positionId && p.userId === cur.userId
        ? { ...p, markPrice: markPrice.trim(), markPriceAsOfUtc: asOfUtc || now, updatedAt: now, version: p.version + 1 }
        : p
    );
    persistState(get, set, { positions });
  },

  deletePosition: (positionId) => {
    const cur = get();
    if (!cur.userId) return;
    const positions = cur.positions.filter((p) => p.id !== positionId);
    const fills = cur.fills.filter((f) => f.positionId !== positionId);
    const cashEvents = cur.cashEvents.filter((c) => c.positionId !== positionId);
    const pendingOpsCount = enqueueOp(cur.userId, 'position', 'delete', positionId, 1);
    persistState(get, set, { positions, fills, cashEvents, sync: { ...cur.sync, pendingOpsCount } });
  },

  addCashEvent: (event) => {
    const cur = get();
    if (!cur.userId) return { ok: false, error: 'Sign in required.' };
    const record: CashEvent = {
      ...event,
      id: makeId('gm_ce'),
      userId: cur.userId,
      createdAt: new Date().toISOString(),
      version: 1,
    };
    const pendingOpsCount = enqueueOp(cur.userId, 'cash_event', 'upsert', record.id, 1, record);
    persistState(get, set, { cashEvents: [record, ...cur.cashEvents], sync: { ...cur.sync, pendingOpsCount } });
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
    const record: FxRateEntry = { ...rate, id: makeId('gm_fx') };
    persistState(get, set, { fxRates: [record, ...cur.fxRates] });
  },

  recordImportBatch: (batch, fills, cashEvents) => {
    const cur = get();
    if (!cur.userId) return;
    const id = makeId('gm_imp');
    const rec: ImportBatch = { ...batch, id, userId: cur.userId, importedAtUtc: new Date().toISOString() };
    persistState(get, set, {
      importBatches: [rec, ...cur.importBatches],
      fills: [...cur.fills, ...fills.map((f) => ({ ...f, importBatchId: id }))],
      cashEvents: [...cur.cashEvents, ...cashEvents.map((c) => ({ ...c, importBatchId: id }))],
    });
  },

  undoImportBatch: (batchId) => {
    const cur = get();
    if (!cur.userId) return;
    persistState(get, set, {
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
      persistState(get, set, {
        ...incoming,
        userId: cur.userId,
        sync: { ...incoming.sync, status: 'local_only' },
      });
    } else {
      const mergeById = <T extends { id: string }>(existing: T[], next: T[]) => {
        const map = new Map<string, T>();
        for (const item of existing) map.set(item.id, item);
        for (const item of next) map.set(item.id, item);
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
    return { ok: true };
  },

  setDisplayTimezone: (tz) => {
    const cur = get();
    persistState(get, set, { preferences: { ...cur.preferences, displayTimezone: tz } });
  },

  syncNow: async () => {
    const cur = get();
    if (!cur.userId) return;
    set({ sync: { ...cur.sync, status: 'pending', lastError: undefined } });
    const pushRes = await flushGmSyncQueue(cur.userId);
    const remote = await pullGmCloudSnapshot(cur.userId);
    const afterPush = get();
    const mergeById = <T extends { id: string }>(local: T[], cloud: T[]) => {
      const map = new Map<string, T>();
      for (const item of cloud) map.set(item.id, item);
      for (const item of local) map.set(item.id, item);
      return [...map.values()];
    };
    const mergedPatch: Partial<GlobalMarketsStateData> = remote
      ? {
          accounts: mergeById(afterPush.accounts, remote.accounts || []),
          positions: mergeById(afterPush.positions, remote.positions || []),
          cashEvents: mergeById(afterPush.cashEvents, remote.cashEvents || []),
        }
      : {};
    persistState(get, set, {
      ...mergedPatch,
      sync: {
        status: pushRes.status,
        pendingOpsCount: pushRes.pendingCount,
        lastSyncedAt: pushRes.status === 'synced' ? new Date().toISOString() : afterPush.sync.lastSyncedAt,
        lastError: pushRes.error,
      },
    });
  },
}));
