/**
 * Habit Schedule Test Suite
 * Covers clock-time cleaning, chronological board order, and the rule that
 * untimed habits keep their stored order at the bottom.
 */

import { describe, expect, it } from 'vitest';
import type { Habit } from '../types';
import { cleanTime, sortByTime } from './habits';

/** Minimal habit fixture with an optional clock time. */
function habit(id: string, time?: string): Habit {
  return {
    id,
    name: id,
    fullVersion: id,
    trigger: '',
    active: true,
    weeklyGoal: 0,
    ...(time ? { time } : {}),
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

/** Ids in board order. */
function ids(habits: Habit[]): string[] {
  return habits.map((h) => h.id);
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

describe('sortByTime', () => {
  it('orders habits from morning to night', () => {
    const list = [habit('night', '21:30'), habit('morning', '06:30'), habit('noon', '13:00')];
    expect(ids(sortByTime(list))).toEqual(['morning', 'noon', 'night']);
  });

  it('puts untimed habits last in their stored order', () => {
    const list = [habit('untimed-a'), habit('evening', '19:00'), habit('untimed-b')];
    expect(ids(sortByTime(list))).toEqual(['evening', 'untimed-a', 'untimed-b']);
  });

  it('keeps the stored order for equal times', () => {
    const list = [habit('first', '08:00'), habit('second', '08:00')];
    expect(ids(sortByTime(list))).toEqual(['first', 'second']);
  });

  it('treats an unreadable time as unscheduled', () => {
    const list = [habit('broken', '8pm'), habit('timed', '07:00')];
    expect(ids(sortByTime(list))).toEqual(['timed', 'broken']);
  });

  it('does not mutate the input array', () => {
    const list = [habit('late', '22:00'), habit('early', '05:00')];
    const sorted = sortByTime(list);
    expect(ids(list)).toEqual(['late', 'early']);
    expect(sorted).not.toBe(list);
  });
});
