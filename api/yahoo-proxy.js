const ALLOWED_YAHOO_HOSTS = new Set([
  'query1.finance.yahoo.com',
  'query2.finance.yahoo.com',
]);

// Lightweight per-instance in-memory rate limiter (no external storage)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_MAX_ENTRIES = 500;
const ipHits = new Map();

function pruneIpHits(now) {
  for (const [key, entry] of ipHits) {
    if (now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
      ipHits.delete(key);
    }
  }
  // If still over cap, evict oldest inserted entries
  while (ipHits.size >= RATE_LIMIT_MAX_ENTRIES) {
    const oldestKey = ipHits.keys().next().value;
    if (oldestKey === undefined) break;
    ipHits.delete(oldestKey);
  }
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    if (ipHits.size >= RATE_LIMIT_MAX_ENTRIES) {
      pruneIpHits(now);
    }
    ipHits.set(ip, { windowStart: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}

export function isAllowedYahooUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_YAHOO_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export default async function handler(request, response) {
  const clientIp =
    (request.headers && (request.headers['x-forwarded-for'] || request.headers['x-real-ip'])) ||
    'unknown';
  if (isRateLimited(String(clientIp).split(',')[0].trim())) {
    return response.status(429).json({ error: 'Rate limit exceeded. Try again shortly.' });
  }

  const { url } = request.query || {};
  if (typeof url !== 'string' || !url) {
    return response.status(400).json({ error: 'Missing or invalid url parameter' });
  }

  let decodedUrl;
  try {
    decodedUrl = decodeURIComponent(url);
  } catch {
    return response.status(400).json({ error: 'Malformed url parameter' });
  }

  if (!isAllowedYahooUrl(decodedUrl)) {
    return response.status(403).json({ error: 'Host not allowed' });
  }

  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
    };

    const res = await fetch(decodedUrl, { headers });
    if (!res.ok) {
      const errorText = await res.text();
      console.error(`Yahoo returned error status ${res.status}: ${errorText}`);
      return response.status(res.status).json({ error: `Yahoo returned status ${res.status}` });
    }

    const data = await res.json();
    response.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    return response.status(200).json(data);
  } catch (error) {
    console.error('Yahoo proxy error:', error);
    return response.status(500).json({ error: error.message });
  }
}
