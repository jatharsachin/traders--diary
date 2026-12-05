/**
 * Official NSE & BSE Index Expiry Calendar Rules
 * Fetch Date: 2026-12-05
 * Sources:
 *  - NSE Contract Specifications: https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications
 *  - BSE Contract Index: https://www.bseindia.com/static/markets/derivatives/derireports/contractindex
 */

export interface IndexExpiryRule {
  symbolRoot: string;
  exchange: 'NSE' | 'BSE';
  /** 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat */
  expiryDayOfWeek: number;
  hasWeekly: boolean;
  hasMonthly: boolean;
  sourceUrl: string;
  fetchedAt: string;
}

export const OFFICIAL_EXPIRY_RULES: IndexExpiryRule[] = [
  {
    symbolRoot: 'BANKNIFTY',
    exchange: 'NSE',
    expiryDayOfWeek: 2, // Tuesday (monthly only)
    hasWeekly: false,
    hasMonthly: true,
    sourceUrl: 'https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'FINNIFTY',
    exchange: 'NSE',
    expiryDayOfWeek: 2, // Tuesday (monthly only)
    hasWeekly: false,
    hasMonthly: true,
    sourceUrl: 'https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'MIDCPNIFTY',
    exchange: 'NSE',
    expiryDayOfWeek: 2, // Tuesday (monthly only)
    hasWeekly: false,
    hasMonthly: true,
    sourceUrl: 'https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'NIFTYNXT50',
    exchange: 'NSE',
    expiryDayOfWeek: 2, // Tuesday (monthly only)
    hasWeekly: false,
    hasMonthly: true,
    sourceUrl: 'https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'NIFTY',
    exchange: 'NSE',
    expiryDayOfWeek: 2, // Tuesday (weekly + monthly)
    hasWeekly: true,
    hasMonthly: true,
    sourceUrl: 'https://www.nseindia.in/static/products-services/equity-derivatives-contract-specifications',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'SENSEX',
    exchange: 'BSE',
    expiryDayOfWeek: 4, // Thursday (weekly + monthly)
    hasWeekly: true,
    hasMonthly: true,
    sourceUrl: 'https://www.bseindia.com/static/markets/derivatives/derireports/contractindex',
    fetchedAt: '2026-12-05',
  },
  {
    symbolRoot: 'BANKEX',
    exchange: 'BSE',
    expiryDayOfWeek: 4, // Thursday (monthly only)
    hasWeekly: false,
    hasMonthly: true,
    sourceUrl: 'https://www.bseindia.com/static/markets/derivatives/derireports/contractindex',
    fetchedAt: '2026-12-05',
  },
];

// Official NSE/BSE market holidays (YYYY-MM-DD) — to be populated from official NSE holiday circular (NEEDS A NUMBER)
export const OFFICIAL_MARKET_HOLIDAYS: string[] = [];
