/**
 * Habit Reminder Toast
 * Floating card shown when scheduled habits reach their clock time while still
 * unchecked; lists each due habit with its time and quick actions.
 */

import type { ReactNode } from 'react';
import type { ReminderCandidate } from '../utils/reminders';

interface Props {
  reminders: ReminderCandidate[];
  onDismiss: () => void;
  onOpenToday: () => void;
}

/** Top-right reminder card, dismissable and mobile friendly. */
export function HabitReminderToast({ reminders, onDismiss, onOpenToday }: Props): ReactNode {
  if (reminders.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-x-3 top-[68px] z-40 mx-auto max-w-sm sm:inset-x-auto sm:right-6 sm:mx-0 sm:w-80"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-cream-50 p-3.5 shadow-2xl dark:border-amber-700/60 dark:bg-slate-800">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-2xl dark:bg-amber-950/60"
        >
          ⏰
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-800 dark:text-amber-200">
            Habit reminder
          </p>
          <p className="mt-0.5 text-sm font-bold leading-tight">
            {reminders.length === 1 ? 'Time for your habit' : `${reminders.length} habits are due`}
          </p>
          <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto">
            {reminders.map((item) => (
              <li key={item.habitId} className="flex items-center gap-2 text-xs">
                <span className="shrink-0 rounded-full bg-sage-100 px-1.5 py-0.5 font-semibold tabular-nums text-sage-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                  {item.time}
                </span>
                <span className="min-w-0 truncate font-medium">{item.name}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={onOpenToday}
              className="min-h-[36px] flex-1 rounded-lg bg-sage-600 px-3 text-xs font-semibold text-white hover:bg-sage-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Open Today
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[36px] rounded-lg border border-cream-300 px-3 text-xs font-semibold hover:bg-cream-200/60 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
