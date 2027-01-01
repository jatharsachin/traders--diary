/**
 * Strictly isolated types for the Global Markets Journal (Perpetual Futures & Forex).
 * Zero imports from legacy Indian trade/ledger types so both domains stay decoupled.
 */

export type MarketScope = 'indian' | 'perpetual_futures' | 'forex' | 'all';
export type GlobalMarketType = 'perpetual_futures' | 'forex';
export type QuantityMode = 'base_units' | 'contracts' | 'lots';
export type PositionDirection = 'long' | 'short';
export type MarginMode = 'isolated' | 'cross';
export type LiquidityRole = 'maker' | 'taker' | 'unknown';
export type SyncStatus = 'local_only' | 'pending' | 'synced' | 'failed';
export type FeeSourceStatus = 'estimated' | 'confirmed' | 'manual_override';
export type FeeCommissionMode = 'percent_notional' | 'fixed_per_order' | 'per_lot_per_side' | 'per_lot_round_trip';

export interface FeeScheduleVersion {
  id: string;
  version: number;
  label: string;
  marketType: GlobalMarketType;
  marketTab: string; // e.g., 'USDT-Margined', 'INR-Margined', 'Standard FX'
  commissionMode: FeeCommissionMode;
  metalMakerPct?: string;
  metalTakerPct?: string;
  makerPct: string; // displayed percent, e.g. '0.016' for 0.016%
  takerPct: string; // displayed percent, e.g. '0.040' for 0.040%
  fixedFee: string; // per order or per lot
  minFee: string;
  feeTaxPct: string; // e.g. '18' for 18% GST separately on fees
  taxInclusive: boolean;
  currency: string;
  tierOrDiscountNote?: string;
  roundingDecimals: number;
  sourceUrl?: string;
  checkedDate: string; // YYYY-MM-DD
  effectiveFrom: string; // ISO date
  effectiveTo?: string;
  verified: boolean;
  notes?: string;
}

export interface GlobalAccount {
  id: string;
  userId: string;
  venueId: string; // e.g. 'shark_exchange' or 'custom'
  venueName: string;
  nickname: string;
  marketType: GlobalMarketType;
  accountCurrency: string; // e.g. 'USDT', 'INR', 'USD'
  timezone: string; // IANA tz, e.g. 'Asia/Kolkata', 'UTC'
  isDefault: boolean;
  archived: boolean;
  logoDataUrl?: string; // validated local PNG/WebP/JPEG data URL
  activeFeeScheduleId: string;
  feeHistory: FeeScheduleVersion[];
  legalNote?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ContractSpec {
  id: string;
  version: number;
  venueId: string;
  marketType: GlobalMarketType;
  underlying: string; // e.g. 'BTC', 'XAU', 'XAG', 'EUR/USD'
  venueSymbol: string; // exact venue symbol, e.g. 'BTCUSDT', 'XAUUSDT-PERP', 'EURUSD'
  contractType: 'linear_perpetual' | 'inverse_perpetual' | 'quanto_perpetual' | 'spot_fx' | 'cfd_metal' | 'custom';
  baseUnit: string; // e.g. 'BTC', 'oz', 'units', 'EUR'
  settlementRate?: string;
  priceCurrency: string; // quote currency
  settlementCurrency: string;
  marginCurrency: string;
  quantityMode: QuantityMode;
  unitsPerContract: string; // decimal string; '1' for base_units, verified multiplier for contracts/lots
  tickSize?: string;
  qtyStep?: string;
  minQty?: string;
  pricePrecision: number;
  qtyPrecision: number;
  pipSize?: string; // forex only, pair-specific e.g. '0.0001' or '0.01'
  conversionConvention: 'direct' | 'manual_rate' | 'statement_only';
  settlementMethod: 'cash_linear' | 'manual_statement';
  source: string;
  effectiveFrom: string;
  verified: boolean;
  missingFields: string[];
  notes?: string;
}

export interface FillRecord {
  id: string;
  positionId: string;
  accountId: string;
  userId: string;
  executionId?: string;
  orderId?: string;
  executedAtUtc: string; // ISO UTC instant
  sourceTimezone: string;
  side: 'buy' | 'sell';
  effect: 'open' | 'add' | 'reduce' | 'close' | 'liquidation';
  rawQty: string; // in contract.quantityMode
  baseUnits: string; // converted once at fill time
  price: string;
  notional: string;
  liquidity: LiquidityRole;
  leverage?: string;
  marginMode?: MarginMode;
  actualMargin?: string;
  feeEstimated: string;
  feeActual?: string;
  feeCurrency: string;
  feeSource: FeeSourceStatus;
  feeTaxEstimated: string;
  feeTaxActual?: string;
  rebate?: string;
  otherCost?: string;
  conversionRateToAccount?: string;
  conversionSource?: string;
  contractSnapshot: ContractSpec;
  feeSnapshot: FeeScheduleVersion;
  importBatchId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface PositionEditEntry {
  editedAtUtc: string;
  reason: string;
  fieldSummary: string;
}

export interface PositionRecord {
  id: string;
  accountId: string;
  userId: string;
  marketType: GlobalMarketType;
  contractId: string;
  contractSnapshot: ContractSpec;
  direction: PositionDirection;
  status: 'open' | 'closed' | 'liquidated';
  openedAtUtc: string;
  closedAtUtc?: string;
  totalOpenedUnits: string;
  remainingUnits: string;
  avgEntryPrice: string;
  realizedGross: string;
  realizedFees: string;
  realizedTaxes: string;
  realizedRebates: string;
  realizedFunding: string;
  realizedSwaps: string;
  realizedOtherCosts: string;
  realizedNet: string;
  currency: string;
  statementOnlyNet?: boolean;
  leverage?: string;
  marginMode?: MarginMode;
  plannedStopLoss?: string;
  plannedTarget?: string;
  plannedRisk?: string;
  realizedR?: string;
  strategy?: string;
  tags: string[];
  psychology?: string;
  notes?: string;
  screenshotRefs: string[];
  markPrice?: string;
  markPriceAsOfUtc?: string;
  editHistory: PositionEditEntry[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type CashEventType =
  | 'opening_balance'
  | 'deposit'
  | 'withdrawal'
  | 'transfer_in'
  | 'transfer_out'
  | 'funding_received'
  | 'funding_paid'
  | 'swap_received'
  | 'swap_paid'
  | 'liquidation_fee'
  | 'conversion_cost'
  | 'tds_withholding'
  | 'manual_adjustment'
  | 'realized_settlement';

export interface CashEvent {
  id: string;
  accountId: string;
  userId: string;
  positionId?: string;
  linkedTransferId?: string;
  separateFunding?: boolean;
  type: CashEventType;
  amount: string; // signed in eventCurrency (+ inflow, - outflow)
  currency: string;
  accountCurrencyAmount?: string;
  fxRateUsed?: string;
  fxSource?: string;
  occurredAtUtc: string;
  sourceTimezone: string;
  executionId?: string;
  reason?: string;
  isActual: boolean;
  importBatchId?: string;
  createdAt: string;
  version: number;
}

export interface FxRateEntry {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  asOfUtc: string;
  source: string;
  kind: 'settlement' | 'reporting';
}

export interface ImportBatch {
  id: string;
  accountId: string;
  userId: string;
  fileName: string;
  importedAtUtc: string;
  fillCount: number;
  cashEventCount: number;
  skippedDuplicates: number;
}

export interface GlobalMarketsStateData {
  schemaVersion: 1;
  userId: string;
  accounts: GlobalAccount[];
  contracts: ContractSpec[];
  positions: PositionRecord[];
  fills: FillRecord[];
  cashEvents: CashEvent[];
  fxRates: FxRateEntry[];
  importBatches: ImportBatch[];
  preferences: {
    defaultMarketScope: MarketScope;
    defaultPerpAccountId?: string;
    defaultForexAccountId?: string;
    displayTimezone: 'Asia/Kolkata' | 'UTC';
  };
  sync: {
    status: SyncStatus;
    lastSyncedAt?: string;
    lastError?: string;
    pendingOpsCount: number;
  };
  updatedAt: string;
}

export interface GlobalMarketsBackupEnvelope {
  format: 'tradediary_global_markets_backup';
  schemaVersion: 1;
  ownerUserId: string;
  exportedAtUtc: string;
  data: GlobalMarketsStateData;
}

export interface PendingSyncOp {
  id: string;
  entity: 'account' | 'contract' | 'position' | 'fill' | 'cash_event' | 'fx_rate' | 'import_batch';
  action: 'upsert' | 'delete';
  entityId: string;
  payload?: unknown;
  version: number;
  queuedAtUtc: string;
  retries: number;
  lastError?: string;
}
