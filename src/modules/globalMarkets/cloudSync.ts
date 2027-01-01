/**
 * Cloud sync adapter strictly for Global Markets (`gm_*` tables ONLY).
 * NEVER reads, writes, or deletes legacy `trades` or `traders_diary_meta`.
 * Honors `isCloudWriteAllowed()` so local dev never mutates production accidentally.
 */

import { getSupabaseClient, isCloudWriteAllowed } from '../../utils/supabaseClient';
import { readGmQueue, writeGmQueue } from './storage';
import type { FillRecord, ImportBatch, GlobalAccount, GlobalMarketsStateData, PendingSyncOp, PositionRecord, CashEvent, ContractSpec, FxRateEntry } from './types';

function mapAccountRow(a: GlobalAccount) {
  return {
    id: a.id,
    user_id: a.userId,
    venue_id: a.venueId,
    venue_name: a.venueName,
    nickname: a.nickname,
    market_type: a.marketType,
    account_currency: a.accountCurrency,
    timezone: a.timezone,
    is_default: a.isDefault,
    archived: a.archived,
    logo_data_url: a.logoDataUrl ?? null,
    active_fee_schedule_id: a.activeFeeScheduleId,
    fee_history: a.feeHistory,
    legal_note: a.legalNote ?? null,
    version: a.version,
    created_at: a.createdAt,
    updated_at: a.updatedAt,
  };
}

function mapPositionRow(p: PositionRecord) {
  return {
    id: p.id,
    user_id: p.userId,
    account_id: p.accountId,
    contract_id: p.contractId,
    market_type: p.marketType,
    direction: p.direction,
    status: p.status,
    opened_at_utc: p.openedAtUtc,
    closed_at_utc: p.closedAtUtc ?? null,
    currency: p.currency,
    payload: p,
    version: p.version,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function mapCashEventRow(e: CashEvent) {
  return {
    id: e.id,
    user_id: e.userId,
    account_id: e.accountId,
    position_id: e.positionId ?? null,
    type: e.type,
    amount: e.amount,
    currency: e.currency,
    occurred_at_utc: e.occurredAtUtc,
    execution_id: e.executionId ?? null,
    payload: e,
    version: e.version,
    created_at: e.createdAt,
  };
}

function mapContractRow(c: ContractSpec, userId: string) {
  return {
    id: c.id,
    user_id: userId,
    venue_id: c.venueId,
    market_type: c.marketType,
    underlying: c.underlying,
    venue_symbol: c.venueSymbol,
    contract_type: c.contractType,
    base_unit: c.baseUnit,
    price_currency: c.priceCurrency,
    settlement_currency: c.settlementCurrency,
    margin_currency: c.marginCurrency,
    quantity_mode: c.quantityMode,
    units_per_contract: c.unitsPerContract,
    tick_size: c.tickSize ?? null,
    qty_step: c.qtyStep ?? null,
    min_qty: c.minQty ?? null,
    price_precision: c.pricePrecision,
    qty_precision: c.qtyPrecision,
    pip_size: c.pipSize ?? null,
    conversion_convention: c.conversionConvention,
    settlement_method: c.settlementMethod,
    source: c.source,
    effective_from: c.effectiveFrom,
    verified: c.verified,
    missing_fields: c.missingFields,
    notes: c.notes ?? null,
    version: c.version,
  };
}

export async function flushGmSyncQueue(userId: string): Promise<{
  status: 'synced' | 'local_only' | 'failed';
  pendingCount: number;
  error?: string;
}> {
  const queue = readGmQueue(userId);
  if (!isCloudWriteAllowed()) {
    return { status: 'local_only', pendingCount: queue.length };
  }
  const client = getSupabaseClient();
  if (!client) {
    return { status: 'local_only', pendingCount: queue.length };
  }
  const { data: authData } = await client.auth.getUser();
  if (!authData?.user || authData.user.id !== userId) {
    return { status: 'local_only', pendingCount: queue.length };
  }

  const done = new Set<string>();
  let failed: PendingSyncOp | undefined;
  const tables = { account: 'gm_accounts', position: 'gm_positions', cash_event: 'gm_cash_events',
    contract: 'gm_contracts', fill: 'gm_fills', import_batch: 'gm_import_batches', fx_rate: 'gm_fx_rates' };
  for (const op of queue) {
    try {
      const table = tables[op.entity];
      if (!table || !op.entityId) throw new Error('Invalid sync operation.');
      if (op.action === 'delete') {
        const { error } = await client.from(table).delete().eq('id', op.entityId).eq('user_id', userId);
        if (error) throw error;
        done.add(op.id);
        continue;
      }
      const payload = op.payload as { id: string; userId?: string };
      if (!payload || payload.id !== op.entityId || (payload.userId && payload.userId !== userId))
        throw new Error('Invalid sync owner or record.');
      if (op.entity === 'account' && op.payload) {
        const { error } = await client.from('gm_accounts').upsert(mapAccountRow(op.payload as GlobalAccount));
        if (error) throw error;
      } else if (op.entity === 'contract' && op.payload) {
        const { error } = await client.from('gm_contracts').upsert(mapContractRow(op.payload as ContractSpec, userId));
        if (error) throw error;
      } else if (op.entity === 'position' && op.payload) {
        const { error } = await client.from('gm_positions').upsert(mapPositionRow(op.payload as PositionRecord));
        if (error) throw error;
      } else if (op.entity === 'cash_event' && op.payload) {
        const { error } = await client.from('gm_cash_events').upsert(mapCashEventRow(op.payload as CashEvent));
        if (error) throw error;
      } else if (op.entity === 'fill') {
        const f = op.payload as FillRecord;
        const { error } = await client.from('gm_fills').upsert({
          id: f.id, user_id: userId, account_id: f.accountId, position_id: f.positionId,
          execution_id: f.executionId || null, executed_at_utc: f.executedAtUtc,
          payload: f, version: f.version, created_at: f.createdAt, updated_at: f.updatedAt,
        });
        if (error) throw error;
      } else if (op.entity === 'import_batch') {
        const b = op.payload as ImportBatch;
        const { error } = await client.from('gm_import_batches').upsert({
          id: b.id, user_id: userId, account_id: b.accountId, file_name: b.fileName, imported_at_utc: b.importedAtUtc,
          fill_count: b.fillCount, cash_event_count: b.cashEventCount, skipped_duplicates: b.skippedDuplicates,
        });
        if (error) throw error;
      } else if (op.entity === 'fx_rate' && op.payload) {
        const r = op.payload as FxRateEntry;
        const { error } = await client.from('gm_fx_rates').upsert({
          id: r.id,
          user_id: userId,
          from_currency: r.fromCurrency,
          to_currency: r.toCurrency,
          rate: r.rate,
          as_of_utc: r.asOfUtc,
          source: r.source,
          kind: r.kind,
        });
        if (error) throw error;
      }
      done.add(op.id);
    } catch (e) {
      failed = { ...op, retries: op.retries + 1, lastError: e instanceof Error ? e.message : 'Sync failed' };
      // Respect parent dependencies and never replay an older update after a newer one.
      break;
    }
  }

  const remaining = readGmQueue(userId).filter(op => !done.has(op.id)).map(op => failed && op.id === failed.id ? failed : op);
  if (queue.length && !writeGmQueue(userId, remaining)) throw new Error('Could not persist sync progress.');
  if (failed) return { status: 'failed', pendingCount: remaining.length, error: failed.lastError };
  if (remaining.length) return { status: 'local_only', pendingCount: remaining.length };
  return { status: 'synced', pendingCount: 0 };
}

/**
 * Pulls owner-scoped `gm_*` rows from Supabase and merges by ID (never wipes local on failure!).
 */
export async function pullGmCloudSnapshot(userId: string): Promise<Partial<GlobalMarketsStateData> | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data: authData } = await client.auth.getUser();
    if (!authData?.user || authData.user.id !== userId) return null;

    const read = async (table: string) => {
      const rows = [];
      for (let offset = 0; ; ) {
        const { data, error } = await client.from(table).select('*').eq('user_id', userId)
          .order('id').range(offset, offset + 499);
        if (error || !data) throw error ?? new Error('Missing cloud response.');
        rows.push(...data);
        if (data.length < 500) return rows;
        offset += data.length;
      }
    };
    const [accountsRaw, positionsRaw, cashRaw, fxRaw, fillsRaw, contractsRaw, batchesRaw] = await Promise.all(
      ['gm_accounts','gm_positions','gm_cash_events','gm_fx_rates','gm_fills','gm_contracts','gm_import_batches'].map(read)
    );
    const accounts: GlobalAccount[] = accountsRaw.map(r => ({
      id: r.id,
      userId: r.user_id,
      venueId: r.venue_id,
      venueName: r.venue_name,
      nickname: r.nickname,
      marketType: r.market_type,
      accountCurrency: r.account_currency,
      timezone: r.timezone,
      isDefault: r.is_default,
      archived: r.archived,
      logoDataUrl: r.logo_data_url ?? undefined,
      activeFeeScheduleId: r.active_fee_schedule_id,
      feeHistory: r.fee_history ?? [],
      legalNote: r.legal_note ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      version: r.version,
    }));
    const unpack = <T extends PositionRecord | CashEvent | FillRecord>(rows: typeof positionsRaw): T[] =>
      rows.map(row => {
        const p = row.payload as T;
        if (p?.userId !== userId || p.id !== row.id || p.accountId !== row.account_id)
          throw new Error('Cloud record mismatch.');
        return p;
      });
    const positions = unpack<PositionRecord>(positionsRaw);
    const cashEvents = unpack<CashEvent>(cashRaw);
    const fills = unpack<FillRecord>(fillsRaw);
    const contracts = contractsRaw.map(r => ({
      id: r.id, version: r.version, venueId: r.venue_id, marketType: r.market_type,
      underlying: r.underlying, venueSymbol: r.venue_symbol, contractType: r.contract_type,
      baseUnit: r.base_unit, priceCurrency: r.price_currency, settlementCurrency: r.settlement_currency,
      marginCurrency: r.margin_currency, quantityMode: r.quantity_mode, unitsPerContract: r.units_per_contract,
      tickSize: r.tick_size, qtyStep: r.qty_step, minQty: r.min_qty, pricePrecision: r.price_precision,
      qtyPrecision: r.qty_precision, pipSize: r.pip_size, conversionConvention: r.conversion_convention,
      settlementMethod: r.settlement_method, source: r.source, effectiveFrom: r.effective_from,
      verified: r.verified, missingFields: r.missing_fields, notes: r.notes,
    }));
    const importBatches = batchesRaw.map(r => ({
      id: r.id, userId, accountId: r.account_id, fileName: r.file_name, importedAtUtc: r.imported_at_utc,
      fillCount: r.fill_count, cashEventCount: r.cash_event_count, skippedDuplicates: r.skipped_duplicates,
    }));
    const fxRates: FxRateEntry[] = fxRaw.map(r => ({
          id: r.id,
          fromCurrency: r.from_currency,
          toCurrency: r.to_currency,
          rate: r.rate,
          asOfUtc: r.as_of_utc,
          source: r.source,
          kind: r.kind,
        }));

    return { accounts, positions, cashEvents, fxRates, fills, contracts, importBatches };
  } catch {
    return null;
  }
}
