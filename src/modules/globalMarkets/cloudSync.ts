/**
 * Cloud sync adapter strictly for Global Markets (`gm_*` tables ONLY).
 * NEVER reads, writes, or deletes legacy `trades` or `traders_diary_meta`.
 * Honors `isCloudWriteAllowed()` so local dev never mutates production accidentally.
 */

import { getSupabaseClient, isCloudWriteAllowed } from '../../utils/supabaseClient';
import { readGmQueue, writeGmQueue } from './storage';
import type { GlobalAccount, GlobalMarketsStateData, PendingSyncOp, PositionRecord, CashEvent, ContractSpec } from './types';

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

  const remaining: PendingSyncOp[] = [];
  let lastError: string | undefined;

  for (const op of queue) {
    try {
      if (op.action === 'delete') {
        const table =
          op.entity === 'account'
            ? 'gm_accounts'
            : op.entity === 'contract'
            ? 'gm_contracts'
            : op.entity === 'position'
            ? 'gm_positions'
            : op.entity === 'cash_event'
            ? 'gm_cash_events'
            : null;
        if (!table) continue;
        const { error } = await client.from(table).delete().eq('id', op.entityId).eq('user_id', userId);
        if (error) throw error;
        continue;
      }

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
      }
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'Sync failed';
      remaining.push({ ...op, retries: op.retries + 1, lastError });
    }
  }

  writeGmQueue(userId, remaining);
  if (remaining.length > 0) {
    return { status: 'failed', pendingCount: remaining.length, error: lastError };
  }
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

    const [accRes, posRes, ceRes] = await Promise.all([
      client.from('gm_accounts').select('*').eq('user_id', userId),
      client.from('gm_positions').select('payload').eq('user_id', userId),
      client.from('gm_cash_events').select('payload').eq('user_id', userId),
    ]);
    if (accRes.error || posRes.error || ceRes.error) return null;

    const accounts: GlobalAccount[] = (accRes.data || []).map((r: any) => ({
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
    const positions: PositionRecord[] = (posRes.data || []).map((r: any) => r.payload as PositionRecord).filter(Boolean);
    const cashEvents: CashEvent[] = (ceRes.data || []).map((r: any) => r.payload as CashEvent).filter(Boolean);

    return { accounts, positions, cashEvents };
  } catch {
    return null;
  }
}
