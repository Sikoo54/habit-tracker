/**
 * Habit Reminder Engine Test Suite
 * Verifies clock parsing, multi-slot due selection, legacy time fallback,
 * per-slot fired logs, and the persisted reminder switch.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Checkin, Habit } from '../types';
import {
  clockMinutes,
  dueHabitReminders,
  markReminderFired,
  readReminderFired,
  REMINDERS_CHANGED_EVENT,
  reminderSlotKey,
  remindersEnabled,
  setRemindersEnabled,
} from './reminders';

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

/** Builds a local Date at a given hour/minute on the fixed test day. */
function at(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2026, 11, 25, h ?? 0, m ?? 0);
}

describe('clockMinutes', () => {
  it('parses normalized and single-digit times', () => {
    expect(clockMinutes('07:00')).toBe(420);
    expect(clockMinutes('7:05')).toBe(425);
    expect(clockMinutes('23:59')).toBe(1439);
  });

  it('returns null for unset or malformed times', () => {
    expect(clockMinutes(undefined)).toBeNull();
    expect(clockMinutes('')).toBeNull();
    expect(clockMinutes('25:00')).toBeNull();
    expect(clockMinutes('noon')).toBeNull();
  });
});

describe('dueHabitReminders', () => {
  const habits = [
    habit('evening', { name: 'Evening', time: '20:00' }),
    habit('morning', { name: 'Morning', time: '07:00' }),
    habit('untimed', { name: 'Untimed' }),
    habit('archived', {
      name: 'Archived',
      time: '08:00',
      active: false,
      archivedAt: '2026-12-01T00:00:00.000Z',
    }),
    habit('late', {
      name: 'Late',
      time: '07:00',
      createdAt: new Date(2026, 11, 26, 9).toISOString(),
    }),
  ];

  it('lists due unchecked habits sorted by time and name, including legacy times', () => {
    const due = dueHabitReminders(habits, [], '2026-12-25', at('21:00'));
    expect(due.map((d) => d.habitId)).toEqual(['morning', 'evening']);
    expect(due[0]).toEqual({ habitId: 'morning', name: 'Morning', time: '07:00' });
  });

  it('excludes checked habits, untimed habits, archived habits, and future ones', () => {
    const due = dueHabitReminders(
      habits,
      [checkin('morning', '2026-12-25')],
      '2026-12-25',
      at('21:00'),
    );
    expect(due.map((d) => d.habitId)).toEqual(['evening']);
  });

  it('waits until the scheduled minute, including exact matches', () => {
    expect(dueHabitReminders(habits, [], '2026-12-25', at('06:59')).map((d) => d.habitId)).toEqual(
      [],
    );
    expect(dueHabitReminders(habits, [], '2026-12-25', at('07:00')).map((d) => d.habitId)).toEqual([
      'morning',
    ]);
  });

  it('ignores check-ins from other dates', () => {
    const due = dueHabitReminders(
      habits,
      [checkin('morning', '2026-12-24')],
      '2026-12-25',
      at('07:30'),
    );
    expect(due.map((d) => d.habitId)).toEqual(['morning']);
  });

  it('waits for tomorrow when a habit is added after its own time today', () => {
    const addedLate = [
      habit('lateadd', {
        name: 'Late add',
        time: '07:00',
        createdAt: new Date(2026, 11, 25, 9, 0).toISOString(),
      }),
      habit('later', {
        name: 'Later',
        time: '11:00',
        createdAt: new Date(2026, 11, 25, 9, 0).toISOString(),
      }),
    ];
    expect(
      dueHabitReminders(addedLate, [], '2026-12-25', at('10:00')).map((d) => d.habitId),
    ).toEqual([]);
    expect(
      dueHabitReminders(addedLate, [], '2026-12-25', at('11:00')).map((d) => d.habitId),
    ).toEqual(['later']);
  });

  it('reports the morning slot, then the evening slot, of a two-slot habit', () => {
    const flexible = [habit('reading', { name: 'Reading', times: ['07:00', '21:00'] })];
    expect(dueHabitReminders(flexible, [], '2026-12-25', at('06:59'))).toEqual([]);
    expect(dueHabitReminders(flexible, [], '2026-12-25', at('07:00'))).toEqual([
      { habitId: 'reading', name: 'Reading', time: '07:00' },
    ]);
    expect(dueHabitReminders(flexible, [], '2026-12-25', at('20:59'))).toEqual([
      { habitId: 'reading', name: 'Reading', time: '07:00' },
    ]);
    expect(dueHabitReminders(flexible, [], '2026-12-25', at('21:00'))).toEqual([
      { habitId: 'reading', name: 'Reading', time: '21:00' },
    ]);
  });

  it('stops both slots once the habit is checked in', () => {
    const flexible = [habit('reading', { name: 'Reading', times: ['07:00', '21:00'] })];
    const done = [checkin('reading', '2026-12-25')];
    expect(dueHabitReminders(flexible, done, '2026-12-25', at('07:00'))).toEqual([]);
    expect(dueHabitReminders(flexible, done, '2026-12-25', at('21:00'))).toEqual([]);
  });

  it('stays quiet for a habit skipped today and returns tomorrow', () => {
    const skipped = [
      habit('reading', {
        name: 'Reading',
        times: ['07:00', '21:00'],
        skippedDates: ['2026-12-25'],
      }),
    ];
    expect(dueHabitReminders(skipped, [], '2026-12-25', at('07:00'))).toEqual([]);
    expect(dueHabitReminders(skipped, [], '2026-12-25', at('21:00'))).toEqual([]);
    expect(dueHabitReminders(skipped, [], '2026-12-26', new Date(2026, 11, 26, 7, 0))).toEqual([
      { habitId: 'reading', name: 'Reading', time: '07:00' },
    ]);
  });

  it('skips only the slot that passed before a habit was added today', () => {
    const added = [
      habit('reading', {
        name: 'Reading',
        times: ['07:00', '21:00'],
        createdAt: new Date(2026, 11, 25, 9, 0).toISOString(),
      }),
    ];
    expect(dueHabitReminders(added, [], '2026-12-25', at('10:00'))).toEqual([]);
    expect(dueHabitReminders(added, [], '2026-12-25', at('21:00'))).toEqual([
      { habitId: 'reading', name: 'Reading', time: '21:00' },
    ]);
  });
});

describe('reminder slot keys and fired log', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('builds distinct keys for two slots of the same habit', () => {
    expect(reminderSlotKey({ habitId: 'read', time: '07:00' })).toBe('read@07:00');
    expect(reminderSlotKey({ habitId: 'read', time: '21:00' })).toBe('read@21:00');
  });

  it('merges keys for the same date and resets on a new day', () => {
    markReminderFired('2026-12-25', ['a@07:00', 'b@08:00']);
    markReminderFired('2026-12-25', ['a@07:00', 'a@21:00']);
    expect(readReminderFired()).toEqual({
      date: '2026-12-25',
      keys: ['a@07:00', 'b@08:00', 'a@21:00'],
    });

    markReminderFired('2026-12-26', ['d@09:00']);
    expect(readReminderFired()).toEqual({ date: '2026-12-26', keys: ['d@09:00'] });
  });

  it('treats corrupt stored logs as empty', () => {
    window.localStorage.setItem('habittracker.v2.remindersFired', 'not-json');
    expect(readReminderFired()).toEqual({ date: '', keys: [] });

    window.localStorage.setItem('habittracker.v2.remindersFired', JSON.stringify({ date: 5 }));
    expect(readReminderFired()).toEqual({ date: '', keys: [] });
  });
});

describe('reminder settings', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults on, switches off and on, and notifies listeners', () => {
    expect(remindersEnabled()).toBe(true);

    const listener = vi.fn();
    window.addEventListener(REMINDERS_CHANGED_EVENT, listener);
    setRemindersEnabled(false);
    expect(remindersEnabled()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    setRemindersEnabled(true);
    expect(remindersEnabled()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    window.removeEventListener(REMINDERS_CHANGED_EVENT, listener);
  });
});
