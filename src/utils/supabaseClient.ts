import { resolveActiveStorageUserId } from './userScopedStorage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Trade } from '../types';

export function getSupabaseConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL || '';
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return url.trim() !== '' && 
         key.trim() !== '' && 
         !url.includes('your-supabase') && 
         !key.includes('your-supabase');
}

let supabaseClientInstance: SupabaseClient | null = null;

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseClientInstance) {
    const { url, key } = getSupabaseConfig();
    try {
      supabaseClientInstance = createClient(url, key);
    } catch (e) {
      console.error('Failed to initialize Supabase client:', e);
    }
  }
  return supabaseClientInstance;
}

export function clearSupabaseClientInstance() {
  supabaseClientInstance = null;
}

export function prepareTradeForCloud(trade: Trade, userId: string) {
  const metadata = {
    broker: trade.broker,
    brokerAccountId: trade.brokerAccountId,
    useManualCharges: trade.useManualCharges,
    manualBrokerage: trade.manualBrokerage,
    manualTaxes: trade.manualTaxes,
    exitDate: trade.exitDate,
    strikePrice: trade.strikePrice !== undefined && trade.strikePrice !== null ? Number(trade.strikePrice) : undefined,
    optionType: trade.optionType || undefined,
    setupType: trade.setupType || undefined,
    holdingType: trade.holdingType || undefined,
    mistakes: Array.isArray(trade.mistakes) ? trade.mistakes : undefined,
    partialExits: Array.isArray(trade.partialExits) ? trade.partialExits : undefined,
    chartUrl: trade.chartUrl || undefined,
    groupId: trade.groupId || undefined
  };

  const METADATA_MARKER = '---METADATA---';
  let cleanNotes = trade.notes || '';
  const markerIdx = cleanNotes.lastIndexOf(METADATA_MARKER);
  if (markerIdx !== -1) {
    const trailing = cleanNotes.slice(markerIdx + METADATA_MARKER.length).trim();
    try {
      const parsed = JSON.parse(trailing);
      if (parsed && typeof parsed === 'object') {
        cleanNotes = cleanNotes.slice(0, markerIdx).trim();
      }
    } catch {
      // Keep user notes intact when ---METADATA--- is part of note text
    }
  }

  const syncedNotes = (cleanNotes + '\n---METADATA---\n' + JSON.stringify(metadata)).trim();

  return {
    id: trade.id,
    user_id: userId,
    date: trade.date,
    entrytime: trade.entryTime,
    exittime: trade.exitTime,
    segment: trade.segment,
    product: trade.product,
    action: trade.action,
    symbol: trade.symbol,
    qty: trade.qty,
    entryprice: trade.entryPrice,
    exitprice: trade.exitPrice,
    slippagepoints: trade.slippagePoints,
    stoploss: trade.stopLoss,
    target: trade.target,
    strategy: trade.strategy,
    rulesfollowed: trade.rulesFollowed,
    emotion: trade.emotion,
    mistake: trade.mistake,
    notes: syncedNotes,
    isexpiryday: trade.isExpiryDay,
    durationminutes: trade.durationMinutes,
    grosspnl: trade.grossPnL,
    brokerage: trade.brokerage,
    taxes: trade.taxes,
    netpnl: trade.netPnL,
    roi: trade.roi,
    actualrr: trade.actualRR ?? 0,
    tags: trade.tags || []
  };
}

type CloudTrade = Partial<Omit<ReturnType<typeof prepareTradeForCloud>, 'segment' | 'product' | 'action'>> & {
  segment?: string;
  product?: string;
  action?: string;
  exitdate?: string;
  strikeprice?: number;
  strikePrice?: number;
  optiontype?: Trade['optionType'];
  optionType?: Trade['optionType'];
};

export function parseTradeFromCloud(dbRow: CloudTrade): Trade {
  let notes = dbRow.notes || '';
  let metadata: Partial<Trade> = {};

  const METADATA_MARKER = '---METADATA---';
  const markerIdx = notes.lastIndexOf(METADATA_MARKER);
  if (markerIdx !== -1) {
    const trailing = notes.slice(markerIdx + METADATA_MARKER.length).trim();
    try {
      const parsed = JSON.parse(trailing);
      if (parsed && typeof parsed === 'object') {
        metadata = parsed;
        notes = notes.slice(0, markerIdx).trim();
      }
    } catch (e) {
      console.warn("Failed to parse trade metadata from notes:", e);
    }
  }

  let strikeVal: number | undefined = undefined;
  if (metadata.strikePrice !== undefined && metadata.strikePrice !== null && !isNaN(Number(metadata.strikePrice))) {
    strikeVal = Number(metadata.strikePrice);
  } else if (dbRow.strikeprice !== undefined && dbRow.strikeprice !== null && !isNaN(Number(dbRow.strikeprice))) {
    strikeVal = Number(dbRow.strikeprice);
  } else if (dbRow.strikePrice !== undefined && dbRow.strikePrice !== null && !isNaN(Number(dbRow.strikePrice))) {
    strikeVal = Number(dbRow.strikePrice);
  }

  let optTypeVal: 'CE' | 'PE' | 'None' | undefined = metadata.optionType || dbRow.optiontype || dbRow.optionType || undefined;

  // Resilient fallback: parse strikePrice and optionType from symbol (e.g. "NIFTY 22500 PE", "BANKNIFTY 48000 CE")
  if ((!strikeVal || strikeVal === 0) && dbRow.symbol) {
    const symMatch = (dbRow.symbol || '').toUpperCase().match(/\b(\d{4,6})\s*(CE|PE)\b/);
    if (symMatch) {
      strikeVal = parseFloat(symMatch[1]);
      if (!optTypeVal || optTypeVal === 'None') {
        optTypeVal = symMatch[2] as 'CE' | 'PE';
      }
    }
  }

  return {
    id: dbRow.id!,
    date: dbRow.date!,
    entryTime: dbRow.entrytime || '',
    exitTime: dbRow.exittime || '',
    exitDate: metadata.exitDate || dbRow.exitdate || undefined,
    segment: dbRow.segment as Trade['segment'],
    product: dbRow.product as Trade['product'],
    action: dbRow.action as Trade['action'],
    symbol: dbRow.symbol!,
    qty: Number(dbRow.qty),
    entryPrice: Number(dbRow.entryprice),
    exitPrice: Number(dbRow.exitprice),
    slippagePoints: Number(dbRow.slippagepoints || 0),
    stopLoss: Number(dbRow.stoploss || 0),
    target: Number(dbRow.target || 0),
    strategy: dbRow.strategy || '',
    rulesFollowed: dbRow.rulesfollowed || [],
    emotion: dbRow.emotion || 'Calm',
    mistake: dbRow.mistake || 'None',
    mistakes: Array.isArray(metadata.mistakes) ? metadata.mistakes : undefined,
    partialExits: Array.isArray(metadata.partialExits) ? metadata.partialExits : undefined,
    chartUrl: metadata.chartUrl || undefined,
    notes: notes,
    strikePrice: strikeVal,
    optionType: optTypeVal,
    setupType: metadata.setupType || undefined,
    holdingType: metadata.holdingType || undefined,
    isExpiryDay: !!dbRow.isexpiryday,
    durationMinutes: Number(dbRow.durationminutes || 0),
    grossPnL: Number(dbRow.grosspnl || 0),
    brokerage: Number(dbRow.brokerage || 0),
    taxes: Number(dbRow.taxes || 0),
    netPnL: Number(dbRow.netpnl || 0),
    roi: Number(dbRow.roi || 0),
    actualRR: Number(dbRow.actualrr || 0),
    tags: dbRow.tags || [],
    broker: metadata.broker || 'Other',
    brokerAccountId: metadata.brokerAccountId || '',
    useManualCharges: !!metadata.useManualCharges,
    manualBrokerage: metadata.manualBrokerage !== undefined ? Number(metadata.manualBrokerage) : 0,
    manualTaxes: metadata.manualTaxes !== undefined ? Number(metadata.manualTaxes) : 0,
    groupId: metadata.groupId || undefined
  };
}

export type CloudSyncState = 'synced' | 'pending' | 'error';
export interface CloudSyncSnapshot {
  state: CloudSyncState;
  lastSyncAt: string | null;
}

let syncSnapshot: CloudSyncSnapshot = { state: 'pending', lastSyncAt: null };
const syncListeners = new Set<(snap: CloudSyncSnapshot) => void>();

function emitSyncStatus(state: CloudSyncState, updateTime = false) {
  syncSnapshot = {
    state,
    lastSyncAt: updateTime ? new Date().toISOString() : syncSnapshot.lastSyncAt,
  };
  syncListeners.forEach((cb) => cb(syncSnapshot));
}

export function subscribeSyncStatus(cb: (snap: CloudSyncSnapshot) => void): () => void {
  syncListeners.add(cb);
  cb(syncSnapshot);
  return () => {
    syncListeners.delete(cb);
  };
}

export function isCloudWriteAllowed(): boolean {
  if (import.meta.env.DEV && import.meta.env.VITE_ALLOW_CLOUD_WRITE !== 'true') {
    return false;
  }
  return true;
}

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
let activity = { userId: '', pending: 0, failed: false };

function beginSync(userId: string) {
  if (activity.userId !== userId) {
    activity = { userId, pending: 0, failed: false };
    syncSnapshot = { state: 'pending', lastSyncAt: null };
  }
  const group = activity;
  if (group.pending === 0) group.failed = false;
  group.pending++;
  emitSyncStatus('pending');
  return (success: boolean) => {
    if (group !== activity) return;
    if (!success) group.failed = true;
    group.pending--;
    emitSyncStatus(group.pending ? 'pending' : group.failed ? 'error' : 'synced', !group.pending && !group.failed);
  };
}

export function beginCloudPull(userId: string) {
  if (activity.userId === userId && activity.pending) return null;
  return beginSync(userId);
}

async function writeCloud(
  userId: string,
  work: (client: Client) => Promise<void>
) {
  if (!isCloudWriteAllowed()) {
    console.info('[DEV WRITE GUARD] Skipped cloud write');
    return;
  }
  const finish = beginSync(userId);
  let success = false;
  try {
    const client = getSupabaseClient();
    if (!client) throw new Error('Cloud unavailable');
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user || user.id !== userId) throw new Error('Session changed');
    await work(client);
    success = true;
    return true;
  } catch (error) {
    console.error('Cloud sync failed:', error);
    return false;
  } finally {
    finish(success);
  }
}

type TradeChange = ['insert' | 'update', Trade] | ['delete', Pick<Trade, 'id'>, string?];

export function syncTradeToCloud(...[action, trade, confirmedOwner]: TradeChange) {
  const userId = confirmedOwner || resolveActiveStorageUserId();
  return writeCloud(userId, async client => {
    if (action === 'delete') {
      if (!confirmedOwner || !trade.id) throw new Error('Missing explicit trade deletion');
      const { error, count } = await client.from('trades').delete({ count: 'exact' })
        .eq('user_id', userId).eq('id', trade.id);
      if (error || count !== 1) throw error || new Error('Delete was not confirmed');
      return;
    }
    const row = prepareTradeForCloud(trade, userId);
    const table = client.from('trades');
    const { error, count } = await (action === 'insert'
      ? table.insert([row], { count: 'exact' })
      : table.update(row, { count: 'exact' }).eq('id', trade.id).eq('user_id', userId));
    if (error || count !== 1) throw error || new Error('Trade write was not confirmed');
  });
}

export async function syncTradeBatch(
  userId: string, trades: Trade[], mode: 'append' | 'overwrite' | 'push',
  metadata: Record<string, unknown> = {}
) {
  const ok = await writeCloud(userId, async client => {
    const rows = trades.map(trade => prepareTradeForCloud(trade, userId));
    if (mode === 'push') {
      const entries = Object.entries(metadata).map(([key, value]) => ({ user_id: userId, key, value }));
      if (entries.length) {
        const { count, error } = await client.from('traders_diary_meta').upsert(entries, { count: 'exact' });
        if (error || count !== entries.length) throw error || new Error('Incomplete metadata sync');
      }
    }
    if (mode === 'overwrite') {
      const { data, error } = await client.rpc('restore_diary_trades', {
        owner_id: userId, rows_json: rows, metadata_json: metadata
      });
      if (error || data !== rows.length) throw error || new Error('Restore was not confirmed');
    } else if (rows.length) {
      const table = client.from('trades');
      const { count, error } = await (mode === 'append'
        ? table.insert(rows, { count: 'exact' })
        : table.upsert(rows, { count: 'exact' }));
      if (error || count !== rows.length) throw error || new Error('Incomplete batch');
    }
  });
  if (!ok) throw new Error('Cloud save was not confirmed. Check sync before retrying.');
}

export async function fetchTradesFromCloud(expectedUserId?: string): Promise<Trade[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: { user } } = await client.auth.getUser();
    if (expectedUserId && user?.id !== expectedUserId) return null;
    if (!user) return null;

    let allData: CloudTrade[] = [];
    let hasMore = true;
    let page = 0;
    const pageSize = 1000;

    while (hasMore) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const { data, error } = await client
        .from('trades')
        .select('*')
        .eq('user_id', user.id)
        .order('id')
        .range(from, to);

      if (error) {
        console.error('Supabase Cloud Fetch Error:', error);
        return null;
      }

      if (!data || data.length === 0) {
        hasMore = false;
      } else {
        allData = allData.concat(data);
        if (data.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      }
    }

    return allData.map(parseTradeFromCloud);
  } catch (e) {
    console.error('Network error during Supabase fetch:', e);
    return null;
  }
}

export function syncMetaToCloud(key: string, value: unknown, userId = resolveActiveStorageUserId()) {
  return writeCloud(userId, async client => {
    const { error, count } = await client.from('traders_diary_meta')
      .upsert({ user_id: userId, key, value }, { count: 'exact' });
    if (error || count !== 1) throw error || new Error('Metadata write was not confirmed');
  });
}

export async function fetchMetaBatchFromCloud(expectedUserId?: string): Promise<Record<string, unknown> | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: { user } } = await client.auth.getUser();
    if (expectedUserId && user?.id !== expectedUserId) return null;
    if (!user) return null;

    const { data, error } = await client
      .from('traders_diary_meta')
      .select('key, value')
      .eq('user_id', user.id);
      
    if (error) {
      console.error('Supabase Fetch Meta Batch Error:', error);
      return null;
    }

    const batch: Record<string, unknown> = {};
    if (data) {
      data.forEach((row) => {
        batch[row.key] = row.value;
      });
    }
    return batch;
  } catch (e) {
    console.error('Network error during Supabase meta batch fetch:', e);
    return null;
  }
}


export async function fetchMetaFromCloud(key: string): Promise<unknown> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return null;

    const { data, error } = await client
      .from('traders_diary_meta')
      .select('value')
      .eq('user_id', user.id)
      .eq('key', key)
      .maybeSingle();
      
    if (error) {
      console.error(`Supabase Fetch Meta Error (${key}):`, error);
      return null;
    }
    return data?.value || null;
  } catch (e) {
    console.error(`Network error during Supabase fetch of ${key}:`, e);
    return null;
  }
}

export async function submitContactQuery(category: string, message: string) {
  if (!isCloudWriteAllowed()) {
    console.info('[DEV WRITE GUARD] Skipped Supabase insert on contact_submissions');
    return { error: null };
  }

  const client = getSupabaseClient();
  if (!client) return { error: new Error('Supabase client not configured') };

  try {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return { error: new Error('User session not found') };

    const { error } = await client.from('contact_submissions').insert([
      {
        user_id: user.id,
        email: user.email || '',
        category,
        message
      }
    ]);

    if (error) {
      console.error('Supabase support submission error:', error);
      return { error };
    }
    return { error: null };
  } catch (e) {
    console.error('Network error during support query submission:', e);
    return { error: e };
  }
}

