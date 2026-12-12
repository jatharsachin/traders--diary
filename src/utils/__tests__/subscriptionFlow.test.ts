import { describe, it, expect } from 'vitest';
import { applyCouponDiscount, getRenewalReminderState } from '../subscriptionFlow';

describe('subscriptionFlow helpers', () => {
  const now = Date.parse('2026-12-12T00:00:00Z');

  it('applies percentage and flat INR coupon discounts safely', () => {
    expect(applyCouponDiscount(399, 'percent', 20)).toBe(319);
    expect(applyCouponDiscount(1499, 'flat_inr', 200)).toBe(1299);
    expect(applyCouponDiscount(399, 'flat_inr', 500)).toBe(1);
  });

  it('triggers trial ending reminder within 7 days and hides earlier', () => {
    const early = getRenewalReminderState(
      { plan: 'free', status: 'trialing', trialEndsAt: '2027-01-05T00:00:00Z' },
      now
    );
    expect(early.showReminder).toBe(false);

    const endingSoon = getRenewalReminderState(
      { plan: 'free', status: 'trialing', trialEndsAt: '2026-12-17T00:00:00Z' },
      now
    );
    expect(endingSoon.showReminder).toBe(true);
    expect(endingSoon.kind).toBe('trial_ending');
    expect(endingSoon.daysLeft).toBe(5);
  });

  it('shows renewal reminder when Pro expires soon without AutoPay, and stays quiet with AutoPay', () => {
    const manualDue = getRenewalReminderState(
      { plan: 'pro', status: 'active', currentPeriodEnd: '2026-12-16T00:00:00Z', autopayEnabled: false },
      now
    );
    expect(manualDue.showReminder).toBe(true);
    expect(manualDue.kind).toBe('renewal_due');

    const autopayOn = getRenewalReminderState(
      { plan: 'pro', status: 'active', currentPeriodEnd: '2026-12-16T00:00:00Z', autopayEnabled: true },
      now
    );
    expect(autopayOn.showReminder).toBe(false);
  });
});
