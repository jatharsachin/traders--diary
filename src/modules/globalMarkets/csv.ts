/**
 * Safe CSV export (prevents spreadsheet formula injection) and generic CSV importer
 * with column mapping, validation, duplicate detection, and batch undo.
 */

import { isValidDecimalString } from './decimal';
import type { CashEvent, FillRecord, PositionRecord } from './types';

/** Neutralizes formula injection in Excel/Sheets (=, +, -, @, tab, CR). */
export function csvEscapeCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportPositionsToCsv(positions: PositionRecord[]): string {
  const headers = [
    'PositionID',
    'Market',
    'Symbol',
    'Direction',
    'Status',
    'OpenedAtUTC',
    'ClosedAtUTC',
    'TotalOpenedUnits',
    'RemainingUnits',
    'AvgEntryPrice',
    'Currency',
    'GrossPnL',
    'Fees',
    'Taxes',
    'Rebates',
    'Funding',
    'Swaps',
    'OtherCosts',
    'NetPnL',
    'Strategy',
    'Notes',
  ];
  const rows = positions.map((p) => [
    p.id,
    p.marketType,
    p.contractSnapshot.venueSymbol,
    p.direction,
    p.status,
    p.openedAtUtc,
    p.closedAtUtc ?? '',
    p.totalOpenedUnits,
    p.remainingUnits,
    p.avgEntryPrice,
    p.currency,
    p.realizedGross,
    p.realizedFees,
    p.realizedTaxes,
    p.realizedRebates,
    p.realizedFunding,
    p.realizedSwaps,
    p.realizedOtherCosts,
    p.realizedNet,
    p.strategy ?? '',
    p.notes ?? '',
  ]);
  return [headers, ...rows].map((row) => row.map(csvEscapeCell).join(',')).join('\n');
}

export function exportCashEventsToCsv(events: CashEvent[]): string {
  const headers = ['EventID', 'Type', 'OccurredAtUTC', 'Amount', 'Currency', 'AccountCurrencyAmount', 'FxRate', 'ExecutionID', 'Reason'];
  const rows = events.map((e) => [
    e.id,
    e.type,
    e.occurredAtUtc,
    e.amount,
    e.currency,
    e.accountCurrencyAmount ?? '',
    e.fxRateUsed ?? '',
    e.executionId ?? '',
    e.reason ?? '',
  ]);
  return [headers, ...rows].map((row) => row.map(csvEscapeCell).join(',')).join('\n');
}

export const GENERIC_SAMPLE_CSV = [
  'timestamp_utc,symbol,side,qty,price,liquidity,fee,tax,execution_id,row_type',
  '2027-01-02T09:15:00Z,BTCUSDT,buy,0.01,60000,maker,0.096,0.01728,SYNTH-EXEC-001,fill',
  '2027-01-02T11:30:00Z,BTCUSDT,sell,0.01,61000,taker,0.244,0.04392,SYNTH-EXEC-002,fill',
  '2027-01-02T16:00:00Z,BTCUSDT,,-0.50,,,,USDT,SYNTH-FUND-001,funding',
].join('\n');

export interface CsvColumnMap {
  timestamp: string;
  symbol: string;
  side: string;
  qty: string;
  price: string;
  liquidity?: string;
  fee?: string;
  tax?: string;
  executionId?: string;
  rowType?: string;
}

export interface ParsedCsvRow {
  lineNumber: number;
  rowType: 'fill' | 'funding';
  timestampUtc: string;
  symbol: string;
  side?: 'buy' | 'sell';
  qty: string;
  price?: string;
  liquidity: 'maker' | 'taker' | 'unknown';
  fee?: string;
  tax?: string;
  executionId?: string;
  duplicate: boolean;
  error?: string;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function previewCsvImport(
  csvText: string,
  map: CsvColumnMap,
  existingFills: FillRecord[],
  existingCashEvents: CashEvent[],
  accountId: string
): { headers: string[]; rows: ParsedCsvRow[]; validCount: number; duplicateCount: number; errorCount: number } {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { headers: lines[0] ? parseCsvLine(lines[0]) : [], rows: [], validCount: 0, duplicateCount: 0, errorCount: 0 };
  }
  const headers = parseCsvLine(lines[0]);
  const colIdx = (name?: string) => (name ? headers.indexOf(name) : -1);

  const existingExecIds = new Set<string>();
  for (const f of existingFills) {
    if (f.accountId === accountId && f.executionId) existingExecIds.add(f.executionId);
  }
  for (const c of existingCashEvents) {
    if (c.accountId === accountId && c.executionId) existingExecIds.add(c.executionId);
  }

  const seenInBatch = new Set<string>();
  const rows: ParsedCsvRow[] = [];
  let validCount = 0;
  let duplicateCount = 0;
  let errorCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const get = (name?: string) => {
      const idx = colIdx(name);
      return idx >= 0 ? (cells[idx] ?? '').trim() : '';
    };

    const timestampUtc = get(map.timestamp);
    const symbol = get(map.symbol);
    const rawSide = get(map.side).toLowerCase();
    const qty = get(map.qty);
    const price = get(map.price);
    const rawLiq = get(map.liquidity).toLowerCase();
    const fee = get(map.fee);
    const tax = get(map.tax);
    const executionId = get(map.executionId);
    const rawType = get(map.rowType).toLowerCase();
    const rowType: 'fill' | 'funding' = rawType === 'funding' ? 'funding' : 'fill';

    let error: string | undefined;
    if (!timestampUtc || Number.isNaN(Date.parse(timestampUtc))) {
      error = 'Invalid or missing timestamp.';
    } else if (!symbol) {
      error = 'Missing symbol.';
    } else if (!qty || !isValidDecimalString(qty)) {
      error = 'Invalid or missing quantity/amount.';
    } else if (rowType === 'fill') {
      if (rawSide !== 'buy' && rawSide !== 'sell') error = 'Side must be buy or sell.';
      else if (!price || !isValidDecimalString(price)) error = 'Invalid or missing price.';
    }

    const dedupeKey = executionId || `${timestampUtc}|${symbol}|${rawSide}|${qty}|${price}`;
    const duplicate = !error && (existingExecIds.has(executionId) || seenInBatch.has(dedupeKey));
    if (!error) seenInBatch.add(dedupeKey);

    if (error) errorCount += 1;
    else if (duplicate) duplicateCount += 1;
    else validCount += 1;

    rows.push({
      lineNumber: i + 1,
      rowType,
      timestampUtc,
      symbol,
      side: rawSide === 'buy' || rawSide === 'sell' ? rawSide : undefined,
      qty,
      price: price || undefined,
      liquidity: rawLiq === 'maker' || rawLiq === 'taker' ? rawLiq : 'unknown',
      fee: fee || undefined,
      tax: tax || undefined,
      executionId: executionId || undefined,
      duplicate,
      error,
    });
  }

  return { headers, rows, validCount, duplicateCount, errorCount };
}
