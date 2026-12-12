import { getSupabaseClient } from './supabaseClient';
import { getPlanLimits, type SubscriptionSnapshot } from './subscriptionEntitlements';

export interface VerifiedEntitlementResult {
  source: 'server' | 'db' | 'offline-fallback';
  isPro: boolean;
  tier: 'free' | 'pro';
  status: string;
  canViewExistingData: true;
  canExportOwnData: true;
}

/**
 * Verifies subscription entitlement via Supabase Edge Function (`verify-entitlement`)
 * with read-only fallback to `subscriptions` RLS table. Never trusts client flags to grant Pro.
 */
export async function verifyServerEntitlement(): Promise<VerifiedEntitlementResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      source: 'offline-fallback',
      isPro: false,
      tier: 'free',
      status: 'offline',
      canViewExistingData: true,
      canExportOwnData: true,
    };
  }

  try {
    const { data, error } = await client.functions.invoke('verify-entitlement');
    if (!error && data && typeof data.isPro === 'boolean') {
      return {
        source: 'server',
        isPro: data.isPro,
        tier: data.isPro ? 'pro' : 'free',
        status: String(data.status || 'free'),
        canViewExistingData: true,
        canExportOwnData: true,
      };
    }
  } catch {
    // Fall back to RLS-protected subscriptions select
  }

  try {
    const { data: sub } = await client
      .from('subscriptions')
      .select('plan, status, trial_ends_at, current_period_end')
      .maybeSingle();

    const snapshot: SubscriptionSnapshot | null = sub
      ? {
          plan: sub.plan,
          status: sub.status,
          trialEndsAt: sub.trial_ends_at,
          currentPeriodEnd: sub.current_period_end,
        }
      : null;

    const limits = getPlanLimits(snapshot);
    return {
      source: 'db',
      isPro: limits.isPro,
      tier: limits.tier,
      status: snapshot?.status || 'free',
      canViewExistingData: true,
      canExportOwnData: true,
    };
  } catch {
    return {
      source: 'offline-fallback',
      isPro: false,
      tier: 'free',
      status: 'unknown',
      canViewExistingData: true,
      canExportOwnData: true,
    };
  }
}
