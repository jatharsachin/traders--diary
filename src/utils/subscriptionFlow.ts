import { getSupabaseClient } from './supabaseClient';
import { getTrialDaysRemaining, isProEntitled, type SubscriptionSnapshot } from './subscriptionEntitlements';

export interface ExtendedSubscriptionSnapshot extends SubscriptionSnapshot {
  billingCycle?: 'quarterly' | 'yearly' | null;
  autopayEnabled?: boolean;
  isOwnerLifetime?: boolean;
}

export interface RenewalReminderState {
  showReminder: boolean;
  daysLeft: number;
  kind: 'trial_ending' | 'renewal_due' | 'expired' | 'ok';
  message: string;
}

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

export function getRenewalReminderState(
  sub: ExtendedSubscriptionSnapshot | null | undefined,
  nowMs: number = Date.now()
): RenewalReminderState {
  if (!sub || sub.isOwnerLifetime) {
    return { showReminder: false, daysLeft: 0, kind: 'ok', message: '' };
  }

  if (sub.status === 'trialing') {
    const daysLeft = getTrialDaysRemaining(sub, nowMs);
    if (daysLeft <= 0) {
      return {
        showReminder: true,
        daysLeft: 0,
        kind: 'expired',
        message: 'Your 30-day Free Pro Trial has ended. Renew to Pro or continue on the Free Plan (your old data is safe & exportable).',
      };
    }
    if (daysLeft <= 7) {
      return {
        showReminder: true,
        daysLeft,
        kind: 'trial_ending',
        message: `Your 30-day Free Pro Trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Select Quarterly or Yearly Pro to keep unlimited access.`,
      };
    }
    return { showReminder: false, daysLeft, kind: 'ok', message: '' };
  }

  if (sub.plan === 'pro' && sub.status === 'active' && sub.currentPeriodEnd) {
    const diff = Date.parse(sub.currentPeriodEnd) - nowMs;
    const daysLeft = Number.isFinite(diff) ? Math.ceil(diff / (1000 * 60 * 60 * 24)) : 0;
    if (daysLeft <= 0) {
      return {
        showReminder: true,
        daysLeft: 0,
        kind: 'expired',
        message: 'Your Pro subscription has expired. Renew now or stay on Free Plan — your historical trades remain safe & exportable.',
      };
    }
    if (daysLeft <= 7 && !sub.autopayEnabled) {
      return {
        showReminder: true,
        daysLeft,
        kind: 'renewal_due',
        message: `Your Pro plan renews in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Renew or enable AutoPay to avoid interruption.`,
      };
    }
    return { showReminder: false, daysLeft, kind: 'ok', message: '' };
  }

  if (sub.status === 'expired' || sub.status === 'cancelled' || !isProEntitled(sub, nowMs)) {
    return {
      showReminder: true,
      daysLeft: 0,
      kind: 'expired',
      message: 'You are on the Free Plan. Upgrade to Pro anytime for unlimited trades & accounts — your old data is always safe.',
    };
  }

  return { showReminder: false, daysLeft: 0, kind: 'ok', message: '' };
}

export async function fetchMySubscriptionSnapshot(
  userCreatedAt?: string | null,
  isOwner: boolean = false
): Promise<ExtendedSubscriptionSnapshot> {
  if (isOwner) {
    return { plan: 'pro', status: 'active', currentPeriodEnd: null, isOwnerLifetime: true };
  }

  const client = getSupabaseClient();
  const fallbackTrialEnd = userCreatedAt
    ? new Date(Date.parse(userCreatedAt) + 30 * 24 * 60 * 60 * 1000).toISOString()
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  if (!client) {
    return { plan: 'pro', status: 'active', currentPeriodEnd: null, isOwnerLifetime: true };
  }

  try {
    const { data, error } = await client
      .from('subscriptions')
      .select('plan, billing_cycle, status, trial_ends_at, current_period_end, autopay_enabled')
      .maybeSingle();

    if (!error && data) {
      return {
        plan: data.plan === 'pro' ? 'pro' : 'free',
        billingCycle: data.billing_cycle || null,
        status: data.status || 'trialing',
        trialEndsAt: data.trial_ends_at || fallbackTrialEnd,
        currentPeriodEnd: data.current_period_end || null,
        autopayEnabled: Boolean(data.autopay_enabled),
      };
    }
  } catch {
    // Table may not yet exist in personal DB; fall back safely without nagging
  }

  // Personal / non-commercial DB fallback: never nag existing personal user to pay
  return { plan: 'pro', status: 'active', currentPeriodEnd: null, isOwnerLifetime: true };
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
