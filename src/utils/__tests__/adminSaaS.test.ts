import { describe, it, expect } from 'vitest';
import {
  getDefaultAdminSaaSState,
  computeAdminMetrics,
  extendCustomerSubscription,
  isAdminUser,
  isOwnerCustomer,
  getRetentionDaysRemaining,
  resetCustomerTrial,
} from '../adminSaaS';

describe('adminSaaS helpers', () => {
  it('computes user counts and revenue metrics accurately', () => {
    const state = getDefaultAdminSaaSState();
    const metrics = computeAdminMetrics(state);
    expect(metrics.totalUsers).toBe(4);
    expect(metrics.activePaid).toBe(2);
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
    expect(isAdminUser({ email: 'jathar.sachin30@gmail.com' })).toBe(true);
    expect(isAdminUser({ email: 'jatharsachin@gmail.com' })).toBe(true);
    expect(isAdminUser({ email: 'random@example.com', app_metadata: { role: 'admin' } })).toBe(true);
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
