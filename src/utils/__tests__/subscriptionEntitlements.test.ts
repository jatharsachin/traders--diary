import { describe, it, expect } from 'vitest';
import {
  addCalendarMonths,
  canCreateBrokerAccount,
  canCreateTrade,
  canPerformAction,
  computePlanPricing,
  getPlanLimits,
  getTrialDaysRemaining,
  isProEntitled,
  isReadOnlyAccess,
  resolveAccountAccessState,
  tradeAllowance,
} from '../subscriptionEntitlements';

describe('subscriptionEntitlements & finalized pricing rules', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');

  it('dynamically calculates default Quarterly (₹499) and Yearly (₹1,599 manual override) pricing and savings', () => {
    const p = computePlanPricing();
    expect(p.quarterlyPriceInr).toBe(499);
    expect(p.quarterlyPaise).toBe(49900);
    expect(p.effectiveQuarterlyMonthlyInr).toBe(166.33);
    expect(p.regularAnnualEquivalentInr).toBe(1996);
    expect(p.yearlyPriceInr).toBe(1599);
    expect(p.yearlyPaise).toBe(159900);
    expect(p.yearlySavingsInr).toBe(397);
    expect(p.yearlySavingsPercent).toBe(19.89);
    expect(p.effectiveYearlyMonthlyInr).toBe(133.25);

    // Custom admin auto-calculated pricing recalculates dynamically
    const custom = computePlanPricing({ quarterlyPriceInr: 600, freeMonthsWithYearly: 3, autoCalculateYearly: true });
    expect(custom.effectiveQuarterlyMonthlyInr).toBe(200);
    expect(custom.regularAnnualEquivalentInr).toBe(2400);
    expect(custom.yearlyPriceInr).toBe(1800);
    expect(custom.yearlySavingsInr).toBe(600);
    expect(custom.yearlySavingsPercent).toBe(25);
  });

  it('computes exact calendar months including month-end dates and leap years', () => {
    expect(addCalendarMonths('2026-01-31T00:00:00Z', 3)).toBe('2026-04-30T00:00:00.000Z');
    expect(addCalendarMonths('2026-01-31T00:00:00Z', 12)).toBe('2027-01-31T00:00:00.000Z');
    expect(addCalendarMonths('2024-02-29T00:00:00Z', 12)).toBe('2025-02-28T00:00:00.000Z');
    expect(addCalendarMonths('2023-11-30T10:30:00Z', 3)).toBe('2024-02-29T10:30:00.000Z');
    expect(addCalendarMonths('invalid-date', 3)).toBeNull();
  });

  it('grants Pro access during valid 30-day trial and resolves TRIAL_ACTIVE', () => {
    const sub = {
      plan: 'free' as const,
      status: 'trialing' as const,
      trialEndsAt: '2027-01-11T12:00:00Z',
    };
    expect(resolveAccountAccessState(sub, now)).toBe('TRIAL_ACTIVE');
    expect(isProEntitled(sub, now)).toBe(true);
    expect(isReadOnlyAccess(sub, now)).toBe(false);
    expect(getTrialDaysRemaining(sub, now)).toBe(30);
    expect(getPlanLimits(sub, now).maxMonthlyTrades).toBe(Infinity);
  });

  it('switches expired trial to Read-Only Mode without permanent Free Plan or data deletion', () => {
    const expired = {
      plan: 'free' as const,
      status: 'trialing' as const,
      trialEndsAt: '2026-12-10T12:00:00Z',
    };
    expect(resolveAccountAccessState(expired, now)).toBe('TRIAL_EXPIRED');
    expect(isProEntitled(expired, now)).toBe(false);
    expect(isReadOnlyAccess(expired, now)).toBe(true);
    expect(getTrialDaysRemaining(expired, now)).toBe(0);

    const limits = getPlanLimits(expired, now);
    expect(limits.readOnly).toBe(true);
    expect(limits.canViewExistingData).toBe(true);
    expect(limits.canExportOwnData).toBe(true);
    expect(limits.neverDeleteOnExpiry).toBe(true);

    // Allowed read-only actions
    expect(canPerformAction(expired, 'login', now).allowed).toBe(true);
    expect(canPerformAction(expired, 'view_trades', now).allowed).toBe(true);
    expect(canPerformAction(expired, 'export_data', now).allowed).toBe(true);
    expect(canPerformAction(expired, 'download_receipt', now).allowed).toBe(true);
    expect(canPerformAction(expired, 'upgrade_or_renew', now).allowed).toBe(true);

    // Restricted write/premium actions
    expect(canPerformAction(expired, 'create_trade', now).allowed).toBe(false);
    expect(canPerformAction(expired, 'edit_trade', now).allowed).toBe(false);
    expect(canPerformAction(expired, 'sync_broker_accounts', now).allowed).toBe(false);
    expect(canPerformAction(expired, 'create_journal_entry', now).allowed).toBe(false);
    expect(canPerformAction(expired, 'generate_advanced_analytics', now).allowed).toBe(false);
    expect(canCreateTrade(expired, 0, now).allowed).toBe(false);
    expect(canCreateBrokerAccount(expired, 0, now).allowed).toBe(false);
  });

  it('recognizes all 7 account access states accurately', () => {
    expect(resolveAccountAccessState({ plan: 'free', status: 'trialing', trialEndsAt: '2026-12-20T00:00:00Z' }, now)).toBe('TRIAL_ACTIVE');
    expect(resolveAccountAccessState({ plan: 'free', status: 'trialing', trialEndsAt: '2026-12-01T00:00:00Z' }, now)).toBe('TRIAL_EXPIRED');
    expect(resolveAccountAccessState({ plan: 'free', status: 'trialing', accessState: 'PAYMENT_PENDING' }, now)).toBe('PAYMENT_PENDING');
    expect(resolveAccountAccessState({ plan: 'pro', status: 'active', currentPeriodEnd: '2027-01-12T12:00:00Z' }, now)).toBe('SUBSCRIPTION_ACTIVE');
    expect(resolveAccountAccessState({ plan: 'pro', status: 'expired' }, now)).toBe('SUBSCRIPTION_EXPIRED');
    expect(resolveAccountAccessState({ plan: 'pro', status: 'active', isBlocked: true }, now)).toBe('SUSPENDED');
    expect(resolveAccountAccessState({ plan: 'pro', status: 'active', isOwnerLifetime: true }, now)).toBe('OWNER_LIFETIME');
    expect(resolveAccountAccessState({ plan: 'pro', status: 'active', accessState: 'COMPLIMENTARY_ACCESS' }, now)).toBe('COMPLIMENTARY_ACCESS');
  });

  it('blocks trades in Read-Only mode unless commercial enforcement is disabled or personal mode is active', () => {
    const expired = { plan: 'pro', status: 'expired' } as const;
    const dec = { date: '2026-12-01' };
    expect(tradeAllowance(expired, [], [dec], now)).toMatch(/Read-Only Mode/);

    const enforcementOff = {
      ...expired,
      pricing: { enforcementEnabled: false },
    };
    expect(tradeAllowance(enforcementOff, [], [dec], now)).toBeUndefined();

    const personal = { personal: true, plan: 'free', status: 'expired' } as const;
    expect(isProEntitled(personal)).toBe(false);
    expect(canCreateBrokerAccount(personal, 5).allowed).toBe(true);
    expect(canCreateTrade(personal, 100).allowed).toBe(true);
  });
});
