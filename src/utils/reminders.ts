/**
 * Habit Reminder Engine
 * Pure helpers deciding which scheduled habit slots are due for a reminder,
 * plus small persisted settings and a per-day slot log so morning and evening
 * slots can each nudge once until the habit is checked in.
 */

import { isRecord, isString } from '../storage/validation';
import type { Checkin, Habit } from '../types';
import { habitsOn } from './checkins';
import { toDateKey } from './dates';
import { cleanTime, habitTimes } from './habits';
import { isSkippedOn } from './skips';

const SETTINGS_KEY = 'habittracker.v2.reminders';
const FIRED_KEY = 'habittracker.v2.remindersFired';

/** Window event fired when the reminder switch changes in settings. */
export const REMINDERS_CHANGED_EVENT = 'habittracker:reminders-changed';

/** One unchecked habit whose scheduled clock slot has arrived. */
export interface ReminderCandidate {
  habitId: string;
  name: string;
  /** Normalized HH:MM slot that triggered the reminder. */
  time: string;
}

/** Slot keys already reminded on a given date, so reloads stay quiet. */
export interface ReminderLog {
  date: string;
  /** Unique keys such as `habitId@07:00` for slots already reminded. */
  keys: string[];
}

/** Minutes since midnight for a valid HH:MM habit time, or null when unset. */
export function clockMinutes(time?: string): number | null {
  const clean = cleanTime(time);
  if (!clean) return null;
  const [hours, minutes] = clean.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** Stable per-slot key used to remember which reminder already fired today. */
export function reminderSlotKey(item: Pick<ReminderCandidate, 'habitId' | 'time'>): string {
  return `${item.habitId}@${item.time}`;
}

/**
 * Habits on today's board with an unchecked, due clock slot. A habit with two
 * slots reports its latest due slot at or before `now`; morning and evening
 * therefore nudge separately, and the next one stops once the habit is checked.
 * Past-due slots count too, so opening the app late still nudges once. Habits
 * skipped today stay quiet, and slots a habit was created after today wait for
 * tomorrow. Sorted by time, then name.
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
    if (done.has(habit.id) || isSkippedOn(habit, today)) continue;
    const created = new Date(habit.createdAt);
    const createdToday = !Number.isNaN(created.getTime()) && toDateKey(created) === today;
    const createdMinutes = createdToday ? created.getHours() * 60 + created.getMinutes() : -1;
    let latest: string | null = null;
    for (const time of habitTimes(habit)) {
      const minutes = clockMinutes(time);
      if (minutes === null || minutes > currentMinutes) continue;
      // A habit created today after its own clock time waits for tomorrow.
      if (createdToday && createdMinutes > minutes) continue;
      latest = time;
    }
    if (!latest) continue;
    due.push({ habitId: habit.id, name: habit.name, time: latest });
  }
  return due.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

/** Reads the reminder log; missing or corrupt storage behaves like empty. */
export function readReminderFired(): ReminderLog {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    if (!raw) return { date: '', keys: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isString(parsed.date) || !Array.isArray(parsed.keys)) {
      return { date: '', keys: [] };
    }
    return { date: parsed.date, keys: parsed.keys.filter(isString) };
  } catch {
    return { date: '', keys: [] };
  }
}

/** Marks slot keys as reminded for a date, merging with earlier reminders. */
export function markReminderFired(date: string, keys: string[]): void {
  const previous = readReminderFired();
  const merged =
    previous.date === date ? [...new Set([...previous.keys, ...keys])] : [...new Set(keys)];
  try {
    window.localStorage.setItem(FIRED_KEY, JSON.stringify({ date, keys: merged }));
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
