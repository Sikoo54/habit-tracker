/**
 * Habit Insights Test Suite
 * Covers completed-day performance windows, consistency rankings, time-of-day
 * buckets, and the calendar-month summary including month/year rollovers.
 */

import { describe, expect, it } from 'vitest';
import type { Checkin, Habit } from '../types';
import {
  habitPerformance,
  MIN_CONSISTENT_DUE,
  monthSummary,
  mostConsistent,
  mostMissed,
  timeBucketFor,
  timeOfDayInsights,
} from './insights';

function habit(id: string, extra: Partial<Habit> = {}): Habit {
  return {
    id,
    name: id,
    fullVersion: 'full',
    trigger: '',
    active: true,
    weeklyGoal: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

function checkin(habitId: string, date: string): Checkin {
  return { id: `${habitId}_${date}`, habitId, date, createdAt: date };
}

/** Local-time ISO string so createdAt dates stay timezone independent. */
function localIso(y: number, m: number, d: number): string {
  return new Date(y, m - 1, d, 9).toISOString();
}

describe('habitPerformance', () => {
  it('counts only completed days, due habits, and skips today', () => {
    const habits = [
      habit('a'),
      habit('b', { createdAt: localIso(2026, 9, 8) }),
      habit('c', { active: false, archivedAt: localIso(2026, 9, 9) }),
    ];
    const checkins = [
      checkin('a', '2026-09-06'), // before the 3-day window
      checkin('a', '2026-09-07'),
      checkin('a', '2026-09-09'),
      checkin('b', '2026-09-08'),
      checkin('a', '2026-09-10'), // today, not a completed day
      checkin('c', '2026-09-07'),
    ];

    const rows = habitPerformance(habits, checkins, '2026-09-10', 3);
    const byId = new Map(rows.map((r) => [r.habitId, r]));

    expect(byId.get('a')).toMatchObject({ due: 3, done: 2, missed: 1 });
    expect(byId.get('a')?.rate).toBeCloseTo(2 / 3);
    expect(byId.get('b')).toMatchObject({ due: 2, done: 1, missed: 1 });
    // c is due on the 7th and 8th, but no longer on the archive day 9th.
    expect(byId.get('c')).toMatchObject({ due: 2, done: 1, missed: 1 });
  });

  it('drops habits that were never due and keeps the first slot and name', () => {
    const habits = [
      habit('scheduled', { name: 'Read', times: ['07:05', '21:00'] }),
      habit('future', { createdAt: localIso(2026, 9, 10) }),
    ];
    const rows = habitPerformance(habits, [], '2026-09-10', 3);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Read', time: '07:05', due: 3, done: 0 });
  });

  it('still reads the legacy single time as the first slot', () => {
    const rows = habitPerformance(
      [habit('legacy', { name: 'Old', time: '06:45' })],
      [],
      '2026-09-10',
      3,
    );
    expect(rows[0]).toMatchObject({ name: 'Old', time: '06:45' });
  });
});

describe('consistency highlights', () => {
  const row = (
    habitId: string,
    due: number,
    done: number,
  ): {
    habitId: string;
    name: string;
    due: number;
    done: number;
    missed: number;
    rate: number;
  } => ({
    habitId,
    name: habitId,
    due,
    done,
    missed: due - done,
    rate: done / due,
  });

  it('prefers habits with enough due days over a one-off perfect record', () => {
    const rows = [row('oneoff', 1, 1), row('steady', MIN_CONSISTENT_DUE, MIN_CONSISTENT_DUE - 1)];
    expect(mostConsistent(rows)?.habitId).toBe('steady');
  });

  it('falls back to all habits when none meet the minimum', () => {
    const rows = [row('low', 2, 1), row('perfect', 2, 2)];
    expect(mostConsistent(rows)?.habitId).toBe('perfect');
    expect(mostConsistent([])).toBeNull();
  });

  it('breaks consistent ties by more completed days', () => {
    const rows = [row('few', 4, 4), row('many', 8, 8)];
    expect(mostConsistent(rows)?.habitId).toBe('many');
  });

  it('picks most missed by miss count, then lower rate', () => {
    const rows = [row('better', 10, 8), row('worse', 4, 2), row('none', 5, 5)];
    expect(mostMissed(rows)?.habitId).toBe('worse');
  });

  it('returns null for most missed when nothing was missed', () => {
    expect(mostMissed([row('a', 3, 3)])).toBeNull();
  });
});

describe('time of day patterns', () => {
  it('maps clock times to buckets including the night wrap and untimed', () => {
    expect(timeBucketFor('04:00')).toBe('morning');
    expect(timeBucketFor('7:05')).toBe('morning');
    expect(timeBucketFor('11:59')).toBe('morning');
    expect(timeBucketFor('12:00')).toBe('afternoon');
    expect(timeBucketFor('16:59')).toBe('afternoon');
    expect(timeBucketFor('17:00')).toBe('evening');
    expect(timeBucketFor('21:59')).toBe('evening');
    expect(timeBucketFor('22:00')).toBe('night');
    expect(timeBucketFor('00:30')).toBe('night');
    expect(timeBucketFor('03:59')).toBe('night');
    expect(timeBucketFor('')).toBe('untimed');
    expect(timeBucketFor(undefined)).toBe('untimed');
    expect(timeBucketFor('bad')).toBe('untimed');
  });

  it('aggregates scheduled habits per bucket in fixed order', () => {
    const buckets = timeOfDayInsights([
      { habitId: 'a', name: 'a', time: '07:00', due: 2, done: 2, missed: 0, rate: 1 },
      { habitId: 'b', name: 'b', time: '08:00', due: 1, done: 0, missed: 1, rate: 0 },
      { habitId: 'c', name: 'c', time: '23:00', due: 1, done: 1, missed: 0, rate: 1 },
      { habitId: 'd', name: 'd', due: 2, done: 1, missed: 1, rate: 0.5 },
    ]);

    expect(buckets.map((b) => b.key)).toEqual([
      'morning',
      'afternoon',
      'evening',
      'night',
      'untimed',
    ]);
    expect(buckets[0]).toMatchObject({ label: 'Morning', due: 3, done: 2 });
    expect(buckets[0]?.rate).toBeCloseTo(2 / 3);
    expect(buckets[3]).toMatchObject({ label: 'Night', due: 1, done: 1, rate: 1 });
    expect(buckets[4]).toMatchObject({ label: 'No time', due: 2, done: 1, rate: 0.5 });
    expect(buckets[1]).toMatchObject({ due: 0, done: 0, rate: 0 });
  });
});

describe('monthSummary', () => {
  it('summarizes the current month with active, perfect, best, and previous pace', () => {
    const habits = [habit('a'), habit('b', { createdAt: localIso(2026, 9, 5) })];
    const checkins = [
      checkin('a', '2026-08-01'),
      checkin('a', '2026-08-02'),
      checkin('a', '2026-08-03'),
      checkin('a', '2026-08-04'),
      checkin('a', '2026-08-05'),
      checkin('a', '2026-09-01'),
      checkin('a', '2026-09-02'),
      checkin('a', '2026-09-03'),
      checkin('b', '2026-09-05'),
      checkin('b', '2026-09-06'),
      checkin('a', '2026-09-10'),
    ];

    const m = monthSummary(habits, checkins, '2026-09-10');
    expect(m).toMatchObject({
      monthKey: '2026-09',
      label: 'September 2026',
      daysElapsed: 10,
      slots: 16,
      done: 6,
      activeDays: 6,
      perfectDays: 3,
      bestHabit: { habitId: 'a', name: 'a', done: 4 },
    });
    expect(m.rate).toBeCloseTo(6 / 16);
    expect(m.prevRate).toBeCloseTo(0.5);
  });

  it('reports null previous rate when last month had no due days', () => {
    const habits = [habit('new', { name: 'New', createdAt: localIso(2026, 9, 1) })];
    const m = monthSummary(habits, [], '2026-09-10');
    expect(m.prevRate).toBeNull();
    expect(m.bestHabit).toBeNull();
    expect(m.done).toBe(0);
    expect(m.rate).toBe(0);
  });

  it('compares across a year boundary using the same elapsed days', () => {
    const habits = [habit('a', { createdAt: localIso(2026, 12, 1) })];
    const checkins = [checkin('a', '2026-12-15'), checkin('a', '2027-01-02')];
    const m = monthSummary(habits, checkins, '2027-01-15');
    expect(m.monthKey).toBe('2027-01');
    expect(m.label).toBe('January 2027');
    expect(m.slots).toBe(15);
    expect(m.done).toBe(1);
    expect(m.prevRate).toBeCloseTo(1 / 15);
  });
});
