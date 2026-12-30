/**
 * Habit Form Component
 * Expandable accordion form for creating new daily quest habits with a target,
 * cue trigger, and up to two clock slots that set its place on the board.
 */

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { HabitInput } from '../types';
import { TimeField } from './TimeField';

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
  const [time1, setTime1] = useState('07:00');
  const [time2, setTime2] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    // New habits start without a weekly frequency goal; clock slots set the board order.
    const res = onAdd({ name, fullVersion: full, trigger, weeklyGoal: 0, times: [time1, time2] });
    if (!res.ok) {
      setError(res.reason ?? 'Could not add habit.');
      return;
    }
    setName('');
    setFull('');
    setTrigger('');
    setTime1('07:00');
    setTime2('');
    setError(null);
    // Close the accordion so the freshly created habit card is immediately visible.
    if (detailsRef.current) detailsRef.current.open = false;
  };

  const inputCls =
    'min-h-[44px] w-full rounded-xl border border-cream-200 bg-cream-50 px-3 text-slate-800 placeholder:text-slate-400 focus:border-sage-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
  const clearCls =
    'min-h-[44px] shrink-0 rounded-xl border border-cream-300 px-3 text-sm font-semibold text-ink-600 hover:bg-cream-200/60 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800';
  const fieldCls = `${inputCls} flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left`;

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
          <fieldset className="col-span-2">
            <legend className="text-sm font-medium text-ink-600 dark:text-slate-300">
              Times of day — up to two slots
            </legend>
            <div className="mt-1 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="htime1"
                  className="text-xs font-semibold text-ink-500 dark:text-slate-400"
                >
                  First time
                </label>
                <div className="mt-1 flex gap-2">
                  <TimeField
                    id="htime1"
                    value={time1}
                    onChange={setTime1}
                    ariaLabel="First time of day"
                    className={fieldCls}
                  />
                  <button
                    type="button"
                    onClick={() => setTime1('')}
                    disabled={time1 === ''}
                    aria-label="Clear first time of day"
                    className={clearCls}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="htime2"
                  className="text-xs font-semibold text-ink-500 dark:text-slate-400"
                >
                  Second time — optional
                </label>
                <div className="mt-1 flex gap-2">
                  <TimeField
                    id="htime2"
                    value={time2}
                    onChange={setTime2}
                    ariaLabel="Second time of day"
                    placeholder="Add a slot"
                    className={fieldCls}
                  />
                  <button
                    type="button"
                    onClick={() => setTime2('')}
                    disabled={time2 === ''}
                    aria-label="Clear second time of day"
                    className={clearCls}
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">
              For habits that fit morning or evening, add a second slot. Reminders chime at each
              slot until you check in. Clear both to keep the habit at the bottom.
            </p>
          </fieldset>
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
