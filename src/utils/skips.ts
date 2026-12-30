/**
 * Habit Skip Helpers
 * Pure date-key helpers for "Skip today": skipped days are not check-ins,
 * still count as missed in stats, suppress reminders, and expire at midnight.
 */

import type { Habit } from '../types';
import { parseDateKey, toDateKey } from './dates';

/** True when a value is a real calendar date key in YYYY-MM-DD form. */
function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toDateKey(parseDateKey(value)) === value;
}

/** Cleans, de-duplicates, and sorts skip date keys, dropping malformed ones. */
export function cleanSkipDates(values: readonly string[] = []): string[] {
  return [...new Set(values.filter(validDateKey))].sort();
}

/** True when the habit was skipped on the given YYYY-MM-DD date. */
export function isSkippedOn(habit: Pick<Habit, 'skippedDates'>, date: string): boolean {
  return habit.skippedDates?.includes(date) ?? false;
}
