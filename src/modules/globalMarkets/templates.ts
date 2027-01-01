/**
 * Built-in venue and contract templates.
 * Templates are NEVER auto-seeded into user storage; users explicitly create accounts/contracts.
 */

import type { ContractSpec, FeeScheduleVersion } from './types';

export interface VenueTemplate {
  id: string;
  name: string;
  initials: string;
  marketType: 'perpetual_futures' | 'forex';
  defaultCurrency: string;
  defaultTimezone: string;
  defaultFeeSchedule: FeeScheduleVersion;
  legalNote: string;
  feeSourceUrl?: string;
  policySourceUrl?: string;
}

export const SHARK_EXCHANGE_FEE_SCHEDULE: FeeScheduleVersion = {
  id: 'tpl-shark-futures-v1',
  version: 1,
  label: 'Shark Exchange Futures Base (Reference)',
  marketType: 'perpetual_futures',
  marketTab: 'USDT / INR Perpetual Futures',
  commissionMode: 'percent_notional',
  makerPct: '0.016',
  takerPct: '0.040',
  fixedFee: '0',
  minFee: '0',
  feeTaxPct: '18',
  taxInclusive: false,
  currency: 'USDT',
  tierOrDiscountNote: 'Base tier reference; verify your active INR/USDT tab and VIP tier on your contract note.',
  roundingDecimals: 6,
  sourceUrl: 'https://sharkexchange.in/fee-structure',
  checkedDate: '2027-01-01',
  effectiveFrom: '2027-01-01',
  verified: true,
  notes:
    'Published futures schedule reviewed on 2027-01-01: maker 0.016%, taker 0.040%, GST 18% separately on trading fees (not on funding). Editable reference only.',
};

export const VENUE_TEMPLATES: VenueTemplate[] = [
  {
    id: 'shark_exchange',
    name: 'Shark Exchange',
    initials: 'SE',
    marketType: 'perpetual_futures',
    defaultCurrency: 'USDT',
    defaultTimezone: 'Asia/Kolkata',
    defaultFeeSchedule: SHARK_EXCHANGE_FEE_SCHEDULE,
    legalNote:
      'Operated by Lightningnodes Technologies Pvt Ltd (FIU-IND VASP, VDA derivatives). NOT an authorised forex dealer and NOT a traditional Gold/Silver commodity exchange.',
    feeSourceUrl: 'https://sharkexchange.in/fee-structure',
    policySourceUrl: 'https://sharkexchange.in/legal/trading-policy',
  },
  ...['delta_india', 'coindcx'].map((id): VenueTemplate => {
    const delta = id === 'delta_india';
    const name = delta ? 'Delta Exchange India' : 'CoinDCX';
    const currency = delta ? 'INR' : 'USDT';
    const sourceUrl = delta ? 'https://www.delta.exchange/fees' : 'https://coindcx.com/fees/trading-fee';
    return {
      id, name, initials: delta ? 'DE' : 'CD', marketType: 'perpetual_futures',
      defaultCurrency: currency, defaultTimezone: 'Asia/Kolkata', feeSourceUrl: sourceUrl,
      legalNote: 'Base estimates only. Confirm product, tier, lot size and settlement against your statement.',
      defaultFeeSchedule: {
        ...SHARK_EXCHANGE_FEE_SCHEDULE, id: 'tpl-' + id + '-v1', label: name + ' base futures',
        marketTab: 'Perpetual futures', makerPct: '0.02', takerPct: '0.05', currency, sourceUrl,
        ...(delta ? {} : { metalMakerPct:'0.01', metalTakerPct:'0.01' }),
        tierOrDiscountNote:'Base tier before discounts', notes:'Check current product fees and taxes before logging.',
      },
    };
  }),
  {
    id: 'custom_perp',
    name: 'Custom Futures Exchange',
    initials: 'CF',
    marketType: 'perpetual_futures',
    defaultCurrency: 'USDT',
    defaultTimezone: 'UTC',
    defaultFeeSchedule: {
      id: 'tpl-custom-perp-v1',
      version: 1,
      label: 'Custom Perpetual Schedule (Draft)',
      marketType: 'perpetual_futures',
      marketTab: 'Custom',
      commissionMode: 'percent_notional',
      makerPct: '0',
      takerPct: '0',
      fixedFee: '0',
      minFee: '0',
      feeTaxPct: '0',
      taxInclusive: false,
      currency: 'USDT',
      roundingDecimals: 6,
      checkedDate: '2027-01-01',
      effectiveFrom: '2027-01-01',
      verified: false,
      notes: 'Enter verified maker/taker fees and tax rules from your exchange statement.',
    },
    legalNote: 'Custom venue template. Confirm contract specs and regulatory scope on your venue statement.',
  },
];

export const PERP_QUICK_PICK_TEMPLATES: ContractSpec[] = [
  {
    id: 'tpl-perp-btc',
    version: 1,
    venueId: 'shark_exchange',
    marketType: 'perpetual_futures',
    underlying: 'BTC',
    venueSymbol: 'BTCUSDT',
    contractType: 'linear_perpetual',
    baseUnit: 'BTC',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'base_units',
    unitsPerContract: '1',
    pricePrecision: 2,
    qtyPrecision: 6,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Linear BTC Perpetual Futures contract (not spot coin ownership) — confirm symbol & step on venue',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['qtyStep', 'minQty', 'tickSize'],
    notes: 'Confirm whether your account trades the USDT-margined or INR-margined BTC perpetual contract.',
  },
  {
    id: 'tpl-perp-gold',
    version: 1,
    venueId: 'custom_perp',
    marketType: 'perpetual_futures',
    underlying: 'XAU',
    venueSymbol: 'CONFIRM_SYMBOL',
    contractType: 'linear_perpetual',
    baseUnit: 'oz',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'contracts',
    unitsPerContract: '',
    pricePrecision: 2,
    qtyPrecision: 4,
    conversionConvention: 'manual_rate',
    settlementMethod: 'manual_statement',
    source: 'Draft template — Gold-linked token, XAU perpetual and forex/CFD symbols are NOT interchangeable',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['venueSymbol', 'unitsPerContract', 'qtyStep', 'minQty'],
    notes: 'Enter exact contract symbol and units per contract from your official venue contract specification.',
  },
  {
    id: 'tpl-perp-silver',
    version: 1,
    venueId: 'custom_perp',
    marketType: 'perpetual_futures',
    underlying: 'XAG',
    venueSymbol: 'CONFIRM_SYMBOL',
    contractType: 'linear_perpetual',
    baseUnit: 'oz',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'contracts',
    unitsPerContract: '',
    pricePrecision: 3,
    qtyPrecision: 4,
    conversionConvention: 'manual_rate',
    settlementMethod: 'manual_statement',
    source: 'Draft template — Confirm Silver contract multiplier and quote currency on your venue',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['venueSymbol', 'unitsPerContract', 'qtyStep', 'minQty'],
    notes: 'Do not assume a silver lot or contract size. Enter verified units per contract or use manual statement mode.',
  },
  {
    id: 'tpl-perp-eth',
    version: 1,
    venueId: 'shark_exchange',
    marketType: 'perpetual_futures',
    underlying: 'ETH',
    venueSymbol: 'ETHUSDT',
    contractType: 'linear_perpetual',
    baseUnit: 'ETH',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'base_units',
    unitsPerContract: '1',
    pricePrecision: 2,
    qtyPrecision: 5,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Linear ETH Perpetual Futures contract (not spot ETH) — confirm symbol & step on venue',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['qtyStep', 'minQty', 'tickSize'],
  },
  {
    id: 'tpl-perp-sol',
    version: 1,
    venueId: 'shark_exchange',
    marketType: 'perpetual_futures',
    underlying: 'SOL',
    venueSymbol: 'SOLUSDT',
    contractType: 'linear_perpetual',
    baseUnit: 'SOL',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'base_units',
    unitsPerContract: '1',
    pricePrecision: 2,
    qtyPrecision: 4,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Linear SOL Perpetual Futures contract (not spot SOL) — confirm symbol & step on venue',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['qtyStep', 'minQty', 'tickSize'],
  },
  {
    id: 'tpl-perp-xrp',
    version: 1,
    venueId: 'shark_exchange',
    marketType: 'perpetual_futures',
    underlying: 'XRP',
    venueSymbol: 'XRPUSDT',
    contractType: 'linear_perpetual',
    baseUnit: 'XRP',
    priceCurrency: 'USDT',
    settlementCurrency: 'USDT',
    marginCurrency: 'USDT',
    quantityMode: 'base_units',
    unitsPerContract: '1',
    pricePrecision: 4,
    qtyPrecision: 2,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Linear XRP Perpetual Futures contract (not spot XRP) — confirm symbol & step on venue',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: ['qtyStep', 'minQty', 'tickSize'],
  },
];

// No assumed symbol, price or multiplier for exchange-specific linear perpetuals.
export const CUSTOM_PERPETUAL: ContractSpec = {
  ...PERP_QUICK_PICK_TEMPLATES[1],
  id: 'custom-linear-perp', underlying: 'Custom', baseUnit: 'units',
  source: 'User-confirmed linear perpetual contract',
};

// Retained for compatibility tests of older journal calculations only.
export const FOREX_TEMPLATES: ContractSpec[] = [
  {
    id: 'tpl-fx-eurusd',
    version: 1,
    venueId: 'custom_forex',
    marketType: 'forex',
    underlying: 'EUR/USD',
    venueSymbol: 'EURUSD',
    contractType: 'spot_fx',
    baseUnit: 'EUR',
    priceCurrency: 'USD',
    settlementCurrency: 'USD',
    marginCurrency: 'USD',
    quantityMode: 'lots',
    unitsPerContract: '100000',
    pipSize: '0.0001',
    qtyStep: '0.01',
    minQty: '0.01',
    pricePrecision: 5,
    qtyPrecision: 2,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Editable standard FX template (verify lot size with your broker)',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: [],
  },
  {
    id: 'tpl-fx-gbpusd',
    version: 1,
    venueId: 'custom_forex',
    marketType: 'forex',
    underlying: 'GBP/USD',
    venueSymbol: 'GBPUSD',
    contractType: 'spot_fx',
    baseUnit: 'GBP',
    priceCurrency: 'USD',
    settlementCurrency: 'USD',
    marginCurrency: 'USD',
    quantityMode: 'lots',
    unitsPerContract: '100000',
    pipSize: '0.0001',
    qtyStep: '0.01',
    minQty: '0.01',
    pricePrecision: 5,
    qtyPrecision: 2,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Editable standard FX template (verify lot size with your broker)',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: [],
  },
  {
    id: 'tpl-fx-usdjpy',
    version: 1,
    venueId: 'custom_forex',
    marketType: 'forex',
    underlying: 'USD/JPY',
    venueSymbol: 'USDJPY',
    contractType: 'spot_fx',
    baseUnit: 'USD',
    priceCurrency: 'JPY',
    settlementCurrency: 'USD',
    marginCurrency: 'USD',
    quantityMode: 'lots',
    unitsPerContract: '100000',
    pipSize: '0.01',
    qtyStep: '0.01',
    minQty: '0.01',
    pricePrecision: 3,
    qtyPrecision: 2,
    conversionConvention: 'manual_rate',
    settlementMethod: 'cash_linear',
    source: 'Editable standard FX template (quote JPY requires conversion to account currency)',
    effectiveFrom: '2027-01-01',
    verified: false,
    missingFields: [],
  },
];

export function venueContracts(venueId: string, currency: string, rate: string): ContractSpec[] {
  const delta = venueId === 'delta_india';
  const quote = delta ? 'USD' : currency === 'USD' ? 'USD' : 'USDT';
  return [...PERP_QUICK_PICK_TEMPLATES.slice(0,3), CUSTOM_PERPETUAL].map((t,i) => {
    const custom = i === 3;
    const unit = delta ? ['BTC','XAUT','SLVON'][i] : t.underlying;
    const symbol = custom ? 'CONFIRM_SYMBOL' : delta ? unit + 'USD'
      : venueId === 'coindcx' ? 'B-' + unit + '_USDT' : unit + quote;
    const lots = delta || custom;
    return {
      ...t, venueId, venueSymbol:symbol, baseUnit: custom ? 'units' : unit,
      quantityMode:lots ? 'contracts' : 'base_units',
      unitsPerContract:custom ? '' : delta ? ['0.001','0.001','0.1'][i] : '1',
      minQty:delta && !custom ? '1' : undefined, qtyStep:delta && !custom ? '1' : undefined,
      priceCurrency:quote, settlementCurrency:currency, marginCurrency:currency,
      settlementRate:currency === quote ? undefined : rate,
      settlementMethod:custom ? 'manual_statement' : 'cash_linear',
      source: 'Venue preset. Check against exchange statement.',
      missingFields:custom ? ['venueSymbol','unitsPerContract'] : [],
    };
  });
}
