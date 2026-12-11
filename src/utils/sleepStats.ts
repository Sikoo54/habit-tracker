/**
 * Sleep Statistics
 * Turns the bed/wake pairs saved by attendance into averages, bedtime
 * consistency, a nightly trend, and a habit follow-through comparison.
 */

import { attendanceFor, bedStampForDate, clockLabel, sleepForDate } from '../game/attendance';
import type { Attendance, Checkin, Habit } from '../types';
import { habitsOn } from './checkins';
import { addDays, pad2 } from './dates';

/** Minimum sleep treated as a full night in the trend and comparison. */
export const SLEEP_GOAL_MINUTES = 7 * 60;

/** One complete night ending on a date. */
export interface SleepNight {
  date: string;
  /** Bed clock time as HH:MM, on the night the sleep started. */
  bed: string;
  /** Wake clock time as HH:MM, on the morning it ended. */
  wake: string;
  minutes: number;
}

/** Habit completion for one side of the sleep comparison. */
export interface SleepHabitGroup {
  nights: number;
  /** Average share of due habits completed, 0..1. */
  rate: number;
}

/** Everything the sleep card needs for one date range. */
export interface SleepSummary {
  nights: SleepNight[];
  /** Average minutes slept per complete night. */
  avgMinutes: number | null;
  /** Average bedtime as HH:MM; empty with no complete nights. */
  avgBed: string;
  /** Average wake time as HH:MM; empty with no complete nights. */
  avgWake: string;
  /** Standard deviation of bedtime in minutes; null with fewer than two nights. */
  bedSpread: number | null;
  /** Completion rates for 7h+ vs shorter nights, or null when one side is empty. */
  habit: { rested: SleepHabitGroup; short: SleepHabitGroup } | null;
}

/** Minutes since midnight for a local stamp, or null when unreadable. */
function clockMinutes(iso?: string): number | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.getHours() * 60 + date.getMinutes();
}

/** Bedtime pinned to the evening so after-midnight times average correctly. */
function bedMinutes(iso?: string): number | null {
  const minutes = clockMinutes(iso);
  if (minutes === null) return null;
  return minutes < 12 * 60 ? minutes + 24 * 60 : minutes;
}

/** Formats minutes since midnight (or an evening-pinned value) as HH:MM. */
function formatClock(total: number): string {
  const minutes = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

/** Arithmetic mean, or null for an empty list. */
function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Summarises the last `days` nights ending on `today`. Only nights with both a
 * bed and wake stamp produce an entry; the rest are skipped, not counted as 0.
 */
export function sleepStats(
  attendance: Attendance[],
  habits: Habit[],
  checkins: Checkin[],
  today: string,
  days = 7,
): SleepSummary {
  const span = Math.max(1, Math.min(90, Math.round(days)));
  const nights: SleepNight[] = [];
  const bedValues: number[] = [];
  const wakeValues: number[] = [];

  for (let i = span - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const minutes = sleepForDate(attendance, date);
    const bedIso = bedStampForDate(attendance, date);
    const wakeIso = attendanceFor(attendance, date)?.morningAt;
    if (minutes === null || !bedIso || !wakeIso) continue;

    const bed = bedMinutes(bedIso);
    const wake = clockMinutes(wakeIso);
    if (bed === null || wake === null) continue;

    nights.push({ date, bed: clockLabel(bedIso), wake: clockLabel(wakeIso), minutes });
    bedValues.push(bed);
    wakeValues.push(wake);
  }

  const avgBed = mean(bedValues);
  const avgWake = mean(wakeValues);
  const avgMinutes =
    nights.length === 0
      ? null
      : Math.round(nights.reduce((sum, night) => sum + night.minutes, 0) / nights.length);

  let bedSpread: number | null = null;
  if (avgBed !== null && bedValues.length >= 2) {
    const variance =
      bedValues.reduce((sum, value) => sum + (value - avgBed) ** 2, 0) / bedValues.length;
    bedSpread = Math.round(Math.sqrt(variance));
  }

  // One lookup so the comparison does not rescan every check-in per night.
  const doneByDate = new Map<string, Set<string>>();
  for (const checkin of checkins) {
    if (!doneByDate.has(checkin.date)) doneByDate.set(checkin.date, new Set());
    doneByDate.get(checkin.date)?.add(checkin.habitId);
  }

  let restedNights = 0;
  let restedRate = 0;
  let shortNights = 0;
  let shortRate = 0;
  for (const night of nights) {
    const due = habitsOn(habits, night.date);
    if (due.length === 0) continue;
    const dueIds = new Set(due.map((habit) => habit.id));
    const doneSet = doneByDate.get(night.date);
    const done = doneSet ? [...doneSet].filter((id) => dueIds.has(id)).length : 0;
    const rate = Math.min(done, due.length) / due.length;

    if (night.minutes >= SLEEP_GOAL_MINUTES) {
      restedNights += 1;
      restedRate += rate;
    } else {
      shortNights += 1;
      shortRate += rate;
    }
  }

  const habit =
    restedNights > 0 && shortNights > 0
      ? {
          rested: { nights: restedNights, rate: restedRate / restedNights },
          short: { nights: shortNights, rate: shortRate / shortNights },
        }
      : null;

  return {
    nights,
    avgMinutes,
    avgBed: avgBed === null ? '' : formatClock(avgBed),
    avgWake: avgWake === null ? '' : formatClock(avgWake),
    bedSpread,
    habit,
  };
}
