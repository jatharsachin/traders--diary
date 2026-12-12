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

export async function registerActiveDeviceSession(userId: string): Promise<{ activeCount: number; exceededLimit: boolean }> {
  const client = getSupabaseClient();
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();
  if (!client || !userId) {
    return { activeCount: 1, exceededLimit: false };
  }

  try {
    await client.from('user_sessions').upsert(
      {
        user_id: userId,
        device_id: deviceId,
        device_label: deviceLabel,
        last_seen_at: new Date().toISOString(),
        is_revoked: false,
      },
      { onConflict: 'user_id,device_id' }
    );

    const { data } = await client
      .from('user_sessions')
      .select('device_id')
      .eq('user_id', userId)
      .eq('is_revoked', false);

    const activeCount = Array.isArray(data) ? data.length : 1;
    return { activeCount, exceededLimit: activeCount > MAX_ACTIVE_DEVICES };
  } catch {
    return { activeCount: 1, exceededLimit: false };
  }
}

export async function signOutOtherDevices(userId?: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase client not configured' };

  try {
    const { error } = await client.auth.signOut({ scope: 'others' });
    if (error) return { ok: false, error: error.message };

    if (userId) {
      const currentDeviceId = getOrCreateDeviceId();
      await client
        .from('user_sessions')
        .update({ is_revoked: true })
        .eq('user_id', userId)
        .neq('device_id', currentDeviceId);
    }
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to sign out other devices' };
  }
}
