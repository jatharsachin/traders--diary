import {computePlanPricing} from './subscriptionEntitlements';
import {getSupabaseClient} from './supabaseClient';
import type {AdminPricingConfig} from './adminSaaS';
import {applyCouponDiscount} from './subscriptionFlow';

export type Coupon = {code:string;discountType:'percent'|'flat_inr';discountValue:number};
export type Quote = AdminPricingConfig & {coupon:Coupon|null};

export async function getQuote(code='LAUNCH20'):Promise<Quote> {
  const client=getSupabaseClient();
  if(!client) throw Error('Pricing unavailable');
  const {data,error}=await client.rpc('td_pricing',{p_code:code});
  if(error || !data?.proQuarterlyInr || !data.proYearlyInr) throw Error('Pricing unavailable');
  return data;
}
export function priceFor(base:number, coupon:Coupon|null) {
  return coupon ? applyCouponDiscount(base,coupon.discountType,coupon.discountValue) : base;
}

// The server has already resolved manual overrides and legacy pricing.
export function quotedPricing(q: Quote, coupon: Coupon | null = q.coupon) {
  return computePlanPricing({
    quarterlyPriceInr: priceFor(q.proQuarterlyInr, coupon),
    quarterlyMonths: q.quarterlyMonths,
    yearlyMonths: q.yearlyMonths,
    autoCalculateYearly: false,
    manualYearlyOverrideInr: priceFor(q.proYearlyInr, coupon),
  });
}
