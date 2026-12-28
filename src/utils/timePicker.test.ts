/**
 * Time Picker Helper Test Suite
 * Verifies 12-hour parsing and formatting plus conversion back to stored
 * 24-hour HH:MM values, including midnight and noon edge cases.
 */

import { describe, expect, it } from 'vitest';
import { formatTime12, formatTimeParts, parseTimeParts, to24Hour } from './timePicker';

describe('parseTimeParts', () => {
  it('maps midnight and noon to 12 with the right period', () => {
    expect(parseTimeParts('00:00')).toEqual({ hour12: 12, minute: 0, period: 'AM' });
    expect(parseTimeParts('12:00')).toEqual({ hour12: 12, minute: 0, period: 'PM' });
    expect(parseTimeParts('12:30')).toEqual({ hour12: 12, minute: 30, period: 'PM' });
  });

  it('maps morning and evening hours onto the 12-hour clock', () => {
    expect(parseTimeParts('07:05')).toEqual({ hour12: 7, minute: 5, period: 'AM' });
    expect(parseTimeParts('13:45')).toEqual({ hour12: 1, minute: 45, period: 'PM' });
    expect(parseTimeParts('23:59')).toEqual({ hour12: 11, minute: 59, period: 'PM' });
  });

  it('returns null for empty, malformed, or out-of-range values', () => {
    expect(parseTimeParts()).toBeNull();
    expect(parseTimeParts('')).toBeNull();
    expect(parseTimeParts('noon')).toBeNull();
    expect(parseTimeParts('24:00')).toBeNull();
    expect(parseTimeParts('12:60')).toBeNull();
  });
});

describe('to24Hour', () => {
  it('converts both 12 o’clock hours correctly', () => {
    expect(to24Hour({ hour12: 12, minute: 5, period: 'AM' })).toBe('00:05');
    expect(to24Hour({ hour12: 12, minute: 5, period: 'PM' })).toBe('12:05');
  });

  it('adds twelve hours for afternoon and evening times', () => {
    expect(to24Hour({ hour12: 1, minute: 0, period: 'AM' })).toBe('01:00');
    expect(to24Hour({ hour12: 1, minute: 0, period: 'PM' })).toBe('13:00');
    expect(to24Hour({ hour12: 11, minute: 59, period: 'PM' })).toBe('23:59');
  });

  it('round-trips stored HH:MM values through 12-hour parts', () => {
    for (const value of ['00:00', '06:30', '12:00', '13:05', '23:59']) {
      const parts = parseTimeParts(value);
      expect(parts).not.toBeNull();
      if (parts) expect(to24Hour(parts)).toBe(value);
    }
  });
});

describe('formatTime12', () => {
  it('shows an explicit AM or PM label', () => {
    expect(formatTime12('07:05')).toBe('07:05 AM');
    expect(formatTime12('19:30')).toBe('07:30 PM');
    expect(formatTime12('00:00')).toBe('12:00 AM');
  });

  it('formats picker parts directly and returns empty for invalid values', () => {
    expect(formatTimeParts({ hour12: 9, minute: 4, period: 'PM' })).toBe('09:04 PM');
    expect(formatTime12('')).toBe('');
    expect(formatTime12('bad')).toBe('');
  });
});
