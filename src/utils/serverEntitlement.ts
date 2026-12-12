import {getSupabaseClient} from './supabaseClient';
import {registerActiveDeviceSession} from './deviceSessionGuard';
import type {ExtendedSubscriptionSnapshot} from './subscriptionFlow';

export async function verifyServerEntitlement() {
  const client = getSupabaseClient();
  if (!client) throw Error('Service unavailable');
  const {data, error} = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) throw Error('Could not verify sign-in.');
  if (data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') return {mfa:true} as const;
  const access = await registerActiveDeviceSession();
  if (access.blocked) throw Error('Account suspended. Contact support.');
  if (access.limit) throw Error('Two devices already signed in. Sign out on another device, then retry.');
  return {mfa:false, access: access as ExtendedSubscriptionSnapshot} as const;
}
