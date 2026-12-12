import { createClient } from '@supabase/supabase-js';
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

let supabaseClientInstance: any = null;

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

export function prepareTradeForCloud(trade: any, userId: string) {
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

  let cleanNotes = trade.notes || '';
  if (cleanNotes.includes('---METADATA---')) {
    cleanNotes = cleanNotes.split('---METADATA---')[0].trim();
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

export function parseTradeFromCloud(dbRow: any): Trade {
  let notes = dbRow.notes || '';
  let metadata: any = {};

  if (notes.includes('---METADATA---')) {
    const parts = notes.split('---METADATA---');
    notes = parts[0].trim();
    try {
      metadata = JSON.parse(parts[1].trim());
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
    id: dbRow.id,
    date: dbRow.date,
    entryTime: dbRow.entrytime || '',
    exitTime: dbRow.exittime || '',
    exitDate: metadata.exitDate || dbRow.exitdate || undefined,
    segment: dbRow.segment,
    product: dbRow.product,
    action: dbRow.action,
    symbol: dbRow.symbol,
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

let syncSnapshot: CloudSyncSnapshot = { state: 'synced', lastSyncAt: null };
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

function getLocalTradesCountForUser(userId?: string): number {
  try {
    const keys = userId
      ? [`traders_diary_trades_${userId}`, 'traders_diary_trades']
      : ['traders_diary_trades'];
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.length;
      }
    }
  } catch {
    // ignore
  }
  return 0;
}

export async function syncTradeToCloud(action: 'insert' | 'update' | 'delete', trade: any) {
  if (!isCloudWriteAllowed()) {
    console.info(`[DEV WRITE GUARD] Skipped Supabase ${action} on trades`, trade?.id || '');
    return;
  }

  const client = getSupabaseClient();
  if (!client) return;

  const table = 'trades';
  emitSyncStatus('pending');
  try {
    const { data: { user } } = await client.auth.getUser();
    if (!user) {
      emitSyncStatus('synced');
      return;
    }

    if (action === 'insert') {
      const dbRow = prepareTradeForCloud(trade, user.id);
      const { error } = await client.from(table).insert([dbRow]);
      if (error) {
        console.error('Supabase Cloud Sync Insert Error:', error);
        emitSyncStatus('error');
        return;
      }
      emitSyncStatus('synced', true);
    } else if (action === 'update') {
      const dbRow = prepareTradeForCloud(trade, user.id);
      const { error } = await client.from(table).update(dbRow).eq('id', trade.id).eq('user_id', user.id);
      if (error) console.error('Supabase Cloud Sync Update Error:', error);
    } else if (action === 'delete') {
      const localCount = getLocalTradesCountForUser(user.id);
      if (localCount === 0) {
        console.warn('[CLOUD DELETE GUARD] Skipped delete because local trade storage is empty.');
        return;
      }
      const { count: cloudCount, error: countErr } = await client
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id);
      if (!countErr && typeof cloudCount === 'number' && cloudCount > 0 && localCount < cloudCount * 0.5) {
        console.warn(
          `[CLOUD DELETE GUARD] Skipped delete: local trades (${localCount}) < 50% of cloud trades (${cloudCount}).`
        );
        return;
      }
      const { error } = await client.from(table).delete().eq('id', trade.id).eq('user_id', user.id);
      if (error) console.error('Supabase Cloud Sync Delete Error:', error);
    }
  } catch (e) {
    console.error('Network error during Supabase sync:', e);
  }
}

export async function fetchTradesFromCloud(expectedUserId?: string): Promise<Trade[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: { user } } = await client.auth.getUser();
    if (expectedUserId && user?.id !== expectedUserId) return null;
    if (!user) return null;

    let allData: any[] = [];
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

export async function syncMetaToCloud(key: string, value: any, expectedUserId?: string) {
  if (!isCloudWriteAllowed()) {
    console.info(`[DEV WRITE GUARD] Skipped Supabase upsert on traders_diary_meta (${key})`);
    return;
  }

  const client = getSupabaseClient();
  if (!client) return;

  const table = 'traders_diary_meta';
  emitSyncStatus('pending');
  try {
    const { data: { user } } = await client.auth.getUser();
    if (expectedUserId && user?.id !== expectedUserId) return null;
    if (!user) {
      emitSyncStatus('synced');
      return;
    }

    const { error } = await client.from(table).upsert({ user_id: user.id, key, value });
    if (error) {
      console.error(`Supabase Sync Meta Error (${key}):`, error);
      emitSyncStatus('error');
    } else {
      emitSyncStatus('synced', true);
    }
  } catch (e) {
    console.error(`Network error during Supabase sync of ${key}:`, e);
    emitSyncStatus('error');
  }
}

export async function fetchMetaBatchFromCloud(expectedUserId?: string): Promise<Record<string, any> | null> {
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

    const batch: Record<string, any> = {};
    if (data) {
      data.forEach((row: any) => {
        batch[row.key] = row.value;
      });
    }
    return batch;
  } catch (e) {
    console.error('Network error during Supabase meta batch fetch:', e);
    return null;
  }
}


export async function fetchMetaFromCloud(key: string): Promise<any | null> {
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
  } catch (e: any) {
    console.error('Network error during support query submission:', e);
    return { error: e };
  }
}

