import { describe, it, expect, beforeEach } from 'vitest';
import {
  getUserScopedStorageKey,
  readUserScopedStorage,
  writeUserScopedStorage,
  removeUserScopedStorage,
} from '../userScopedStorage';

function createMemoryStorage() {
  const store: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  };
}

describe('userScopedStorage', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: ReturnType<typeof createMemoryStorage> }).localStorage = createMemoryStorage();
  });

  it('isolates writes per userId and never leaks across users', () => {
    writeUserScopedStorage('tdp_daybook_notes', '{"2026-12-01":"User A"}', 'user-a');
    writeUserScopedStorage('tdp_daybook_notes', '{"2026-12-01":"User B"}', 'user-b');

    expect(getUserScopedStorageKey('tdp_daybook_notes', 'user-a')).toBe('tdp_daybook_notes_user-a');
    expect(readUserScopedStorage('tdp_daybook_notes', 'user-a')).toBe('{"2026-12-01":"User A"}');
    expect(readUserScopedStorage('tdp_daybook_notes', 'user-b')).toBe('{"2026-12-01":"User B"}');
  });

  it('falls back read-only to legacy unscoped key without mutating it', () => {
    localStorage.setItem('tdp_risk_guard', '{"maxDailyLoss":5000}');
    expect(readUserScopedStorage('tdp_risk_guard', 'user-c')).toBe('{"maxDailyLoss":5000}');
    writeUserScopedStorage('tdp_risk_guard', '{"maxDailyLoss":2000}', 'user-c');
    expect(readUserScopedStorage('tdp_risk_guard', 'user-c')).toBe('{"maxDailyLoss":2000}');
    expect(localStorage.getItem('tdp_risk_guard')).toBe('{"maxDailyLoss":5000}');
  });

  it('removes only the user-scoped key', () => {
    localStorage.setItem('traders_diary_draft_trade', 'legacy-draft');
    writeUserScopedStorage('traders_diary_draft_trade', 'user-draft', 'user-a');
    removeUserScopedStorage('traders_diary_draft_trade', 'user-a');
    expect(localStorage.getItem('traders_diary_draft_trade_user-a')).toBeNull();
    expect(localStorage.getItem('traders_diary_draft_trade')).toBe('legacy-draft');
  });
});
