import { expect, it, vi } from 'vitest';
import { useTradeStore } from './useTradeStore';
import { fetchTradesFromCloud, syncMetaToCloud } from '../utils/supabaseClient';

vi.mock('../utils/supabaseClient', () => ({
  beginCloudPull: () => vi.fn(),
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

it('hydrates expired accounts without overwriting storage or uploading local metadata', async () => {
  const store = useTradeStore;
  store.setState({sessionUser:{id:'readonly'}, access:{plan:'free',status:'expired'}});
  localStorage.setItem('traders_diary_trades_readonly', '[{"id":"local"}]');
  localStorage.setItem('traders_diary_setups_readonly', '[{"name":"local"}]');
  expect(await store.getState().pullTradesFromCloud()).toBe(true);
  expect(localStorage.getItem('traders_diary_trades_readonly')).toBe('[{"id":"local"}]');
  expect(localStorage.getItem('traders_diary_bank_accounts_readonly')).toBeNull();
  expect(localStorage.getItem('traders_diary_cloud_synced_readonly')).toBeNull();
  expect(syncMetaToCloud).not.toHaveBeenCalled();
});
