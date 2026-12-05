import type { Trade } from '../types';
import { getTradeTaxCategory } from './taxCategory';
import { isOptionContract } from './taxEngine';
import { getTaxRuleForFY, type FYTaxRule } from '../data/taxRules';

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
  auditStatus: 'Not likely' | 'Likely - check with CA';
  requiresBooksOfAccounts: boolean;
  recommendedItr: string;
  isBudget2025Plus: boolean;
  rebateLimit: number;
  rebate87ANeedsCaReview: boolean;
  turnoverMethodNeedsCaReview: boolean;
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
  fyRuleOrBudgetFlag: FYTaxRule | boolean,
  cgBaseTaxOverride?: number
): {
  businessCalc: ProgressiveTaxResult;
  cgBaseTax: number;
  cgSurcharge: number;
  cgCess: number;
  cgTotalTax: number;
  combinedTotalTax: number;
} {
  const rule: FYTaxRule =
    typeof fyRuleOrBudgetFlag === 'boolean'
      ? getTaxRuleForFY(fyRuleOrBudgetFlag ? 'FY 2025-26' : 'FY 2024-25')
      : fyRuleOrBudgetFlag;

  const safeBiz = Math.max(0, businessIncome);
  const safeStcg = Math.max(0, stcgTaxable);
  const safeLtcg = Math.max(0, ltcgTaxable);
  const totalTaxableIncome = safeBiz + safeStcg + safeLtcg;

  const stcgBaseTax = safeStcg * rule.stcg111ARate;
  const ltcgBaseTax = safeLtcg * rule.ltcg112ARate;
  const cgBaseTax = cgBaseTaxOverride !== undefined ? cgBaseTaxOverride : stcgBaseTax + ltcgBaseTax;

  const slabRanges = rule.slabs;
  const rebateLimit = rule.rebate87ALimit;
  const maxRebate = rule.rebate87AMax;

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
  for (const band of rule.surchargeBands) {
    if (totalTaxableIncome > band.minIncome && totalTaxableIncome <= band.maxIncome) {
      bizSurchargeRate = band.rate;
      break;
    }
  }

  const cgSurchargeRate = Math.min(bizSurchargeRate, rule.cgSurchargeCap);

  const bizSurcharge = bizTaxAfterRebate * bizSurchargeRate;
  const bizCess = (bizTaxAfterRebate + bizSurcharge) * rule.cessRate;
  const bizTotalTax = bizTaxAfterRebate + bizSurcharge + bizCess;

  const cgSurcharge = cgBaseTax * cgSurchargeRate;
  const cgCess = (cgBaseTax + cgSurcharge) * rule.cessRate;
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

function computeSplitCgTax(
  trades: Trade[],
  effectiveTaxable: number,
  rule: FYTaxRule,
  kind: 'STCG' | 'LTCG'
): number {
  if (effectiveTaxable <= 0) return 0;
  const postRate = kind === 'STCG' ? rule.stcg111ARate : rule.ltcg112ARate;
  const preRate = kind === 'STCG' ? rule.preChangeStcg111ARate : rule.preChangeLtcg112ARate;
  if (!rule.rateChangeDate || preRate === undefined) {
    return effectiveTaxable * postRate;
  }

  const splitDate = rule.rateChangeDate;
  let preNet = 0;
  let postNet = 0;
  for (const t of trades) {
    const txDate = t.exitDate || t.date;
    if (txDate < splitDate) preNet += t.netPnL;
    else postNet += t.netPnL;
  }

  if (preNet <= 0) return effectiveTaxable * postRate;
  if (postNet <= 0) return effectiveTaxable * preRate;

  // Allocate taxable gain up to preNet at preRate, remainder at postRate (or proportional if reduced by set-off)
  const prePortion = Math.min(effectiveTaxable, preNet);
  const postPortion = Math.max(0, effectiveTaxable - prePortion);
  return prePortion * preRate + postPortion * postRate;
}

export function computeTaxSummary(
  scopedTrades: Trade[],
  selectedFY: string,
  allowableExpenses: number,
  advanceTaxPaid: number,
  tdsCredits: number
): TaxComputation {
  const rule = getTaxRuleForFY(selectedFY);
  const isBudget2025Plus = rule.startYear >= 2025;
  const rebateLimit = rule.rebate87ALimit;

  // 1. Capital Gains (Sec 70(2) & 70(3) intra-head first, NO LTCG exemption yet!)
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

  // 3. Sec 71(2) Inter-head set-off: Non-speculative business loss offsets STCG/LTCG BEFORE LTCG exemption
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

  // 4. Sec 112A LTCG Exemption applied AFTER Sec 71(2) set-off (from FY taxRules)
  const effectiveTaxableStcg = preExemptionStcg;
  const ltcgExemptionUsed = Math.min(preExemptionLtcg, rule.ltcg112AExemption);
  const effectiveTaxableLtcg = Math.max(0, preExemptionLtcg - rule.ltcg112AExemption);

  const stcgTax = computeSplitCgTax(stcgTrades, effectiveTaxableStcg, rule, 'STCG');
  const ltcgTax = computeSplitCgTax(ltcgTrades, effectiveTaxableLtcg, rule, 'LTCG');

  const activeRes = calculateNewRegimeTax(
    netTaxableBusiness,
    effectiveTaxableStcg,
    effectiveTaxableLtcg,
    rule,
    stcgTax + ltcgTax
  );

  const totalEstimatedTax = activeRes.combinedTotalTax;
  const netTaxPayableOrRefund = totalEstimatedTax - advanceTaxPaid - tdsCredits;

  // 5. Charges & ICAI Sec 44AB Turnover (strict option detection via isOptionContract)
  const totalBrokerage = scopedTrades.reduce((acc, t) => acc + (t.brokerage || 0), 0);
  const totalGovtTaxes = scopedTrades.reduce((acc, t) => acc + (t.taxes || 0), 0);

  const fnoTrades = scopedTrades.filter((t) => getTradeTaxCategory(t) === 'NON_SPECULATIVE');
  const absolutePnlTurnover = fnoTrades.reduce((acc, t) => acc + Math.abs(t.netPnL), 0);
  const optionSalePremiumTurnover = fnoTrades.reduce((acc, t) => {
    const isOption = isOptionContract(t.optionType, t.symbol);
    if (!isOption) return acc;
    if (t.action === 'SELL') return acc + t.entryPrice * t.qty;
    if (t.action === 'BUY') return acc + t.exitPrice * t.qty;
    return acc;
  }, 0);

  const totalIcaiTurnover = absolutePnlTurnover + optionSalePremiumTurnover;
  const digitalAuditLimit = 100000000; // ₹10 Crore (<=5% cash condition)
  const requiresAudit = absolutePnlTurnover > digitalAuditLimit || totalIcaiTurnover > digitalAuditLimit;
  const auditStatus: 'Not likely' | 'Likely - check with CA' = requiresAudit
    ? 'Likely - check with CA'
    : 'Not likely';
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
    auditStatus,
    requiresBooksOfAccounts,
    recommendedItr,
    isBudget2025Plus,
    rebateLimit,
    rebate87ANeedsCaReview: effectiveTaxableStcg > 0 || effectiveTaxableLtcg > 0,
    turnoverMethodNeedsCaReview: true,
    isAdvanceTaxApplicable: totalEstimatedTax > 10000,
  };
}
