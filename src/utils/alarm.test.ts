/**
 * Focus Alarm Tests
 * Guards the silent fallbacks used when audio or notifications are unavailable,
 * and verifies habit reminder notifications pick a clear title and body.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canNotify,
  notificationsAllowed,
  notifyHabitReminders,
  notifyIntervalEnd,
  playAlarm,
  requestNotifications,
  unlockAlarm,
} from './alarm';

/** Restores any Notification stub installed by a test. */
afterEach(() => {
  vi.unstubAllGlobals();
});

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
    expect(() => notifyHabitReminders([{ name: 'Read', time: '07:00' }])).not.toThrow();
  });

  it('sends one grouped notification for several due habits', () => {
    const sent: { title: string; body?: string; tag?: string }[] = [];
    const FakeNotification = Object.assign(
      function FakeNotification(title: string, options?: { body?: string; tag?: string }): void {
        sent.push({ title, body: options?.body, tag: options?.tag });
      },
      { permission: 'granted' },
    );
    vi.stubGlobal('Notification', FakeNotification);

    notifyHabitReminders([
      { name: 'Read', time: '07:00' },
      { name: 'Walk', time: '08:00' },
    ]);
    expect(sent).toEqual([
      { title: '2 habits are due', body: '07:00 Read · 08:00 Walk', tag: 'habit-reminder' },
    ]);
  });

  it('names a single due habit in the notification title', () => {
    const sent: { title: string; body?: string }[] = [];
    const FakeNotification = Object.assign(
      function FakeNotification(title: string, options?: { body?: string }): void {
        sent.push({ title, body: options?.body });
      },
      { permission: 'granted' },
    );
    vi.stubGlobal('Notification', FakeNotification);

    notifyHabitReminders([{ name: 'Read', time: '07:00' }]);
    expect(sent).toEqual([{ title: 'Time for Read', body: '07:00 Read' }]);
  });
});
