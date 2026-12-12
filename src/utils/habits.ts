/**
 * Habit Schedule Helpers
 * Pure functions that clean a habit's clock time and put the daily board in
 * chronological order, so the morning habit sits above the evening one.
 */

import type { Habit } from '../types';
import { pad2 } from './dates';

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

/** Minutes since midnight, or null when the habit has no usable time. */
function minutesOf(habit: Habit): number | null {
  const time = cleanTime(habit.time);
  if (!time) return null;
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

/**
 * Copy of the habits sorted by clock time, earliest first. Untimed habits keep
 * their stored order after the timed ones, and `sort` is stable, so equal times
 * keep the stored order too.
 */
export function sortByTime(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => {
    const left = minutesOf(a);
    const right = minutesOf(b);
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return left - right;
  });
}
