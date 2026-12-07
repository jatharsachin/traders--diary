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

// Official NSE/BSE market holidays (YYYY-MM-DD) — fetched 2026-12-07 from https://www.nseindia.com/resources/exchange-communication-holidays
export const OFFICIAL_MARKET_HOLIDAYS: string[] = [
  // 2025
  '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10', '2025-04-14',
  '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27', '2025-10-02',
  '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
  // 2026
  '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
  '2026-04-14', '2026-05-01', '2026-05-28', '2026-06-26', '2026-09-14',
  '2026-10-02', '2026-10-20', '2026-11-10', '2026-11-24', '2026-12-25',
];
