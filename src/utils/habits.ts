/**
 * Habit Schedule Helpers
 * Pure functions that clean a habit's clock slots and put the daily board in
 * order using the next upcoming slot, with untimed habits kept at the bottom.
 */

import type { Habit } from '../types';
import { pad2 } from './dates';

/** Maximum preferred clock slots stored on one habit. */
export const MAX_HABIT_SLOTS = 2;

/**
 * Normalises a clock time to HH:MM (24-hour). Anything unreadable becomes '',
 * which means unscheduled. Single-digit hours are padded, so '7:05' saves as
 * '07:05' — convenient for hand-edited import files.
 */
export function cleanTime(value?: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value ?? '').trim());
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Cleans, de-duplicates, and sorts clock times, keeping at most two slots.
 * Invalid or empty values drop out, so an empty list means unscheduled.
 */
export function cleanTimes(values: readonly string[] = []): string[] {
  const cleaned = values.map(cleanTime).filter(Boolean);
  return [...new Set(cleaned)].sort().slice(0, MAX_HABIT_SLOTS);
}

/** Clock slots for a habit, falling back to the legacy single `time` field. */
export function habitTimes(habit: Pick<Habit, 'times' | 'time'>): string[] {
  return cleanTimes(habit.times ?? (habit.time ? [habit.time] : []));
}

/** Minutes since midnight for a normalized HH:MM time. */
function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

/**
 * Board sort key: the next slot at or after `now`, or the earliest slot once
 * every slot has passed. Null keeps untimed habits at the bottom.
 */
function boardMinutes(habit: Habit, nowMinutes: number): number | null {
  const times = habitTimes(habit);
  if (times.length === 0) return null;
  const upcoming = times.find((time) => minutesOf(time) >= nowMinutes);
  return minutesOf(upcoming ?? times[0] ?? '');
}

/**
 * Copy of the habits sorted by their next upcoming clock slot. Habits whose
 * slots have all passed use their earliest slot, and untimed habits keep their
 * stored order after the timed ones; `sort` is stable for equal keys.
 */
export function sortByTime(habits: Habit[], now: Date = new Date()): Habit[] {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return [...habits].sort((a, b) => {
    const left = boardMinutes(a, nowMinutes);
    const right = boardMinutes(b, nowMinutes);
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return left - right;
  });
}
