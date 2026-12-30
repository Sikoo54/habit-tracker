/**
 * Habits Management Hook
 * Handles loading, automatic starter seeding, validation, creating, editing,
 * archiving, and permanent deletion of user habits with storage persistence.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { seedHabits } from '../data/seed';
import type { Habit, HabitInput } from '../types';
import { createId } from '../utils/dates';
import { cleanTimes } from '../utils/habits';
import { cleanSkipDates } from '../utils/skips';
import { localStorageAdapter } from '../storage/localStorageAdapter';
import { useStorage } from '../storage/StorageContext';

/** Hard cap on simultaneously active habits, so the daily board stays finishable. */
export const MAX_ACTIVE_HABITS = 10;

/** Hook managing habits list and CRUD actions */
export function useHabits() {
  const storage = useStorage();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const loaded = useRef(false);

  useEffect(() => {
    let alive = true;
    storage
      .getHabits()
      .then((h) => {
        if (!alive) return;
        if (h.length === 0 && storage === localStorageAdapter) {
          // Seed once: avoid duplicates via adapter flag.
          const adapter = storage as typeof localStorageAdapter;
          if (!adapter.isSeeded()) {
            const seed = seedHabits();
            adapter.markSeeded();
            void storage.saveHabits(seed).then(() => {
              if (alive) {
                setHabits(seed);
                setLoading(false);
              }
            });
            loaded.current = true;
            return;
          }
        }
        setHabits(h);
        setLoading(false);
        loaded.current = true;
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [storage]);

  useEffect(() => {
    if (!loaded.current) return;
    void storage.saveHabits(habits).catch(() => undefined);
  }, [habits, storage]);

  const addHabit = useCallback(
    (input: HabitInput): { ok: boolean; reason?: string } => {
      const active = habits.filter((h) => h.active).length;
      if (active >= MAX_ACTIVE_HABITS) {
        return { ok: false, reason: `Max ${MAX_ACTIVE_HABITS} active habits.` };
      }
      if (!input.name.trim()) return { ok: false, reason: 'Habit name is required.' };
      const times = cleanTimes(input.times);
      const h: Habit = {
        id: createId('habit'),
        name: input.name.trim(),
        fullVersion: input.fullVersion.trim() || input.name.trim(),
        trigger: input.trigger.trim(),
        active: true,
        weeklyGoal: Math.max(0, Math.min(7, Math.round(input.weeklyGoal) || 0)),
        ...(times.length ? { times } : {}),
        createdAt: new Date().toISOString(),
      };
      setHabits((prev) => [...prev, h]);
      return { ok: true };
    },
    [habits],
  );

  const updateHabit = useCallback(
    (id: string, input: HabitInput): { ok: boolean; reason?: string } => {
      if (!input.name.trim()) return { ok: false, reason: 'Habit name is required.' };
      const times = cleanTimes(input.times);
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== id) return h;
          const next: Habit = {
            ...h,
            name: input.name.trim(),
            fullVersion: input.fullVersion.trim() || input.name.trim(),
            trigger: input.trigger.trim(),
            weeklyGoal: Math.max(0, Math.min(7, Math.round(input.weeklyGoal) || 0)),
          };
          // Clearing both pickers removes the schedule; legacy `time` is retired.
          delete next.time;
          if (times.length) next.times = times;
          else delete next.times;
          if (input.skippedDates !== undefined) {
            const skippedDates = cleanSkipDates(input.skippedDates);
            if (skippedDates.length) next.skippedDates = skippedDates;
            else delete next.skippedDates;
          }
          return next;
        }),
      );
      return { ok: true };
    },
    [],
  );

  /** Takes a habit off the board and records the start of its archive gap. */
  const archiveHabit = useCallback((id: string) => {
    const archivedAt = new Date().toISOString();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id || h.archivedAt) return h;
        const archives = h.archives ?? [];
        return {
          ...h,
          active: false,
          archivedAt,
          archives: [...archives, { from: archivedAt }],
        };
      }),
    );
  }, []);

  /** Puts an archived habit back on the board, respecting the active-habit cap. */
  const restoreHabit = useCallback(
    (id: string): { ok: boolean; reason?: string } => {
      const target = habits.find((h) => h.id === id);
      if (!target?.archivedAt) return { ok: false, reason: 'This habit is not archived.' };
      if (habits.filter((h) => h.active).length >= MAX_ACTIVE_HABITS) {
        return {
          ok: false,
          reason: `Max ${MAX_ACTIVE_HABITS} active habits. Archive another first.`,
        };
      }
      const restoredAt = new Date().toISOString();
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== id) return h;
          // Close the open archive period so the gap stays out of past stats.
          const archives =
            h.archives && h.archives.length > 0
              ? [...h.archives]
              : [{ from: h.archivedAt ?? restoredAt }];
          const last = archives[archives.length - 1];
          if (last && !last.to) archives[archives.length - 1] = { ...last, to: restoredAt };
          return { ...h, active: true, archivedAt: undefined, archives };
        }),
      );
      return { ok: true };
    },
    [habits],
  );

  /** Removes a habit for good. Callers must also delete its check-ins. */
  const removeHabit = useCallback((id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  }, []);

  return {
    habits,
    loading,
    addHabit,
    updateHabit,
    archiveHabit,
    restoreHabit,
    removeHabit,
    setHabits,
  };
}
