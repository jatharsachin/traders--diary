import { it, expect } from 'vitest';
import { quotedPricing } from '../priceQuote';

const quote = { proQuarterlyInr:399, proYearlyInr:1499, trialDays:30, freeMaxMonthlyTrades:30, freeMaxBrokerAccounts:1, coupon:null };

it('uses the quoted yearly amount even on a legacy server', () => {
  expect(quotedPricing(quote).yearlyPriceInr).toBe(1499);
});

it('applies the same coupon to both plans and their monthly equivalents', () => {
  const pricing = quotedPricing(quote, {code:'TEST', discountType:'percent', discountValue:20});
  expect(pricing.yearlyPriceInr).toBe(1199);
  expect(pricing.quarterlyPriceInr).toBe(319);
  expect(pricing.effectiveYearlyMonthlyInr).toBe(99.92);
});
