/**
 * Insights Card
 * Stats card for the last 30 completed days and the current month:
 * consistency highlights, time-of-day follow-through bars, and monthly totals.
 */

import { useMemo, type ReactNode } from 'react';
import type { Checkin, Habit } from '../types';
import {
  habitPerformance,
  INSIGHT_DAYS,
  monthSummary,
  mostConsistent,
  mostMissed,
  timeOfDayInsights,
} from '../utils/insights';
import { formatPercent } from '../utils/stats';

interface Props {
  habits: Habit[];
  checkins: Checkin[];
  today: string;
}

/** One number tile in the monthly summary grid. */
function StatTile({
  label,
  value,
  note,
  valueClass = '',
}: {
  label: string;
  value: string;
  note?: string;
  valueClass?: string;
}): ReactNode {
  return (
    <div className="min-w-0 rounded-xl border border-cream-200/80 bg-cream-100/50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/40">
      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</dt>
      <dd
        className={`mt-0.5 truncate font-display text-xl font-semibold leading-tight tabular-nums ${valueClass}`}
      >
        {value}
      </dd>
      {note ? <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{note}</p> : null}
    </div>
  );
}

/** Clock-time chip shown beside a highlighted habit name. */
function TimeChip({ time }: { time?: string }): ReactNode {
  if (!time) return null;
  return (
    <span className="shrink-0 rounded-full bg-cream-200/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-ink-600 dark:bg-slate-800 dark:text-slate-300">
      {time}
    </span>
  );
}

/** Consistency, time-of-day, and monthly insight summary card. */
export function InsightsCard({ habits, checkins, today }: Props): ReactNode {
  const rows = useMemo(
    () => habitPerformance(habits, checkins, today, INSIGHT_DAYS),
    [habits, checkins, today],
  );
  const consistent = useMemo(() => mostConsistent(rows), [rows]);
  const missed = useMemo(() => mostMissed(rows), [rows]);
  const buckets = useMemo(() => timeOfDayInsights(rows), [rows]);
  const month = useMemo(() => monthSummary(habits, checkins, today), [habits, checkins, today]);

  const activeBuckets = buckets.filter((b) => b.due > 0);
  const ranked = [...activeBuckets].sort((a, b) => b.rate - a.rate || b.due - a.due);
  const bestSlot = ranked[0];
  const worstSlot = ranked[ranked.length - 1];
  const hasSlotGap =
    Boolean(bestSlot && worstSlot) &&
    bestSlot?.key !== worstSlot?.key &&
    (bestSlot?.rate ?? 0) - (worstSlot?.rate ?? 0) > 0.005;

  const delta = month.prevRate === null ? null : month.rate - month.prevRate;
  const deltaText =
    delta === null
      ? 'Last month had no due days to compare against.'
      : Math.abs(delta) < 0.005
        ? 'Same rate as last month.'
        : delta > 0
          ? `▲ ${Math.round(delta * 100)} pts vs last month`
          : `▼ ${Math.round(-delta * 100)} pts vs last month`;
  const deltaTone =
    delta === null || Math.abs(delta) < 0.005
      ? 'text-ink-500 dark:text-slate-400'
      : delta > 0
        ? 'text-sage-700 dark:text-emerald-300'
        : 'text-amber-700 dark:text-amber-300';

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-title flex items-center gap-1.5 text-ember-600 dark:text-ember-300">
          <span aria-hidden="true">🧭</span>
          Insights
        </h2>
        <span className="text-[11px] font-semibold text-ink-500 dark:text-slate-400">
          Last {INSIGHT_DAYS} days · through yesterday
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 rounded-xl bg-cream-100/60 p-3 text-sm leading-relaxed text-ink-500 dark:bg-slate-800/40 dark:text-slate-400">
          No completed days yet. After a full day of habits, your most consistent habit and
          time-of-day pattern appear here.
        </p>
      ) : (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-sage-200/80 bg-sage-50/70 px-3 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/25">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-sage-700 dark:text-emerald-300">
                <span aria-hidden="true">🏆</span> Most consistent
              </p>
              {consistent ? (
                <>
                  <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
                    <span className="min-w-0 truncate">{consistent.name}</span>
                    <TimeChip time={consistent.time} />
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500 dark:text-slate-400">
                    {formatPercent(consistent.rate)} · {consistent.done} of {consistent.due} days
                  </p>
                </>
              ) : (
                <p className="mt-0.5 text-sm text-ink-500 dark:text-slate-400">
                  Not enough days yet.
                </p>
              )}
            </div>

            <div className="min-w-0 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/25">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-800 dark:text-amber-200">
                <span aria-hidden="true">🪨</span> Most missed
              </p>
              {missed ? (
                <>
                  <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
                    <span className="min-w-0 truncate">{missed.name}</span>
                    <TimeChip time={missed.time} />
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500 dark:text-slate-400">
                    {missed.missed} missed · {missed.done} of {missed.due} done
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-0.5 font-semibold">Clean run 🎉</p>
                  <p className="mt-0.5 text-xs text-ink-500 dark:text-slate-400">
                    Nothing missed in {INSIGHT_DAYS} days.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
              By time of day
            </h3>
            <ul className="mt-2 space-y-2" aria-label="Completion by scheduled time of day">
              {buckets.map((bucket) => {
                const pct = bucket.due === 0 ? 0 : Math.round(bucket.rate * 100);
                return (
                  <li key={bucket.key}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold">
                        {bucket.label}{' '}
                        <span className="font-normal text-slate-400">{bucket.range}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-ink-500 dark:text-slate-400">
                        {bucket.due === 0
                          ? 'No habits'
                          : `${formatPercent(bucket.rate)} · ${bucket.done}/${bucket.due}`}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-200 dark:bg-slate-800">
                      {bucket.due > 0 ? (
                        <div
                          className="h-full rounded-full bg-ember-500 transition-[width] dark:bg-ember-400"
                          style={{ width: `${pct}%` }}
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {bestSlot ? (
              <p className="mt-2 text-[11px] leading-relaxed text-ink-500 dark:text-slate-400">
                Strongest slot:{' '}
                <strong className="text-ink-600 tabular-nums dark:text-slate-300">
                  {bestSlot.label} · {formatPercent(bestSlot.rate)}
                </strong>
                {hasSlotGap && worstSlot ? (
                  <>
                    {' '}
                    · weakest{' '}
                    <strong className="tabular-nums">
                      {worstSlot.label} · {formatPercent(worstSlot.rate)}
                    </strong>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
        </>
      )}

      <div className="mt-5 border-t border-cream-200 pt-4 dark:border-slate-800">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="section-title flex items-center gap-1.5 text-ember-600 dark:text-ember-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember-500" />
            This month
          </h3>
          <span className="text-[11px] font-semibold text-ink-500 dark:text-slate-400">
            {month.label} · through today
          </span>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label="Check-ins"
            value={month.slots === 0 ? '—' : `${month.done}/${month.slots}`}
            note={month.slots === 0 ? 'No due days yet' : `${formatPercent(month.rate)} rate`}
          />
          <StatTile
            label="Active days"
            value={`${month.activeDays}/${month.daysElapsed}`}
            note="days with a check-in"
          />
          <StatTile label="Perfect days" value={`${month.perfectDays}`} note="every habit done" />
          <StatTile
            label="Best habit"
            value={month.bestHabit?.name ?? '—'}
            note={
              month.bestHabit
                ? `${month.bestHabit.done} ${month.bestHabit.done === 1 ? 'check-in' : 'check-ins'}`
                : 'No check-ins yet'
            }
          />
        </dl>
        <p className={`mt-2 text-xs font-semibold ${deltaTone}`}>{deltaText}</p>
      </div>
    </div>
  );
}
