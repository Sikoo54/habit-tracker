/**
 * Habit Skip Test Suite
 * Covers cleaning skip date keys and checking whether a habit is skipped on a day.
 */

import { describe, expect, it } from 'vitest';
import type { Habit } from '../types';
import { cleanSkipDates, isSkippedOn } from './skips';

/** Minimal habit fixture with optional skip dates. */
function habit(skippedDates?: string[]): Habit {
  return {
    id: 'h1',
    name: 'Read',
    fullVersion: 'Read 20 pages',
    trigger: '',
    active: true,
    weeklyGoal: 0,
    ...(skippedDates ? { skippedDates } : {}),
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('skip helpers', () => {
  it('keeps only real date keys, de-duplicated and sorted', () => {
    expect(cleanSkipDates(['2026-12-25', 'bad', '2026-02-30', '2026-12-25', '2026-01-02'])).toEqual(
      ['2026-01-02', '2026-12-25'],
    );
    expect(cleanSkipDates()).toEqual([]);
  });

  it('reports whether a habit is skipped on a specific date', () => {
    expect(isSkippedOn(habit(['2026-12-25']), '2026-12-25')).toBe(true);
    expect(isSkippedOn(habit(['2026-12-25']), '2026-12-26')).toBe(false);
    expect(isSkippedOn(habit(), '2026-12-25')).toBe(false);
  });
});
