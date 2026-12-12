import { describe, it, expect } from 'vitest';
import { getOrCreateDeviceId, getDeviceLabel, MAX_ACTIVE_DEVICES } from '../deviceSessionGuard';

describe('deviceSessionGuard', () => {
  it('creates and persists a stable device id in provided storage', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    } as unknown as Storage;

    const first = getOrCreateDeviceId(mockStorage);
    const second = getOrCreateDeviceId(mockStorage);
    expect(first).toBe(second);
    expect(first.startsWith('dev_')).toBe(true);
    expect(MAX_ACTIVE_DEVICES).toBe(2);
    expect(typeof getDeviceLabel()).toBe('string');
  });
});
