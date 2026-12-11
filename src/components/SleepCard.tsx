/**
 * Sleep Card
 * Stats card for the last 7 or 30 nights: averages, bedtime consistency, a
 * nightly trend, and how habit follow-through compares after rested nights.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { formatSleep } from '../game/attendance';
import type { Attendance, Checkin, Habit } from '../types';
import { formatWeekdayShort } from '../utils/dates';
import { SLEEP_GOAL_MINUTES, sleepStats } from '../utils/sleepStats';
import { formatPercent } from '../utils/stats';

const RANGES = [7, 30] as const;
type Range = (typeof RANGES)[number];

interface Props {
  attendance: Attendance[];
  habits: Habit[];
  checkins: Checkin[];
  today: string;
  onSelectDay: (date: string) => void;
}

/** One average in the four-up metric row. */
function Metric({
  label,
  value,
  note,
  tone = '',
}: {
  label: string;
  value: string;
  note?: string;
  tone?: string;
}): ReactNode {
  return (
    <div className="rounded-xl border border-cream-200/80 bg-cream-100/50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/40">
      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</dt>
      <dd
        className={`mt-0.5 font-display text-xl font-semibold leading-tight tabular-nums ${tone}`}
      >
        {value}
      </dd>
      {note ? <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{note}</p> : null}
    </div>
  );
}

/** Sleep statistics card with a 7/30-night switch. */
export function SleepCard({ attendance, habits, checkins, today, onSelectDay }: Props): ReactNode {
  const [range, setRange] = useState<Range>(7);
  const summary = useMemo(
    () => sleepStats(attendance, habits, checkins, today, range),
    [attendance, habits, checkins, today, range],
  );

  const first = summary.nights[0];
  const last = summary.nights[summary.nights.length - 1];
  const maxScale = Math.max(8 * 60, ...summary.nights.map((night) => night.minutes));
  const goalPct = Math.round((SLEEP_GOAL_MINUTES / maxScale) * 100);
  const goalNote =
    summary.avgMinutes === null
      ? undefined
      : summary.avgMinutes >= SLEEP_GOAL_MINUTES
        ? '7h goal met'
        : `${SLEEP_GOAL_MINUTES - summary.avgMinutes}m under 7h`;
  const sleepTone =
    summary.avgMinutes !== null && summary.avgMinutes < SLEEP_GOAL_MINUTES
      ? 'text-amber-700 dark:text-amber-300'
      : '';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-1.5 text-ember-600 dark:text-ember-300">
          <span aria-hidden="true">🌙</span>
          Sleep
        </h2>
        <div
          role="group"
          aria-label="Sleep range"
          className="flex items-center gap-0.5 rounded-full border border-cream-200 bg-cream-100/60 p-0.5 dark:border-slate-700 dark:bg-slate-800/60"
        >
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className={`min-h-[32px] rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                range === value
                  ? 'bg-ember-500 text-white'
                  : 'text-ink-500 hover:bg-cream-200/70 dark:text-slate-400 dark:hover:bg-slate-700'
              }`}
            >
              {value}d
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        {summary.nights.length} of {range} nights logged · 7h target
      </p>

      {summary.nights.length === 0 ? (
        <p className="mt-3 rounded-xl bg-cream-100/60 p-3 text-sm leading-relaxed text-ink-500 dark:bg-slate-800/40 dark:text-slate-400">
          No complete sleep pairs in this range. Log bed at night and wake in the morning — Day
          Detail can fill gaps later.
        </p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric
              label="Avg sleep"
              value={summary.avgMinutes === null ? '—' : formatSleep(summary.avgMinutes)}
              note={goalNote}
              tone={sleepTone}
            />
            <Metric label="Avg bed" value={summary.avgBed || '—'} note="night before" />
            <Metric label="Avg wake" value={summary.avgWake || '—'} note="morning" />
            <Metric
              label="Bedtime spread"
              value={summary.bedSpread === null ? '—' : `±${summary.bedSpread}m`}
              note="lower is steadier"
            />
          </dl>

          <div className="mt-3">
            <div className="relative h-24">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-ember-500/50 dark:border-ember-300/40"
                style={{ bottom: `${goalPct}%` }}
              >
                <span className="absolute -top-3 right-0 text-[10px] font-semibold text-ember-600 dark:text-ember-300">
                  7h
                </span>
              </div>
              <div
                className="grid h-full items-end gap-[3px]"
                style={{ gridTemplateColumns: `repeat(${summary.nights.length}, minmax(0, 1fr))` }}
              >
                {summary.nights.map((night) => {
                  const height = Math.max(3, Math.round((night.minutes / maxScale) * 100));
                  const rested = night.minutes >= SLEEP_GOAL_MINUTES;
                  return (
                    <button
                      key={night.date}
                      type="button"
                      onClick={() => onSelectDay(night.date)}
                      title={`${formatWeekdayShort(night.date)}: ${formatSleep(night.minutes)} (${night.bed} → ${night.wake})`}
                      aria-label={`${formatWeekdayShort(night.date)}: slept ${formatSleep(night.minutes)}, bed ${night.bed}, awake ${night.wake}`}
                      className="group flex h-full w-full max-w-[36px] cursor-pointer items-end justify-self-center rounded-t-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500 dark:focus-visible:ring-ember-300"
                    >
                      <span
                        aria-hidden="true"
                        className={`w-full rounded-t-[3px] transition-opacity group-hover:opacity-75 ${
                          rested
                            ? 'bg-ember-500 dark:bg-ember-400'
                            : 'bg-ember-300 dark:bg-ember-700'
                        }`}
                        style={{ height: `${height}%` }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
              <span>{first ? formatWeekdayShort(first.date) : ''}</span>
              <span>Tap a bar for the day</span>
              <span>{last ? formatWeekdayShort(last.date) : ''}</span>
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-cream-100/60 px-3 py-2.5 dark:bg-slate-800/40">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Habit follow-through
            </p>
            {summary.habit ? (
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-sage-700 dark:text-emerald-300">
                    7h+ nights
                  </p>
                  <p className="font-display text-xl font-semibold tabular-nums">
                    {formatPercent(summary.habit.rested.rate)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {summary.habit.rested.nights}{' '}
                    {summary.habit.rested.nights === 1 ? 'night' : 'nights'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-ember-700 dark:text-ember-300">
                    Under 7h
                  </p>
                  <p className="font-display text-xl font-semibold tabular-nums">
                    {formatPercent(summary.habit.short.rate)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {summary.habit.short.nights}{' '}
                    {summary.habit.short.nights === 1 ? 'night' : 'nights'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Need at least one 7h+ night and one shorter night to compare.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
