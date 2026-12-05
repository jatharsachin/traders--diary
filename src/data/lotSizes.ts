/**
 * Official NSE & BSE Index Lot Sizes (Date-Aware)
 * Fetch Date: 2026-12-05
 * Sources:
 *  - NSE Permitted Lot Size CSV: https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv
 *  - BSE Equity Derivatives Contract Index: https://www.bseindia.com/static/markets/derivatives/derireports/contractindex
 */

export interface LotSizeEntry {
  symbolRoot: string;
  lotSize: number | null;
  effectiveFrom: string;
  sourceUrl: string | null;
  fetchedAt: string | null;
}

export const OFFICIAL_LOT_SIZES: LotSizeEntry[] = [
  {
    symbolRoot: 'NIFTY',
    lotSize: 65,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'BANKNIFTY',
    lotSize: 30,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'FINNIFTY',
    lotSize: 60,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'MIDCPNIFTY',
    lotSize: 120,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'NIFTYNXT50',
    lotSize: 25,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'SENSEX',
    lotSize: 20,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://www.bseindia.com/static/markets/derivatives/derireports/contractindex',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'BANKEX',
    lotSize: 30,
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://www.bseindia.com/static/markets/derivatives/derireports/contractindex',
    fetchedAt: '2026-12-05',
  },
  // MCX & Currency lot sizes not fetched from official MCX/NSE CDS pages yet -> null (NEEDS A NUMBER)
  { symbolRoot: 'CRUDEOILM', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
  { symbolRoot: 'CRUDEOIL', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
  { symbolRoot: 'GOLDM', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
  { symbolRoot: 'GOLD', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
  { symbolRoot: 'SILVERM', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
  { symbolRoot: 'SILVER', lotSize: null, effectiveFrom: '2026-01-01', sourceUrl: null, fetchedAt: null },
];
