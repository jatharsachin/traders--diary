import { getYahooCandidateTickers } from './yahooSymbolMap';

export const MARKET_QUOTES_CACHE_KEY = 'tdp_market_quotes_cache';
export const QUOTE_CACHE_TTL_MS = 60_000; // 60 seconds

export type QuoteStatus = 'fresh' | 'stale' | 'manual' | 'failed';

export interface CachedQuoteEntry {
  symbol: string;
  price: number | null;
  source: 'yahoo' | 'manual';
  status: QuoteStatus;
  fetchedAt: number;
  ticker?: string;
}

export type QuoteCacheMap = Record<string, CachedQuoteEntry>;

export function loadQuoteCache(storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): QuoteCacheMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(MARKET_QUOTES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveQuoteCache(cache: QuoteCacheMap, storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): void {
  if (!storage) return;
  try {
    storage.setItem(MARKET_QUOTES_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

export function getQuoteStatus(entry: CachedQuoteEntry | undefined, now = Date.now()): QuoteStatus {
  if (!entry) return 'manual';
  if (entry.status === 'failed' || entry.price === null) return 'failed';
  if (entry.source === 'manual') return 'manual';
  return now - entry.fetchedAt <= QUOTE_CACHE_TTL_MS ? 'fresh' : 'stale';
}

export function isSuspiciousQuoteDeviation(ltp: number, buyPrice: number): boolean {
  if (!Number.isFinite(ltp) || !Number.isFinite(buyPrice) || buyPrice <= 0) return false;
  return Math.abs(ltp - buyPrice) / buyPrice > 0.40;
}

export type QuoteFetcher = (url: string) => Promise<{ ok: boolean; json: () => Promise<{ quoteResponse?: { result?: { symbol?: string; regularMarketPrice?: number }[] }; chart?: { result?: { meta?: { regularMarketPrice?: number } }[] } }> }>;

const defaultFetcher: QuoteFetcher = (url) => fetch(url);

/**
 * Fetches latest quotes for multiple symbols using:
 * 1) 60-second cache check (skips fresh entries)
 * 2) Batch Yahoo v7 quote request via /api/yahoo-proxy
 * 3) Per-symbol v8 chart fallback so one symbol failure never fails others.
 * Never mutates user investment records.
 */
export async function syncQuotesToCache(
  symbols: string[],
  options: {
    fetcher?: QuoteFetcher;
    storage?: Storage;
    now?: number;
    force?: boolean;
  } = {}
): Promise<{ cache: QuoteCacheMap; updatedCount: number; failedSymbols: string[] }> {
  const now = options.now ?? Date.now();
  const fetcher = options.fetcher ?? defaultFetcher;
  const cache = loadQuoteCache(options.storage);
  const uniqueSymbols = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)));

  const toFetch: string[] = [];
  for (const sym of uniqueSymbols) {
    const existing = cache[sym];
    if (!options.force && existing && existing.price !== null && now - existing.fetchedAt < QUOTE_CACHE_TTL_MS) {
      continue;
    }
    toFetch.push(sym);
  }

  let updatedCount = 0;
  const failedSymbols: string[] = [];

  if (toFetch.length > 0) {
    // Attempt 1: batch v7 quote using primary candidate ticker for each symbol
    const primaryBySymbol = new Map<string, string>();
    for (const sym of toFetch) {
      const candidates = getYahooCandidateTickers(sym);
      if (candidates[0]) primaryBySymbol.set(sym, candidates[0]);
    }

    const batchTickers = Array.from(new Set(primaryBySymbol.values()));
    const batchResolved = new Set<string>();

    if (batchTickers.length > 0) {
      try {
        const target = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(batchTickers.join(','))}`;
        const res = await fetcher(`/api/yahoo-proxy?url=${encodeURIComponent(target)}`);
        if (res.ok) {
          const json = await res.json();
          const results = json?.quoteResponse?.result || [];
          const priceByTicker = new Map<string, number>();
          for (const r of results) {
            if (r?.symbol && typeof r?.regularMarketPrice === 'number' && r.regularMarketPrice > 0) {
              priceByTicker.set(String(r.symbol).toUpperCase(), r.regularMarketPrice);
            }
          }
          for (const [sym, ticker] of primaryBySymbol.entries()) {
            const p = priceByTicker.get(ticker.toUpperCase());
            if (typeof p === 'number') {
              cache[sym] = {
                symbol: sym,
                price: p,
                source: 'yahoo',
                status: 'fresh',
                fetchedAt: now,
                ticker,
              };
              batchResolved.add(sym);
              updatedCount += 1;
            }
          }
        }
      } catch {
        // fall through to per-symbol chart fallback
      }
    }

    // Attempt 2: per-symbol v8 chart fallback for any unresolved symbols
    for (const sym of toFetch) {
      if (batchResolved.has(sym)) continue;
      const candidates = getYahooCandidateTickers(sym);
      let resolved = false;
      for (const ticker of candidates) {
        try {
          const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1d&interval=1d`;
          const res = await fetcher(`/api/yahoo-proxy?url=${encodeURIComponent(target)}`);
          if (!res.ok) continue;
          const json = await res.json();
          const price = json?.chart?.result?.[0]?.meta?.regularMarketPrice;
          if (typeof price === 'number' && price > 0) {
            cache[sym] = {
              symbol: sym,
              price,
              source: 'yahoo',
              status: 'fresh',
              fetchedAt: now,
              ticker,
            };
            updatedCount += 1;
            resolved = true;
            break;
          }
        } catch {
          // try next candidate
        }
      }
      if (!resolved) {
        failedSymbols.push(sym);
        cache[sym] = {
          symbol: sym,
          price: cache[sym]?.price ?? null,
          source: cache[sym]?.source ?? 'manual',
          status: 'failed',
          fetchedAt: now,
          ticker: cache[sym]?.ticker,
        };
      }
    }

    saveQuoteCache(cache, options.storage);
  }

  return { cache, updatedCount, failedSymbols };
}
