import {
  computePlanPricing,
  type ExpiryRestrictionsConfig,
  type PlanTier,
  type SubscriptionStatus,
} from './subscriptionEntitlements';


export type AdminAuditCategory = 'Customer' | 'Coupon' | 'Payment' | 'Announcement' | 'Pricing' | 'Database' | 'Inquiry';

export interface AdminAuditLogRecord {
  id: string;
  timestamp: string;
  adminEmail: string;
  category: AdminAuditCategory;
  target: string;
  actionSummary: string;
  reasonNote: string;
}

export interface AdminInquiryRecord {
  id: string;
  name: string;
  email: string;
  tradingStyle: string;
  message: string;
  createdAt: string;
  status: 'New' | 'Replied' | 'Resolved';
}

export interface AdminCustomerRecord {
  userId: string;
  email: string;
  fullName: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  billingCycle: 'quarterly' | 'yearly' | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  isBlocked: boolean;
  isOwner?: boolean;
  joinedAt: string;
  accountCount?: number;
}

export interface AdminCouponRecord {
  id: string;
  code: string;
  discountType: 'percent' | 'flat_inr';
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
}

export interface AdminPaymentRecord {
  id: string;
  userEmail: string;
  razorpayPaymentId: string;
  refundable?: boolean;
  refundPending?: boolean;
  amountInr: number;
  plan: 'pro';
  billingCycle: 'quarterly' | 'yearly';
  status: 'captured' | 'failed' | 'refunded';
  createdAt: string;
}

export interface AdminAnnouncementRecord {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  isActive: boolean;
  createdAt: string;
}

export interface AdminPricingConfig {
  proQuarterlyInr: number;
  proYearlyInr: number;
  quarterlyMonths?: number;
  yearlyMonths?: number;
  yearlyFreeMonths?: number;
  autoCalculateYearly?: boolean;
  yearlyManualOverrideInr?: number | null;
  trialDays: number;
  trialEnabled?: boolean;
  reminderDays?: number[];
  expiryRestrictions?: ExpiryRestrictionsConfig;
  paymentGatewayEnabled?: boolean;
  enforcementEnabled?: boolean;
  planSwitchPolicy?: 'preserve_remaining' | 'immediate_reset';
  freeMaxMonthlyTrades: number;
  freeMaxBrokerAccounts: number;
}

export interface AdminSaaSState {
  databaseBytes?: number;
  customers: AdminCustomerRecord[];
  coupons: AdminCouponRecord[];
  payments: AdminPaymentRecord[];
  announcements: AdminAnnouncementRecord[];
  pricing: AdminPricingConfig;
  auditLogs: AdminAuditLogRecord[];
  inquiries: AdminInquiryRecord[];
}

export function isAdminUser(user?: { email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> } | null): boolean {
  return user?.app_metadata?.role === 'admin' || user?.app_metadata?.role === 'owner';
}

// Compatibility for the old sidebar only. Never use these hints for authorization.
const legacyNavigationIds = new Set([
  "86c7514f70df0c4808a6b70bc8b8e6e69bcf0e124ac9322b19bc699ae8ecaad7",
  "496d88684208703a16c14fd347854d9ab2e1816a725320d33ffe0298894b60f7",
  "e201e72b8d141995915b9f701e344d276e4acf33ce6f8002c1c219138fa45ad5"
]);

export async function showAdminNavigation(
  user: Parameters<typeof isAdminUser>[0],
  staff: boolean,
  configured: string = import.meta.env.VITE_ADMIN_EMAIL || '',
): Promise<boolean> {
  if (!user) return false;
  if (staff || isAdminUser(user)) return true;
  const email = user.email?.trim().toLowerCase();
  if (!email) return false;
  if (configured.split(',').some(value => value.trim().toLowerCase() === email)) return true;
  if (!globalThis.crypto?.subtle) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
  const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return legacyNavigationIds.has(id);
}

export function isOwnerCustomer(customer: Pick<AdminCustomerRecord, 'isOwner'>): boolean {
  return customer.isOwner === true;
}

export function getRetentionDaysRemaining(customer: Pick<AdminCustomerRecord, 'status' | 'trialEndsAt' | 'currentPeriodEnd'>, nowMs: number = Date.now()): number | null {
  if (customer.status !== 'expired' && customer.status !== 'cancelled') return null;
  const refDate = customer.currentPeriodEnd || customer.trialEndsAt;
  if (!refDate) return 90;
  const parsed = Date.parse(refDate);
  if (!Number.isFinite(parsed)) return 90;
  const daysElapsed = Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)));
  return Math.max(0, 90 - daysElapsed);
}

// Owner access comes from the verified role, independent of billing history.
export function customerDisplayStatus(c: AdminCustomerRecord) {
  const owner = isOwnerCustomer(c);
  return {
    status: owner ? 'active' : c.status,
    label: c.isBlocked ? 'BLOCKED' : owner ? 'Lifetime Pro' : c.plan.toUpperCase() + ' • ' + c.status,
    activePro: owner || (c.plan === 'pro' && c.status === 'active'),
  };
}

export function computeAdminMetrics(state: AdminSaaSState) {
  const totalUsers = state.customers.length;
  const customers = state.customers.filter(c => !c.isOwner);
  const activePaidCustomers = customers.filter((c) => c.plan === 'pro' && c.status === 'active' && !c.isBlocked);
  const activePaid = activePaidCustomers.length;
  const quarterlySubscribers = activePaidCustomers.filter((c) => c.billingCycle === 'quarterly').length;
  const yearlySubscribers = activePaidCustomers.filter((c) => c.billingCycle === 'yearly').length;
  const trialing = customers.filter((c) => c.status === 'trialing' && !c.isBlocked).length;
  const expired = customers.filter((c) => c.status === 'expired' || c.status === 'cancelled').length;
  const expiredPaidSubscribers = customers.filter(
    (c) => c.plan === 'pro' && (c.status === 'expired' || c.status === 'cancelled')
  ).length;
  const blocked = state.customers.filter((c) => c.isBlocked).length;
  const trialConversionRatePercent =
    customers.length > 0 ? Math.round((activePaid / customers.length) * 10000) / 100 : 0;

  const capturedPayments = state.payments.filter((p) => p.status === 'captured');
  const refundedPayments = state.payments.filter((p) => p.status === 'refunded');
  const quarterlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'quarterly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const yearlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'yearly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const totalRevenueInr = quarterlyRevenueInr + yearlyRevenueInr;
  const grossCollectedInr = totalRevenueInr;
  const refundedInr = refundedPayments.reduce((acc, p) => acc + p.amountInr, 0);
  const paymentsWithFees = capturedPayments.filter(
    (p) => typeof (p as AdminPaymentRecord & { gatewayFeeInr?: number }).gatewayFeeInr === 'number'
  );
  const hasExactGatewayCharges = paymentsWithFees.length > 0;
  const gatewayChargesInr = paymentsWithFees.reduce(
    (acc, p) => acc + ((p as AdminPaymentRecord & { gatewayFeeInr?: number }).gatewayFeeInr || 0),
    0
  );
  const netSettlementInr = grossCollectedInr - refundedInr - gatewayChargesInr;

  const computedPricing = computePlanPricing({
    quarterlyPriceInr: state.pricing.proQuarterlyInr,
    quarterlyMonths: state.pricing.quarterlyMonths,
    yearlyMonths: state.pricing.yearlyMonths,
    freeMonthsWithYearly: state.pricing.yearlyFreeMonths,
    autoCalculateYearly: state.pricing.autoCalculateYearly,
    manualYearlyOverrideInr: state.pricing.yearlyManualOverrideInr,
  });

  const normalizedMrrInr = Math.round(
    activePaidCustomers.reduce(
      (acc, c) =>
        acc +
        (c.billingCycle === 'yearly'
          ? computedPricing.effectiveYearlyMonthlyInr
          : computedPricing.effectiveQuarterlyMonthlyInr),
      0
    )
  );
  const estimatedMrrInr = normalizedMrrInr;

  return {
    totalUsers,
    activePaid,
    quarterlySubscribers,
    yearlySubscribers,
    trialing,
    expired,
    expiredPaidSubscribers,
    blocked,
    trialConversionRatePercent,
    quarterlyRevenueInr,
    yearlyRevenueInr,
    totalRevenueInr,
    grossCollectedInr,
    refundedInr,
    gatewayChargesInr,
    hasExactGatewayCharges,
    netSettlementInr,
    normalizedMrrInr,
    estimatedMrrInr,
  };
}

export type ExistingUserMigrationAction =
  | 'start_30d_trial'
  | 'grant_complimentary_pro'
  | 'custom_trial_expiry'
  | 'preserve_grandfathered';

export interface MigrationPreviewResult {
  action: ExistingUserMigrationAction;
  eligibleUsers: number;
  summary: string;
  sampleTargets: Array<{ userId: string; email: string; beforeStatus: string; afterStatus: string }>;
}

export function previewExistingUserMigration(
  customers: AdminCustomerRecord[],
  action: ExistingUserMigrationAction,
  options: { customDays?: number; nowMs?: number } = {}
): MigrationPreviewResult {
  const nonOwners = customers.filter((c) => !c.isOwner && !c.isBlocked);
  const customDays = Math.max(1, Math.min(365, Math.round(options.customDays ?? 30)));
  const nowMs = options.nowMs ?? Date.now();
  const targetIso = new Date(nowMs + customDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const afterLabel =
    action === 'start_30d_trial'
      ? 'TRIAL_ACTIVE (30d)'
      : action === 'grant_complimentary_pro'
        ? 'COMPLIMENTARY_ACCESS (Pro)'
        : action === 'custom_trial_expiry'
          ? `TRIAL_ACTIVE (until ${targetIso})`
          : 'GRANDFATHERED (Existing access preserved)';

  const summary =
    action === 'start_30d_trial'
      ? `Start a non-retroactive 30-day Free Trial for ${nonOwners.length} non-owner user(s).`
      : action === 'grant_complimentary_pro'
        ? `Grant Complimentary Pro access to ${nonOwners.length} non-owner user(s).`
        : action === 'custom_trial_expiry'
          ? `Set custom ${customDays}-day trial expiry (${targetIso}) for ${nonOwners.length} non-owner user(s).`
          : `Preserve grandfathered access for ${nonOwners.length} existing user(s) without changing their records.`;

  return {
    action,
    eligibleUsers: nonOwners.length,
    summary,
    sampleTargets: nonOwners.slice(0, 5).map((c) => ({
      userId: c.userId,
      email: c.email,
      beforeStatus: `${c.plan.toUpperCase()} • ${c.status}`,
      afterStatus: afterLabel,
    })),
  };
}

export function extendCustomerSubscription(
  customer: AdminCustomerRecord,
  daysToAdd: number,
  plan: PlanTier = 'pro',
  nowMs: number = Date.now()
): AdminCustomerRecord {
  const baseMs = customer.currentPeriodEnd ? Math.max(nowMs, Date.parse(customer.currentPeriodEnd) || nowMs) : nowMs;
  const nextEnd = new Date(baseMs + daysToAdd * 24 * 60 * 60 * 1000).toISOString();
  return {
    ...customer,
    plan,
    status: plan === 'pro' ? 'active' : 'expired',
    billingCycle: plan === 'pro' ? (daysToAdd >= 300 ? 'yearly' : 'quarterly') : null,
    currentPeriodEnd: plan === 'pro' ? nextEnd : null,
  };
}

export function resetCustomerTrial(
  customer: AdminCustomerRecord,
  trialDays: number = 30,
  nowMs: number = Date.now()
): AdminCustomerRecord {
  return {
    ...customer,
    plan: 'free',
    status: 'trialing',
    billingCycle: null,
    trialEndsAt: new Date(nowMs + trialDays * 24 * 60 * 60 * 1000).toISOString(),
    currentPeriodEnd: null,
  };
}
