export type PlanTier = 'free' | 'pro';
export type SubscriptionStatus = 'trialing' | 'active' | 'expired' | 'cancelled';

export type AccountAccessState =
  | 'OWNER_LIFETIME'
  | 'TRIAL_ACTIVE'
  | 'TRIAL_EXPIRED'
  | 'PAYMENT_PENDING'
  | 'SUBSCRIPTION_ACTIVE'
  | 'SUBSCRIPTION_EXPIRED'
  | 'SUSPENDED'
  | 'COMPLIMENTARY_ACCESS';

export type SubscriptionAction =
  | 'login'
  | 'view_trades'
  | 'view_settings'
  | 'view_billing'
  | 'view_payment_history'
  | 'download_receipt'
  | 'export_data'
  | 'upgrade_or_renew'
  | 'request_deletion'
  | 'contact_support'
  | 'create_trade'
  | 'edit_trade'
  | 'import_broker_trades'
  | 'sync_broker_accounts'
  | 'generate_advanced_analytics'
  | 'create_journal_entry'
  | 'modify_ledger'
  | 'modify_investments'
  | 'modify_strategies'
  | 'modify_contract_notes'
  | 'import_or_restore'
  | 'clear_fy_data';

export interface ExpiryRestrictionsConfig {
  blockCreateTrade?: boolean;
  blockEditTrade?: boolean;
  blockBrokerImport?: boolean;
  blockBrokerSync?: boolean;
  blockAdvancedAnalytics?: boolean;
  blockJournalEntry?: boolean;
}

export interface SubscriptionPricingHint {
  proQuarterlyInr?: number;
  proYearlyInr?: number;
  quarterlyMonths?: number;
  yearlyMonths?: number;
  yearlyFreeMonths?: number;
  autoCalculateYearly?: boolean;
  yearlyManualOverrideInr?: number | null;
  trialDays?: number;
  trialEnabled?: boolean;
  reminderDays?: number[];
  expiryRestrictions?: ExpiryRestrictionsConfig;
  enforcementEnabled?: boolean;
  planSwitchPolicy?: 'preserve_remaining' | 'immediate_reset';
  freeMaxMonthlyTrades?: number;
  freeMaxBrokerAccounts?: number;
}

export interface SubscriptionSnapshot {
  personal?: boolean;
  staff?: boolean;
  isOwnerLifetime?: boolean;
  isBlocked?: boolean;
  accessState?: AccountAccessState;
  pricing?: SubscriptionPricingHint;
  plan: PlanTier;
  status: SubscriptionStatus;
  billingCycle?: 'quarterly' | 'yearly' | null;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
}

export interface PlanPricingInput {
  quarterlyPriceInr?: number;
  quarterlyMonths?: number;
  yearlyMonths?: number;
  freeMonthsWithYearly?: number;
  autoCalculateYearly?: boolean;
  manualYearlyOverrideInr?: number | null;
}

export interface ComputedPlanPricing {
  quarterlyPriceInr: number;
  quarterlyMonths: number;
  quarterlyPaise: number;
  effectiveQuarterlyMonthlyInr: number;
  regularAnnualEquivalentInr: number;
  yearlyMonths: number;
  freeMonthsWithYearly: number;
  yearlyPriceInr: number;
  yearlyPaise: number;
  effectiveYearlyMonthlyInr: number;
  yearlySavingsInr: number;
  yearlySavingsPercent: number;
  autoCalculated: boolean;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Dynamically calculates Quarterly & Yearly Pro pricing and savings.
 * Never hardcodes savings amounts or percentages.
 */
export function computePlanPricing(input: PlanPricingInput = {}): ComputedPlanPricing {
  const quarterlyMonths = Math.max(1, Math.round(input.quarterlyMonths ?? 3));
  const yearlyMonths = Math.max(quarterlyMonths, Math.round(input.yearlyMonths ?? 12));
  const quarterlyPriceInr = Math.max(1, Math.round(input.quarterlyPriceInr ?? 499));
  const freeMonthsWithYearly = Math.max(0, Math.min(yearlyMonths - 1, Math.round(input.freeMonthsWithYearly ?? 0)));
  const autoCalculated = input.autoCalculateYearly === true;
  const manualOverride =
    typeof input.manualYearlyOverrideInr === 'number' && input.manualYearlyOverrideInr > 0
      ? Math.round(input.manualYearlyOverrideInr)
      : 1599;

  const effectiveQuarterlyMonthlyInr = round2(quarterlyPriceInr / quarterlyMonths);
  const regularAnnualEquivalentInr = Math.round((quarterlyPriceInr / quarterlyMonths) * yearlyMonths);
  const computedYearlyInr = Math.max(
    1,
    Math.round((quarterlyPriceInr / quarterlyMonths) * Math.max(1, yearlyMonths - freeMonthsWithYearly))
  );

  const yearlyPriceInr = !autoCalculated ? manualOverride : computedYearlyInr;

  const yearlySavingsInr = Math.max(0, regularAnnualEquivalentInr - yearlyPriceInr);
  const yearlySavingsPercent =
    regularAnnualEquivalentInr > 0
      ? round2((yearlySavingsInr / regularAnnualEquivalentInr) * 100)
      : 0;
  const effectiveYearlyMonthlyInr = round2(yearlyPriceInr / yearlyMonths);

  return {
    quarterlyPriceInr,
    quarterlyMonths,
    quarterlyPaise: quarterlyPriceInr * 100,
    effectiveQuarterlyMonthlyInr,
    regularAnnualEquivalentInr,
    yearlyMonths,
    freeMonthsWithYearly,
    yearlyPriceInr,
    yearlyPaise: yearlyPriceInr * 100,
    effectiveYearlyMonthlyInr,
    yearlySavingsInr,
    yearlySavingsPercent,
    autoCalculated,
  };
}

/**
 * Exact calendar-month addition in UTC, handling month-end clamping and leap years.
 * Never treats 3 calendar months as 90 days or 12 calendar months as 365 days.
 */
export function addCalendarMonths(isoOrMs: string | number | Date, months: number): string | null {
  const baseMs =
    isoOrMs instanceof Date
      ? isoOrMs.getTime()
      : typeof isoOrMs === 'number'
        ? isoOrMs
        : Date.parse(isoOrMs);
  if (!Number.isFinite(baseMs) || !Number.isFinite(months)) return null;

  const d = new Date(baseMs);
  const origYear = d.getUTCFullYear();
  const origMonth = d.getUTCMonth();
  const origDay = d.getUTCDate();

  const totalMonths = origMonth + Math.trunc(months);
  const targetYear = origYear + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;

  // Last day of targetMonth in targetYear (day 0 of next month)
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(origDay, daysInTargetMonth);

  const result = new Date(Date.UTC(
    targetYear,
    targetMonth,
    clampedDay,
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
    d.getUTCMilliseconds()
  ));
  return result.toISOString();
}

const DEFAULT_PRICING = computePlanPricing();

export const SAAS_PLANS = {
  trial: {
    name: 'Free Trial',
    priceInr: 0,
    durationDays: 30,
    features: [
      'Full Premium Access',
      'Unlimited Trade Entries',
      'All Available Analytics',
      'No Credit Card Required',
      'No Automatic Debit',
    ],
  },
  quarterly: {
    name: 'Quarterly Pro',
    priceInr: DEFAULT_PRICING.quarterlyPriceInr,
    durationMonths: DEFAULT_PRICING.quarterlyMonths,
    effectiveMonthlyInr: DEFAULT_PRICING.effectiveQuarterlyMonthlyInr,
    paise: DEFAULT_PRICING.quarterlyPaise,
    features: [
      'All Premium Features',
      'Unlimited Trade Entries',
      'Advanced Analytics',
      'Manual Renewal',
    ],
  },
  yearly: {
    name: 'Yearly Pro',
    priceInr: DEFAULT_PRICING.yearlyPriceInr,
    durationMonths: DEFAULT_PRICING.yearlyMonths,
    regularAnnualEquivalentInr: DEFAULT_PRICING.regularAnnualEquivalentInr,
    effectiveMonthlyInr: DEFAULT_PRICING.effectiveYearlyMonthlyInr,
    savingsInr: DEFAULT_PRICING.yearlySavingsInr,
    savingsPercent: DEFAULT_PRICING.yearlySavingsPercent,
    freeMonths: DEFAULT_PRICING.freeMonthsWithYearly,
    paise: DEFAULT_PRICING.yearlyPaise,
    badge: `BEST VALUE – SAVE ${DEFAULT_PRICING.yearlySavingsPercent}%`,
    features: [
      'All Premium Features',
      'Unlimited Trade Entries',
      'Advanced Analytics',
      'Manual Renewal',
      `Save ₹${DEFAULT_PRICING.yearlySavingsInr} vs Quarterly`,
    ],
  },
  // Legacy alias kept for compatibility with existing imports; no permanent Free tier exists.
  pro: {
    name: 'Pro',
    quarterlyInr: DEFAULT_PRICING.quarterlyPriceInr,
    yearlyInr: DEFAULT_PRICING.yearlyPriceInr,
    trialDays: 30,
    maxMonthlyTrades: Infinity,
    maxBrokerAccounts: Infinity,
    features: [
      'All Premium Features',
      'Unlimited Trade Entries',
      'Advanced Analytics',
      'Manual Renewal',
    ],
  },
} as const;

export function resolveAccountAccessState(
  sub: SubscriptionSnapshot | null | undefined,
  nowMs: number = Date.now()
): AccountAccessState {
  if (!sub) return 'TRIAL_EXPIRED';
  if (sub.isBlocked || sub.accessState === 'SUSPENDED') return 'SUSPENDED';
  if (sub.isOwnerLifetime || sub.staff || sub.accessState === 'OWNER_LIFETIME') {
    return 'OWNER_LIFETIME';
  }
  if (sub.accessState === 'COMPLIMENTARY_ACCESS') {
    return 'COMPLIMENTARY_ACCESS';
  }
  if (sub.accessState === 'PAYMENT_PENDING') return 'PAYMENT_PENDING';

  if (sub.plan === 'pro' && sub.status === 'active') {
    if (!sub.currentPeriodEnd) return 'SUBSCRIPTION_EXPIRED';
    const end = Date.parse(sub.currentPeriodEnd);
    return Number.isFinite(end) && end > nowMs ? 'SUBSCRIPTION_ACTIVE' : 'SUBSCRIPTION_EXPIRED';
  }

  if (sub.status === 'trialing') {
    if (!sub.trialEndsAt) return 'TRIAL_EXPIRED';
    const end = Date.parse(sub.trialEndsAt);
    return Number.isFinite(end) && end > nowMs ? 'TRIAL_ACTIVE' : 'TRIAL_EXPIRED';
  }

  if (sub.plan === 'pro' && (sub.status === 'expired' || sub.status === 'cancelled')) {
    return 'SUBSCRIPTION_EXPIRED';
  }

  return 'TRIAL_EXPIRED';
}

export const getAccessState = resolveAccountAccessState;

export function isProEntitled(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()): boolean {
  if (!sub || sub.personal) return false;
  const state = resolveAccountAccessState(sub, nowMs);
  return (
    state === 'OWNER_LIFETIME' ||
    state === 'TRIAL_ACTIVE' ||
    state === 'SUBSCRIPTION_ACTIVE' ||
    state === 'COMPLIMENTARY_ACCESS'
  );
}

export function isReadOnlyAccess(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()): boolean {
  if (!sub || sub.personal) return false;
  if (resolveAccountAccessState(sub, nowMs) === 'SUSPENDED') return true;
  if (sub.pricing?.enforcementEnabled === false) return false;
  const state = resolveAccountAccessState(sub, nowMs);
  return state === 'TRIAL_EXPIRED' || state === 'SUBSCRIPTION_EXPIRED' || state === 'PAYMENT_PENDING';
}

export function getTrialDaysRemaining(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()): number {
  if (!sub || sub.status !== 'trialing' || !sub.trialEndsAt) return 0;
  const end = Date.parse(sub.trialEndsAt);
  if (!Number.isFinite(end) || end <= nowMs) return 0;
  return Math.max(1, Math.ceil((end - nowMs) / (1000 * 60 * 60 * 24)));
}

export function getSubscriptionDaysRemaining(
  sub: SubscriptionSnapshot | null | undefined,
  nowMs: number = Date.now()
): number {
  if (!sub) return 0;
  const state = resolveAccountAccessState(sub, nowMs);
  const target = state === 'TRIAL_ACTIVE' ? sub.trialEndsAt : state === 'SUBSCRIPTION_ACTIVE' ? sub.currentPeriodEnd : null;
  if (!target) return 0;
  const end = Date.parse(target);
  if (!Number.isFinite(end) || end <= nowMs) return 0;
  return Math.max(0, Math.ceil((end - nowMs) / (1000 * 60 * 60 * 24)));
}

const READ_ONLY_ALLOWED_ACTIONS = new Set<SubscriptionAction>([
  'login',
  'view_trades',
  'view_settings',
  'view_billing',
  'view_payment_history',
  'download_receipt',
  'export_data',
  'upgrade_or_renew',
  'request_deletion',
  'contact_support',
]);

export function canPerformAction(
  sub: SubscriptionSnapshot | null | undefined,
  action: SubscriptionAction,
  nowMs: number = Date.now()
): { allowed: boolean; readOnly: boolean; state: AccountAccessState; reason?: string } {
  if (!sub || sub.personal) {
    return { allowed: true, readOnly: false, state: 'COMPLIMENTARY_ACCESS' };
  }

  const state = resolveAccountAccessState(sub, nowMs);

  if (state === 'SUSPENDED') {
    const allowedWhenSuspended = action === 'contact_support' || action === 'request_deletion';
    return {
      allowed: allowedWhenSuspended,
      readOnly: true,
      state,
      reason: allowedWhenSuspended ? undefined : 'Account is suspended. Contact support for assistance.',
    };
  }

  if (
    state === 'OWNER_LIFETIME' ||
    state === 'TRIAL_ACTIVE' ||
    state === 'SUBSCRIPTION_ACTIVE' ||
    state === 'COMPLIMENTARY_ACCESS' ||
    sub.pricing?.enforcementEnabled === false
  ) {
    return { allowed: true, readOnly: false, state };
  }

  if (READ_ONLY_ALLOWED_ACTIONS.has(action)) {
    return { allowed: true, readOnly: true, state };
  }

  const r = sub.pricing?.expiryRestrictions;
  if (action === 'create_trade' && r?.blockCreateTrade === false) return { allowed: true, readOnly: true, state };
  if (action === 'edit_trade' && r?.blockEditTrade === false) return { allowed: true, readOnly: true, state };
  if (action === 'import_broker_trades' && r?.blockBrokerImport === false) return { allowed: true, readOnly: true, state };
  if (action === 'sync_broker_accounts' && r?.blockBrokerSync === false) return { allowed: true, readOnly: true, state };
  if (action === 'generate_advanced_analytics' && r?.blockAdvancedAnalytics === false) return { allowed: true, readOnly: true, state };
  if (action === 'create_journal_entry' && r?.blockJournalEntry === false) return { allowed: true, readOnly: true, state };

  return {
    allowed: false,
    readOnly: true,
    state,
    reason:
      state === 'TRIAL_EXPIRED'
        ? 'Read-Only Mode: Your trial or subscription has ended. Your existing records are safe and available to view and export.'
        : state === 'PAYMENT_PENDING'
          ? 'Read-Only Mode: Payment verification is pending until Razorpay confirms your payment.'
          : 'Read-Only Mode: Your trial or subscription has ended. Your existing records are safe and available to view and export.',
  };
}

export function assertWriteAllowed(
  sub: SubscriptionSnapshot | null | undefined,
  action: SubscriptionAction = 'edit_trade',
  nowMs: number = Date.now()
): { allowed: boolean; readOnly: boolean; state: AccountAccessState; reason?: string } {
  return canPerformAction(sub, action, nowMs);
}

export function getPlanLimits(sub: SubscriptionSnapshot | null | undefined, nowMs: number = Date.now()) {
  const entitled = Boolean(sub?.personal) || isProEntitled(sub, nowMs) || sub?.pricing?.enforcementEnabled === false;
  const state = resolveAccountAccessState(sub, nowMs);
  return {
    tier: entitled ? ('pro' as const) : ('free' as const),
    accessState: state,
    readOnly: !entitled && Boolean(sub) && !sub?.personal,
    maxMonthlyTrades: entitled ? Infinity : 0,
    maxBrokerAccounts: entitled ? Infinity : 0,
    canUseCloudSync: entitled,
    canExportPdf: entitled,
    canAccessTaxation: entitled,
    canAccessPsychology: entitled,
    canViewExistingData: state !== 'SUSPENDED',
    canExportOwnData: state !== 'SUSPENDED',
    neverDeleteOnExpiry: true,
  };
}

export function canCreateTrade(
  sub: SubscriptionSnapshot | null | undefined,
  _currentMonthTradeCount: number,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: string } {
  const check = canPerformAction(sub, 'create_trade', nowMs);
  return check.allowed ? { allowed: true } : { allowed: false, reason: check.reason };
}

export function canCreateBrokerAccount(
  sub: SubscriptionSnapshot | null | undefined,
  _currentAccountCount: number,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: string } {
  const check = canPerformAction(sub, 'sync_broker_accounts', nowMs);
  return check.allowed ? { allowed: true } : { allowed: false, reason: check.reason };
}

export function tradeAllowance(
  sub: SubscriptionSnapshot | null | undefined,
  _existing: { date: string }[],
  incoming: { date: string }[],
  nowMs: number = Date.now()
): string | undefined {
  if (!sub || sub.personal || !incoming.length) return undefined;
  const check = canPerformAction(sub, 'create_trade', nowMs);
  return check.allowed ? undefined : check.reason;
}
