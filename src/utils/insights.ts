/**
 * Habit Insights Engine
 * Pure analytics for the last 30 completed days and the current calendar month:
 * per-habit consistency, time-of-day completion patterns, and a monthly summary.
 */

import type { Checkin, Habit } from '../types';
import { habitsOn } from './checkins';
import { addDays, pad2, parseDateKey } from './dates';
import { cleanTime, habitTimes } from './habits';

/** Number of completed days analyzed for consistency and time-of-day patterns. */
export const INSIGHT_DAYS = 30;

/** Minimum due days for a habit to be ranked "most consistent" when possible. */
export const MIN_CONSISTENT_DUE = 3;

/** Completed / due record for one habit in the insight window. */
export interface HabitPerformance {
  habitId: string;
  name: string;
  /** First scheduled clock slot (HH:MM) at save time, when the habit has one. */
  time?: string;
  due: number;
  done: number;
  missed: number;
  /** Completion ratio 0..1. */
  rate: number;
}

/** One part-of-day bucket aggregating scheduled habits. */
export type TimeBucketKey = 'morning' | 'afternoon' | 'evening' | 'night' | 'untimed';

/** Aggregated follow-through for habits scheduled in one part of the day. */
export interface TimeBucketInsight {
  key: TimeBucketKey;
  label: string;
  /** Short hour range shown next to the label. */
  range: string;
  due: number;
  done: number;
  /** Completion ratio 0..1, or 0 when nothing was scheduled. */
  rate: number;
}

/** Calendar-month totals and comparison with the previous month's same days. */
export interface MonthSummary {
  /** YYYY-MM key of the current month. */
  monthKey: string;
  /** Human label such as "December 2026". */
  label: string;
  /** Day of month included so far (1..31). */
  daysElapsed: number;
  done: number;
  slots: number;
  /** Completion ratio 0..1 for the month through today. */
  rate: number;
  /** Days with at least one check-in. */
  activeDays: number;
  /** Days where every due habit was checked in. */
  perfectDays: number;
  /** Habit with the most check-ins this month, if any. */
  bestHabit: { habitId: string; name: string; done: number } | null;
  /** Previous month's rate over the same elapsed days, or null with no slots. */
  prevRate: number | null;
}

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Fixed display order for the time-of-day pattern bars.
const TIME_BUCKETS: { key: TimeBucketKey; label: string; range: string }[] = [
  { key: 'morning', label: 'Morning', range: '04–12' },
  { key: 'afternoon', label: 'Afternoon', range: '12–17' },
  { key: 'evening', label: 'Evening', range: '17–22' },
  { key: 'night', label: 'Night', range: '22–04' },
  { key: 'untimed', label: 'No time', range: 'unscheduled' },
];

/** Groups check-ins as date -> habit ids for one lookup per day. */
function buildByDay(checkins: Checkin[]): Map<string, Set<string>> {
  const byDay = new Map<string, Set<string>>();
  for (const c of checkins) {
    let set = byDay.get(c.date);
    if (!set) {
      set = new Set();
      byDay.set(c.date, set);
    }
    set.add(c.habitId);
  }
  return byDay;
}

/**
 * Per-habit follow-through over `days` completed days ending yesterday, so an
 * unfinished today never counts as a miss. Habits with zero due days drop out.
 */
export function habitPerformance(
  habits: Habit[],
  checkins: Checkin[],
  today: string,
  days: number = INSIGHT_DAYS,
): HabitPerformance[] {
  const span = Math.max(1, Math.floor(days));
  const byDay = buildByDay(checkins);
  const rows = new Map<string, HabitPerformance>();
  for (const h of habits) {
    // Insights bucket each habit by its first slot as the main time of day.
    const time = habitTimes(h)[0] ?? '';
    rows.set(h.id, {
      habitId: h.id,
      name: h.name,
      ...(time ? { time } : {}),
      due: 0,
      done: 0,
      missed: 0,
      rate: 0,
    });
  }

  const end = addDays(today, -1);
  for (let i = span - 1; i >= 0; i -= 1) {
    const date = addDays(end, -i);
    const doneSet = byDay.get(date);
    for (const h of habitsOn(habits, date)) {
      const row = rows.get(h.id);
      if (!row) continue;
      row.due += 1;
      if (doneSet?.has(h.id)) row.done += 1;
    }
  }

  return [...rows.values()]
    .filter((row) => row.due > 0)
    .map((row) => ({
      ...row,
      missed: row.due - row.done,
      rate: row.done / row.due,
    }));
}

/**
 * Picks the habit with the best completion rate. Habits with at least
 * MIN_CONSISTENT_DUE due days win over one-off perfect records when available.
 */
export function mostConsistent(rows: HabitPerformance[]): HabitPerformance | null {
  if (rows.length === 0) return null;
  const eligible = rows.filter((row) => row.due >= MIN_CONSISTENT_DUE);
  const pool = eligible.length > 0 ? eligible : rows;
  return (
    [...pool].sort(
      (a, b) => b.rate - a.rate || b.done - a.done || b.due - a.due || a.name.localeCompare(b.name),
    )[0] ?? null
  );
}

/** Picks the habit with the most missed days; null means a clean window. */
export function mostMissed(rows: HabitPerformance[]): HabitPerformance | null {
  const missed = rows.filter((row) => row.missed > 0);
  if (missed.length === 0) return null;
  return (
    [...missed].sort(
      (a, b) =>
        b.missed - a.missed || a.rate - b.rate || b.due - a.due || a.name.localeCompare(b.name),
    )[0] ?? null
  );
}

/** Maps a scheduled time (or missing time) to its part-of-day bucket. */
export function timeBucketFor(time?: string): TimeBucketKey {
  const clean = cleanTime(time);
  if (!clean) return 'untimed';
  const [hours, minutes] = clean.split(':').map(Number);
  const total = (hours ?? 0) * 60 + (minutes ?? 0);
  if (total >= 22 * 60 || total < 4 * 60) return 'night';
  if (total < 12 * 60) return 'morning';
  if (total < 17 * 60) return 'afternoon';
  return 'evening';
}

/**
 * Aggregates habit performance into fixed parts of the day using each habit's
 * first saved clock slot. Buckets with no scheduled days still appear so the
 * shape of the day stays visible.
 */
export function timeOfDayInsights(rows: HabitPerformance[]): TimeBucketInsight[] {
  const totals = new Map<TimeBucketKey, { due: number; done: number }>();
  for (const bucket of TIME_BUCKETS) totals.set(bucket.key, { due: 0, done: 0 });
  for (const row of rows) {
    const total = totals.get(timeBucketFor(row.time));
    if (!total) continue;
    total.due += row.due;
    total.done += row.done;
  }
  return TIME_BUCKETS.map((bucket) => {
    const total = totals.get(bucket.key) ?? { due: 0, done: 0 };
    return {
      key: bucket.key,
      label: bucket.label,
      range: bucket.range,
      due: total.due,
      done: total.done,
      rate: total.due === 0 ? 0 : total.done / total.due,
    };
  });
}

interface RangeTotals {
  done: number;
  slots: number;
  activeDays: number;
  perfectDays: number;
  doneByHabit: Map<string, number>;
}

/** Counts due/done slots, active days, and perfect days over an inclusive date range. */
function totalsForRange(
  habits: Habit[],
  byDay: Map<string, Set<string>>,
  from: string,
  to: string,
): RangeTotals {
  const totals: RangeTotals = {
    done: 0,
    slots: 0,
    activeDays: 0,
    perfectDays: 0,
    doneByHabit: new Map(),
  };
  let date = from;
  while (date <= to) {
    const due = habitsOn(habits, date);
    const doneSet = byDay.get(date);
    let dayDone = 0;
    for (const h of due) {
      if (!doneSet?.has(h.id)) continue;
      dayDone += 1;
      totals.doneByHabit.set(h.id, (totals.doneByHabit.get(h.id) ?? 0) + 1);
    }
    const capped = Math.min(dayDone, due.length);
    totals.done += capped;
    totals.slots += due.length;
    if (capped > 0) totals.activeDays += 1;
    if (due.length > 0 && capped === due.length) totals.perfectDays += 1;
    date = addDays(date, 1);
  }
  return totals;
}

/**
 * Current calendar month through today, compared with the previous month over
 * the same number of elapsed days so early-month numbers stay fair.
 */
export function monthSummary(habits: Habit[], checkins: Checkin[], today: string): MonthSummary {
  const parsed = parseDateKey(today);
  const year = parsed.getFullYear();
  const month = parsed.getMonth();
  const day = parsed.getDate();
  const monthKey = `${year}-${pad2(month + 1)}`;
  const prefix = `${monthKey}-`;
  const byDay = buildByDay(checkins);
  const current = totalsForRange(habits, byDay, `${prefix}01`, today);

  const prevStart = new Date(year, month - 1, 1);
  const prevYear = prevStart.getFullYear();
  const prevMonth = prevStart.getMonth();
  const prevLastDay = new Date(year, month, 0).getDate();
  const prevPrefix = `${prevYear}-${pad2(prevMonth + 1)}-`;
  const prevEndDay = Math.min(day, prevLastDay);
  const previous = totalsForRange(
    habits,
    byDay,
    `${prevPrefix}01`,
    `${prevPrefix}${pad2(prevEndDay)}`,
  );

  const names = new Map(habits.map((h) => [h.id, h.name]));
  let bestHabit: MonthSummary['bestHabit'] = null;
  for (const [habitId, done] of current.doneByHabit) {
    const name = names.get(habitId);
    if (!name) continue;
    if (
      !bestHabit ||
      done > bestHabit.done ||
      (done === bestHabit.done && name.localeCompare(bestHabit.name) < 0)
    ) {
      bestHabit = { habitId, name, done };
    }
  }

  return {
    monthKey,
    label: `${MONTHS_FULL[month] ?? ''} ${year}`,
    daysElapsed: day,
    done: current.done,
    slots: current.slots,
    rate: current.slots === 0 ? 0 : current.done / current.slots,
    activeDays: current.activeDays,
    perfectDays: current.perfectDays,
    bestHabit,
    prevRate: previous.slots === 0 ? null : previous.done / previous.slots,
  };
}
