export interface TaxSlabRule {
  limit: number;
  rate: number;
  label: string;
}

export interface SurchargeBand {
  minIncome: number;
  maxIncome: number;
  rate: number;
}

export interface FYTaxRule {
  fy: string;
  startYear: number;
  slabs: TaxSlabRule[];
  rebate87ALimit: number;
  rebate87AMax: number;
  stcg111ARate: number;
  ltcg112ARate: number;
  ltcg112AExemption: number;
  rateChangeDate?: string; // YYYY-MM-DD (e.g. 2024-07-23)
  preChangeStcg111ARate?: number;
  preChangeLtcg112ARate?: number;
  surchargeBands: SurchargeBand[];
  cgSurchargeCap: number;
  cessRate: number;
  sourceUrl: string;
  sourceLabel: string;
  needsCaReview?: boolean;
}

const NEW_REGIME_SURCHARGE_BANDS: SurchargeBand[] = [
  { minIncome: 5000000, maxIncome: 10000000, rate: 0.10 },
  { minIncome: 10000000, maxIncome: 20000000, rate: 0.15 },
  { minIncome: 20000000, maxIncome: Infinity, rate: 0.25 },
];

export const TAX_RULES_BY_FY: Record<string, FYTaxRule> = {
  'FY 2023-24': {
    fy: 'FY 2023-24',
    startYear: 2023,
    slabs: [
      { limit: 300000, rate: 0, label: '₹0 - ₹3,00,000' },
      { limit: 600000, rate: 0.05, label: '₹3,00,001 - ₹6,00,000' },
      { limit: 900000, rate: 0.10, label: '₹6,00,001 - ₹9,00,000' },
      { limit: 1200000, rate: 0.15, label: '₹9,00,001 - ₹12,00,000' },
      { limit: 1500000, rate: 0.20, label: '₹12,00,001 - ₹15,00,000' },
      { limit: Infinity, rate: 0.30, label: 'Above ₹15,00,000' },
    ],
    rebate87ALimit: 700000,
    rebate87AMax: 25000,
    stcg111ARate: 0.15,
    ltcg112ARate: 0.10,
    ltcg112AExemption: 100000,
    surchargeBands: NEW_REGIME_SURCHARGE_BANDS,
    cgSurchargeCap: 0.15,
    cessRate: 0.04,
    sourceUrl: 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1',
    sourceLabel: 'Income Tax Dept (Sec 115BAC / Finance Act 2023)',
  },
  'FY 2024-25': {
    fy: 'FY 2024-25',
    startYear: 2024,
    slabs: [
      { limit: 300000, rate: 0, label: '₹0 - ₹3,00,000' },
      { limit: 700000, rate: 0.05, label: '₹3,00,001 - ₹7,00,000' },
      { limit: 1000000, rate: 0.10, label: '₹7,00,001 - ₹10,00,000' },
      { limit: 1200000, rate: 0.15, label: '₹10,00,001 - ₹12,00,000' },
      { limit: 1500000, rate: 0.20, label: '₹12,00,001 - ₹15,00,000' },
      { limit: Infinity, rate: 0.30, label: 'Above ₹15,00,000' },
    ],
    rebate87ALimit: 700000,
    rebate87AMax: 25000,
    stcg111ARate: 0.20,
    ltcg112ARate: 0.125,
    ltcg112AExemption: 125000,
    rateChangeDate: '2024-07-23',
    preChangeStcg111ARate: 0.15,
    preChangeLtcg112ARate: 0.10,
    surchargeBands: NEW_REGIME_SURCHARGE_BANDS,
    cgSurchargeCap: 0.15,
    cessRate: 0.04,
    sourceUrl: 'https://incometaxindia.gov.in/',
    sourceLabel: 'Income Tax India & Finance (No. 2) Act 2024 (23 Jul 2024 split)',
  },
  'FY 2025-26': {
    fy: 'FY 2025-26',
    startYear: 2025,
    slabs: [
      { limit: 400000, rate: 0, label: '₹0 - ₹4,00,000' },
      { limit: 800000, rate: 0.05, label: '₹4,00,001 - ₹8,00,000' },
      { limit: 1200000, rate: 0.10, label: '₹8,00,001 - ₹12,00,000' },
      { limit: 1600000, rate: 0.15, label: '₹12,00,001 - ₹16,00,000' },
      { limit: 2000000, rate: 0.20, label: '₹16,00,001 - ₹20,00,000' },
      { limit: 2400000, rate: 0.25, label: '₹20,00,001 - ₹24,00,000' },
      { limit: Infinity, rate: 0.30, label: 'Above ₹24,00,000' },
    ],
    rebate87ALimit: 1200000,
    rebate87AMax: 60000,
    stcg111ARate: 0.20,
    ltcg112ARate: 0.125,
    ltcg112AExemption: 125000,
    surchargeBands: NEW_REGIME_SURCHARGE_BANDS,
    cgSurchargeCap: 0.15,
    cessRate: 0.04,
    sourceUrl: 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1',
    sourceLabel: 'Income Tax Dept (Finance Act 2025)',
  },
  'FY 2026-27': {
    fy: 'FY 2026-27',
    startYear: 2026,
    slabs: [
      { limit: 400000, rate: 0, label: '₹0 - ₹4,00,000' },
      { limit: 800000, rate: 0.05, label: '₹4,00,001 - ₹8,00,000' },
      { limit: 1200000, rate: 0.10, label: '₹8,00,001 - ₹12,00,000' },
      { limit: 1600000, rate: 0.15, label: '₹12,00,001 - ₹16,00,000' },
      { limit: 2000000, rate: 0.20, label: '₹16,00,001 - ₹20,00,000' },
      { limit: 2400000, rate: 0.25, label: '₹20,00,001 - ₹24,00,000' },
      { limit: Infinity, rate: 0.30, label: 'Above ₹24,00,000' },
    ],
    rebate87ALimit: 1200000,
    rebate87AMax: 60000,
    stcg111ARate: 0.20,
    ltcg112ARate: 0.125,
    ltcg112AExemption: 125000,
    surchargeBands: NEW_REGIME_SURCHARGE_BANDS,
    cgSurchargeCap: 0.15,
    cessRate: 0.04,
    sourceUrl: 'https://www.incometax.gov.in/',
    sourceLabel: 'Income Tax Dept (FY 2026-27 / AY 2027-28)',
  },
};

export function getTaxRuleForFY(fy: string): FYTaxRule {
  if (TAX_RULES_BY_FY[fy]) return TAX_RULES_BY_FY[fy];
  const match = fy.match(/(\d{4})/);
  const startYear = match ? parseInt(match[1], 10) : 2025;
  if (startYear <= 2023) return TAX_RULES_BY_FY['FY 2023-24'];
  if (startYear === 2024) return TAX_RULES_BY_FY['FY 2024-25'];
  if (startYear === 2025) return TAX_RULES_BY_FY['FY 2025-26'];
  return TAX_RULES_BY_FY['FY 2026-27'];
}
