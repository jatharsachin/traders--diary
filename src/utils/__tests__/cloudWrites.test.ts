import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setStorageUser } from '../userScopedStorage';
import { clearSupabaseClientInstance, parseTradeFromCloud, subscribeSyncStatus, syncTradeBatch, syncTradeToCloud } from '../supabaseClient';

const db = vi.hoisted(() => ({
  auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'owner' } } })) },
  from: vi.fn().mockReturnThis(), delete: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(), insert: vi.fn(), rpc: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => db }));

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'fixture');
  vi.stubEnv('VITE_ALLOW_CLOUD_WRITE', 'true');
  setStorageUser('owner');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  setStorageUser(null);
  clearSupabaseClientInstance();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('requires a confirmed owner and targets just the last trade even with empty local storage', async () => {
  expect(await syncTradeToCloud('delete', { id: 'last' })).toBe(false);
  expect(await syncTradeToCloud('delete', { id: 'last' }, 'other')).toBe(false);
  expect(db.delete).not.toHaveBeenCalled();
  db.eq.mockReturnValueOnce(db).mockReturnValueOnce({ count: 1 });
  expect(await syncTradeToCloud('delete', { id: 'last' }, 'owner')).toBe(true);
  expect(db.eq.mock.calls).toEqual([['user_id', 'owner'], ['id', 'last']]);
});

it('reports zero affected rows and never reports success for a failed concurrent group', async () => {
  const states: string[] = [];
  const unsubscribe = subscribeSyncStatus(s => states.push(s.state));
  db.eq.mockReturnValueOnce(db).mockReturnValueOnce({ count: 0 });
  db.insert.mockResolvedValueOnce({ count: 1 });
  const trade = parseTradeFromCloud({ id: 't' });
  await Promise.all([syncTradeToCloud('update', trade), syncTradeToCloud('insert', trade)]);
  unsubscribe();
  expect(states.at(-1)).toBe('error');
  expect(states.slice(1, -1)).not.toContain('synced');
});

it('batches append and fails closed when the atomic restore is unavailable', async () => {
  const trades = ['a','b'].map(id => parseTradeFromCloud({ id }));
  db.insert.mockResolvedValueOnce({ count: 2 });
  await syncTradeBatch('owner', trades, 'append');
  expect(db.insert).toHaveBeenCalledOnce();
  expect(db.insert.mock.calls[0][0]).toHaveLength(2);
  db.rpc.mockResolvedValueOnce({ error: new Error('missing migration') });
  await expect(syncTradeBatch('owner', trades, 'overwrite')).rejects.toThrow();
  expect(db.delete).not.toHaveBeenCalled();
  expect(db.insert).toHaveBeenCalledOnce();
});
