import { type PlanTier, type SubscriptionStatus } from './subscriptionEntitlements';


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
  trialDays: number;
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
  const activePaid = customers.filter((c) => c.plan === 'pro' && c.status === 'active' && !c.isBlocked).length;
  const trialing = customers.filter((c) => c.status === 'trialing' && !c.isBlocked).length;
  const expired = customers.filter((c) => c.status === 'expired' || c.status === 'cancelled').length;
  const blocked = state.customers.filter((c) => c.isBlocked).length;

  const capturedPayments = state.payments.filter((p) => p.status === 'captured');
  const quarterlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'quarterly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const yearlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'yearly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const totalRevenueInr = quarterlyRevenueInr + yearlyRevenueInr;
  const estimatedMrrInr = customers
    .filter((c) => c.plan === 'pro' && c.status === 'active' && !c.isBlocked)
    .reduce(
      (acc, c) =>
        acc +
        (c.billingCycle === 'yearly'
          ? Math.round(state.pricing.proYearlyInr / 12)
          : Math.round(state.pricing.proQuarterlyInr / 3)),
      0
    );

  return {
    totalUsers,
    activePaid,
    trialing,
    expired,
    blocked,
    quarterlyRevenueInr,
    yearlyRevenueInr,
    totalRevenueInr,
    estimatedMrrInr,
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
