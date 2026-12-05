import type { Trade } from '../types';
import { getTradeTaxCategory } from './taxCategory';

export interface SlabTier {
  label: string;
  chunk: number;
  ratePct: number;
  tax: number;
}

export interface ProgressiveTaxResult {
  tiers: SlabTier[];
  baseTax: number;
  rebate87A: number;
  marginalRelief: number;
  surcharge: number;
  cess: number;
  totalTax: number;
  effectiveRate: number;
}

export interface TaxComputation {
  tradesCount: number;
  stcgNet: number;
  ltcgNet: number;
  effectiveTaxableStcg: number;
  effectiveTaxableLtcg: number;
  ltcgExemptionUsed: number;
  unabsorbedStcl: number;
  unabsorbedLtcl: number;
  stcgTax: number;
  ltcgTax: number;
  totalCapitalGainsBaseTax: number;
  totalCapitalGainsTax: number;
  speculativeNet: number;
  nonSpeculativeNet: number;
  grossTaxableBusiness: number;
  netTaxableBusiness: number;
  unabsorbedSpecLoss: number;
  unabsorbedNonSpecLoss: number;
  setOffAgainstStcg: number;
  setOffAgainstLtcg: number;
  totalTaxableIncome: number;
  businessTaxCalc: ProgressiveTaxResult;
  totalEstimatedTax: number;
  netTaxPayableOrRefund: number;
  totalBrokerage: number;
  totalGovtTaxes: number;
  absolutePnlTurnover: number;
  optionSalePremiumTurnover: number;
  totalIcaiTurnover: number;
  requiresAudit: boolean;
  requiresBooksOfAccounts: boolean;
  recommendedItr: string;
  isBudget2025Plus: boolean;
  rebateLimit: number;
  isAdvanceTaxApplicable: boolean;
}

export const parseFyStartYear = (fy: string): number => {
  const match = fy.match(/(\d{4})/);
  return match ? parseInt(match[1], 10) : 2025;
};

export function calculateNewRegimeTax(
  businessIncome: number,
  stcgTaxable: number,
  ltcgTaxable: number,
  isBudget2025Plus: boolean
): {
  businessCalc: ProgressiveTaxResult;
  cgBaseTax: number;
  cgSurcharge: number;
  cgCess: number;
  cgTotalTax: number;
  combinedTotalTax: number;
} {
  const safeBiz = Math.max(0, businessIncome);
  const safeStcg = Math.max(0, stcgTaxable);
  const safeLtcg = Math.max(0, ltcgTaxable);
  const totalTaxableIncome = safeBiz + safeStcg + safeLtcg;

  const stcgBaseTax = safeStcg * 0.20; // Sec 111A (20%)
  const ltcgBaseTax = safeLtcg * 0.125; // Sec 112A (12.5%)
  const cgBaseTax = stcgBaseTax + ltcgBaseTax;

  const slabRanges = isBudget2025Plus
    ? [
        { limit: 400000, rate: 0, label: '₹0 - ₹4,00,000' },
        { limit: 800000, rate: 0.05, label: '₹4,00,001 - ₹8,00,000' },
        { limit: 1200000, rate: 0.10, label: '₹8,00,001 - ₹12,00,000' },
        { limit: 1600000, rate: 0.15, label: '₹12,00,001 - ₹16,00,000' },
        { limit: 2000000, rate: 0.20, label: '₹16,00,001 - ₹20,00,000' },
        { limit: 2400000, rate: 0.25, label: '₹20,00,001 - ₹24,00,000' },
        { limit: Infinity, rate: 0.30, label: 'Above ₹24,00,000' },
      ]
    : [
        { limit: 300000, rate: 0, label: '₹0 - ₹3,00,000' },
        { limit: 700000, rate: 0.05, label: '₹3,00,001 - ₹7,00,000' },
        { limit: 1000000, rate: 0.10, label: '₹7,00,001 - ₹10,00,000' },
        { limit: 1200000, rate: 0.15, label: '₹10,00,001 - ₹12,00,000' },
        { limit: 1500000, rate: 0.20, label: '₹12,00,001 - ₹15,00,000' },
        { limit: Infinity, rate: 0.30, label: 'Above ₹15,00,000' },
      ];

  const rebateLimit = isBudget2025Plus ? 1200000 : 700000;
  const maxRebate = isBudget2025Plus ? 60000 : 25000;

  let prevLimit = 0;
  let bizBaseTax = 0;
  const tiers: SlabTier[] = [];

  for (const slab of slabRanges) {
    if (safeBiz > prevLimit) {
      const chunk = Math.min(safeBiz, slab.limit) - prevLimit;
      const tax = chunk * slab.rate;
      bizBaseTax += tax;
      tiers.push({ label: slab.label, chunk, ratePct: slab.rate * 100, tax });
    }
    prevLimit = slab.limit;
  }

  // Sec 87A Rebate: evaluated against COMBINED totalTaxableIncome, applies only to normal slab tax (not 111A/112A)
  let rebate87A = 0;
  let marginalRelief = 0;
  let bizTaxAfterRebate = bizBaseTax;

  if (totalTaxableIncome > 0 && totalTaxableIncome <= rebateLimit) {
    rebate87A = Math.min(bizBaseTax, maxRebate);
    bizTaxAfterRebate = Math.max(0, bizBaseTax - rebate87A);
  } else if (safeBiz > 0 && totalTaxableIncome > rebateLimit) {
    const excessIncome = totalTaxableIncome - rebateLimit;
    const totalTaxBeforeRelief = bizBaseTax + cgBaseTax;
    if (totalTaxBeforeRelief > excessIncome && cgBaseTax <= excessIncome) {
      const targetBizTax = Math.max(0, excessIncome - cgBaseTax);
      if (bizBaseTax > targetBizTax) {
        marginalRelief = bizBaseTax - targetBizTax;
        bizTaxAfterRebate = targetBizTax;
      }
    }
  }

  // Surcharge evaluated on totalTaxableIncome (STCG/LTCG surcharge capped at 15%, New Regime max 25%)
  let bizSurchargeRate = 0;
  if (totalTaxableIncome > 5000000 && totalTaxableIncome <= 10000000) bizSurchargeRate = 0.10;
  else if (totalTaxableIncome > 10000000 && totalTaxableIncome <= 20000000) bizSurchargeRate = 0.15;
  else if (totalTaxableIncome > 20000000) bizSurchargeRate = 0.25;

  const cgSurchargeRate = Math.min(bizSurchargeRate, 0.15);

  const bizSurcharge = bizTaxAfterRebate * bizSurchargeRate;
  const bizCess = (bizTaxAfterRebate + bizSurcharge) * 0.04;
  const bizTotalTax = bizTaxAfterRebate + bizSurcharge + bizCess;

  const cgSurcharge = cgBaseTax * cgSurchargeRate;
  const cgCess = (cgBaseTax + cgSurcharge) * 0.04;
  const cgTotalTax = cgBaseTax + cgSurcharge + cgCess;

  return {
    businessCalc: {
      tiers,
      baseTax: bizBaseTax,
      rebate87A,
      marginalRelief,
      surcharge: bizSurcharge,
      cess: bizCess,
      totalTax: bizTotalTax,
      effectiveRate: safeBiz > 0 ? (bizTotalTax / safeBiz) * 100 : 0,
    },
    cgBaseTax,
    cgSurcharge,
    cgCess,
    cgTotalTax,
    combinedTotalTax: bizTotalTax + cgTotalTax,
  };
}

export function computeTaxSummary(
  scopedTrades: Trade[],
  selectedFY: string,
  allowableExpenses: number,
  advanceTaxPaid: number,
  tdsCredits: number
): TaxComputation {
  const fyStartYear = parseFyStartYear(selectedFY);
  const isBudget2025Plus = fyStartYear >= 2025;
  const rebateLimit = isBudget2025Plus ? 1200000 : 700000;

  // 1. Capital Gains (Sec 70(2) & 70(3) intra-head first, NO ₹1.25L exemption yet!)
  const stcgTrades = scopedTrades.filter((t) => getTradeTaxCategory(t) === 'STCG');
  const ltcgTrades = scopedTrades.filter((t) => getTradeTaxCategory(t) === 'LTCG');

  const stcgNet = stcgTrades.reduce((acc, t) => acc + t.netPnL, 0);
  const ltcgNet = ltcgTrades.reduce((acc, t) => acc + t.netPnL, 0);

  let preExemptionStcg = 0;
  let preExemptionLtcg = 0;
  let unabsorbedStcl = 0;
  let unabsorbedLtcl = 0;

  if (stcgNet >= 0 && ltcgNet >= 0) {
    preExemptionStcg = stcgNet;
    preExemptionLtcg = ltcgNet;
  } else if (stcgNet < 0 && ltcgNet >= 0) {
    const stcl = Math.abs(stcgNet);
    if (ltcgNet >= stcl) {
      preExemptionLtcg = ltcgNet - stcl;
    } else {
      unabsorbedStcl = stcl - ltcgNet;
    }
  } else if (stcgNet >= 0 && ltcgNet < 0) {
    // LTCL can NEVER offset STCG under Sec 70(3)
    preExemptionStcg = stcgNet;
    unabsorbedLtcl = Math.abs(ltcgNet);
  } else {
    unabsorbedStcl = Math.abs(stcgNet);
    unabsorbedLtcl = Math.abs(ltcgNet);
  }

  // 2. Business Income (Speculative vs Non-Speculative)
  const speculativeTrades = scopedTrades.filter((t) => getTradeTaxCategory(t) === 'SPECULATIVE');
  const nonSpeculativeTrades = scopedTrades.filter(
    (t) => getTradeTaxCategory(t) === 'NON_SPECULATIVE'
  );

  const speculativeNet = speculativeTrades.reduce((acc, t) => acc + t.netPnL, 0);
  const nonSpeculativeNet = nonSpeculativeTrades.reduce((acc, t) => acc + t.netPnL, 0);

  let grossTaxableBusiness = 0;
  let unabsorbedSpecLoss = 0;
  let remainingNonSpecLoss = 0;

  if (speculativeNet >= 0 && nonSpeculativeNet >= 0) {
    grossTaxableBusiness = speculativeNet + nonSpeculativeNet;
  } else if (speculativeNet < 0 && nonSpeculativeNet >= 0) {
    // Speculative loss CANNOT offset F&O profit (Sec 73)
    grossTaxableBusiness = nonSpeculativeNet;
    unabsorbedSpecLoss = Math.abs(speculativeNet);
  } else if (speculativeNet >= 0 && nonSpeculativeNet < 0) {
    const fnoLoss = Math.abs(nonSpeculativeNet);
    if (speculativeNet >= fnoLoss) {
      grossTaxableBusiness = speculativeNet - fnoLoss;
    } else {
      remainingNonSpecLoss = fnoLoss - speculativeNet;
    }
  } else {
    unabsorbedSpecLoss = Math.abs(speculativeNet);
    remainingNonSpecLoss = Math.abs(nonSpeculativeNet);
  }

  const netTaxableBusiness = Math.max(0, grossTaxableBusiness - allowableExpenses);

  // 3. Sec 71(2) Inter-head set-off: Non-speculative business loss offsets STCG/LTCG BEFORE ₹1.25L exemption
  let setOffAgainstStcg = 0;
  let setOffAgainstLtcg = 0;
  let unabsorbedNonSpecLoss = remainingNonSpecLoss;

  if (unabsorbedNonSpecLoss > 0 && preExemptionStcg > 0) {
    setOffAgainstStcg = Math.min(unabsorbedNonSpecLoss, preExemptionStcg);
    preExemptionStcg -= setOffAgainstStcg;
    unabsorbedNonSpecLoss -= setOffAgainstStcg;
  }
  if (unabsorbedNonSpecLoss > 0 && preExemptionLtcg > 0) {
    setOffAgainstLtcg = Math.min(unabsorbedNonSpecLoss, preExemptionLtcg);
    preExemptionLtcg -= setOffAgainstLtcg;
    unabsorbedNonSpecLoss -= setOffAgainstLtcg;
  }

  // 4. Sec 112A ₹1,25,000 LTCG Exemption applied AFTER Sec 71(2) set-off
  const effectiveTaxableStcg = preExemptionStcg;
  const ltcgExemptionUsed = Math.min(preExemptionLtcg, 125000);
  const effectiveTaxableLtcg = Math.max(0, preExemptionLtcg - 125000);

  const stcgTax = effectiveTaxableStcg * 0.20;
  const ltcgTax = effectiveTaxableLtcg * 0.125;

  const activeRes = calculateNewRegimeTax(
    netTaxableBusiness,
    effectiveTaxableStcg,
    effectiveTaxableLtcg,
    isBudget2025Plus
  );

  const totalEstimatedTax = activeRes.combinedTotalTax;
  const netTaxPayableOrRefund = totalEstimatedTax - advanceTaxPaid - tdsCredits;

  // 5. Charges & ICAI Sec 44AB Turnover
  const totalBrokerage = scopedTrades.reduce((acc, t) => acc + (t.brokerage || 0), 0);
  const totalGovtTaxes = scopedTrades.reduce((acc, t) => acc + (t.taxes || 0), 0);

  const fnoTrades = scopedTrades.filter((t) => getTradeTaxCategory(t) === 'NON_SPECULATIVE');
  const absolutePnlTurnover = fnoTrades.reduce((acc, t) => acc + Math.abs(t.netPnL), 0);
  const optionSalePremiumTurnover = fnoTrades.reduce((acc, t) => {
    const isOption =
      (t.optionType && t.optionType !== 'None') ||
      /CE|PE|CALL|PUT/i.test(t.symbol);
    if (!isOption) return acc;
    if (t.action === 'SELL') return acc + t.entryPrice * t.qty;
    if (t.action === 'BUY') return acc + t.exitPrice * t.qty;
    return acc;
  }, 0);

  const totalIcaiTurnover = absolutePnlTurnover + optionSalePremiumTurnover;
  const digitalAuditLimit = 100000000; // ₹10 Crore
  const requiresAudit = absolutePnlTurnover > digitalAuditLimit || totalIcaiTurnover > digitalAuditLimit;
  const requiresBooksOfAccounts =
    Math.abs(grossTaxableBusiness) > 250000 || absolutePnlTurnover > 2500000;

  let recommendedItr = 'ITR-1 (Sahaj)';
  if (
    speculativeTrades.length > 0 ||
    nonSpeculativeTrades.length > 0 ||
    grossTaxableBusiness !== 0 ||
    unabsorbedSpecLoss > 0 ||
    unabsorbedNonSpecLoss > 0
  ) {
    recommendedItr = 'ITR-3 (Business + Trading)';
  } else if (stcgTrades.length > 0 || ltcgTrades.length > 0) {
    recommendedItr = 'ITR-2 (Capital Gains)';
  }

  return {
    tradesCount: scopedTrades.length,
    stcgNet,
    ltcgNet,
    effectiveTaxableStcg,
    effectiveTaxableLtcg,
    ltcgExemptionUsed,
    unabsorbedStcl,
    unabsorbedLtcl,
    stcgTax,
    ltcgTax,
    totalCapitalGainsBaseTax: activeRes.cgBaseTax,
    totalCapitalGainsTax: activeRes.cgTotalTax,
    speculativeNet,
    nonSpeculativeNet,
    grossTaxableBusiness,
    netTaxableBusiness,
    unabsorbedSpecLoss,
    unabsorbedNonSpecLoss,
    setOffAgainstStcg,
    setOffAgainstLtcg,
    totalTaxableIncome: netTaxableBusiness + effectiveTaxableStcg + effectiveTaxableLtcg,
    businessTaxCalc: activeRes.businessCalc,
    totalEstimatedTax,
    netTaxPayableOrRefund,
    totalBrokerage,
    totalGovtTaxes,
    absolutePnlTurnover,
    optionSalePremiumTurnover,
    totalIcaiTurnover,
    requiresAudit,
    requiresBooksOfAccounts,
    recommendedItr,
    isBudget2025Plus,
    rebateLimit,
    isAdvanceTaxApplicable: totalEstimatedTax > 10000,
  };
}
