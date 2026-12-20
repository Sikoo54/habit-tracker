/**
 * Storage Health Test Suite
 * Verifies failure flags latch per key, clear on later success, and notify
 * subscribers so the warning banner appears and disappears correctly.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getStorageFailures,
  reportStorageFailure,
  reportStorageSuccess,
  resetStorageHealth,
  subscribeStorageHealth,
} from './storageHealth';

describe('storage health', () => {
  beforeEach(() => {
    resetStorageHealth();
  });

  it('starts with no failures', () => {
    expect(getStorageFailures()).toEqual([]);
  });

  it('records a failure once and clears it on success', () => {
    reportStorageFailure('habits');
    reportStorageFailure('habits');
    expect(getStorageFailures()).toEqual(['habits']);

    reportStorageSuccess('habits');
    expect(getStorageFailures()).toEqual([]);
  });

  it('keeps other failed keys until each succeeds', () => {
    reportStorageFailure('habits');
    reportStorageFailure('checkins');
    reportStorageSuccess('habits');
    expect(getStorageFailures()).toEqual(['checkins']);
  });

  it('notifies subscribers on real changes only', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeStorageHealth(listener);

    reportStorageFailure('habits');
    reportStorageFailure('habits');
    expect(listener).toHaveBeenCalledTimes(1);

    reportStorageSuccess('habits');
    reportStorageSuccess('habits');
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    reportStorageFailure('tasks');
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
