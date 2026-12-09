/**
 * Date Utility Tests
 * Covers the local wake-time label and the date + HH:MM conversion that the
 * morning attendance picker relies on.
 */

import { describe, expect, it } from 'vitest';
import { formatWeekdayShort, isoFromLocalTime, timeInputLabel } from './dates';

describe('timeInputLabel', () => {
  it('formats a local clock time as HH:MM', () => {
    expect(timeInputLabel(new Date(2026, 11, 8, 5, 7))).toBe('05:07');
    expect(timeInputLabel(new Date(2026, 11, 8, 22, 45))).toBe('22:45');
  });
});

describe('formatWeekdayShort', () => {
  it('shortens weekday and month', () => {
    expect(formatWeekdayShort('2026-12-09')).toBe('Wed 9 Dec');
  });
});

describe('isoFromLocalTime', () => {
  it('builds a timestamp from the local date and time', () => {
    const iso = isoFromLocalTime('2026-12-08', '08:15');
    expect(iso).not.toBeNull();
    const d = new Date(iso as string);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 8]);
    expect([d.getHours(), d.getMinutes()]).toEqual([8, 15]);
  });

  it('rejects malformed or out-of-range times', () => {
    expect(isoFromLocalTime('2026-12-08', '')).toBeNull();
    expect(isoFromLocalTime('2026-12-08', '8:15')).toBeNull();
    expect(isoFromLocalTime('2026-12-08', '24:00')).toBeNull();
    expect(isoFromLocalTime('2026-12-08', '12:60')).toBeNull();
  });
});
