import { OFFICIAL_LOT_SIZES } from '../data/lotSizes';

const SORTED_ROOTS = Array.from(new Set(OFFICIAL_LOT_SIZES.map((e) => e.symbolRoot))).sort(
  (a, b) => b.length - a.length
);

export function extractSymbolRoot(symbol: string): string | null {
  const symUpper = (symbol || '').toUpperCase().trim();
  if (!symUpper) return null;

  for (const root of SORTED_ROOTS) {
    const idx = symUpper.indexOf(root);
    if (idx === -1) continue;
    const beforeOk = idx === 0 || !/[A-Z0-9]/.test(symUpper[idx - 1]);
    const afterIdx = idx + root.length;
    const afterOk = afterIdx === symUpper.length || !/[A-Z0-9]/.test(symUpper[afterIdx]);
    if (beforeOk && afterOk) return root;
  }
  return null;
}

export function getLotSize(symbol: string, tradeDate?: string): number | null {
  const root = extractSymbolRoot(symbol);
  if (!root) return null;

  const targetDate = (tradeDate || new Date().toISOString().split('T')[0]).substring(0, 10);
  const candidates = OFFICIAL_LOT_SIZES.filter(
    (e) => e.symbolRoot === root && e.effectiveFrom <= targetDate
  ).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  if (candidates.length > 0) {
    return candidates[0].lotSize;
  }

  const fallback = OFFICIAL_LOT_SIZES.find((e) => e.symbolRoot === root);
  return fallback ? fallback.lotSize : null;
}
