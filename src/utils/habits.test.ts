/**
 * Habit Schedule Test Suite
 * Covers clock-time cleaning, two-slot limits, legacy time fallback,
 * next-upcoming board order, and untimed habits staying at the bottom.
 */

import { describe, expect, it } from 'vitest';
import type { Habit } from '../types';
import { cleanTime, cleanTimes, habitTimes, sortByTime } from './habits';

/** Minimal habit fixture with optional normalized clock slots. */
function habit(id: string, times?: string[]): Habit {
  return {
    id,
    name: id,
    fullVersion: id,
    trigger: '',
    active: true,
    weeklyGoal: 0,
    ...(times && times.length ? { times } : {}),
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

/** Legacy habit fixture carrying the old single `time` field. */
function legacyHabit(id: string, time: string): Habit {
  return {
    id,
    name: id,
    fullVersion: id,
    trigger: '',
    active: true,
    weeklyGoal: 0,
    time,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

/** Ids in board order. */
function ids(habits: Habit[]): string[] {
  return habits.map((h) => h.id);
}

/** Local date at a fixed clock time for deterministic board sorting. */
function at(hhmm: string): Date {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return new Date(2026, 0, 1, hours ?? 0, minutes ?? 0);
}

describe('cleanTime', () => {
  it('keeps a valid 24-hour time', () => {
    expect(cleanTime('07:05')).toBe('07:05');
    expect(cleanTime('23:59')).toBe('23:59');
    expect(cleanTime('00:00')).toBe('00:00');
  });

  it('pads a single-digit hour and trims spaces', () => {
    expect(cleanTime('7:05')).toBe('07:05');
    expect(cleanTime(' 9:30 ')).toBe('09:30');
  });

  it('rejects out-of-range and unreadable values', () => {
    expect(cleanTime('24:00')).toBe('');
    expect(cleanTime('12:60')).toBe('');
    expect(cleanTime('noon')).toBe('');
    expect(cleanTime('7')).toBe('');
    expect(cleanTime('')).toBe('');
    expect(cleanTime(undefined)).toBe('');
  });
});

describe('cleanTimes and habitTimes', () => {
  it('normalizes, de-duplicates, sorts, and keeps at most two slots', () => {
    expect(cleanTimes(['21:00', '7:05', '21:00', '08:00', 'bad', ''])).toEqual(['07:05', '08:00']);
    expect(cleanTimes([])).toEqual([]);
    expect(cleanTimes()).toEqual([]);
  });

  it('reads normalized slots and falls back to the legacy single time', () => {
    expect(habitTimes(habit('a', ['07:00', '21:00']))).toEqual(['07:00', '21:00']);
    expect(habitTimes(legacyHabit('b', '7:05'))).toEqual(['07:05']);
    expect(habitTimes(habit('c'))).toEqual([]);
  });

  it('prefers normalized slots when a legacy time also exists', () => {
    const mixed = { ...legacyHabit('mixed', '07:00'), times: ['21:00'] };
    expect(habitTimes(mixed)).toEqual(['21:00']);
  });
});

describe('sortByTime', () => {
  it('orders single-slot habits from morning to night before their times pass', () => {
    const list = [habit('night', ['21:30']), habit('morning', ['06:30']), habit('noon', ['13:00'])];
    expect(ids(sortByTime(list, at('00:00')))).toEqual(['morning', 'noon', 'night']);
  });

  it('sorts two-slot habits by their next upcoming slot', () => {
    const list = [
      habit('flexible', ['07:00', '21:00']),
      habit('afternoon', ['15:00', '16:00']),
      habit('noon', ['13:00']),
      habit('passed', ['08:00']),
      habit('both-passed', ['06:00', '09:00']),
    ];
    expect(ids(sortByTime(list, at('10:00')))).toEqual([
      'both-passed',
      'passed',
      'noon',
      'afternoon',
      'flexible',
    ]);
  });

  it('falls back to the earliest slot once every slot has passed', () => {
    const list = [habit('noon', ['13:00']), habit('flexible', ['07:00', '21:00'])];
    expect(ids(sortByTime(list, at('22:00')))).toEqual(['flexible', 'noon']);
  });

  it('puts untimed habits last in their stored order', () => {
    const list = [habit('untimed-a'), habit('evening', ['19:00']), habit('untimed-b')];
    expect(ids(sortByTime(list, at('00:00')))).toEqual(['evening', 'untimed-a', 'untimed-b']);
  });

  it('keeps the stored order for equal times', () => {
    const list = [habit('first', ['08:00']), habit('second', ['08:00'])];
    expect(ids(sortByTime(list, at('00:00')))).toEqual(['first', 'second']);
  });

  it('treats an unreadable legacy time as unscheduled', () => {
    const list = [legacyHabit('broken', '8pm'), legacyHabit('timed', '07:00')];
    expect(ids(sortByTime(list, at('00:00')))).toEqual(['timed', 'broken']);
  });

  it('does not mutate the input array', () => {
    const list = [habit('late', ['22:00']), habit('early', ['05:00'])];
    const sorted = sortByTime(list, at('00:00'));
    expect(ids(list)).toEqual(['late', 'early']);
    expect(sorted).not.toBe(list);
  });
});
