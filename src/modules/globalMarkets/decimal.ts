/**
 * Exact decimal arithmetic helpers using BigInt scaled integers.
 * Accepts string inputs to prevent IEEE-754 floating-point rounding drift
 * (e.g., 0.01 * 60000 = 600, 0.096 + 0.244 = 0.34, 0.34 * 0.18 = 0.0612).
 */

export interface DecimalValue {
  readonly coeff: bigint;
  readonly scale: number;
}

const DECIMAL_RE = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;

export function isValidDecimalString(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  return s.length > 0 && DECIMAL_RE.test(s);
}

export function parseDecimal(input: string | number | DecimalValue): DecimalValue {
  if (typeof input === 'object' && input !== null && 'coeff' in input && 'scale' in input) {
    return input;
  }
  const str = typeof input === 'number' ? numberToPlainString(input) : String(input).trim();
  const match = DECIMAL_RE.exec(str);
  if (!match) {
    throw new Error(`Invalid decimal value: "${str}"`);
  }
  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2] ?? '0';
  const fracPart = match[3] ?? match[4] ?? '';
  const digits = (intPart + fracPart).replace(/^0+(?=\d)/, '') || '0';
  const coeff = sign * BigInt(digits);
  return { coeff: coeff === 0n ? 0n : coeff, scale: fracPart.length };
}

function numberToPlainString(num: number): string {
  if (!Number.isFinite(num)) {
    throw new Error(`Non-finite decimal number: ${num}`);
  }
  const s = String(num);
  if (!s.includes('e') && !s.includes('E')) return s;
  const [mantissa, expStr] = s.split(/[eE]/);
  const exp = Number(expStr);
  const neg = mantissa.startsWith('-');
  const abs = neg ? mantissa.slice(1) : mantissa;
  const [ip, fp = ''] = abs.split('.');
  const digits = ip + fp;
  const shift = fp.length - exp;
  if (shift <= 0) {
    return (neg ? '-' : '') + digits + '0'.repeat(-shift);
  }
  if (shift >= digits.length) {
    return (neg ? '-' : '') + '0.' + '0'.repeat(shift - digits.length) + digits;
  }
  const idx = digits.length - shift;
  return (neg ? '-' : '') + digits.slice(0, idx) + '.' + digits.slice(idx);
}

function pow10(exp: number): bigint {
  return exp <= 0 ? 1n : 10n ** BigInt(exp);
}

export function normalizeDecimal(d: DecimalValue): DecimalValue {
  if (d.coeff === 0n) return { coeff: 0n, scale: 0 };
  let coeff = d.coeff;
  let scale = d.scale;
  while (scale > 0 && coeff % 10n === 0n) {
    coeff /= 10n;
    scale -= 1;
  }
  return { coeff, scale };
}

export function addDec(a: string | DecimalValue, b: string | DecimalValue): DecimalValue {
  const da = parseDecimal(a);
  const db = parseDecimal(b);
  const scale = Math.max(da.scale, db.scale);
  const ca = da.coeff * pow10(scale - da.scale);
  const cb = db.coeff * pow10(scale - db.scale);
  return normalizeDecimal({ coeff: ca + cb, scale });
}

export function subDec(a: string | DecimalValue, b: string | DecimalValue): DecimalValue {
  const db = parseDecimal(b);
  return addDec(a, { coeff: -db.coeff, scale: db.scale });
}

export function mulDec(a: string | DecimalValue, b: string | DecimalValue): DecimalValue {
  const da = parseDecimal(a);
  const db = parseDecimal(b);
  return normalizeDecimal({ coeff: da.coeff * db.coeff, scale: da.scale + db.scale });
}

export function divDec(a: string | DecimalValue, b: string | DecimalValue, precision = 12): DecimalValue {
  const da = parseDecimal(a);
  const db = parseDecimal(b);
  if (db.coeff === 0n) {
    throw new Error('Division by zero in decimal arithmetic');
  }
  const targetScale = Math.max(precision, da.scale);
  const shift = targetScale + db.scale - da.scale;
  const num = shift >= 0 ? da.coeff * pow10(shift) : da.coeff;
  const den = shift >= 0 ? db.coeff : db.coeff * pow10(-shift);
  // Half-away-from-zero rounding at targetScale
  const q = num / den;
  const rem = num % den;
  const absRem2 = (rem < 0n ? -rem : rem) * 2n;
  const absDen = den < 0n ? -den : den;
  let rounded = q;
  if (absRem2 >= absDen) {
    const positive = (num < 0n) === (den < 0n);
    rounded += positive ? 1n : -1n;
  }
  return normalizeDecimal({ coeff: rounded, scale: targetScale });
}

export function absDec(a: string | DecimalValue): DecimalValue {
  const da = parseDecimal(a);
  return { coeff: da.coeff < 0n ? -da.coeff : da.coeff, scale: da.scale };
}

export function cmpDec(a: string | DecimalValue, b: string | DecimalValue): -1 | 0 | 1 {
  const da = parseDecimal(a);
  const db = parseDecimal(b);
  const scale = Math.max(da.scale, db.scale);
  const ca = da.coeff * pow10(scale - da.scale);
  const cb = db.coeff * pow10(scale - db.scale);
  if (ca < cb) return -1;
  if (ca > cb) return 1;
  return 0;
}

export function roundDec(a: string | DecimalValue, decimals: number): DecimalValue {
  const da = parseDecimal(a);
  if (decimals >= da.scale) return normalizeDecimal(da);
  const factor = pow10(da.scale - decimals);
  const q = da.coeff / factor;
  const rem = da.coeff % factor;
  const absRem2 = (rem < 0n ? -rem : rem) * 2n;
  let rounded = q;
  if (absRem2 >= factor) {
    rounded += da.coeff >= 0n ? 1n : -1n;
  }
  return normalizeDecimal({ coeff: rounded, scale: Math.max(0, decimals) });
}

export function toDecimalString(a: string | DecimalValue, fixedDecimals?: number): string {
  const da = fixedDecimals !== undefined ? roundDec(a, fixedDecimals) : normalizeDecimal(parseDecimal(a));
  const neg = da.coeff < 0n;
  const absStr = (neg ? -da.coeff : da.coeff).toString();
  let result: string;
  if (da.scale === 0) {
    result = absStr;
  } else if (absStr.length <= da.scale) {
    result = '0.' + '0'.repeat(da.scale - absStr.length) + absStr;
  } else {
    const idx = absStr.length - da.scale;
    result = absStr.slice(0, idx) + '.' + absStr.slice(idx);
  }
  if (fixedDecimals !== undefined && fixedDecimals > 0) {
    const [ip, fp = ''] = result.split('.');
    result = ip + '.' + fp.padEnd(fixedDecimals, '0').slice(0, fixedDecimals);
  }
  return (neg && result !== '0' && !/^0\.0+$/.test(result) ? '-' : '') + result;
}

export function isMultipleOfStep(value: string, step: string): boolean {
  const dv = parseDecimal(value);
  const ds = parseDecimal(step);
  if (ds.coeff <= 0n) return false;
  const scale = Math.max(dv.scale, ds.scale);
  const cv = dv.coeff * pow10(scale - dv.scale);
  const cs = ds.coeff * pow10(scale - ds.scale);
  return cv % cs === 0n;
}

export function decToNumber(a: string | DecimalValue): number {
  return Number(toDecimalString(a));
}
