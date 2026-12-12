import { describe, it, expect } from 'vitest';
import {
  isProEntitled,
  getTrialDaysRemaining,
  getPlanLimits,
  canCreateTrade,
  canCreateBrokerAccount,
} from '../subscriptionEntitlements';

describe('subscriptionEntitlements', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');

  it('grants Pro access during valid 30-day (1 month) trial and computes days remaining', () => {
    const sub = {
      plan: 'free' as const,
      status: 'trialing' as const,
      trialEndsAt: '2027-01-11T12:00:00Z',
    };
    expect(isProEntitled(sub, now)).toBe(true);
    expect(getTrialDaysRemaining(sub, now)).toBe(30);
    expect(getPlanLimits(sub, now).maxMonthlyTrades).toBe(Infinity);
  });

  it('falls back to Free limits after trial expiry while always allowing data export', () => {
    const expired = {
      plan: 'free' as const,
      status: 'trialing' as const,
      trialEndsAt: '2026-12-10T12:00:00Z',
    };
    expect(isProEntitled(expired, now)).toBe(false);
    expect(getTrialDaysRemaining(expired, now)).toBe(0);
    const limits = getPlanLimits(expired, now);
    expect(limits.tier).toBe('free');
    expect(limits.maxMonthlyTrades).toBe(30);
    expect(limits.maxBrokerAccounts).toBe(1);
    expect(limits.canExportOwnData).toBe(true);
  });

  it('recognizes active paid Pro subscription until currentPeriodEnd', () => {
    const activePro = {
      plan: 'pro' as const,
      status: 'active' as const,
      currentPeriodEnd: '2027-01-12T12:00:00Z',
    };
    expect(isProEntitled(activePro, now)).toBe(true);
    expect(getPlanLimits(activePro, now).tier).toBe('pro');
  });

  it('keeps existing data viewable & exportable on expiry while gating only new Pro writes', () => {
    const expired = { plan: 'free' as const, status: 'expired' as const };
    const limits = getPlanLimits(expired, now);
    expect(limits.canViewExistingData).toBe(true);
    expect(limits.canExportOwnData).toBe(true);
    expect(limits.neverDeleteOnExpiry).toBe(true);
    expect(canCreateTrade(expired, 29, now).allowed).toBe(true);
    expect(canCreateTrade(expired, 30, now).allowed).toBe(false);
    expect(canCreateBrokerAccount(expired, 1, now).allowed).toBe(false);
  });
});
