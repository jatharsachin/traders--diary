import { expect, it, vi } from 'vitest';
import { useTradeStore } from './useTradeStore';
import { fetchTradesFromCloud } from '../utils/supabaseClient';

vi.mock('../utils/supabaseClient', () => ({
  fetchTradesFromCloud: vi.fn(async () => []),
  fetchMetaBatchFromCloud: vi.fn(async () => ({})),
  syncMetaToCloud: vi.fn(),
}));

it('discards stale responses and starts a separate pull for the new account', async () => {
  const store = useTradeStore;
  store.setState({ sessionUser: { id: 'first' } });
  const first = store.getState().pullTradesFromCloud();
  store.setState({ sessionUser: { id: 'second' } });
  vi.mocked(fetchTradesFromCloud).mockResolvedValueOnce(null);
  const second = store.getState().pullTradesFromCloud();
  expect(await Promise.all([first, second])).toEqual([false, false]);
  expect(fetchTradesFromCloud).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem('traders_diary_trades_first')).toBeNull();
});
