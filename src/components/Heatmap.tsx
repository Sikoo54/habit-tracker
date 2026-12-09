/**
 * Heatmap Component
 * 52-week activity contribution grid. Hovering a square shows what was logged
 * that day (habits plus the wake and bed times), and clicking opens the full
 * day detail.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { clockLabel, formatSleep, sleepForDate } from '../game/attendance';
import type { Attendance, Checkin, Habit } from '../types';
import { annualHeatmap, type HeatCell } from '../utils/stats';
import { addDays, formatTanggalID } from '../utils/dates';

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

const LEVEL_CLS = [
  'bg-cream-200/70 dark:bg-slate-800',
  'bg-ember-100 dark:bg-ember-950',
  'bg-ember-500/40 dark:bg-ember-800',
  'bg-ember-500/70 dark:bg-ember-600',
  'bg-ember-600 dark:bg-ember-400',
] as const;

/** Hovered square and where its tooltip should sit. */
interface Hover {
  cell: HeatCell;
  left: number;
  top: number;
}

/** Accessible label for a square; also used as the tooltip fallback. */
function cellLabel(
  cell: HeatCell,
  wake: string,
  bed: string,
  sleep: number | null,
): string {
  if (cell.future) return cell.date;
  const parts = [`${cell.date}: ${cell.count} of ${cell.total} habits`];
  if (wake) parts.push(`awake ${wake}`);
  if (sleep !== null) parts.push(`slept ${formatSleep(sleep)}`);
  else if (bed) parts.push(`bed ${bed} the night before`);
  return parts.join(', ');
}

interface Props {
  habits: Habit[];
  checkins: Checkin[];
  attendance: Attendance[];
  today: string;
  onSelectDay: (date: string) => void;
}

/** Annual activity heatmap calendar grid */
export function Heatmap({ habits, checkins, attendance, today, onSelectDay }: Props): ReactNode {
  const map = annualHeatmap(habits, checkins, today);
  const span = map.weeks.length;
  const [hover, setHover] = useState<Hover | null>(null);

  // One lookup for every square instead of scanning the array per cell.
  const byDate = useMemo(
    () => new Map(attendance.map((record) => [record.date, record])),
    [attendance],
  );

  const hovered = hover ? byDate.get(hover.cell.date) : undefined;
  const hoveredWake = clockLabel(hovered?.morningAt);
  const hoveredBed = clockLabel(
    hover ? byDate.get(addDays(hover.cell.date, -1))?.nightAt : undefined,
  );
  const hoveredSleep = hover ? sleepForDate(attendance, hover.cell.date) : null;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="section-title text-ember-600 dark:text-ember-300">Activity · past year</h2>
        <span className="text-xs font-medium text-ink-500 tabular-nums dark:text-slate-400">
          {map.totalActiveDays} active {map.totalActiveDays === 1 ? 'day' : 'days'}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        Hover a day for a quick look, click for the full log.
      </p>

      <div className="slim-scroll mt-2 overflow-x-auto pb-1" onScroll={() => setHover(null)}>
        {/* Fluid grid: weeks stretch to fill the card on desktop, and only
            scroll sideways (on mobile) once they hit their minimum width. */}
        <div
          className="grid min-w-[720px] gap-[3px] sm:min-w-0"
          style={{
            gridTemplateColumns: `28px repeat(${map.weeks.length}, minmax(0, 1fr))`,
            gridTemplateRows: `auto repeat(7, auto)`,
          }}
        >
          {/* Month labels sit above the week they start. */}
          {map.monthLabels.map((m) => (
            <span
              key={`month-${m.index}`}
              className="whitespace-nowrap text-[10px] font-medium leading-4 text-ink-500 dark:text-slate-400"
              style={{ gridRow: 1, gridColumn: m.index + 2 }}
            >
              {m.label}
            </span>
          ))}

          {/* Weekday labels align with the seven activity rows. */}
          {DAY_LABELS.map((label, i) => (
            <span
              key={`day-${i}`}
              className="self-center pr-1 text-right text-[10px] leading-none text-ink-500 tabular-nums dark:text-slate-400"
              style={{ gridRow: i + 2, gridColumn: 1 }}
            >
              {label}
            </span>
          ))}

          {/* One square per day. */}
          {map.weeks.map((week, wi) =>
            week.cells.map((c, di) =>
              c.future ? (
                <span
                  key={c.date}
                  aria-hidden="true"
                  className={`aspect-square w-full rounded-[2px] opacity-40 ${LEVEL_CLS[c.level]}`}
                  style={{ gridRow: di + 2, gridColumn: wi + 2 }}
                />
              ) : (
                <button
                  key={c.date}
                  type="button"
                  tabIndex={-1}
                  aria-label={cellLabel(
                    c,
                    clockLabel(byDate.get(c.date)?.morningAt),
                    clockLabel(byDate.get(addDays(c.date, -1))?.nightAt),
                    sleepForDate(attendance, c.date),
                  )}
                  onClick={() => {
                    setHover(null);
                    onSelectDay(c.date);
                  }}
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHover({
                      cell: c,
                      left: Math.min(
                        Math.max(rect.left + rect.width / 2, 108),
                        window.innerWidth - 108,
                      ),
                      top: rect.top - 6,
                    });
                  }}
                  onMouseLeave={() => setHover(null)}
                  onBlur={() => setHover(null)}
                  className={`aspect-square w-full rounded-[2px] transition-transform hover:scale-125 hover:ring-2 hover:ring-ember-600 focus-visible:ring-2 focus-visible:ring-ember-600 dark:hover:ring-ember-300 dark:focus-visible:ring-ember-300 ${LEVEL_CLS[c.level]}`}
                  style={{ gridRow: di + 2, gridColumn: wi + 2 }}
                />
              ),
            ),
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-ink-500 dark:text-slate-400">
        <span>Less</span>
        {LEVEL_CLS.map((cls, i) => (
          <span key={i} className={`h-[14px] w-[14px] rounded-[3px] ${cls}`} aria-hidden="true" />
        ))}
        <span>More</span>
      </div>

      <span className="sr-only">
        Annual activity heatmap spanning {span} weeks, {map.totalActiveDays} days with at least one
        habit completed.
      </span>

      {hover ? (
        <div
          aria-hidden="true"
          role="presentation"
          className="pointer-events-none fixed z-[55] w-max max-w-[220px] -translate-x-1/2 -translate-y-full rounded-xl border border-cream-200 bg-cream-50 px-2.5 py-2 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900"
          style={{ left: hover.left, top: hover.top }}
        >
          <p className="text-[11px] font-bold text-ink-600 dark:text-slate-200">
            {formatTanggalID(hover.cell.date)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-500 tabular-nums dark:text-slate-400">
            {hover.cell.total === 0
              ? 'No habits due'
              : `${hover.cell.count} of ${hover.cell.total} habits`}
          </p>
          {hoveredWake ? (
            <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
              <span aria-hidden="true">🌅</span> Awake {hoveredWake}
            </p>
          ) : null}
          {hoveredSleep !== null ? (
            <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
              <span aria-hidden="true">🌙</span> Slept {formatSleep(hoveredSleep)}
            </p>
          ) : hoveredBed ? (
            <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
              <span aria-hidden="true">🌙</span> Bed {hoveredBed} the night before
            </p>
          ) : null}
          <p className="mt-1 text-[10px] text-slate-400">Click for the full day</p>
        </div>
      ) : null}
    </div>
  );
}
