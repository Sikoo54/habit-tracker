/**
 * Habit Reminder Engine
 * Pure helpers deciding which scheduled habits are due for a reminder, plus
 * small persisted settings and a per-day log so each habit nudges only once.
 */

import { isRecord, isString } from '../storage/validation';
import type { Checkin, Habit } from '../types';
import { habitsOn } from './checkins';
import { toDateKey } from './dates';
import { cleanTime } from './habits';

const SETTINGS_KEY = 'habittracker.v2.reminders';
const FIRED_KEY = 'habittracker.v2.remindersFired';

/** Window event fired when the reminder switch changes in settings. */
export const REMINDERS_CHANGED_EVENT = 'habittracker:reminders-changed';

/** One unchecked habit whose scheduled clock time has arrived. */
export interface ReminderCandidate {
  habitId: string;
  name: string;
  /** Normalized HH:MM time that triggered the reminder. */
  time: string;
}

/** Habit ids already reminded on a given date, so reloads stay quiet. */
export interface ReminderLog {
  date: string;
  habitIds: string[];
}

/** Minutes since midnight for a valid HH:MM habit time, or null when unset. */
export function clockMinutes(time?: string): number | null {
  const clean = cleanTime(time);
  if (!clean) return null;
  const [hours, minutes] = clean.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/**
 * Habits on today's board that have a clock time at or before `now` and are
 * still unchecked. Past-due habits count too, so opening the app late still
 * nudges once instead of staying silent. Sorted by time, then name.
 */
export function dueHabitReminders(
  habits: Habit[],
  checkins: Checkin[],
  today: string,
  now: Date,
): ReminderCandidate[] {
  const done = new Set(checkins.filter((c) => c.date === today).map((c) => c.habitId));
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const due: ReminderCandidate[] = [];
  for (const habit of habitsOn(habits, today)) {
    if (done.has(habit.id)) continue;
    const time = cleanTime(habit.time);
    const minutes = clockMinutes(time);
    if (!time || minutes === null || minutes > currentMinutes) continue;
    // A habit created today after its own clock time waits for tomorrow instead
    // of chiming the moment it is added.
    const created = new Date(habit.createdAt);
    if (
      !Number.isNaN(created.getTime()) &&
      toDateKey(created) === today &&
      created.getHours() * 60 + created.getMinutes() > minutes
    ) {
      continue;
    }
    due.push({ habitId: habit.id, name: habit.name, time });
  }
  return due.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

/** Reads the reminder log; missing or corrupt storage behaves like empty. */
export function readReminderFired(): ReminderLog {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    if (!raw) return { date: '', habitIds: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isString(parsed.date) || !Array.isArray(parsed.habitIds)) {
      return { date: '', habitIds: [] };
    }
    return { date: parsed.date, habitIds: parsed.habitIds.filter(isString) };
  } catch {
    return { date: '', habitIds: [] };
  }
}

/** Marks habit ids as reminded for a date, merging with earlier reminders. */
export function markReminderFired(date: string, habitIds: string[]): void {
  const previous = readReminderFired();
  const ids =
    previous.date === date
      ? [...new Set([...previous.habitIds, ...habitIds])]
      : [...new Set(habitIds)];
  try {
    window.localStorage.setItem(FIRED_KEY, JSON.stringify({ date, habitIds: ids }));
  } catch {
    // Storage full or blocked: the in-memory session still avoids repeat chimes.
  }
}

/** True unless the user switched habit reminders off in settings. */
export function remindersEnabled(): boolean {
  try {
    return window.localStorage.getItem(SETTINGS_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Persists the reminder switch and notifies the shell to start or stop. */
export function setRemindersEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, enabled ? 'on' : 'off');
  } catch {
    // Keep the current session's choice even if storage refuses the write.
  }
  window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT));
}
