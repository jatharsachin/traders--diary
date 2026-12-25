import { useState, useEffect } from 'react';

export function isMarketOpen(): boolean {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const istTime = new Date(utc + 3600000 * 5.5);
  const day = istTime.getDay();
  if (day === 0 || day === 6) return false;
  const currentMinutes = istTime.getHours() * 60 + istTime.getMinutes();
  return currentMinutes >= 9 * 60 + 15 && currentMinutes < 15 * 60 + 30;
}

const NIFTY_CACHE_KEY = 'tdp_nifty_last_quote';

export function useNiftyTicker(enabled: boolean = true) {
  const [niftyPrice, setNiftyPrice] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(NIFTY_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return typeof parsed?.price === 'number' ? parsed.price : null;
    } catch {
      return null;
    }
  });
  const [niftyChange, setNiftyChange] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(NIFTY_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return typeof parsed?.change === 'number' ? parsed.change : null;
    } catch {
      return null;
    }
  });
  const [niftyFlash, setNiftyFlash] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let isMounted = true;
    let flashTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const fetchLiveNiftyPrice = async (signal?: AbortSignal) => {
      const ticker = '^NSEI';
      const urls = [
        `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${ticker}`,
        `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1m&range=1d`,
      ];

      for (const targetUrl of urls) {
        if (signal?.aborted) return null;
        try {
          const proxyUrl = `/api/yahoo-proxy?url=${encodeURIComponent(targetUrl)}`;
          const response = await fetch(proxyUrl, { signal });
          if (!response.ok) continue;
          const data = await response.json();

          const quoteResult = data?.quoteResponse?.result?.[0];
          const quotePrice = quoteResult?.regularMarketPrice;
          const quoteChange = quoteResult?.regularMarketChange;
          if (quotePrice && typeof quotePrice === 'number') {
            return { price: quotePrice, change: quoteChange || 0 };
          }

          const meta = data?.chart?.result?.[0]?.meta;
          const chartPrice = meta?.regularMarketPrice;
          const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
          const chartChange = meta && typeof prevClose === 'number' ? chartPrice - prevClose : 0;
          if (chartPrice && typeof chartPrice === 'number') {
            return { price: chartPrice, change: chartChange };
          }
        } catch {
          // Silent fallback to next URL
        }
      }
      return null;
    };

    const controller = new AbortController();

    const updateNiftyPrice = async () => {
      const live = await fetchLiveNiftyPrice(controller.signal);
      if (!isMounted || !live) return;
      setNiftyPrice((prev) => {
        if (prev !== null && prev !== live.price) {
          setNiftyFlash(live.price > prev ? 'up' : 'down');
          if (flashTimer) clearTimeout(flashTimer);
          flashTimer = setTimeout(() => {
            if (isMounted) setNiftyFlash(null);
          }, 800);
        }
        return live.price;
      });
      setNiftyChange(live.change);
      try {
        localStorage.setItem(NIFTY_CACHE_KEY, JSON.stringify({ price: live.price, change: live.change, updatedAt: Date.now() }));
      } catch {
        // ignore storage errors
      }
    };

    const scheduleNextPoll = () => {
      if (!isMounted) return;
      const delay = isMarketOpen() ? 15000 : 120000;
      pollTimer = setTimeout(async () => {
        await updateNiftyPrice();
        scheduleNextPoll();
      }, delay);
    };

    updateNiftyPrice();
    scheduleNextPoll();

    return () => {
      isMounted = false;
      controller.abort();
      if (flashTimer) clearTimeout(flashTimer);
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [enabled]);

  return { niftyPrice, niftyChange, niftyFlash };
}
