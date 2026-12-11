/**
 * Sleep Statistics Test Suite
 * Covers complete-night filtering, bedtime averages across midnight, bedtime
 * spread, and the 7h+ versus short-night habit comparison.
 */

import { describe, expect, it } from 'vitest';
import type { Attendance, Checkin, Habit } from '../types';
import { sleepStats } from './sleepStats';

/** Local-time ISO string so the date keys match the test timezone. */
function localIso(y: number, m: number, d: number, hour: number, minute = 0): string {
  return new Date(y, m - 1, d, hour, minute).toISOString();
}

function habit(id: string): Habit {
  return {
    id,
    name: id,
    fullVersion: 'full',
    trigger: '',
    active: true,
    weeklyGoal: 0,
    createdAt: localIso(2026, 1, 1, 9),
  };
}

function checkin(habitId: string, date: string): Checkin {
  return { id: `${habitId}_${date}`, habitId, date, createdAt: date };
}

describe('sleepStats', () => {
  it('averages only complete nights and measures bedtime spread', () => {
    const attendance: Attendance[] = [
      {
        date: '2026-12-07',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 7, 6, 45),
        nightAt: localIso(2026, 12, 7, 23, 0),
      },
      {
        date: '2026-12-08',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 8, 6, 30),
        nightAt: localIso(2026, 12, 8, 23, 30),
      },
      {
        date: '2026-12-09',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 9, 6, 0),
        nightAt: localIso(2026, 12, 10, 0, 30),
      },
      {
        date: '2026-12-10',
        morning: true,
        night: false,
        morningAt: localIso(2026, 12, 10, 5, 30),
      },
    ];

    const summary = sleepStats(attendance, [], [], '2026-12-10', 3);
    expect(summary.nights.map((night) => [night.date, night.minutes])).toEqual([
      ['2026-12-08', 450],
      ['2026-12-09', 390],
      ['2026-12-10', 300],
    ]);
    expect(summary.avgMinutes).toBe(380);
    expect(summary.avgBed).toBe('23:40');
    expect(summary.avgWake).toBe('06:00');
    expect(summary.bedSpread).toBe(37);
    expect(summary.habit).toBeNull();
  });

  it('averages a bedtime after midnight with evening bedtimes', () => {
    const attendance: Attendance[] = [
      {
        date: '2026-12-07',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 7, 7, 0),
        nightAt: localIso(2026, 12, 7, 23, 30),
      },
      {
        date: '2026-12-08',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 8, 7, 0),
        nightAt: localIso(2026, 12, 9, 0, 30),
      },
      {
        date: '2026-12-09',
        morning: true,
        night: false,
        morningAt: localIso(2026, 12, 9, 6, 30),
      },
    ];

    const summary = sleepStats(attendance, [], [], '2026-12-09', 2);
    expect(summary.nights).toHaveLength(2);
    expect(summary.avgBed).toBe('00:00');
    expect(summary.avgMinutes).toBe(405);
  });

  it('skips incomplete nights and nights outside the window', () => {
    const attendance: Attendance[] = [
      {
        date: '2026-12-07',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 7, 6, 0),
        nightAt: localIso(2026, 12, 7, 23, 0),
      },
      {
        date: '2026-12-09',
        morning: true,
        night: false,
        morningAt: localIso(2026, 12, 9, 6, 0),
      },
      {
        date: '2026-12-10',
        morning: false,
        night: true,
        nightAt: localIso(2026, 12, 10, 23, 0),
      },
    ];

    const summary = sleepStats(attendance, [], [], '2026-12-10', 2);
    expect(summary.nights).toEqual([]);
    expect(summary.avgMinutes).toBeNull();
    expect(summary.avgBed).toBe('');
    expect(summary.bedSpread).toBeNull();
  });

  it('compares habit follow-through on rested and short nights', () => {
    const attendance: Attendance[] = [
      {
        date: '2026-12-07',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 7, 6, 30),
        nightAt: localIso(2026, 12, 7, 23, 0),
      },
      {
        date: '2026-12-08',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 8, 6, 30),
        nightAt: localIso(2026, 12, 8, 23, 30),
      },
      {
        date: '2026-12-09',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 9, 6, 0),
        nightAt: localIso(2026, 12, 10, 0, 30),
      },
      {
        date: '2026-12-10',
        morning: true,
        night: false,
        morningAt: localIso(2026, 12, 10, 5, 30),
      },
    ];
    const habits = [habit('read')];

    // 8 Dec slept 7h30 (rested) and checked in; 9 Dec slept 6h30 (short) and
    // missed; 10 Dec slept 5h30 (short) and checked in.
    const checkins = [checkin('read', '2026-12-08'), checkin('read', '2026-12-10')];

    const summary = sleepStats(attendance, habits, checkins, '2026-12-10', 3);
    expect(summary.habit).toEqual({
      rested: { nights: 1, rate: 1 },
      short: { nights: 2, rate: 0.5 },
    });
  });

  it('withholds the comparison until both sides have a night', () => {
    const attendance: Attendance[] = [
      {
        date: '2026-12-08',
        morning: true,
        night: true,
        morningAt: localIso(2026, 12, 8, 7, 0),
        nightAt: localIso(2026, 12, 8, 22, 30),
      },
      {
        date: '2026-12-09',
        morning: true,
        night: false,
        morningAt: localIso(2026, 12, 9, 7, 0),
      },
    ];

    const summary = sleepStats(attendance, [habit('read')], [], '2026-12-09', 1);
    expect(summary.nights).toHaveLength(1);
    expect(summary.habit).toBeNull();
  });
});
