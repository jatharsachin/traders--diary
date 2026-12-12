export type PlanTier = 'free' | 'pro';
export type SubscriptionStatus = 'trialing' | 'active' | 'expired' | 'cancelled';

export interface SubscriptionSnapshot {
  personal?: boolean;
  pricing?: {freeMaxMonthlyTrades: number; freeMaxBrokerAccounts: number};
  plan: PlanTier;
  status: SubscriptionStatus;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
}

export const SAAS_PLANS = {
  free: {
    name: 'Free',
    monthlyInr: 0,
    yearlyInr: 0,
    maxMonthlyTrades: 30,
    maxBrokerAccounts: 1,
    features: [
      'Up to 30 trades / month',
      '1 Broker Account',
      'Dashboard & Calendar',
      'Local JSON Backup & Export (Always Free)',
    ],
  },
  pro: {
    name: 'Pro',
    quarterlyInr: 399,
    yearlyInr: 1499,
    trialDays: 30,
    maxMonthlyTrades: Infinity,
    maxBrokerAccounts: Infinity,
    features: [
      'Unlimited Trade Logs & Broker Accounts',
      '1-Month (30-Day) Free Pro Trial (No Card Needed)',
      'Cloud Sync & Multi-Device Access',
      'Taxation, ITR Helper & A4 PDF Reports',
      'Advanced Analytics & Psychology Audit',
    ],
  },
} as const;

export function isProEntitled(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()): boolean {
  if (!sub) return false;
  if (sub.plan === 'pro' && sub.status === 'active') {
    if (!sub.currentPeriodEnd) return true;
    const endMs = Date.parse(sub.currentPeriodEnd);
    return Number.isFinite(endMs) ? endMs > nowMs : false;
  }
  if (sub.status === 'trialing' && sub.trialEndsAt) {
    const trialMs = Date.parse(sub.trialEndsAt);
    return Number.isFinite(trialMs) && trialMs > nowMs;
  }
  return false;
}

export function getTrialDaysRemaining(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()): number {
  if (!sub || sub.status !== 'trialing' || !sub.trialEndsAt) return 0;
  const diff = Date.parse(sub.trialEndsAt) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getPlanLimits(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()) {
  const pro = isProEntitled(sub, nowMs);
  return {
    tier: (pro ? 'pro' : 'free') as PlanTier,
    isPro: pro,
    maxMonthlyTrades: pro || sub?.personal ? Infinity : sub?.pricing?.freeMaxMonthlyTrades ?? SAAS_PLANS.free.maxMonthlyTrades,
    maxBrokerAccounts: pro || sub?.personal ? Infinity : sub?.pricing?.freeMaxBrokerAccounts ?? SAAS_PLANS.free.maxBrokerAccounts,
    canViewExistingData: true, // Expired users can ALWAYS view historical data
    canExportOwnData: true, // User data is ALWAYS readable & exportable
    neverDeleteOnExpiry: true,
  };
}

export function canCreateTrade(
  sub: SubscriptionSnapshot | null | undefined,
  currentMonthTradeCount: number,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: string } {
  const limits = getPlanLimits(sub, nowMs);
  if (limits.isPro || currentMonthTradeCount < limits.maxMonthlyTrades) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Free plan allows up to ${limits.maxMonthlyTrades} new trades/month. Your existing trades remain readable & exportable.`,
  };
}

export function canCreateBrokerAccount(
  sub: SubscriptionSnapshot | null | undefined,
  currentBrokerCount: number,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: string } {
  const limits = getPlanLimits(sub, nowMs);
  if (limits.isPro || currentBrokerCount < limits.maxBrokerAccounts) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Free plan allows ${limits.maxBrokerAccounts} broker account. Upgrade to Pro for unlimited accounts; existing data stays safe.`,
  };
}

export function tradeAllowance(sub: SubscriptionSnapshot | null, existing: {date:string}[], incoming: {date:string}[]) {
  if (sub?.personal || isProEntitled(sub)) return;
  const counts = new Map<string, number>();
  for (const row of existing) {
    const key = row.date?.slice(0,7);
    counts.set(key,(counts.get(key) ?? 0)+1);
  }
  for (const row of incoming) {
    const key = row.date?.slice(0,7);
    const used = counts.get(key) ?? 0;
    const result = canCreateTrade(sub, used);
    if (!result.allowed) return result.reason;
    counts.set(key, used + 1);
  }
}
