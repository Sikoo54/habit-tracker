/**
 * Today With Skips Component
 * Wraps the Today page so habits skipped for today leave the active board,
 * show in a compact "Skipped today" strip with Undo, and return tomorrow.
 */

import type { ComponentProps, ReactNode } from 'react';
import { TodayPage } from '../pages/TodayPage';
import type { Habit } from '../types';
import { todayKey } from '../utils/dates';
import { habitTimes } from '../utils/habits';
import { cleanSkipDates, isSkippedOn } from '../utils/skips';

type TodayProps = ComponentProps<typeof TodayPage>;

/** Compact strip listing today's skipped habits with an Undo action each. */
function SkippedToday({
  habits,
  onUndo,
}: {
  habits: Habit[];
  onUndo: (habit: Habit) => void;
}): ReactNode {
  if (habits.length === 0) return null;

  return (
    <section
      aria-label="Skipped today"
      className="mx-auto mb-4 w-full max-w-5xl rounded-2xl border border-dashed border-cream-300 bg-cream-100/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/50"
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h2 className="section-title text-ink-500 dark:text-slate-400">Skipped today</h2>
        <p className="text-[11px] text-ink-500 dark:text-slate-400">
          Not done — still counts as missed in stats.
        </p>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {habits.map((habit) => (
          <li
            key={habit.id}
            className="flex items-center gap-2 rounded-full border border-cream-300 bg-cream-50 py-1 pl-3 pr-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <span className="min-w-0 max-w-[14rem] truncate text-sm font-semibold text-ink-500 line-through dark:text-slate-400">
              {habit.name}
            </span>
            <button
              type="button"
              onClick={() => onUndo(habit)}
              aria-label={`Undo skip for ${habit.name}`}
              className="min-h-[36px] rounded-full bg-cream-200 px-3 text-xs font-bold text-ink-600 hover:bg-cream-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
            >
              Undo
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Today page wrapper that hides skipped habits from the board and shows Undo. */
export function TodayWithSkips(props: TodayProps): ReactNode {
  const today = todayKey();
  const fullHabits = props.habitsApi.habits;
  const skippedToday = fullHabits.filter((habit) => habit.active && isSkippedOn(habit, today));
  const visibleHabits = fullHabits.filter((habit) => !(habit.active && isSkippedOn(habit, today)));
  const visibleHabitsApi = { ...props.habitsApi, habits: visibleHabits };

  /** Removes today's skip marker so the habit returns to today's board. */
  const undoSkip = (habit: Habit): void => {
    const skippedDates = cleanSkipDates(
      (habit.skippedDates ?? []).filter((date) => date !== today),
    );
    props.habitsApi.updateHabit(habit.id, {
      name: habit.name,
      fullVersion: habit.fullVersion,
      trigger: habit.trigger,
      weeklyGoal: habit.weeklyGoal,
      times: habitTimes(habit),
      skippedDates,
    });
  };

  return (
    <>
      <SkippedToday habits={skippedToday} onUndo={undoSkip} />
      <TodayPage {...props} habitsApi={visibleHabitsApi} />
    </>
  );
}
