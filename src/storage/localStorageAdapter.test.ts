/**
 * LocalStorage Adapter Test Suite
 * Validates schema versioning, corrupt data resilience, normalization,
 * and export/import roundtrip integrity.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DECAY_KEY } from '../game/decay';
import type { ExportPayload } from '../types';
import { LocalStorageAdapter } from './localStorageAdapter';
import { getStorageFailures, resetStorageHealth } from './storageHealth';

/** All keys currently stored, for reset assertions. */
function storageKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (key) keys.push(key);
  }
  return keys;
}

describe('LocalStorageAdapter', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetStorageHealth();
  });

  it('reports a failed write and clears it after a later successful save', async () => {
    const a = new LocalStorageAdapter();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    await a.saveHabits([]);
    expect(getStorageFailures()).toEqual(['habittracker.v2.habits']);
    spy.mockRestore();

    await a.saveHabits([]);
    expect(getStorageFailures()).toEqual([]);
  });

  it('save then read habits', async () => {
    const a = new LocalStorageAdapter();
    await a.saveHabits([
      {
        id: 'h1',
        name: 'Baca',
        fullVersion: '20 hlmn',
        trigger: 'malam',
        active: true,
        weeklyGoal: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(await a.getHabits()).toHaveLength(1);
  });

  it('promotes a legacy single time into the first slot', async () => {
    window.localStorage.setItem(
      'habittracker.v2.habits',
      JSON.stringify([
        {
          id: 'legacy-time',
          name: 'Read',
          fullVersion: 'Read 20 pages',
          trigger: '',
          active: true,
          weeklyGoal: 0,
          time: '7:05',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    );
    const a = new LocalStorageAdapter();
    const [habit] = await a.getHabits();
    expect(habit?.times).toEqual(['07:05']);
    expect(habit?.time).toBeUndefined();
  });

  it('cleans skip dates and keeps them through export/import', async () => {
    const a = new LocalStorageAdapter();
    await a.saveHabits([
      {
        id: 'skipped',
        name: 'Read',
        fullVersion: 'Read 20 pages',
        trigger: '',
        active: true,
        weeklyGoal: 0,
        times: ['07:00'],
        skippedDates: ['2026-12-25', 'bad', '2026-12-25'],
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);

    const [habit] = await a.getHabits();
    expect(habit?.skippedDates).toEqual(['2026-12-25']);

    const dump = await a.exportAll();
    await a.clearAll();
    await a.importAll(dump);
    const [restored] = await a.getHabits();
    expect(restored?.skippedDates).toEqual(['2026-12-25']);
  });

  it('sorts and de-duplicates up to two saved time slots', async () => {
    const a = new LocalStorageAdapter();
    await a.saveHabits([
      {
        id: 'slots',
        name: 'Read',
        fullVersion: 'Read 20 pages',
        trigger: '',
        active: true,
        weeklyGoal: 0,
        times: ['21:00', '7:05', '21:00', '08:00'],
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const [habit] = await a.getHabits();
    expect(habit?.times).toEqual(['07:05', '08:00']);
    expect(habit?.time).toBeUndefined();
  });

  it('old habit without weeklyGoal defaults to 0', async () => {
    window.localStorage.setItem(
      'habittracker.v2.habits',
      JSON.stringify([
        {
          id: 'old',
          name: 'Old',
          fullVersion: 'full',
          trigger: '',
          active: true,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    );
    const a = new LocalStorageAdapter();
    const habits = await a.getHabits();
    expect(habits).toHaveLength(1);
    expect(habits[0]?.weeklyGoal).toBe(0);
  });

  it('corrupt data -> empty, no throw', async () => {
    window.localStorage.setItem('habittracker.v2.habits', 'INI-BUKAN-JSON{{{');
    const a = new LocalStorageAdapter();
    expect(await a.getHabits()).toEqual([]);
  });

  it('invalid entries filtered', async () => {
    window.localStorage.setItem(
      'habittracker.v2.tasks',
      JSON.stringify([
        { id: 'x' },
        { id: 't1', title: 'Ok', done: false, priority: true, date: '2026-09-10', createdAt: 'x' },
      ]),
    );
    const a = new LocalStorageAdapter();
    const tasks = await a.getTasks();
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.id).toBe('t1');
  });

  it('export/import roundtrip', async () => {
    const a = new LocalStorageAdapter();
    await a.saveReflections([
      {
        id: 'r1',
        date: '2026-09-10',
        wentWell: 'baik',
        toImprove: 'tidur',
        mood: 4,
        energy: 3,
        createdAt: 'x',
        updatedAt: 'x',
      },
    ]);
    const dump = await a.exportAll();
    await a.clearAll();
    expect(await a.getReflections()).toEqual([]);
    await a.importAll(dump);
    expect(await a.getReflections()).toHaveLength(1);
  });

  it('keeps archivedAt through a save/read cycle and derives the archive gap', async () => {
    const a = new LocalStorageAdapter();
    await a.saveHabits([
      {
        id: 'archived',
        name: 'Old habit',
        fullVersion: 'full',
        trigger: '',
        active: false,
        weeklyGoal: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        archivedAt: '2026-09-10T08:00:00.000Z',
      },
    ]);
    const [habit] = await a.getHabits();
    expect(habit?.archivedAt).toBe('2026-09-10T08:00:00.000Z');
    expect(habit?.archives).toEqual([{ from: '2026-09-10T08:00:00.000Z' }]);
  });

  it('keeps closed archive gaps after a restore', async () => {
    const a = new LocalStorageAdapter();
    await a.saveHabits([
      {
        id: 'restored',
        name: 'Back habit',
        fullVersion: 'full',
        trigger: '',
        active: true,
        weeklyGoal: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        archives: [{ from: '2026-09-10T08:00:00.000Z', to: '2026-09-14T08:00:00.000Z' }],
      },
    ]);
    const [habit] = await a.getHabits();
    expect(habit?.archivedAt).toBeUndefined();
    expect(habit?.archives).toEqual([
      { from: '2026-09-10T08:00:00.000Z', to: '2026-09-14T08:00:00.000Z' },
    ]);
  });

  it('clearAll removes every v2 key, including ledgers, but keeps the theme', async () => {
    const a = new LocalStorageAdapter();
    window.localStorage.setItem('habittracker.v1.theme', 'dark');
    for (const key of [
      'habittracker.v2.habits',
      'habittracker.v2.tasks',
      'habittracker.v2.decay',
      'habittracker.v2.achievements.seen',
      'habittracker.v2.backfillDone',
      'habittracker.v2.streakResetDismissed',
      'habittracker.v2.levelSeen',
      'habittracker.v2.lastBackup',
      'habittracker.v2.tasksSeeded',
    ]) {
      window.localStorage.setItem(key, '1');
    }

    await a.clearAll();

    expect(storageKeys().filter((k) => k.startsWith('habittracker.v2.'))).toEqual([]);
    expect(window.localStorage.getItem('habittracker.v1.theme')).toBe('dark');
  });

  it('export carries the decay ledger and import restores it', async () => {
    const a = new LocalStorageAdapter();
    const ledger = { total: 120, appliedThrough: '2026-09-09' };
    window.localStorage.setItem(DECAY_KEY, JSON.stringify(ledger));

    const dump = await a.exportAll();
    expect(dump.decay).toEqual(ledger);

    await a.clearAll();
    await a.importAll(dump);

    expect(JSON.parse(window.localStorage.getItem(DECAY_KEY) ?? 'null')).toEqual(ledger);
  });

  it('export carries goals and import restores them', async () => {
    const a = new LocalStorageAdapter();
    const goal = {
      id: 'g1',
      title: 'Ship the app',
      why: 'Proof the habit works',
      targetDate: '2026-12-31',
      createdAt: '2026-11-18T00:00:00.000Z',
    };
    await a.saveGoals([goal]);

    const dump = await a.exportAll();
    expect(dump.goals).toEqual([goal]);

    await a.clearAll();
    expect(await a.getGoals()).toEqual([]);

    await a.importAll(dump);
    expect(await a.getGoals()).toEqual([goal]);
  });

  it('export carries quotes and import restores them', async () => {
    const a = new LocalStorageAdapter();
    const quote = {
      id: 'q1',
      text: 'Keep going.',
      author: null,
      createdAt: '2026-11-21T00:00:00.000Z',
    };
    await a.saveQuotes([quote]);

    const dump = await a.exportAll();
    expect(dump.quotes).toEqual([quote]);

    await a.clearAll();
    expect(await a.getQuotes()).toBeNull();

    await a.importAll(dump);
    expect(await a.getQuotes()).toEqual([quote]);
  });

  it('keeps an intentionally emptied quote rotation empty', async () => {
    const a = new LocalStorageAdapter();
    await a.saveQuotes([]);
    expect(await a.getQuotes()).toEqual([]);
  });

  it('keeps the current quotes when importing an older backup without them', async () => {
    const a = new LocalStorageAdapter();
    const quote = {
      id: 'q1',
      text: 'Keep going.',
      author: 'Me',
      createdAt: '2026-11-21T00:00:00.000Z',
    };
    await a.saveQuotes([quote]);
    const legacy: ExportPayload = {
      schemaVersion: 1,
      exportedAt: '2026-09-10T00:00:00.000Z',
      habits: [],
      tasks: [],
      checkins: [],
      reflections: [],
      attendance: [],
    };

    await a.importAll(legacy);
    expect(await a.getQuotes()).toEqual([quote]);
  });

  it('keeps the morning tap time through save, export, and import', async () => {
    const a = new LocalStorageAdapter();
    const row = {
      date: '2026-11-19',
      morning: true,
      night: false,
      morningAt: '2026-11-19T05:42:00.000Z',
    };
    await a.saveAttendance([row]);

    expect(await a.getAttendance()).toEqual([row]);
    const dump = await a.exportAll();
    await a.clearAll();
    await a.importAll(dump);
    expect(await a.getAttendance()).toEqual([row]);
  });

  it('importing an older backup without decay clears stale frost', async () => {
    const a = new LocalStorageAdapter();
    window.localStorage.setItem(
      DECAY_KEY,
      JSON.stringify({ total: 500, appliedThrough: '2026-09-09' }),
    );
    const legacy: ExportPayload = {
      schemaVersion: 1,
      exportedAt: '2026-09-10T00:00:00.000Z',
      habits: [],
      tasks: [],
      checkins: [],
      reflections: [],
      attendance: [],
    };

    await a.importAll(legacy);

    expect(window.localStorage.getItem(DECAY_KEY)).toBeNull();
    expect(await a.getGoals()).toEqual([]);
    // An imported empty list must stay empty, not trigger starter data.
    expect(a.isSeeded()).toBe(true);
    expect(a.isTasksSeeded()).toBe(true);
  });

  it('marks data and quests as seeded so empty lists stay empty', async () => {
    const a = new LocalStorageAdapter();
    expect(a.isTasksSeeded()).toBe(false);
    a.markTasksSeeded();
    expect(a.isTasksSeeded()).toBe(true);
    await a.clearAll();
    expect(a.isTasksSeeded()).toBe(false);
  });

  it('wrong schemaVersion on import -> throws', async () => {
    const a = new LocalStorageAdapter();
    await expect(
      a.importAll({
        schemaVersion: 999,
        exportedAt: '',
        habits: [],
        tasks: [],
        checkins: [],
        reflections: [],
      } as unknown as Parameters<typeof a.importAll>[0]),
    ).rejects.toThrow();
  });
});
