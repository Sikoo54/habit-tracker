/**
 * Focus Alarm Tests
 * Guards the silent fallbacks used when audio or notifications are unavailable.
 */

import { describe, expect, it } from 'vitest';
import {
  canNotify,
  notificationsAllowed,
  notifyIntervalEnd,
  playAlarm,
  requestNotifications,
  unlockAlarm,
} from './alarm';

describe('alarm', () => {
  it('stays silent before audio is unlocked', () => {
    expect(() => playAlarm()).not.toThrow();
  });

  it('does not throw when the AudioContext API is missing', () => {
    expect(() => unlockAlarm()).not.toThrow();
  });

  it('reports notifications as unavailable and skips them safely', async () => {
    expect(canNotify()).toBe(false);
    expect(notificationsAllowed()).toBe(false);
    await expect(requestNotifications()).resolves.toBe(false);
    expect(() => notifyIntervalEnd('focus')).not.toThrow();
  });
});
