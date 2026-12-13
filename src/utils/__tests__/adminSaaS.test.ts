import { SAAS_PLANS } from '../subscriptionEntitlements';
import { describe, it, expect } from 'vitest';
import {
  type AdminSaaSState,
  computeAdminMetrics,
  extendCustomerSubscription,
  isAdminUser,
  showAdminNavigation,
  isOwnerCustomer,
  customerDisplayStatus,
  getRetentionDaysRemaining,
  previewExistingUserMigration,
  resetCustomerTrial,
} from '../adminSaaS';

describe('adminSaaS helpers', () => {
  it('computes user counts and revenue metrics accurately', () => {
    const state = getDefaultAdminSaaSState();
    const metrics = computeAdminMetrics(state);
    expect(metrics.totalUsers).toBe(4);
    expect(metrics.activePaid).toBe(1);
    expect(metrics.trialing).toBe(1);
    expect(metrics.expired).toBe(1);
    expect(metrics.quarterlyRevenueInr).toBe(399);
    expect(metrics.yearlyRevenueInr).toBe(1499);
    expect(metrics.totalRevenueInr).toBe(1898);
  });

  it('extends customer subscription without mutating original object', () => {
    const state = getDefaultAdminSaaSState();
    const expiredUser = state.customers.find((c) => c.status === 'expired')!;
    const now = Date.parse('2026-12-12T00:00:00Z');
    const updated = extendCustomerSubscription(expiredUser, 90, 'pro', now);
    expect(expiredUser.status).toBe('expired');
    expect(updated.plan).toBe('pro');
    expect(updated.status).toBe('active');
    expect(updated.billingCycle).toBe('quarterly');
    expect(updated.currentPeriodEnd).toBe('2027-03-12T00:00:00.000Z');
  });

  it('recognizes owner or admin metadata role safely', () => {
    expect(isAdminUser({ email: 'random@example.com', app_metadata: { role: 'admin' } })).toBe(true);
    expect(isAdminUser({ user_metadata: {role:'admin'} })).toBe(false);
    expect(isAdminUser({ email: 'random@example.com' })).toBe(false);
  });

  it('protects owner customer and computes 90-day retention & trial reset', () => {
    const state = getDefaultAdminSaaSState();
    const owner = state.customers[0];
    const expired = state.customers.find((c) => c.status === 'expired')!;
    expect(isOwnerCustomer(owner)).toBe(true);
    expect(isOwnerCustomer(expired)).toBe(false);

    const daysLeft = getRetentionDaysRemaining(expired);
    expect(daysLeft).not.toBeNull();
    expect(daysLeft!).toBeGreaterThanOrEqual(0);
    expect(daysLeft!).toBeLessThanOrEqual(90);

    const reset = resetCustomerTrial(expired, 30, Date.parse('2026-12-12T00:00:00Z'));
    expect(reset.status).toBe('trialing');
    expect(reset.trialEndsAt).toBe('2027-01-11T00:00:00.000Z');
  });
});

export function getDefaultAdminSaaSState(): AdminSaaSState {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    customers: [
      {
        userId: 'sample-owner-1', isOwner: true,
        email: 'sample@example.invalid',
        fullName: 'Sachin Jathar (Owner)',
        plan: 'pro',
        status: 'active',
        billingCycle: 'yearly',
        trialEndsAt: null,
        currentPeriodEnd: new Date(now + 365 * dayMs).toISOString(),
        isBlocked: false,
        joinedAt: new Date(now - 90 * dayMs).toISOString(),
        accountCount: 3,
      },
      {
        userId: 'sample-trial-2',
        email: 'sample@example.invalid',
        fullName: 'Aarav Kulkarni',
        plan: 'free',
        status: 'trialing',
        billingCycle: null,
        trialEndsAt: new Date(now + 24 * dayMs).toISOString(),
        currentPeriodEnd: null,
        isBlocked: false,
        joinedAt: new Date(now - 6 * dayMs).toISOString(),
        accountCount: 1,
      },
      {
        userId: 'sample-paid-3',
        email: 'sample@example.invalid',
        fullName: 'Priya Deshmukh',
        plan: 'pro',
        status: 'active',
        billingCycle: 'quarterly',
        trialEndsAt: null,
        currentPeriodEnd: new Date(now + 65 * dayMs).toISOString(),
        isBlocked: false,
        joinedAt: new Date(now - 45 * dayMs).toISOString(),
        accountCount: 2,
      },
      {
        userId: 'sample-expired-4',
        email: 'sample@example.invalid',
        fullName: 'Rohan Patil',
        plan: 'free',
        status: 'expired',
        billingCycle: null,
        trialEndsAt: new Date(now - 26 * dayMs).toISOString(),
        currentPeriodEnd: null,
        isBlocked: false,
        joinedAt: new Date(now - 56 * dayMs).toISOString(),
        accountCount: 1,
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
        userEmail: 'sample@example.invalid',
        razorpayPaymentId: 'pay_RzpDemo001',
        amountInr: 399,
        plan: 'pro',
        billingCycle: 'quarterly',
        status: 'captured',
        createdAt: new Date(now - 12 * dayMs).toISOString(),
      },
      {
        id: 'pay-2',
        userEmail: 'sample@example.invalid',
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
      freeMaxMonthlyTrades: 0,
      freeMaxBrokerAccounts: 0,
    },
    auditLogs: [],
    inquiries: [
      {
        id: 'inq-1',
        name: 'Vikram Joshi',
        email: 'sample@example.invalid',
        tradingStyle: 'Option Spread Seller',
        message: 'Does the Quarterly Pro plan include hedged spread grouping and FY tax reports?',
        createdAt: new Date(now - 2 * dayMs).toISOString(),
        status: 'New',
      },
    ],
  };
}

it('restores configured owner navigation without granting permissions', async () => {
  const account = {email:'Owner@example.invalid'};
  expect(await showAdminNavigation(account, false, 'other@example.invalid, owner@example.invalid')).toBe(true);
  expect(isAdminUser(account)).toBe(false);
  expect(await showAdminNavigation({user_metadata:{role:'admin'}}, false, '')).toBe(false);
  expect(await showAdminNavigation(account, true, '')).toBe(true);
  expect(await showAdminNavigation(null, true, '')).toBe(false);
});

it('shows lifetime access even when the owner trial expired, without changing billing', () => {
  const expired = getDefaultAdminSaaSState().customers.find(c => c.status === 'expired')!;
  const owner = Object.freeze({...expired, isOwner: true});
  expect(customerDisplayStatus(owner)).toEqual({label:'Lifetime Pro', status:'active', activePro:true});
  expect(customerDisplayStatus(expired).status).toBe('expired');
  expect(customerDisplayStatus({...owner,isBlocked:true}).label).toBe('BLOCKED');
});

it('computes conversion rate, net settlement, and non-retroactive existing user migration previews', () => {
  const state = getDefaultAdminSaaSState();
  const metrics = computeAdminMetrics(state);
  expect(metrics.yearlySubscribers).toBe(0);
  expect(metrics.quarterlySubscribers).toBe(1);
  expect(metrics.trialConversionRatePercent).toBe(33.33);
  expect(metrics.grossCollectedInr).toBe(metrics.totalRevenueInr);
  expect(metrics.netSettlementInr).toBe(metrics.grossCollectedInr);

  const preview = previewExistingUserMigration(state.customers, 'start_30d_trial');
  expect(preview.eligibleUsers).toBe(3);
  expect(preview.sampleTargets.length).toBe(3);
});
