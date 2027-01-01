/**
 * Decimal-safe calculation engine for Perpetual Futures & Forex.
 * Rules enforced:
 * - Linear P&L = direction (+1 long, -1 short) * (exit - avgEntry) * closedBaseUnits
 * - Leverage affects estimated margin ONLY; never multiplies P&L
 * - Percentage fees computed separately per fill on fill notional
 * - Fee tax (e.g., 18% GST) computed on trading fees only (NEVER on funding, NEVER double-taxed on tax-inclusive statements)
 * - Actual fee/tax overrides replace estimates cleanly
 * - Never sums different currencies directly without an explicit FX rate
 * - Withholding/TDS is kept separate from trading expense
 */

import {
  absDec,
  addDec,
  cmpDec,
  divDec,
  isMultipleOfStep,
  isValidDecimalString,
  mulDec,
  roundDec,
  subDec,
  toDecimalString,
} from './decimal';
import type {
  CashEvent,
  ContractSpec,
  FeeScheduleVersion,
  FillRecord,
  FxRateEntry,
  LiquidityRole,
  PositionDirection,
  PositionRecord,
} from './types';

export interface FillCalculationInput {
  contract: ContractSpec;
  feeSchedule: FeeScheduleVersion;
  rawQty: string;
  price: string;
  liquidity: LiquidityRole;
  leverage?: string;
  actualFee?: string;
  actualTax?: string;
  rebate?: string;
  otherCost?: string;
}

export interface FillCalculationResult {
  valid: boolean;
  errors: string[];
  baseUnits: string;
  notional: string;
  estimatedMargin?: string;
  feeEstimated: string;
  feeEffective: string;
  feeSource: 'estimated' | 'manual_override';
  feeTaxEstimated: string;
  feeTaxEffective: string;
  rebate: string;
  otherCost: string;
}

export function validateContractForAutoCalc(contract: ContractSpec): string[] {
  const missing: string[] = [];
  if (!contract.venueSymbol || contract.venueSymbol === 'CONFIRM_SYMBOL') missing.push('venueSymbol');
  if (contract.quantityMode !== 'base_units') {
    if (!contract.unitsPerContract || !isValidDecimalString(contract.unitsPerContract) || cmpDec(contract.unitsPerContract, '0') <= 0) {
      missing.push('unitsPerContract');
    }
  }
  if (contract.contractType === 'inverse_perpetual' || contract.contractType === 'quanto_perpetual') {
    if (contract.settlementMethod !== 'manual_statement') {
      missing.push('dedicatedFormulaOrManualMode');
    }
  }
  return missing;
}

export function convertQtyToBaseUnits(rawQty: string, contract: ContractSpec): string {
  if (!isValidDecimalString(rawQty) || cmpDec(rawQty, '0') <= 0) {
    throw new Error('Quantity must be a positive decimal.');
  }
  if (contract.quantityMode === 'base_units') {
    return toDecimalString(rawQty);
  }
  if (!contract.unitsPerContract || !isValidDecimalString(contract.unitsPerContract) || cmpDec(contract.unitsPerContract, '0') <= 0) {
    throw new Error(`Missing verified unitsPerContract for ${contract.venueSymbol}.`);
  }
  return toDecimalString(mulDec(rawQty, contract.unitsPerContract));
}

// A base-currency FX account settles quote profit at the closing (or mark) price.
function settlesInBase(c: ContractSpec) {
  return c.contractType === 'spot_fx' && c.priceCurrency !== c.settlementCurrency &&
    c.baseUnit === c.settlementCurrency && c.underlying === c.baseUnit + '/' + c.priceCurrency;
}

function inrContract(c: ContractSpec) {
  return c.contractType === 'linear_perpetual' && c.settlementCurrency === 'INR' &&
    ['USD','USDT'].includes(c.priceCurrency) && !!c.settlementRate && isValidDecimalString(c.settlementRate) && cmpDec(c.settlementRate,'0') > 0;
}

export function productFee(schedule: FeeScheduleVersion, contract: ContractSpec) {
  if (!['XAU','XAG'].includes(contract.underlying) || !schedule.metalMakerPct || !schedule.metalTakerPct) return schedule;
  return {...schedule, makerPct:schedule.metalMakerPct, takerPct:schedule.metalTakerPct};
}

function settle(amount: string, price: string, contract?: ContractSpec) {
  if (contract && inrContract(contract)) return toDecimalString(mulDec(amount,contract.settlementRate!));
  return contract && settlesInBase(contract) ? toDecimalString(divDec(amount, price, 12)) : amount;
}

function checkAmount(errors: string[], label: string, value?: string, kind: 'positive' | 'signed' | 'cost' = 'cost') {
  if (value === undefined || value === '') return;
  if (!isValidDecimalString(value) || (kind === 'positive' && cmpDec(value, '0') <= 0) ||
      (kind === 'cost' && cmpDec(value, '0') < 0)) errors.push('Invalid ' + label + '.');
}

export function calculateFillCharges(input: FillCalculationInput): FillCalculationResult {
  const errors: string[] = [];
  const { contract, rawQty, price, liquidity, leverage } = input;
  const feeSchedule = productFee(input.feeSchedule,contract);
  if (feeSchedule.id === 'tpl-custom-perp-v1' && !input.actualFee?.trim()) errors.push('Set custom rates in Accounts or enter actual fees.');
  for (const pct of [feeSchedule.makerPct,feeSchedule.takerPct,feeSchedule.feeTaxPct]) {
    if (!isValidDecimalString(pct) || cmpDec(pct,'0') < 0 || cmpDec(pct,'100') > 0) errors.push('Invalid fee percentage.');
  }

  const missingSpecs = validateContractForAutoCalc(contract);
  if (missingSpecs.length > 0) {
    errors.push(`Missing contract details: ${missingSpecs.join(', ')}. Confirm the symbol and multiplier first.`);
  }
  if (!isValidDecimalString(rawQty) || cmpDec(rawQty, '0') <= 0) {
    errors.push('Quantity must be a positive number.');
  }
  if (!isValidDecimalString(price) || cmpDec(price, '0') <= 0) {
    errors.push('Price must be a positive number.');
  }
  if (contract.settlementMethod !== 'cash_linear') errors.push('Automatic P&L requires a confirmed linear contract.');
  if ((contract.priceCurrency !== contract.settlementCurrency && !settlesInBase(contract) && !inrContract(contract)) ||
      contract.marginCurrency !== contract.settlementCurrency || feeSchedule.currency !== contract.settlementCurrency) {
    errors.push('Currency mismatch. Select a matching account and fee currency.');
  }
  checkAmount(errors, 'leverage', leverage, 'positive');
  checkAmount(errors, 'fee', input.actualFee);
  checkAmount(errors, 'fee tax', input.actualTax);
  checkAmount(errors, 'rebate', input.rebate);
  checkAmount(errors, 'other cost', input.otherCost);
  if (!errors.length && contract.tickSize && !isMultipleOfStep(price, contract.tickSize)) {
    errors.push('Price must match tick size ' + contract.tickSize + '.');
  }
  if (errors.length === 0 && contract.minQty && isValidDecimalString(contract.minQty) && cmpDec(rawQty, contract.minQty) < 0) {
    errors.push(`Quantity ${rawQty} is below minimum ${contract.minQty}.`);
  }
  if (errors.length === 0 && contract.qtyStep && isValidDecimalString(contract.qtyStep) && !isMultipleOfStep(rawQty, contract.qtyStep)) {
    errors.push(`Quantity ${rawQty} must be a multiple of step ${contract.qtyStep}.`);
  }
  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      baseUnits: '0',
      notional: '0',
      feeEstimated: '0',
      feeEffective: '0',
      feeSource: 'estimated',
      feeTaxEstimated: '0',
      feeTaxEffective: '0',
      rebate: '0',
      otherCost: '0',
    };
  }

  const baseUnits = convertQtyToBaseUnits(rawQty, contract);
  const notionalDec = settlesInBase(contract) ? absDec(baseUnits) : mulDec(mulDec(absDec(baseUnits), price), inrContract(contract) ? contract.settlementRate! : '1');
  const notional = toDecimalString(notionalDec);

  let estimatedMargin: string | undefined;
  if (leverage && isValidDecimalString(leverage) && cmpDec(leverage, '0') > 0) {
    estimatedMargin = toDecimalString(roundDec(divDec(notionalDec, leverage, 8), 6));
  }

  let rawFee = '0';
  if (feeSchedule.commissionMode === 'percent_notional') {
    const pct = liquidity === 'maker' ? feeSchedule.makerPct : feeSchedule.takerPct;
    const safePct = isValidDecimalString(pct) ? pct : '0';
    rawFee = toDecimalString(divDec(mulDec(notionalDec, safePct), '100', 12));
  } else if (feeSchedule.commissionMode === 'fixed_per_order') {
    rawFee = isValidDecimalString(feeSchedule.fixedFee) ? feeSchedule.fixedFee : '0';
  } else if (feeSchedule.commissionMode === 'per_lot_per_side') {
    const perLot = isValidDecimalString(feeSchedule.fixedFee) ? feeSchedule.fixedFee : '0';
    rawFee = toDecimalString(mulDec(rawQty, perLot));
  } else if (feeSchedule.commissionMode === 'per_lot_round_trip') {
    // Caller should apply full round-trip once per position (or half per side) — kept explicit via manual override when split
    const perLot = isValidDecimalString(feeSchedule.fixedFee) ? feeSchedule.fixedFee : '0';
    rawFee = toDecimalString(divDec(mulDec(rawQty, perLot), '2', 12));
  }

  if (feeSchedule.minFee && isValidDecimalString(feeSchedule.minFee) && cmpDec(rawFee, feeSchedule.minFee) < 0 && cmpDec(rawFee, '0') > 0) {
    rawFee = feeSchedule.minFee;
  }

  const feeEstimated = toDecimalString(rawFee);
  const hasActualFee = input.actualFee !== undefined && input.actualFee.trim() !== '' && isValidDecimalString(input.actualFee);
  const feeEffective = hasActualFee ? toDecimalString(input.actualFee!) : feeEstimated;

  const taxPct = isValidDecimalString(feeSchedule.feeTaxPct) ? feeSchedule.feeTaxPct : '0';
  // Never double-tax if statement is tax-inclusive
  const feeTaxEstimated =
    feeSchedule.taxInclusive || cmpDec(taxPct, '0') <= 0
      ? '0'
      : toDecimalString(divDec(mulDec(feeEffective, taxPct), '100', 12));
  const hasActualTax = input.actualTax !== undefined && input.actualTax.trim() !== '' && isValidDecimalString(input.actualTax);
  const feeTaxEffective = hasActualTax ? toDecimalString(input.actualTax!) : feeTaxEstimated;

  const rebate = input.rebate && isValidDecimalString(input.rebate) ? toDecimalString(input.rebate) : '0';
  const otherCost = input.otherCost && isValidDecimalString(input.otherCost) ? toDecimalString(input.otherCost) : '0';

  return {
    valid: true,
    errors: [],
    baseUnits,
    notional,
    estimatedMargin,
    feeEstimated,
    feeEffective,
    feeSource: hasActualFee ? 'manual_override' : 'estimated',
    feeTaxEstimated,
    feeTaxEffective,
    rebate,
    otherCost,
  };
}

export function calculateLinearGrossPnL(
  direction: PositionDirection,
  avgEntryPrice: string,
  exitPrice: string,
  closedBaseUnits: string
): string {
  const dir = direction === 'long' ? '1' : '-1';
  const diff = subDec(exitPrice, avgEntryPrice);
  return toDecimalString(mulDec(mulDec(dir, diff), closedBaseUnits));
}

export interface SimpleRoundTripInput {
  contract: ContractSpec;
  feeSchedule: FeeScheduleVersion;
  direction: PositionDirection;
  rawQty: string;
  entryPrice: string;
  exitPrice: string;
  entryLiquidity: LiquidityRole;
  exitLiquidity: LiquidityRole;
  leverage?: string;
  stopLoss?: string;
  actualEntryFee?: string;
  actualExitFee?: string;
  actualTotalTax?: string;
  rebate?: string;
  signedFunding?: string; // negative = paid, positive = received
  signedSwap?: string; // negative = paid, positive = received
  otherCost?: string;
}

export interface SimpleRoundTripResult {
  valid: boolean;
  errors: string[];
  baseUnits: string;
  entryNotional: string;
  exitNotional: string;
  estimatedMargin?: string;
  grossPnL: string;
  entryCharges?: FillCalculationResult;
  exitCharges?: FillCalculationResult;
  entryFee: string;
  exitFee: string;
  totalFees: string;
  feeTax: string;
  rebate: string;
  funding: string;
  swap: string;
  otherCost: string;
  netPnL: string;
  plannedRisk?: string;
  realizedR?: string;
}

export function previewRoundTrip(input: SimpleRoundTripInput): SimpleRoundTripResult {
  const entry = calculateFillCharges({
    contract: input.contract,
    feeSchedule: input.feeSchedule,
    rawQty: input.rawQty,
    price: input.entryPrice,
    liquidity: input.entryLiquidity,
    leverage: input.leverage,
    actualFee: input.actualEntryFee,
  });
  const exit = calculateFillCharges({
    contract: input.contract,
    feeSchedule: input.feeSchedule,
    rawQty: input.rawQty,
    price: input.exitPrice,
    liquidity: input.exitLiquidity,
    leverage: input.leverage,
    actualFee: input.actualExitFee,
  });

  const errors = [...new Set([...entry.errors, ...exit.errors])];
  checkAmount(errors, 'funding', input.signedFunding, 'signed');
  checkAmount(errors, 'swap', input.signedSwap, 'signed');
  checkAmount(errors, 'total tax', input.actualTotalTax);
  checkAmount(errors, 'rebate', input.rebate);
  checkAmount(errors, 'other cost', input.otherCost);
  checkAmount(errors, 'stop loss', input.stopLoss, 'positive');
  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      baseUnits: '0',
      entryNotional: '0',
      exitNotional: '0',
      grossPnL: '0',
      entryFee: '0',
      exitFee: '0',
      totalFees: '0',
      feeTax: '0',
      rebate: '0',
      funding: '0',
      swap: '0',
      otherCost: '0',
      netPnL: '0',
    };
  }

  const grossPnL = settle(calculateLinearGrossPnL(input.direction, input.entryPrice, input.exitPrice, entry.baseUnits), input.exitPrice, input.contract);
  const totalFees = toDecimalString(addDec(entry.feeEffective, exit.feeEffective));

  const hasActualTotalTax =
    input.actualTotalTax !== undefined && input.actualTotalTax.trim() !== '' && isValidDecimalString(input.actualTotalTax);
  const taxPct = isValidDecimalString(input.feeSchedule.feeTaxPct) ? input.feeSchedule.feeTaxPct : '0';
  // GST applies strictly to trading fees — NEVER on funding or swaps
  const feeTax = hasActualTotalTax
    ? toDecimalString(input.actualTotalTax!)
    : input.feeSchedule.taxInclusive || cmpDec(taxPct, '0') <= 0
    ? '0'
    : toDecimalString(divDec(mulDec(totalFees, taxPct), '100', 12));

  const rebate = input.rebate && isValidDecimalString(input.rebate) ? toDecimalString(input.rebate) : '0';
  const funding = input.signedFunding && isValidDecimalString(input.signedFunding) ? toDecimalString(input.signedFunding) : '0';
  const swap = input.signedSwap && isValidDecimalString(input.signedSwap) ? toDecimalString(input.signedSwap) : '0';
  const otherCost = input.otherCost && isValidDecimalString(input.otherCost) ? toDecimalString(input.otherCost) : '0';

  // Net = realizedGross + signedFunding + signedSwaps + rebates - fees - feeTax - otherCosts
  const inflows = addDec(addDec(addDec(grossPnL, funding), swap), rebate);
  const outflows = addDec(addDec(totalFees, feeTax), otherCost);
  const netPnL = toDecimalString(subDec(inflows, outflows));

  let plannedRisk: string | undefined;
  let realizedR: string | undefined;
  if (input.stopLoss && isValidDecimalString(input.stopLoss)) {
    const riskPerUnit = absDec(subDec(input.entryPrice, input.stopLoss));
    if (cmpDec(riskPerUnit, '0') > 0) {
      plannedRisk = settle(toDecimalString(mulDec(riskPerUnit, entry.baseUnits)), input.stopLoss, input.contract);
      realizedR = toDecimalString(roundDec(divDec(netPnL, plannedRisk, 6), 2));
    }
  }

  return {
    valid: true,
    errors: [],
    baseUnits: entry.baseUnits,
    entryNotional: entry.notional,
    exitNotional: exit.notional,
    estimatedMargin: entry.estimatedMargin,
    grossPnL,
    entryCharges: entry, exitCharges: exit,
    entryFee: entry.feeEffective,
    exitFee: exit.feeEffective,
    totalFees,
    feeTax,
    rebate,
    funding,
    swap,
    otherCost,
    netPnL,
    plannedRisk,
    realizedR,
  };
}

export interface PositionApplyResult {
  error?: string;
  position: {
    status: 'open' | 'closed' | 'liquidated';
    totalOpenedUnits: string;
    remainingUnits: string;
    avgEntryPrice: string;
    realizedGross: string;
    realizedFees: string;
    realizedTaxes: string;
    realizedRebates: string;
    realizedOtherCosts: string;
    realizedNet: string;
  };
  closedGrossDelta: string;
}

/**
 * Applies a fill to a position using weighted average entry cost.
 * Rejects over-closing (closing more than remaining units).
 * Never alters existing average entry price on partial close.
 */
export function applyFillToPosition(
  pos: Pick<
    PositionRecord,
    | 'direction'
    | 'status'
    | 'totalOpenedUnits'
    | 'remainingUnits'
    | 'avgEntryPrice'
    | 'realizedGross'
    | 'realizedFees'
    | 'realizedTaxes'
    | 'realizedRebates'
    | 'realizedFunding'
    | 'realizedSwaps'
    | 'realizedOtherCosts'
  > & Partial<Pick<PositionRecord, 'contractSnapshot'>>,
  fill: Pick<FillRecord, 'effect' | 'baseUnits' | 'price' | 'feeActual' | 'feeEstimated' | 'feeTaxActual' | 'feeTaxEstimated' | 'rebate' | 'otherCost'>
): PositionApplyResult {
  const fee = fill.feeActual !== undefined && fill.feeActual !== '' ? fill.feeActual : fill.feeEstimated;
  const tax = fill.feeTaxActual !== undefined && fill.feeTaxActual !== '' ? fill.feeTaxActual : fill.feeTaxEstimated;
  const rebate = fill.rebate || '0';
  const otherCost = fill.otherCost || '0';

  const isOpeningOrAdd = fill.effect === 'open' || fill.effect === 'add';
  let totalOpenedUnits = pos.totalOpenedUnits;
  let remainingUnits = pos.remainingUnits;
  let avgEntryPrice = pos.avgEntryPrice;
  let realizedGross = pos.realizedGross;
  let closedGrossDelta = '0';
  let status = pos.status;

  if (isOpeningOrAdd) {
    const oldCost = mulDec(remainingUnits, avgEntryPrice);
    const newCost = mulDec(fill.baseUnits, fill.price);
    const nextRemaining = addDec(remainingUnits, fill.baseUnits);
    avgEntryPrice = toDecimalString(divDec(addDec(oldCost, newCost), nextRemaining, 12));
    remainingUnits = toDecimalString(nextRemaining);
    totalOpenedUnits = toDecimalString(addDec(totalOpenedUnits, fill.baseUnits));
    status = 'open';
  } else {
    if (cmpDec(fill.baseUnits, remainingUnits) > 0) {
      return {
        error: `Cannot close ${fill.baseUnits} units when only ${remainingUnits} remain open. Split any reversal explicitly.`,
        position: {
          status: pos.status,
          totalOpenedUnits: pos.totalOpenedUnits,
          remainingUnits: pos.remainingUnits,
          avgEntryPrice: pos.avgEntryPrice,
          realizedGross: pos.realizedGross,
          realizedFees: pos.realizedFees,
          realizedTaxes: pos.realizedTaxes,
          realizedRebates: pos.realizedRebates,
          realizedOtherCosts: pos.realizedOtherCosts,
          realizedNet: toDecimalString(
            subDec(
              addDec(addDec(addDec(pos.realizedGross, pos.realizedFunding), pos.realizedSwaps), pos.realizedRebates),
              addDec(addDec(pos.realizedFees, pos.realizedTaxes), pos.realizedOtherCosts)
            )
          ),
        },
        closedGrossDelta: '0',
      };
    }
    closedGrossDelta = settle(calculateLinearGrossPnL(pos.direction, avgEntryPrice, fill.price, fill.baseUnits), fill.price, pos.contractSnapshot);
    realizedGross = toDecimalString(addDec(realizedGross, closedGrossDelta));
    remainingUnits = toDecimalString(subDec(remainingUnits, fill.baseUnits));
    if (cmpDec(remainingUnits, '0') === 0) {
      status = fill.effect === 'liquidation' ? 'liquidated' : 'closed';
    }
  }

  const realizedFees = toDecimalString(addDec(pos.realizedFees, fee));
  const realizedTaxes = toDecimalString(addDec(pos.realizedTaxes, tax));
  const realizedRebates = toDecimalString(addDec(pos.realizedRebates, rebate));
  const realizedOtherCosts = toDecimalString(addDec(pos.realizedOtherCosts, otherCost));
  const realizedNet = toDecimalString(
    subDec(
      addDec(addDec(addDec(realizedGross, pos.realizedFunding), pos.realizedSwaps), realizedRebates),
      addDec(addDec(realizedFees, realizedTaxes), realizedOtherCosts)
    )
  );

  return {
    position: {
      status,
      totalOpenedUnits,
      remainingUnits,
      avgEntryPrice,
      realizedGross,
      realizedFees,
      realizedTaxes,
      realizedRebates,
      realizedOtherCosts,
      realizedNet,
    },
    closedGrossDelta,
  };
}

/**
 * Converts a UTC ISO timestamp to an IST (Asia/Kolkata, UTC+05:30) YYYY-MM-DD date string.
 * Used for daily cash/realized reports including March 31 / April 1 Indian FY rollover.
 */
export function toIstDateString(utcIso: string): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return utcIso.slice(0, 10);
  const istMs = ms + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

/**
 * Computes Indian Financial Year (April 1 - March 31) label from an IST YYYY-MM-DD date.
 */
export function getIstFinancialYear(istDate: string): string {
  const [yStr, mStr] = istDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return 'Unknown';
  const startYear = m >= 4 ? y : y - 1;
  return `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
}

export interface CurrencySummary {
  currency: string;
  closedCount: number;
  openCount: number;
  wins: number;
  losses: number;
  winRatePct: string;
  grossPnL: string;
  fees: string;
  taxes: string;
  rebates: string;
  funding: string;
  swaps: string;
  otherCosts: string;
  netPnL: string;
  avgWin: string;
  avgLoss: string;
  profitFactor: string | null; // null when zero losses
  maxRealizedDrawdown: string;
}

/**
 * Aggregates positions strictly by currency — NEVER mixes USD, USDT, and INR directly.
 */
export function summarizePositionsByCurrency(positions: PositionRecord[]): CurrencySummary[] {
  const groups = new Map<string, PositionRecord[]>();
  for (const p of positions) {
    const cur = (p.currency || 'UNKNOWN').toUpperCase();
    const list = groups.get(cur) ?? [];
    list.push(p);
    groups.set(cur, list);
  }

  const out: CurrencySummary[] = [];
  for (const [currency, list] of groups.entries()) {
    const closed = list
      .filter((p) => p.status !== 'open')
      .sort((a, b) => (a.closedAtUtc || a.updatedAt).localeCompare(b.closedAtUtc || b.updatedAt));
    const open = list.filter((p) => p.status === 'open');

    let gross = '0', fees = '0', taxes = '0', rebates = '0', funding = '0', swaps = '0', other = '0', net = '0';
    let winSum = '0', lossSum = '0';
    let wins = 0, losses = 0;
    let equity = '0', peak = '0', maxDd = '0';

    for (const p of closed) {
      gross = toDecimalString(addDec(gross, p.realizedGross));
      fees = toDecimalString(addDec(fees, p.realizedFees));
      taxes = toDecimalString(addDec(taxes, p.realizedTaxes));
      rebates = toDecimalString(addDec(rebates, p.realizedRebates));
      funding = toDecimalString(addDec(funding, p.realizedFunding));
      swaps = toDecimalString(addDec(swaps, p.realizedSwaps));
      other = toDecimalString(addDec(other, p.realizedOtherCosts));
      net = toDecimalString(addDec(net, p.realizedNet));

      if (cmpDec(p.realizedNet, '0') > 0) {
        wins += 1;
        winSum = toDecimalString(addDec(winSum, p.realizedNet));
      } else if (cmpDec(p.realizedNet, '0') < 0) {
        losses += 1;
        lossSum = toDecimalString(addDec(lossSum, absDec(p.realizedNet)));
      }

      equity = toDecimalString(addDec(equity, p.realizedNet));
      if (cmpDec(equity, peak) > 0) peak = equity;
      const dd = toDecimalString(subDec(peak, equity));
      if (cmpDec(dd, maxDd) > 0) maxDd = dd;
    }

    const totalCompleted = closed.length;
    const winRatePct = totalCompleted > 0 ? toDecimalString(roundDec(divDec(mulDec(String(wins), '100'), String(totalCompleted), 6), 2)) : '0';
    const avgWin = wins > 0 ? toDecimalString(roundDec(divDec(winSum, String(wins), 6), 2)) : '0';
    const avgLoss = losses > 0 ? toDecimalString(roundDec(divDec(lossSum, String(losses), 6), 2)) : '0';
    const profitFactor = losses > 0 ? toDecimalString(roundDec(divDec(winSum, lossSum, 6), 2)) : null;

    out.push({
      currency,
      closedCount: totalCompleted,
      openCount: open.length,
      wins,
      losses,
      winRatePct,
      grossPnL: gross,
      fees,
      taxes,
      rebates,
      funding,
      swaps,
      otherCosts: other,
      netPnL: net,
      avgWin,
      avgLoss,
      profitFactor,
      maxRealizedDrawdown: maxDd,
    });
  }

  return out;
}

export interface InrConversionResult {
  complete: boolean;
  totalInr: string;
  convertedCount: number;
  excludedCount: number;
  excludedCurrencies: string[];
}

export function convertCurrencyTotalsToInr(
  subtotals: Array<{ currency: string; netPnL: string }>,
  fxRates: FxRateEntry[]
): InrConversionResult {
  let totalInr = '0';
  let convertedCount = 0;
  let excludedCount = 0;
  const excludedCurrencies: string[] = [];

  for (const row of subtotals) {
    const cur = row.currency.toUpperCase();
    if (cur === 'INR') {
      totalInr = toDecimalString(addDec(totalInr, row.netPnL));
      convertedCount += 1;
      continue;
    }
    const matching = fxRates
      .filter((r) => r.fromCurrency.toUpperCase() === cur && r.toCurrency.toUpperCase() === 'INR' && isValidDecimalString(r.rate) && cmpDec(r.rate, '0') > 0)
      .sort((a, b) => b.asOfUtc.localeCompare(a.asOfUtc));
    if (matching.length === 0) {
      excludedCount += 1;
      if (!excludedCurrencies.includes(cur)) excludedCurrencies.push(cur);
      continue;
    }
    totalInr = toDecimalString(addDec(totalInr, mulDec(row.netPnL, matching[0].rate)));
    convertedCount += 1;
  }

  return {
    complete: excludedCount === 0,
    totalInr,
    convertedCount,
    excludedCount,
    excludedCurrencies,
  };
}

/**
 * Computes wallet ledger balance excluding margin locked and separating TDS/withholding.
 */
export function computeWalletBalance(events: CashEvent[], accountCurrency: string, positions: PositionRecord[] = []): {
  balance: string;
  deposits: string;
  withdrawals: string;
  fundingNet: string;
  swapNet: string;
  tdsWithheld: string;
  excludedDifferentCurrency: number;
} {
  let balance = '0';
  let deposits = '0';
  let withdrawals = '0';
  let fundingNet = '0';
  let swapNet = '0';
  let tdsWithheld = '0';
  let excludedDifferentCurrency = 0;

  for (const ev of events) {
    const useAccountAmt = ev.accountCurrencyAmount && isValidDecimalString(ev.accountCurrencyAmount);
    const matchesCurrency = ev.currency.toUpperCase() === accountCurrency.toUpperCase();
    if (!useAccountAmt && !matchesCurrency) {
      excludedDifferentCurrency += 1;
      continue;
    }
    const amt = useAccountAmt ? ev.accountCurrencyAmount! : ev.amount;
    if (!isValidDecimalString(amt)) continue;

    balance = toDecimalString(addDec(balance, amt));
    if (ev.type === 'deposit' || ev.type === 'transfer_in') deposits = toDecimalString(addDec(deposits, amt));
    if (ev.type === 'withdrawal' || ev.type === 'transfer_out') withdrawals = toDecimalString(addDec(withdrawals, amt));
    if (ev.type === 'funding_received' || ev.type === 'funding_paid') fundingNet = toDecimalString(addDec(fundingNet, amt));
    if (ev.type === 'swap_received' || ev.type === 'swap_paid') swapNet = toDecimalString(addDec(swapNet, amt));
    if (ev.type === 'tds_withholding') tdsWithheld = toDecimalString(addDec(tdsWithheld, amt));
  }

  // Use net settlement once. Linked funding and swap entries are already included in the position.
  const linked = new Map<string, string>();
  for (const event of events) {
    if (event.positionId && (event.type.startsWith('funding_') || event.type.startsWith('swap_')) &&
        event.currency === accountCurrency && isValidDecimalString(event.amount)) {
      linked.set(event.positionId, toDecimalString(addDec(linked.get(event.positionId) ?? '0', event.amount)));
    }
  }
  const settled = new Set(events.filter(e => e.type === 'realized_settlement').map(e => e.positionId));
  for (const p of positions) {
    if (p.currency !== accountCurrency || settled.has(p.id)) continue;
    balance = toDecimalString(addDec(balance, subDec(p.realizedNet, linked.get(p.id) ?? '0')));
  }
  return { balance, deposits, withdrawals, fundingNet, swapNet, tdsWithheld, excludedDifferentCurrency };
}

/**
 * Estimates isolated-margin liquidation price (indicative only — ignores venue maintenance margin tiers).
 * Returns undefined for cross margin or invalid leverage.
 */
export function estimateIsolatedLiquidationPrice(
  direction: PositionDirection,
  entryPrice: string,
  leverage?: string,
  marginMode?: 'isolated' | 'cross'
): { price: string; distancePct: string } | undefined {
  if (marginMode === 'cross') return undefined;
  if (!leverage || !isValidDecimalString(leverage) || cmpDec(leverage, '1') <= 0) return undefined;
  if (!isValidDecimalString(entryPrice) || cmpDec(entryPrice, '0') <= 0) return undefined;
  const distFraction = divDec('1', leverage, 8);
  const offset = mulDec(entryPrice, distFraction);
  const liqPrice = direction === 'long' ? subDec(entryPrice, offset) : addDec(entryPrice, offset);
  if (cmpDec(liqPrice, '0') < 0) {
    return { price: '0', distancePct: '100' };
  }
  return {
    price: toDecimalString(roundDec(liqPrice, 4)),
    distancePct: toDecimalString(roundDec(mulDec(distFraction, '100'), 2)),
  };
}

export type GlobalSessionBucket = 'Weekend (Sat-Sun)' | 'Asian (00-08 UTC)' | 'London (08-13 UTC)' | 'New York (13-21 UTC)' | 'Late US (21-24 UTC)';

export function classifyGlobalSession(utcIso: string): GlobalSessionBucket {
  const d = new Date(utcIso);
  if (Number.isNaN(d.getTime())) return 'Asian (00-08 UTC)';
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return 'Weekend (Sat-Sun)';
  const h = d.getUTCHours();
  if (h < 8) return 'Asian (00-08 UTC)';
  if (h < 13) return 'London (08-13 UTC)';
  if (h < 21) return 'New York (13-21 UTC)';
  return 'Late US (21-24 UTC)';
}

export function computeUnrealizedPnL(pos: PositionRecord): string | undefined {
  if (pos.status !== 'open') return undefined;
  if (!pos.markPrice || !isValidDecimalString(pos.markPrice) || cmpDec(pos.markPrice, '0') <= 0) return undefined;
  return settle(calculateLinearGrossPnL(pos.direction, pos.avgEntryPrice, pos.markPrice, pos.remainingUnits), pos.markPrice, pos.contractSnapshot);
}

export function lookupLatestFxRateToInr(currency: string, fxRates: FxRateEntry[]): string | undefined {
  const cur = currency.toUpperCase();
  if (cur === 'INR') return '1';
  const match = fxRates
    .filter((r) => r.fromCurrency.toUpperCase() === cur && r.toCurrency.toUpperCase() === 'INR' && isValidDecimalString(r.rate) && cmpDec(r.rate, '0') > 0)
    .sort((a, b) => b.asOfUtc.localeCompare(a.asOfUtc))[0];
  return match?.rate;
}

export function formatApproxInr(amount: string, currency: string, fxRates: FxRateEntry[]): string | undefined {
  const rate = lookupLatestFxRateToInr(currency, fxRates);
  if (currency === 'INR' || !rate || !isValidDecimalString(amount)) return undefined;
  const inr = roundDec(mulDec(amount, rate), 2);
  return `≈ ₹${Number(toDecimalString(inr)).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
