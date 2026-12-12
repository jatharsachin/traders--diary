// Resolve only the verified in-memory session. Keep unowned legacy records intact.
let currentStorageUser: string | null = null;
export function setStorageUser(id: string | null) { currentStorageUser = id; }
export function resolveActiveStorageUserId(explicitUserId?: string | null) {
  return explicitUserId?.trim() || currentStorageUser || 'guest';
}

export function getUserScopedStorageKey(baseKey: string, userId?: string | null): string {
  const uid = resolveActiveStorageUserId(userId);
  return `${baseKey}_${uid}`;
}

export function readUserScopedStorage(baseKey: string, userId?: string | null): string | null {
  try {
    const scopedKey = getUserScopedStorageKey(baseKey, userId);
    const scopedVal = localStorage.getItem(scopedKey);
    return scopedVal;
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
