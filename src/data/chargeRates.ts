/**
 * Official Indian Stock Market Regulatory & Broker Charge Rates
 * Fetch Date: 2026-12-05
 * Sources:
 *  - Zerodha Charges: https://zerodha.com/charges/
 *  - Dhan Pricing: https://dhan.co/pricing/
 */

export interface SourcedRate<T = number | null> {
  value: T;
  effectiveFrom: string;
  sourceUrl: string;
  fetchedAt: string;
}

export const STATUTORY_RATES = {
  equityDelivery: {
    sttBuyRate: { value: 0.001, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    sttSellRate: { value: 0.001, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.0000307, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    bseExchangeTxRate: { value: 0.0000375, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00015, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
  },
  equityIntraday: {
    sttSellRate: { value: 0.00025, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.0000307, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    bseExchangeTxRate: { value: 0.0000375, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00003, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
  },
  foFutures: {
    sttSellRate: { value: 0.0005, effectiveFrom: '2026-04-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.0000183, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    bseExchangeTxRate: { value: 0, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00002, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
  },
  foOptions: {
    sttSellRate: { value: 0.0015, effectiveFrom: '2026-04-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.0003553, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    bseExchangeTxRate: { value: 0.000325, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00003, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-equities', fetchedAt: '2026-12-05' },
  },
  commodityFutures: {
    cttSellRate: { value: 0.0001, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
    mcxExchangeTxRate: { value: 0.000021, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00002, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
  },
  commodityOptions: {
    cttSellRate: { value: 0.0005, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
    mcxExchangeTxRate: { value: 0.000418, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.00003, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-commodities', fetchedAt: '2026-12-05' },
  },
  currencyFutures: {
    sttSellRate: { value: 0, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.0000035, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.000001, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
  },
  currencyOptions: {
    sttSellRate: { value: 0, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
    nseExchangeTxRate: { value: 0.000311, effectiveFrom: '2024-10-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
    stampDutyBuyRate: { value: 0.000001, effectiveFrom: '2020-07-01', sourceUrl: 'https://zerodha.com/charges/#tab-currency', fetchedAt: '2026-12-05' },
  },
  sebiTurnoverFeeRate: {
    value: 0.000001, // Rs 10 per crore
    effectiveFrom: '2021-10-01',
    sourceUrl: 'https://zerodha.com/charges/#tab-equities',
    fetchedAt: '2026-12-05',
  },
  gstRate: {
    value: 0.18,
    effectiveFrom: '2017-07-01',
    sourceUrl: 'https://zerodha.com/charges/#tab-equities',
    fetchedAt: '2026-12-05',
  },
} as const;

export interface OfficialBrokerSchedule {
  deliveryRatePct: number | null;
  deliveryMaxFee: number | null;
  intradayRatePct: number | null;
  intradayMaxFee: number | null;
  futuresRatePct: number | null;
  futuresMaxFee: number | null;
  optionsFlatFee: number | null;
  sourceUrl: string | null;
  fetchedAt: string | null;
  needsReviewNote?: string;
}

export const OFFICIAL_BROKER_SCHEDULES: Record<string, OfficialBrokerSchedule> = {
  Zerodha: {
    deliveryRatePct: 0,
    deliveryMaxFee: 0,
    intradayRatePct: 0.03,
    intradayMaxFee: 20,
    futuresRatePct: 0.03,
    futuresMaxFee: 20,
    optionsFlatFee: 20,
    sourceUrl: 'https://zerodha.com/charges/#tab-equities',
    fetchedAt: '2026-12-05',
  },
  Dhan: {
    deliveryRatePct: 0,
    deliveryMaxFee: 0,
    intradayRatePct: 0.03,
    intradayMaxFee: 20,
    futuresRatePct: 0, // Flat Rs 20 per executed order on Dhan Equity Futures
    futuresMaxFee: 20,
    optionsFlatFee: 20,
    sourceUrl: 'https://dhan.co/pricing/',
    fetchedAt: '2026-12-05',
  },
  Groww: {
    deliveryRatePct: null,
    deliveryMaxFee: null,
    intradayRatePct: null,
    intradayMaxFee: null,
    futuresRatePct: null,
    futuresMaxFee: null,
    optionsFlatFee: null,
    sourceUrl: null,
    fetchedAt: null,
    needsReviewNote: 'Needs CA/Broker review (min ₹5 floor on equity orders)',
  },
  'Angel One': {
    deliveryRatePct: null,
    deliveryMaxFee: null,
    intradayRatePct: null,
    intradayMaxFee: null,
    futuresRatePct: null,
    futuresMaxFee: null,
    optionsFlatFee: null,
    sourceUrl: null,
    fetchedAt: null,
    needsReviewNote: 'Needs CA/Broker review (min ₹5 floor / tiered plans)',
  },
  Upstox: {
    deliveryRatePct: null, // ₹20 flat or 2.5% min cap
    deliveryMaxFee: 20,
    intradayRatePct: 0.10,
    intradayMaxFee: 20,
    futuresRatePct: 0.05,
    futuresMaxFee: 20,
    optionsFlatFee: 20,
    sourceUrl: 'https://upstox.com/brokerage-charges/',
    fetchedAt: '2026-12-07',
    needsReviewNote: 'Delivery has 2.5% / ₹20 conditional cap — verify with broker',
  },
  Fyers: {
    deliveryRatePct: 0.30,
    deliveryMaxFee: 20,
    intradayRatePct: 0.03,
    intradayMaxFee: 20,
    futuresRatePct: 0.03,
    futuresMaxFee: 20,
    optionsFlatFee: 20,
    sourceUrl: 'https://fyers.in/pricing/',
    fetchedAt: '2026-12-07',
  },
  'Kotak Neo': {
    deliveryRatePct: null,
    deliveryMaxFee: null,
    intradayRatePct: null,
    intradayMaxFee: null,
    futuresRatePct: null,
    futuresMaxFee: null,
    optionsFlatFee: null,
    sourceUrl: null,
    fetchedAt: null,
    needsReviewNote: 'Needs CA/Broker review (Trade Free vs standard plan)',
  },
};
