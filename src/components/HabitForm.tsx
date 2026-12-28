/**
 * Habit Form Component
 * Expandable accordion form for creating new daily quest habits with a target,
 * cue trigger, and the clock time that sets its place on the board.
 */

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { HabitInput } from '../types';
import { openTimePicker } from '../utils/timePicker';

interface Props {
  onAdd: (input: HabitInput) => { ok: boolean; reason?: string };
  disabled: boolean;
}

/** Form creating new habits following Atomic Habits cues and a single target */
export function HabitForm({ onAdd, disabled }: Props): ReactNode {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [name, setName] = useState('');
  const [full, setFull] = useState('');
  const [trigger, setTrigger] = useState('');
  const [time, setTime] = useState('07:00');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    // New habits start without a weekly frequency goal; the clock time sets the slot.
    const res = onAdd({ name, fullVersion: full, trigger, weeklyGoal: 0, time });
    if (!res.ok) {
      setError(res.reason ?? 'Could not add habit.');
      return;
    }
    setName('');
    setFull('');
    setTrigger('');
    setTime('07:00');
    setError(null);
    // Close the accordion so the freshly created habit card is immediately visible.
    if (detailsRef.current) detailsRef.current.open = false;
  };

  const inputCls =
    'min-h-[44px] w-full rounded-xl border border-cream-200 bg-cream-50 px-3 text-slate-800 placeholder:text-slate-400 focus:border-sage-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <details ref={detailsRef} className="group rounded-2xl bg-sage-100/60 dark:bg-slate-800/60">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-sage-700 dark:text-emerald-300 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="transition-transform group-open:rotate-45">
          ＋
        </span>{' '}
        New habit
        <span className="ml-auto text-xs font-normal text-slate-400">max 10 active</span>
      </summary>
      <form onSubmit={submit} aria-label="Add new habit" className="px-4 pb-4">
        <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
          <div className="col-span-2">
            <label htmlFor="hn" className="text-sm font-medium text-ink-600 dark:text-slate-300">
              Habit name
            </label>
            <input
              id="hn"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Reading"
              maxLength={60}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="hf" className="text-sm font-medium text-ink-600 dark:text-slate-300">
              Target — what counts as done
            </label>
            <input
              id="hf"
              value={full}
              onChange={(e) => setFull(e.target.value)}
              placeholder="e.g. Read 20 pages"
              maxLength={80}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="ht" className="text-sm font-medium text-ink-600 dark:text-slate-300">
              Trigger (habit stacking)
            </label>
            <input
              id="ht"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="e.g. After morning toothbrush"
              maxLength={80}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="htime" className="text-sm font-medium text-ink-600 dark:text-slate-300">
              Time of day — when you plan to do it
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="htime"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                onClick={(e) => openTimePicker(e.currentTarget)}
                className={`${inputCls} cursor-pointer`}
              />
              <button
                type="button"
                onClick={() => setTime('')}
                disabled={time === ''}
                aria-label="Clear time of day"
                className="min-h-[44px] shrink-0 rounded-xl border border-cream-300 px-3 text-sm font-semibold text-ink-600 hover:bg-cream-200/60 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear
              </button>
            </div>
            <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">
              The board sorts earliest first. Clear the time to keep the habit at the bottom.
            </p>
          </div>
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-amber-700 dark:text-amber-300">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={disabled}
          className="mt-3 min-h-[44px] w-full rounded-xl bg-sage-600 px-4 font-semibold text-white hover:bg-sage-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          {disabled ? 'Already 10 active habits' : 'Save habit'}
        </button>
      </form>
    </details>
  );
}
