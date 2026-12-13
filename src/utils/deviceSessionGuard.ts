import { getSupabaseClient } from './supabaseClient';

const DEVICE_ID_KEY = 'tdp_device_id';
export const MAX_ACTIVE_DEVICES = 2;

export function getOrCreateDeviceId(storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): string {
  try {
    if (storage) {
      const existing = storage.getItem(DEVICE_ID_KEY);
      if (existing) return existing;
      const created = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      storage.setItem(DEVICE_ID_KEY, created);
      return created;
    }
  } catch {
    // Ignore storage errors
  }
  return `dev_mem_${Date.now().toString(36)}`;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac Browser';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Device';
  return 'Web Browser';
}

export interface DeviceSessionInfo {
  deviceId: string;
  deviceLabel: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

export async function registerActiveDeviceSession() {
  const client = getSupabaseClient();
  if (!client) throw Error('Service unavailable');
  const {data,error} = await client.rpc('td_access', {
    p_device: getOrCreateDeviceId(), p_label: getDeviceLabel(),
  });
  if (error?.code === 'PGRST202' && import.meta.env.VITE_COMMERCIAL_MODE !== 'true') {
    // Existing personal installations without the commercial migration keep diary access.
    return {plan:'free', status:'expired', personal:true};
  }
  if (error || !data) throw Error('Could not verify account access. Please retry.');
  // Pre-launch servers do not expose an enforcement flag. Preserve access until explicitly enabled.
  if (data.pricing && data.pricing.enforcementEnabled == null && import.meta.env.VITE_COMMERCIAL_MODE !== 'true') {
    return { ...data, pricing: { ...data.pricing, enforcementEnabled: false } };
  }
  return data;
}

export async function signOutOtherDevices(_userId?: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase client not configured' };

  try {
    const { error } = await client.auth.signOut({ scope: 'others' });
    if (error) return { ok: false, error: error.message };

    // Auth revokes the sessions. td_access checks auth.sessions on the next login.
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to sign out other devices' };
  }
}
