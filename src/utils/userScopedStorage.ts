/**
 * User-scoped browser storage helper for SaaS multi-tenant isolation.
 * Always writes to `<baseKey>_<userId>` while falling back read-only
 * to the legacy unscoped `<baseKey>` so existing user data is never lost.
 */

export function resolveActiveStorageUserId(explicitUserId?: string | null): string {
  if (explicitUserId && explicitUserId.trim()) return explicitUserId.trim();
  try {
    const lastUser = localStorage.getItem('traders_diary_last_auth_user');
    if (lastUser && lastUser.trim()) return lastUser.trim();
  } catch {
    // ignore storage access errors
  }
  return 'guest';
}

export function getUserScopedStorageKey(baseKey: string, userId?: string | null): string {
  const uid = resolveActiveStorageUserId(userId);
  return `${baseKey}_${uid}`;
}

export function readUserScopedStorage(baseKey: string, userId?: string | null): string | null {
  try {
    const scopedKey = getUserScopedStorageKey(baseKey, userId);
    const scopedVal = localStorage.getItem(scopedKey);
    if (scopedVal !== null) return scopedVal;
    return localStorage.getItem(baseKey);
  } catch {
    return null;
  }
}

export function writeUserScopedStorage(baseKey: string, value: string, userId?: string | null): void {
  try {
    const scopedKey = getUserScopedStorageKey(baseKey, userId);
    localStorage.setItem(scopedKey, value);
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function removeUserScopedStorage(baseKey: string, userId?: string | null): void {
  try {
    const scopedKey = getUserScopedStorageKey(baseKey, userId);
    localStorage.removeItem(scopedKey);
  } catch {
    // ignore storage errors
  }
}
