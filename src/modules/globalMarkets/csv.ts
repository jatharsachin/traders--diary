/**
 * Safe CSV export (prevents spreadsheet formula injection) and generic CSV importer
 * with column mapping, validation, duplicate detection, and batch undo.
 */

import { cmpDec, isValidDecimalString, toDecimalString } from './decimal';
import { calculateFillCharges, applyFillToPosition } from './calculations';
import type { CashEvent, FillRecord, PositionRecord, ContractSpec, GlobalAccount, FeeScheduleVersion } from './types';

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

export const DEFAULT_CSV_MAP: CsvColumnMap = {
  timestamp: 'timestamp_utc',
  symbol: 'symbol',
  side: 'side',
  qty: 'qty',
  price: 'price',
  liquidity: 'liquidity',
  fee: 'fee',
  tax: 'tax',
  executionId: 'execution_id',
  rowType: 'row_type',
};

export const GENERIC_SAMPLE_CSV = [
  'timestamp_utc,symbol,side,qty,price,liquidity,fee,tax,execution_id,row_type',
  '2027-01-02T09:15:00Z,BTCUSDT,buy,0.01,60000,maker,0.096,0.01728,SYNTH-EXEC-001,fill',
  '2027-01-02T11:30:00Z,BTCUSDT,sell,0.01,61000,taker,0.244,0.04392,SYNTH-EXEC-002,fill',
  '2027-01-02T16:00:00Z,BTCUSDT,,-0.50,,,,,SYNTH-FUND-001,funding',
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
    const product = headers.find(h => /^(market|market_type|contract_type|product_type)$/i.test(h));
    if (product && !/^(perp|perpetual|perpetual_futures|linear_perpetual)$/i.test(get(product))) {
      error = 'Only perpetual futures statements are supported.';
    } else if (rawType && !['fill', 'funding'].includes(rawType)) {
      error = 'Unsupported row type.';
    } else if (cells.length !== headers.length) {
      error = 'Column count does not match header.';
    } else if (!timestampUtc || !/(Z|[+-]\d{2}:?\d{2})$/i.test(timestampUtc) || Number.isNaN(Date.parse(timestampUtc))) {
      error = 'Invalid or missing timestamp.';
    } else if (!symbol) {
      error = 'Missing symbol.';
    } else if (!qty || !isValidDecimalString(qty)) {
      error = 'Invalid or missing quantity/amount.';
    } else if (rowType === 'fill') {
      if (cmpDec(qty, '0') <= 0) error = 'Quantity must be positive.';
      else if ([fee, tax].some(v => v && (!isValidDecimalString(v) || cmpDec(v, '0') < 0))) error = 'Invalid fee or tax.';
      else if (rawSide !== 'buy' && rawSide !== 'sell') error = 'Side must be buy or sell.';
      else if (!price || !isValidDecimalString(price) || cmpDec(price, '0') <= 0) error = 'Invalid or missing price.';
    }

    const dedupeKey = executionId || (error ? '' : [
      new Date(timestampUtc).toISOString(), symbol.toUpperCase(), rawSide, toDecimalString(qty),
      rowType === 'fill' ? toDecimalString(price) : ''
    ].join('|'));
    const duplicate = !error && (existingExecIds.has(dedupeKey) || seenInBatch.has(dedupeKey));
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
      executionId: dedupeKey || undefined,
      duplicate,
      error,
    });
  }

  return { headers, rows, validCount, duplicateCount, errorCount };
}

// Net only executions within the selected statement. Never attach a CSV row to an existing trade.
export function buildStatement(rows: ParsedCsvRow[], account: GlobalAccount, feeSchedule: FeeScheduleVersion,
  contracts: ContractSpec[], now: string) {
  if (account.archived || account.marketType !== 'perpetual_futures' || feeSchedule.marketType !== account.marketType ||
      feeSchedule.currency !== account.accountCurrency) throw new Error('Select a matching perpetual futures account.');
  const duplicateSymbols = new Set(rows.filter(r => r.rowType === 'fill' && r.duplicate).map(r => r.symbol.toUpperCase()));
  if (rows.some(r => r.rowType === 'fill' && !r.duplicate && duplicateSymbols.has(r.symbol.toUpperCase()))) {
    throw new Error('Overlapping fills for one symbol. Use a separate statement starting flat.');
  }
  const allowed = contracts.filter(c => c.marketType === account.marketType && c.contractType === 'linear_perpetual' &&
    c.settlementCurrency === account.accountCurrency && c.venueSymbol !== 'CONFIRM_SYMBOL');
  for (const row of rows) {
    if (row.duplicate) continue;
    if (row.error || !allowed.some(c => c.venueSymbol.toUpperCase() === row.symbol.toUpperCase()))
      throw new Error('Invalid or unknown perpetual contract on line ' + row.lineNumber);
  }
  const positions: PositionRecord[] = [];
  const fills: FillRecord[] = [];
  const active = new Map<string, PositionRecord>();
  const ordered = rows.filter(r => !r.duplicate && !r.error && r.rowType === 'fill')
    .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
  for (const r of ordered) {
    const contract = allowed.find(c => c.venueSymbol.toUpperCase() === r.symbol.toUpperCase() && c.marketType === account.marketType);
    if (!contract || contract.settlementCurrency !== account.accountCurrency)
      throw new Error('Check the symbol and account currency on line ' + r.lineNumber + ' (' + r.symbol + ').');
    const calc = calculateFillCharges({ contract, feeSchedule, price: r.price!, rawQty: r.qty, liquidity: r.liquidity,
      actualFee: r.fee, actualTax: r.tax });
    if (!calc.valid) throw new Error('Line ' + r.lineNumber + ' - ' + calc.errors.join(' '));
    const direction = r.side === 'buy' ? 'long' : 'short';
    const time = new Date(r.timestampUtc).toISOString();
    let p = active.get(contract.id);
    if (!p) {
      p = {
        id: 'gm_pos_' + crypto.randomUUID(), userId: account.userId, accountId: account.id,
        marketType: account.marketType, contractId: contract.id, contractSnapshot: contract,
        direction, status: 'open', openedAtUtc: time, currency: contract.settlementCurrency,
        totalOpenedUnits: '0', remainingUnits: '0', avgEntryPrice: '0', realizedGross: '0',
        realizedFees: '0', realizedTaxes: '0', realizedRebates: '0', realizedFunding: '0',
        realizedSwaps: '0', realizedOtherCosts: '0', realizedNet: '0', tags: [], screenshotRefs: [],
        editHistory: [], createdAt: now, updatedAt: now, version: 1,
      };
      positions.push(p);
      active.set(contract.id, p);
    }
    const fill: FillRecord = {
      id: 'gm_fill_' + crypto.randomUUID(), userId: account.userId, accountId: account.id, positionId: p.id,
      executionId: r.executionId, executedAtUtc: time, sourceTimezone: 'UTC', side: r.side!,
      effect: p.remainingUnits === '0' ? 'open' : direction === p.direction ? 'add'
        : cmpDec(p.remainingUnits, calc.baseUnits) === 0 ? 'close' : 'reduce',
      rawQty: r.qty, baseUnits: calc.baseUnits, price: r.price!, notional: calc.notional, liquidity: r.liquidity,
      feeEstimated: calc.feeEstimated, feeActual: r.fee, feeCurrency: account.accountCurrency,
      feeSource: r.fee ? 'confirmed' : 'estimated', feeTaxEstimated: calc.feeTaxEstimated, feeTaxActual: r.tax,
      contractSnapshot: contract, feeSnapshot: feeSchedule, createdAt: now, updatedAt: now, version: 1,
    };
    const result = applyFillToPosition(p, fill);
    if (result.error) throw new Error('Line ' + r.lineNumber + ' - ' + result.error);
    Object.assign(p, result.position);
    if (p.status === 'closed') {
      p.closedAtUtc = time;
      active.delete(contract.id);
    }
    fills.push(fill);
  }
  return { positions, fills };
}
