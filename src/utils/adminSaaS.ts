import { SAAS_PLANS, type PlanTier, type SubscriptionStatus } from './subscriptionEntitlements';

export const ADMIN_SAAS_STORAGE_KEY = 'tdp_admin_saas_state';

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
  joinedAt: string;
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
  customers: AdminCustomerRecord[];
  coupons: AdminCouponRecord[];
  payments: AdminPaymentRecord[];
  announcements: AdminAnnouncementRecord[];
  pricing: AdminPricingConfig;
}

export function isAdminUser(user: { email?: string | null; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> } | null | undefined): boolean {
  if (!user) return false;
  if (user.app_metadata?.role === 'admin' || user.user_metadata?.role === 'admin') return true;
  const email = (user.email || '').trim().toLowerCase();
  const configured = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_EMAIL ? String(import.meta.env.VITE_ADMIN_EMAIL) : '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const defaultOwners = ['jathar.sachin30@gmail.com', 'jatharsachin@gmail.com', 'sachinjathar@gmail.com'];
  return [...defaultOwners, ...configured].includes(email);
}

export function getDefaultAdminSaaSState(): AdminSaaSState {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    customers: [
      {
        userId: 'sample-owner-1',
        email: 'jatharsachin@gmail.com',
        fullName: 'Sachin Jathar (Owner)',
        plan: 'pro',
        status: 'active',
        billingCycle: 'yearly',
        trialEndsAt: null,
        currentPeriodEnd: new Date(now + 365 * dayMs).toISOString(),
        isBlocked: false,
        joinedAt: new Date(now - 90 * dayMs).toISOString(),
      },
      {
        userId: 'sample-trial-2',
        email: 'trader.demo@example.com',
        fullName: 'Aarav Kulkarni',
        plan: 'free',
        status: 'trialing',
        billingCycle: null,
        trialEndsAt: new Date(now + 24 * dayMs).toISOString(),
        currentPeriodEnd: null,
        isBlocked: false,
        joinedAt: new Date(now - 6 * dayMs).toISOString(),
      },
      {
        userId: 'sample-paid-3',
        email: 'nifty.pro@example.com',
        fullName: 'Priya Deshmukh',
        plan: 'pro',
        status: 'active',
        billingCycle: 'quarterly',
        trialEndsAt: null,
        currentPeriodEnd: new Date(now + 65 * dayMs).toISOString(),
        isBlocked: false,
        joinedAt: new Date(now - 45 * dayMs).toISOString(),
      },
      {
        userId: 'sample-expired-4',
        email: 'swing.user@example.com',
        fullName: 'Rohan Patil',
        plan: 'free',
        status: 'expired',
        billingCycle: null,
        trialEndsAt: new Date(now - 5 * dayMs).toISOString(),
        currentPeriodEnd: null,
        isBlocked: false,
        joinedAt: new Date(now - 35 * dayMs).toISOString(),
      },
    ],
    coupons: [
      {
        id: 'cpn-launch20',
        code: 'LAUNCH20',
        discountType: 'percent',
        discountValue: 20,
        maxUses: 100,
        usedCount: 4,
        isActive: true,
        expiresAt: new Date(now + 60 * dayMs).toISOString(),
      },
    ],
    payments: [
      {
        id: 'pay-1',
        userEmail: 'nifty.pro@example.com',
        razorpayPaymentId: 'pay_RzpDemo001',
        amountInr: 399,
        plan: 'pro',
        billingCycle: 'quarterly',
        status: 'captured',
        createdAt: new Date(now - 12 * dayMs).toISOString(),
      },
      {
        id: 'pay-2',
        userEmail: 'jatharsachin@gmail.com',
        razorpayPaymentId: 'pay_RzpDemo002',
        amountInr: 1499,
        plan: 'pro',
        billingCycle: 'yearly',
        status: 'captured',
        createdAt: new Date(now - 30 * dayMs).toISOString(),
      },
    ],
    announcements: [],
    pricing: {
      proQuarterlyInr: SAAS_PLANS.pro.quarterlyInr,
      proYearlyInr: SAAS_PLANS.pro.yearlyInr,
      trialDays: SAAS_PLANS.pro.trialDays,
      freeMaxMonthlyTrades: SAAS_PLANS.free.maxMonthlyTrades,
      freeMaxBrokerAccounts: SAAS_PLANS.free.maxBrokerAccounts,
    },
  };
}

export function loadAdminSaaSState(): AdminSaaSState {
  try {
    if (typeof localStorage === 'undefined') return getDefaultAdminSaaSState();
    const raw = localStorage.getItem(ADMIN_SAAS_STORAGE_KEY);
    if (!raw) return getDefaultAdminSaaSState();
    const parsed = JSON.parse(raw) as Partial<AdminSaaSState>;
    const defaults = getDefaultAdminSaaSState();
    return {
      customers: Array.isArray(parsed.customers) ? parsed.customers : defaults.customers,
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : defaults.coupons,
      payments: Array.isArray(parsed.payments) ? parsed.payments : defaults.payments,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : defaults.announcements,
      pricing: parsed.pricing ? { ...defaults.pricing, ...parsed.pricing } : defaults.pricing,
    };
  } catch {
    return getDefaultAdminSaaSState();
  }
}

export function saveAdminSaaSState(state: AdminSaaSState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADMIN_SAAS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function computeAdminMetrics(state: AdminSaaSState) {
  const totalUsers = state.customers.length;
  const activePaid = state.customers.filter((c) => c.plan === 'pro' && c.status === 'active' && !c.isBlocked).length;
  const trialing = state.customers.filter((c) => c.status === 'trialing' && !c.isBlocked).length;
  const expired = state.customers.filter((c) => c.status === 'expired' || c.status === 'cancelled').length;
  const blocked = state.customers.filter((c) => c.isBlocked).length;

  const capturedPayments = state.payments.filter((p) => p.status === 'captured');
  const quarterlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'quarterly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const yearlyRevenueInr = capturedPayments
    .filter((p) => p.billingCycle === 'yearly')
    .reduce((acc, p) => acc + p.amountInr, 0);
  const totalRevenueInr = quarterlyRevenueInr + yearlyRevenueInr;
  const estimatedMrrInr = state.customers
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
