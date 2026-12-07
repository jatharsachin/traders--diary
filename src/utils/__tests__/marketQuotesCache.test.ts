import { describe, it, expect } from 'vitest';
import {
  syncQuotesToCache,
  getQuoteStatus,
  isSuspiciousQuoteDeviation,
  MARKET_QUOTES_CACHE_KEY,
} from '../marketQuotesCache';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
    key(i: number) { return Array.from(map.keys())[i] ?? null; },
    removeItem(k: string) { map.delete(k); },
    setItem(k: string, v: string) { map.set(k, v); },
  };
}

describe('Phase 8: marketQuotesCache', () => {
  it('batches multiple symbols, uses 60s cache, and never touches user data keys', async () => {
    const storage = createMemoryStorage();
    storage.setItem('traders_diary_investments', JSON.stringify([{ id: 'inv-1', buyPrice: 200, qty: 10 }]));

    let fetchCalls = 0;
    const fetcher = async (url: string) => {
      fetchCalls += 1;
      if (url.includes('v7%2Ffinance%2Fquote')) {
        return {
          ok: true,
          json: async () => ({
            quoteResponse: {
              result: [
                { symbol: 'NIFTYBEES.NS', regularMarketPrice: 265.5 },
                { symbol: 'GOLDBEES.NS', regularMarketPrice: 62.1 },
              ],
            },
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    };

    const res1 = await syncQuotesToCache(['NIFTYBEES', 'GOLDBEES'], { fetcher, storage, now: 1000 });
    expect(res1.updatedCount).toBe(2);
    expect(res1.failedSymbols).toEqual([]);
    expect(fetchCalls).toBe(1);
    expect(storage.getItem(MARKET_QUOTES_CACHE_KEY)).toContain('NIFTYBEES');

    // Within 60s -> served from cache with 0 network calls
    const res2 = await syncQuotesToCache(['NIFTYBEES', 'GOLDBEES'], { fetcher, storage, now: 30_000 });
    expect(res2.updatedCount).toBe(0);
    expect(fetchCalls).toBe(1);

    // Original user investment record is untouched
    expect(storage.getItem('traders_diary_investments')).toBe(
      JSON.stringify([{ id: 'inv-1', buyPrice: 200, qty: 10 }])
    );
  });

  it('falls back per-symbol and isolates failures without failing other symbols', async () => {
    const storage = createMemoryStorage();
    const fetcher = async (url: string) => {
      if (url.includes('SGBJAN29.NS')) {
        return {
          ok: true,
          json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: 7200 } }] } }),
        };
      }
      return { ok: false, json: async () => ({}) };
    };

    const res = await syncQuotesToCache(['SGBJAN29', 'UNKNOWNBOND'], { fetcher, storage, now: 1000 });
    expect(res.updatedCount).toBe(1);
    expect(res.failedSymbols).toEqual(['UNKNOWNBOND']);
    expect(getQuoteStatus(res.cache['SGBJAN29'], 2000)).toBe('fresh');
    expect(getQuoteStatus(res.cache['SGBJAN29'], 120_000)).toBe('stale');
    expect(getQuoteStatus(res.cache['UNKNOWNBOND'], 2000)).toBe('failed');
  });

  it('flags >40% deviation as suspicious quote', () => {
    expect(isSuspiciousQuoteDeviation(150, 100)).toBe(true);
    expect(isSuspiciousQuoteDeviation(120, 100)).toBe(false);
  });
});
