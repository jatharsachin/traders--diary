import type { AdminPricingConfig } from './adminSaaS';
import {
  addCalendarMonths,
  getTrialDaysRemaining,
  isProEntitled,
  resolveAccountAccessState,
  type AccountAccessState,
  type SubscriptionSnapshot,
} from './subscriptionEntitlements';

export interface ExtendedSubscriptionSnapshot extends SubscriptionSnapshot {
  staff?: boolean;
  billingCycle?: 'quarterly' | 'yearly' | null;
  pricing?: AdminPricingConfig;
  autopayEnabled?: boolean;
  isOwnerLifetime?: boolean;
}

export interface RenewalReminderState {
  showReminder: boolean;
  daysLeft: number;
  kind: 'trial_ending' | 'renewal_due' | 'expired' | 'ok';
  accessState: AccountAccessState;
  matchedMilestone: number | null;
  countdownLabel: string;
  message: string;
}

export interface SubscriptionPeriodSchedule {
  startsAt: string;
  endsAt: string;
  months: number;
  isEarlyTrialPurchase: boolean;
  isRenewalExtension: boolean;
  preservedTrialDays: number;
  planSwitchApplied: boolean;
}

export const DEFAULT_REMINDER_DAYS = [7, 3, 1, 0];

export function applyCouponDiscount(
  baseInr: number,
  discountType: 'percent' | 'flat_inr',
  discountValue: number
): number {
  if (!Number.isFinite(baseInr) || baseInr <= 0) return 0;
  if (!Number.isFinite(discountValue) || discountValue <= 0) return baseInr;
  if (discountType === 'percent') {
    return Math.max(1, Math.round(baseInr * (1 - discountValue / 100)));
  }
  return Math.max(1, Math.round(baseInr - discountValue));
}

/**
 * Computes exact upcoming subscription start & calendar-month expiry dates.
 * - Active trial: schedules paid period immediately after trialEndsAt (no lost trial days).
 * - Active paid sub: extends from currentPeriodEnd using exact calendar months.
 * - Expired: activates from nowMs using exact calendar months.
 */
export function computeEarlyOrRenewalPeriod(
  sub: ExtendedSubscriptionSnapshot | null | undefined,
  billingCycle: 'quarterly' | 'yearly',
  nowMs: number = Date.now(),
  planSwitchPolicy: 'preserve_remaining' | 'immediate_reset' = sub?.pricing?.planSwitchPolicy ?? 'preserve_remaining'
): SubscriptionPeriodSchedule {
  const quarterlyMonths = Math.max(1, Math.round(sub?.pricing?.quarterlyMonths ?? 3));
  const yearlyMonths = Math.max(quarterlyMonths, Math.round(sub?.pricing?.yearlyMonths ?? 12));
  const months = billingCycle === 'yearly' ? yearlyMonths : quarterlyMonths;

  const state = resolveAccountAccessState(sub, nowMs);

  if (state === 'TRIAL_ACTIVE' && sub?.trialEndsAt) {
    const trialEndMs = Date.parse(sub.trialEndsAt);
    if (Number.isFinite(trialEndMs) && trialEndMs > nowMs) {
      const preservedTrialDays = Math.max(1, Math.ceil((trialEndMs - nowMs) / (1000 * 60 * 60 * 24)));
      const startsAt = new Date(trialEndMs).toISOString();
      const endsAt = addCalendarMonths(trialEndMs, months) ?? new Date(trialEndMs).toISOString();
      return {
        startsAt,
        endsAt,
        months,
        isEarlyTrialPurchase: true,
        isRenewalExtension: false,
        preservedTrialDays,
        planSwitchApplied: false,
      };
    }
  }

  if (state === 'SUBSCRIPTION_ACTIVE' && sub?.currentPeriodEnd) {
    const periodEndMs = Date.parse(sub.currentPeriodEnd);
    const isSwitchingPlan = Boolean(sub.billingCycle && sub.billingCycle !== billingCycle);
    if (Number.isFinite(periodEndMs) && periodEndMs > nowMs && (!isSwitchingPlan || planSwitchPolicy === 'preserve_remaining')) {
      const startsAt = new Date(periodEndMs).toISOString();
      const endsAt = addCalendarMonths(periodEndMs, months) ?? new Date(periodEndMs).toISOString();
      return {
        startsAt,
        endsAt,
        months,
        isEarlyTrialPurchase: false,
        isRenewalExtension: true,
        preservedTrialDays: 0,
        planSwitchApplied: isSwitchingPlan,
      };
    }
  }

  const startsAt = new Date(nowMs).toISOString();
  const endsAt = addCalendarMonths(nowMs, months) ?? startsAt;
  return {
    startsAt,
    endsAt,
    months,
    isEarlyTrialPurchase: false,
    isRenewalExtension: false,
    preservedTrialDays: 0,
    planSwitchApplied: false,
  };
}

export function getRenewalReminderState(
  sub: ExtendedSubscriptionSnapshot | null | undefined,
  nowMs: number = Date.now(),
  reminderDays: number[] = sub?.pricing?.reminderDays ?? DEFAULT_REMINDER_DAYS
): RenewalReminderState {
  if (!sub || sub.personal || sub.isOwnerLifetime || sub.staff || sub.accessState === 'COMPLIMENTARY_ACCESS' || (sub.pricing?.enforcementEnabled === false && !isProEntitled(sub, nowMs))) {
    return {
      showReminder: false,
      daysLeft: 0,
      kind: 'ok',
      accessState: 'COMPLIMENTARY_ACCESS',
      matchedMilestone: null,
      countdownLabel: '',
      message: '',
    };
  }

  const state = resolveAccountAccessState(sub, nowMs);
  const validReminders = reminderDays.filter((d) => Number.isFinite(d) && d >= 0);
  const maxReminderDay = validReminders.length > 0 ? Math.max(...validReminders) : 7;

  if (state === 'TRIAL_ACTIVE') {
    const daysLeft = getTrialDaysRemaining(sub, nowMs);
    const countdownLabel = `Your Free Trial: ${daysLeft} Day${daysLeft === 1 ? '' : 's'} Remaining`;
    const matchedMilestone = validReminders.includes(daysLeft) ? daysLeft : null;
    if (daysLeft <= maxReminderDay) {
      return {
        showReminder: true,
        daysLeft,
        kind: 'trial_ending',
        accessState: state,
        matchedMilestone,
        countdownLabel,
        message:
          daysLeft === 0
            ? 'Your free trial ends today. Upgrade to Quarterly Pro or Yearly Pro to avoid Read-Only Mode.'
            : `${countdownLabel}. Upgrade anytime — unused trial days are preserved.`,
      };
    }
    return {
      showReminder: false,
      daysLeft,
      kind: 'ok',
      accessState: state,
      matchedMilestone: null,
      countdownLabel,
      message: '',
    };
  }

  if (state === 'SUBSCRIPTION_ACTIVE' && sub.currentPeriodEnd) {
    const diff = Date.parse(sub.currentPeriodEnd) - nowMs;
    const daysLeft = Number.isFinite(diff) ? Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24))) : 0;
    const matchedMilestone = validReminders.includes(daysLeft) ? daysLeft : null;
    const countdownLabel = `Pro Plan: ${daysLeft} Day${daysLeft === 1 ? '' : 's'} Remaining`;
    if (daysLeft <= maxReminderDay) {
      return {
        showReminder: true,
        daysLeft,
        kind: 'renewal_due',
        accessState: state,
        matchedMilestone,
        countdownLabel,
        message:
          daysLeft === 0
            ? 'Your Pro subscription expires today. Renew manually to keep full editing access.'
            : `Your Pro subscription expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Renew manually anytime — remaining days are preserved.`,
      };
    }
    return {
      showReminder: false,
      daysLeft,
      kind: 'ok',
      accessState: state,
      matchedMilestone: null,
      countdownLabel,
      message: '',
    };
  }

  if (state === 'TRIAL_EXPIRED' || state === 'SUBSCRIPTION_EXPIRED' || !isProEntitled(sub, nowMs)) {
    return {
      showReminder: true,
      daysLeft: 0,
      kind: 'expired',
      accessState: state,
      matchedMilestone: 0,
      countdownLabel: 'Read-Only Mode Active',
      message:
        state === 'TRIAL_EXPIRED'
          ? 'Your free trial has expired (Read-Only Mode). Existing trades remain safe & exportable. Upgrade to resume editing.'
          : 'Your Pro subscription has expired (Read-Only Mode). Existing trades remain safe & exportable. Renew to resume editing.',
    };
  }

  return {
    showReminder: false,
    daysLeft: 0,
    kind: 'ok',
    accessState: state,
    matchedMilestone: null,
    countdownLabel: '',
    message: '',
  };
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
