/**
 * Habit Reminders Hook
 * Polls scheduled habit slots, fires one chime, browser notification, and
 * in-app reminder card per unchecked slot each day, and clears on completion.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Checkin, Habit } from '../types';
import { notifyHabitReminders, playAlarm, unlockAlarm } from '../utils/alarm';
import { isSkippedOn } from '../utils/skips';
import {
  dueHabitReminders,
  markReminderFired,
  readReminderFired,
  REMINDERS_CHANGED_EVENT,
  reminderSlotKey,
  remindersEnabled,
  type ReminderCandidate,
} from '../utils/reminders';

const POLL_MS = 15_000;

/** Returns the active reminder card and a dismiss action for the shell. */
export function useHabitReminders({
  habits,
  checkins,
  today,
}: {
  habits: Habit[];
  checkins: Checkin[];
  today: string;
}): { reminders: ReminderCandidate[]; dismiss: () => void } {
  const [enabled, setEnabled] = useState(remindersEnabled);
  const [banner, setBanner] = useState<ReminderCandidate[]>([]);
  const firedRef = useRef<{ date: string; keys: Set<string> }>({
    date: '',
    keys: new Set(),
  });

  // Follow the settings switch across the drawer and other tabs.
  useEffect(() => {
    const sync = (): void => setEnabled(remindersEnabled());
    window.addEventListener(REMINDERS_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Unlock audio on the first user gesture so due chimes can play later.
  useEffect(() => {
    if (!enabled) return;
    const unlock = (): void => unlockAlarm();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [enabled]);

  // Drop yesterday's card when the calendar day rolls over.
  useEffect(() => {
    setBanner([]);
  }, [today]);

  // Poll for due habits, fire fresh ones once, and add them to the card.
  useEffect(() => {
    if (!enabled) {
      setBanner([]);
      return;
    }
    const check = (): void => {
      const now = new Date();
      const due = dueHabitReminders(habits, checkins, today, now);
      if (due.length === 0) return;
      if (firedRef.current.date !== today) {
        firedRef.current = { date: today, keys: new Set() };
      }
      const log = readReminderFired();
      if (log.date === today) {
        for (const key of log.keys) firedRef.current.keys.add(key);
      }
      const fresh = due.filter((item) => !firedRef.current.keys.has(reminderSlotKey(item)));
      if (fresh.length === 0) return;
      const freshKeys = fresh.map(reminderSlotKey);
      for (const key of freshKeys) firedRef.current.keys.add(key);
      markReminderFired(today, freshKeys);
      playAlarm();
      notifyHabitReminders(fresh);
      setBanner((prev) => {
        const ids = new Set(prev.map((item) => item.habitId));
        const added = fresh.filter((item) => !ids.has(item.habitId));
        if (added.length === 0) return prev;
        return [...prev, ...added].sort(
          (a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name),
        );
      });
    };

    check();
    const id = window.setInterval(check, POLL_MS);
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [enabled, habits, checkins, today]);

  // Remove fulfilled, skipped, or archived habits from the stored card.
  useEffect(() => {
    setBanner((prev) => {
      if (prev.length === 0) return prev;
      const done = new Set(checkins.filter((c) => c.date === today).map((c) => c.habitId));
      const activeIds = new Set(habits.filter((h) => h.active).map((h) => h.id));
      const skippedIds = new Set(habits.filter((h) => isSkippedOn(h, today)).map((h) => h.id));
      const next = prev.filter(
        (item) =>
          !done.has(item.habitId) && activeIds.has(item.habitId) && !skippedIds.has(item.habitId),
      );
      return next.length === prev.length ? prev : next;
    });
  }, [habits, checkins, today]);

  const dismiss = useCallback(() => setBanner([]), []);

  const doneIds = new Set(checkins.filter((c) => c.date === today).map((c) => c.habitId));
  const activeIds = new Set(habits.filter((h) => h.active).map((h) => h.id));
  const skippedIds = new Set(habits.filter((h) => isSkippedOn(h, today)).map((h) => h.id));
  const reminders = enabled
    ? banner.filter(
        (item) =>
          !doneIds.has(item.habitId) &&
          activeIds.has(item.habitId) &&
          !skippedIds.has(item.habitId),
      )
    : [];

  return { reminders, dismiss };
}
