export function formatINR(value: number, decimals: number = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}₹${formatted}`;
}

export function formatSignedINR(value: number, decimals: number = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${formatINR(safe, decimals)}`;
}

/**
 * Display-only Indian currency formatting helpers (unified ₹ symbol).
 * Never mutates stored values.
 */
export function formatIndianTable(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  const sign = safe < 0 ? '-' : '';
  const formatted = Math.round(Math.abs(safe)).toLocaleString('en-IN');
  return `${sign}₹${formatted}`;
}

export function formatIndianCard(val: number): { short: string; full: string } {
  const safe = Number.isFinite(val) ? val : 0;
  const full = formatIndianTable(safe);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';

  if (abs >= 10000000) {
    const cr = (abs / 10000000).toFixed(2).replace(/\.?0+$/, '');
    return { short: `${sign}${cr}Cr`, full };
  }
  if (abs >= 100000) {
    const lakh = (abs / 100000).toFixed(2).replace(/\.?0+$/, '');
    return { short: `${sign}${lakh}L`, full };
  }
  return { short: full, full };
}
