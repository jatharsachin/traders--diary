import { describe, it, expect } from 'vitest';
import {
  applyCouponDiscount,
  computeEarlyOrRenewalPeriod,
  getRenewalReminderState,
} from '../subscriptionFlow';

describe('subscriptionFlow helpers', () => {
  const now = Date.parse('2026-12-12T00:00:00Z');

  it('applies percentage and flat INR coupon discounts safely', () => {
    expect(applyCouponDiscount(499, 'percent', 20)).toBe(399);
    expect(applyCouponDiscount(1599, 'flat_inr', 200)).toBe(1399);
    expect(applyCouponDiscount(499, 'flat_inr', 500)).toBe(1);
  });

  it('schedules early purchase during active trial after trialEndsAt without discarding unused days', () => {
    const trialSub = {
      plan: 'free' as const,
      status: 'trialing' as const,
      trialEndsAt: '2026-01-31T00:00:00Z',
    };
    const jan15 = Date.parse('2026-01-15T00:00:00Z');
    const qtr = computeEarlyOrRenewalPeriod(trialSub, 'quarterly', jan15);
    expect(qtr.isEarlyTrialPurchase).toBe(true);
    expect(qtr.preservedTrialDays).toBe(16);
    expect(qtr.startsAt).toBe('2026-01-31T00:00:00.000Z');
    expect(qtr.endsAt).toBe('2026-04-30T00:00:00.000Z');

    const yr = computeEarlyOrRenewalPeriod(trialSub, 'yearly', jan15);
    expect(yr.startsAt).toBe('2026-01-31T00:00:00.000Z');
    expect(yr.endsAt).toBe('2027-01-31T00:00:00.000Z');
  });

  it('extends active paid subscription from currentPeriodEnd and expired from now using calendar months', () => {
    const activeSub = {
      plan: 'pro' as const,
      status: 'active' as const,
      billingCycle: 'quarterly' as const,
      currentPeriodEnd: '2027-01-31T00:00:00Z',
    };
    const renewed = computeEarlyOrRenewalPeriod(activeSub, 'quarterly', now);
    expect(renewed.isRenewalExtension).toBe(true);
    expect(renewed.startsAt).toBe('2027-01-31T00:00:00.000Z');
    expect(renewed.endsAt).toBe('2027-04-30T00:00:00.000Z');

    const expiredSub = {
      plan: 'pro' as const,
      status: 'expired' as const,
      currentPeriodEnd: '2026-12-01T00:00:00Z',
    };
    const reactivated = computeEarlyOrRenewalPeriod(expiredSub, 'yearly', now);
    expect(reactivated.isRenewalExtension).toBe(false);
    expect(reactivated.startsAt).toBe('2026-12-12T00:00:00.000Z');
    expect(reactivated.endsAt).toBe('2027-12-12T00:00:00.000Z');
  });

  it('triggers configurable reminder intervals (7, 3, 1, 0) for both active trials and paid subscriptions', () => {
    const early = getRenewalReminderState(
      { plan: 'free', status: 'trialing', trialEndsAt: '2027-01-05T00:00:00Z' },
      now
    );
    expect(early.showReminder).toBe(false);
    expect(early.countdownLabel).toBe('Your Free Trial: 24 Days Remaining');

    const milestone3 = getRenewalReminderState(
      { plan: 'free', status: 'trialing', trialEndsAt: '2026-12-15T00:00:00Z' },
      now
    );
    expect(milestone3.showReminder).toBe(true);
    expect(milestone3.kind).toBe('trial_ending');
    expect(milestone3.daysLeft).toBe(3);
    expect(milestone3.matchedMilestone).toBe(3);

    const paidDue = getRenewalReminderState(
      { plan: 'pro', status: 'active', currentPeriodEnd: '2026-12-13T00:00:00Z' },
      now
    );
    expect(paidDue.showReminder).toBe(true);
    expect(paidDue.kind).toBe('renewal_due');
    expect(paidDue.matchedMilestone).toBe(1);
  });
});
