/**
 * Stats & Analytics Page
 * Displays week-over-week performance rates, weekly goal progress meters,
 * annual activity heatmap, and unlocked achievement badges.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { AchievementsGrid } from '../components/AchievementsGrid';
import { DayDetail } from '../components/DayDetail';
import { EmptyState } from '../components/EmptyState';
import { Heatmap } from '../components/Heatmap';
import { InsightsCard } from '../components/InsightsCard';
import { SleepCard } from '../components/SleepCard';
import { daysLeftInWeek, weeklyGoalSummary, weeklyGoals } from '../game/weeklyGoals';
import type { GameStats } from '../hooks/useGame';
import type { useAttendance } from '../hooks/useAttendance';
import type { useCheckins } from '../hooks/useCheckins';
import type { useHabits } from '../hooks/useHabits';
import type { useReflections } from '../hooks/useReflections';
import type { useTasks } from '../hooks/useTasks';
import { habitsOn } from '../utils/checkins';
import { addDays, parseDateKey, todayKey } from '../utils/dates';
import { compareWeeks, formatPercent } from '../utils/stats';

const HARI_SINGKAT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Container styling shared by every stats card. */
const CARD_CLS =
  'rounded-3xl border border-cream-200 bg-cream-50/80 p-5 max-md:p-4 dark:border-slate-700 dark:bg-slate-900/40';

/** Section heading styling with the stats ember accent. */
const CARD_TITLE_CLS = 'section-title flex items-center gap-1.5 text-ember-600 dark:text-ember-300';

/** Decorative ascending bars for the stats header. */
function StatMark(): ReactNode {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="pointer-events-none absolute right-4 top-1/2 hidden h-32 w-32 -translate-y-1/2 text-ember-500/30 sm:block dark:text-ember-300/20"
    >
      <path
        d="M22 96h76"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="28" y="70" width="12" height="26" rx="3" fill="currentColor" opacity="0.4" />
      <rect x="48" y="54" width="12" height="42" rx="3" fill="currentColor" opacity="0.6" />
      <rect x="68" y="38" width="12" height="58" rx="3" fill="currentColor" opacity="0.8" />
      <rect x="88" y="24" width="12" height="72" rx="3" fill="currentColor" />
      <path
        d="M32 58l20-12 20-10 20-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="2 4"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

interface Props {
  habitsApi: Pick<ReturnType<typeof useHabits>, 'habits'>;
  checkinsApi: Pick<ReturnType<typeof useCheckins>, 'checkins'>;
  attendanceApi: Pick<ReturnType<typeof useAttendance>, 'attendance' | 'setStamp'>;
  tasksApi: Pick<ReturnType<typeof useTasks>, 'tasks'>;
  reflectionsApi: Pick<ReturnType<typeof useReflections>, 'reflections'>;
  game: GameStats;
}

/** Statistics and historical performance analytics page */
export function StatsPage({
  habitsApi,
  checkinsApi,
  attendanceApi,
  tasksApi,
  reflectionsApi,
  game,
}: Props): ReactNode {
  const { habits } = habitsApi;
  const { checkins } = checkinsApi;
  const { tasks } = tasksApi;
  const { reflections } = reflectionsApi;
  const today = todayKey();
  const [openDay, setOpenDay] = useState<string | null>(null);

  const detail =
    openDay === null ? null : (
      <DayDetail
        date={openDay}
        today={today}
        habits={habits}
        checkins={checkins}
        tasks={tasks}
        reflections={reflections}
        attendance={attendanceApi.attendance}
        onSetTime={(day, slot, at) => attendanceApi.setStamp(day, slot, at)}
        onSelectDate={setOpenDay}
        onClose={() => setOpenDay(null)}
      />
    );

  const cmp = useMemo(() => compareWeeks(habits, checkins, today), [habits, checkins, today]);
  const goals = useMemo(() => weeklyGoals(habits, checkins, today), [habits, checkins, today]);
  const goalSum = useMemo(
    () => weeklyGoalSummary(habits, checkins, today),
    [habits, checkins, today],
  );
  const daysLeft = daysLeftInWeek(today);
  const sleepSection = (
    <section aria-label="Sleep" className={CARD_CLS}>
      <SleepCard
        attendance={attendanceApi.attendance}
        habits={habits}
        checkins={checkins}
        today={today}
        onSelectDay={setOpenDay}
      />
    </section>
  );

  /** Hero panel: this week's rate plus the delta chip. */
  const hero = (rate: string, subtext: string, delta?: ReactNode): ReactNode => (
    <header className="relative overflow-hidden rounded-3xl border border-ember-200/80 border-l-4 border-l-ember-500 bg-gradient-to-br from-cream-50 via-cream-50 to-ember-50/70 p-6 max-md:p-4 dark:border-slate-700 dark:border-l-ember-500 dark:from-slate-900/70 dark:via-slate-900/50 dark:to-ember-950/30">
      <StatMark />
      <div className="relative max-w-xl sm:pr-32">
        <p className="section-title flex items-center gap-1.5 text-ember-600 dark:text-ember-300">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember-500" />
          Adventure log
        </p>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight max-sm:text-3xl">
          <span aria-hidden="true">📊 </span>This week
        </h1>
        <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-500 dark:text-slate-400">
          {subtext}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-display text-4xl font-semibold tabular-nums tracking-tight">
            {rate}
          </span>
          <span className="inline-flex items-center rounded-full bg-cream-200/70 px-2.5 py-1 text-[11px] font-bold text-ink-600 dark:bg-slate-800 dark:text-slate-300">
            completion rate
          </span>
          {delta}
        </div>
      </div>
    </header>
  );

  if (habits.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5">
        {hero('—', 'Add a habit on the Today page first, then the charts will start filling in.')}
        {sleepSection}
        <section aria-label="Achievements" className={CARD_CLS}>
          <AchievementsGrid achievements={game.achievements} unlockedCount={game.unlockedCount} />
        </section>
        <section aria-label="No data yet" className={CARD_CLS}>
          <EmptyState
            message="No active habits to measure yet."
            hint="Add a habit on the Today page first. 🌱"
          />
        </section>
        {detail}
      </div>
    );
  }

  const deltaTxt =
    cmp.delta > 0.005
      ? `▲ ${formatPercent(cmp.delta)} from last week`
      : cmp.delta < -0.005
        ? `▼ ${formatPercent(-cmp.delta)} from last week`
        : 'Same as last week';
  const deltaGood = cmp.delta >= -0.005;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      {hero(
        formatPercent(cmp.thisWeek.rate),
        `${cmp.thisWeek.totalDone} of ${cmp.thisWeek.totalSlots} check-ins this week · +${game.xp} XP all time.`,
        <span
          className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${deltaGood ? 'bg-sage-100 text-sage-700 dark:bg-emerald-900 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'}`}
          role="status"
        >
          {deltaTxt}
        </span>,
      )}

      <section aria-label="Last 7 days" className={CARD_CLS}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={CARD_TITLE_CLS}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember-500" />
            Last 7 days
          </h2>
          <span className="text-[11px] font-semibold text-ink-500 dark:text-slate-400">
            <span aria-hidden="true">●</span> all · <span aria-hidden="true">◐</span> some ·{' '}
            <span aria-hidden="true">○</span> none
          </span>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-2 max-sm:gap-1" aria-label="7-day mini calendar">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((date) => {
            const d = parseDateKey(date);
            const idx = (d.getDay() + 6) % 7;
            const due = habitsOn(habits, date);
            const dueIds = new Set(due.map((h) => h.id));
            const done = new Set(
              checkins
                .filter((c) => c.date === date && dueIds.has(c.habitId))
                .map((c) => c.habitId),
            ).size;
            const total = due.length;
            const capped = Math.min(done, total);
            const full = total > 0 && capped === total;
            const some = capped > 0 && !full;
            return (
              <li key={date} className="text-center">
                <span className="text-xs font-medium text-slate-400">{HARI_SINGKAT[idx]}</span>
                <button
                  type="button"
                  onClick={() => setOpenDay(date)}
                  title={`Open ${date}: ${capped} of ${total} habits`}
                  className={`mx-auto mt-1 flex h-11 w-11 items-center justify-center rounded-full text-lg max-sm:h-9 max-sm:w-9 max-sm:text-base hover:ring-2 hover:ring-ember-500 focus-visible:ring-2 focus-visible:ring-ember-500 dark:hover:ring-ember-300 dark:focus-visible:ring-ember-300 ${
                    full
                      ? 'bg-sage-500 text-white dark:bg-emerald-500'
                      : some
                        ? 'bg-sage-100 dark:bg-emerald-950'
                        : 'bg-cream-200/70 dark:bg-slate-800'
                  }`}
                >
                  <span aria-hidden="true">{full ? '●' : some ? '◐' : '○'}</span>
                  <span className="sr-only">
                    Open {date}: {capped} of {total} done
                  </span>
                </button>
                <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
                  {d.getDate()}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {sleepSection}

      <section aria-label="Insights" className={CARD_CLS}>
        <InsightsCard habits={habits} checkins={checkins} today={today} />
      </section>

      {goals.length > 0 ? (
        <section aria-label="Weekly goals" className={CARD_CLS}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={CARD_TITLE_CLS}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ember-500" />
              Weekly goals
            </h2>
            <span className="text-[11px] font-semibold text-ink-500 tabular-nums dark:text-slate-400">
              {goalSum.met}/{goalSum.total} met · {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
            </span>
          </div>
          <ul className="mt-2 divide-y divide-cream-200 dark:divide-slate-800">
            {goals.map((g) => (
              <li key={g.habitId} className="py-2.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-1.5 font-medium">
                    {g.met ? <span aria-hidden="true">✓</span> : null}
                    {g.name}
                  </span>
                  <span className="text-ink-500 tabular-nums dark:text-slate-400">
                    {g.done}/{g.goal}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${g.met ? 'bg-summit-500' : 'bg-ember-400 dark:bg-ember-300'}`}
                    style={{ width: `${Math.round(g.rate * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Activity" className={`${CARD_CLS} sm:p-5`}>
        <Heatmap
          habits={habits}
          checkins={checkins}
          attendance={attendanceApi.attendance}
          today={today}
          onSelectDay={setOpenDay}
        />
      </section>

      <section aria-label="Achievements" className={CARD_CLS}>
        <AchievementsGrid achievements={game.achievements} unlockedCount={game.unlockedCount} />
      </section>
      {detail}
    </div>
  );
}
