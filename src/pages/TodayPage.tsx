/**
 * Today Page View
 * Main dashboard showcasing daily greeting, ascent climb visualization,
 * the Daily Quest habit list, side quests, and penalty alerts.
 */

import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { ArchivedHabits } from '../components/ArchivedHabits';
import { AscentTrail } from '../components/AscentTrail';
import { AscentCard } from '../components/AscentCard';
import { EmptyState } from '../components/EmptyState';
import { HabitCard } from '../components/HabitCard';
import { HabitDetail } from '../components/HabitDetail';
import { HabitForm } from '../components/HabitForm';
import { LeftoverBanner } from '../components/LeftoverBanner';
import { TaskList } from '../components/TaskList';
import { YesterdayBackfill } from '../components/YesterdayBackfill';
import { clockLabel, formatSleep, sleepMinutes } from '../game/attendance';
import type { AppliedPenalty } from '../game/decay';
import { streakReset } from '../game/trainingStreak';
import type { useAttendance } from '../hooks/useAttendance';
import type { useCheckins } from '../hooks/useCheckins';
import type { GameStats } from '../hooks/useGame';
import { MAX_ACTIVE_HABITS, type useHabits } from '../hooks/useHabits';
import type { useTasks } from '../hooks/useTasks';
import { habitsOn } from '../utils/checkins';
import { addDays, formatTanggalID, startOfWeekMonday, todayKey } from '../utils/dates';
import { showsStreak, markStreakResetDismissed, readStreakResetDismissed } from '../utils/streak';

function greeting(hour: number): string {
  if (hour < 11) return 'Good morning';
  if (hour < 15) return 'Good day';
  if (hour < 19) return 'Good afternoon';
  return 'Good evening';
}

interface Props {
  habitsApi: ReturnType<typeof useHabits>;
  tasksApi: ReturnType<typeof useTasks>;
  checkinsApi: ReturnType<typeof useCheckins>;
  attendanceApi: Pick<ReturnType<typeof useAttendance>, 'attendanceOn'>;
  game: GameStats;
  penaltyNotice: AppliedPenalty[] | null;
  onDismissPenalty: () => void;
}

/** Primary day dashboard component */
export function TodayPage({
  habitsApi,
  tasksApi,
  checkinsApi,
  attendanceApi,
  game,
  penaltyNotice,
  onDismissPenalty,
}: Props): ReactNode {
  const today = todayKey();
  const weekMonday = startOfWeekMonday(today);
  const { habits, addHabit, updateHabit, archiveHabit, restoreHabit, removeHabit } = habitsApi;
  const { moveHabit, reorderHabit } = habitsApi;
  const { quests, addTask, toggleTask, removeTask } = tasksApi;
  const { leftovers, bringLeftovers, dropLeftovers } = tasksApi;
  const { checkins, toggleCheckin, setCheckin, checkinFor, removeCheckinsForHabit } = checkinsApi;
  const yesterday = addDays(today, -1);
  const backfillHabits = habitsOn(habits, yesterday);
  const wakeRecord = attendanceApi.attendanceOn(today);
  const wakeTime = clockLabel(wakeRecord?.morningAt);
  const sleep = sleepMinutes(
    attendanceApi.attendanceOn(yesterday)?.nightAt,
    wakeRecord?.morningAt,
  );

  // Permanent delete also removes the habit's check-ins so no orphan XP or
  // invisible history is left behind. Archive remains the history-safe option.
  const deleteHabit = (id: string): void => {
    removeHabit(id);
    removeCheckinsForHabit(id);
  };

  const activeHabits = habits.filter((h) => h.active);
  const archivedHabits = habits.filter((h) => h.archivedAt);
  const doneHabits = activeHabits.filter((h) => checkinFor(h.id, today));
  // The Daily Quest is the day: only habits move the trail and the headline.
  const mainTotal = activeHabits.length;
  const mainDone = doneHabits.length;
  const allDone = mainTotal > 0 && mainDone === mainTotal;
  const headline =
    mainTotal === 0 ? 'Pack your bag.' : allDone ? 'Summit reached.' : 'On the ascent.';
  const frostTotal = (penaltyNotice ?? []).reduce((s, p) => s + p.amount, 0);

  // The morning after a missed board: say the chain ended once, then stay quiet.
  const reset = streakReset(habits, checkins, today);
  const [dismissedReset, setDismissedReset] = useState<string | null>(() =>
    readStreakResetDismissed(),
  );
  const showReset =
    reset !== null &&
    showsStreak(reset.lost) &&
    !game.todayTrainingDone &&
    dismissedReset !== today;

  // Archived list is a takeover, not another row on the daily board.
  const [archivedOpen, setArchivedOpen] = useState(false);
  const closeArchived = useCallback(() => setArchivedOpen(false), []);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const detailHabit = detailHabitId
    ? habits.find((habit) => habit.id === detailHabitId)
    : undefined;

  return (
    <div className="mx-auto w-full max-w-5xl">
      {showReset && reset ? (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-2xl bg-amber-100 p-4 dark:bg-amber-950"
        >
          <span className="text-2xl" aria-hidden="true">
            🔥
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-900 dark:text-amber-100">
              Streak reset — the {reset.lost}-day chain ended.
            </p>
            <p className="text-sm text-amber-900/90 dark:text-amber-100/90">
              Yesterday was not a full board. Finish every daily quest today to start a new one.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              markStreakResetDismissed(today);
              setDismissedReset(today);
            }}
            aria-label="Dismiss streak reset notice"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-amber-900 hover:bg-amber-200/60 dark:text-amber-100 dark:hover:bg-amber-900"
          >
            ✕
          </button>
        </div>
      ) : null}
      {penaltyNotice && penaltyNotice.length > 0 ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl bg-sky-100 p-4 dark:bg-sky-950"
        >
          <span className="text-2xl" aria-hidden="true">
            ❄️
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sky-900 dark:text-sky-100">
              The ascent froze over — {frostTotal} XP lost.
            </p>
            <p className="text-sm text-sky-800 dark:text-sky-200">
              {penaltyNotice.length} idle {penaltyNotice.length === 1 ? 'day' : 'days'} with zero
              activity. Do one small thing today to thaw it.
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissPenalty}
            aria-label="Dismiss frost warning"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sky-800 hover:bg-sky-200/60 dark:text-sky-200 dark:hover:bg-sky-900"
          >
            ✕
          </button>
        </div>
      ) : null}
      {/* Hero: greeting + companion side by side */}
      <div className="grid grid-cols-5 items-stretch gap-6 max-md:grid-cols-1">
        <div className="col-span-3 flex flex-col justify-center max-md:col-span-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="section-title text-sage-600 dark:text-emerald-300">
              {formatTanggalID(today)}
            </p>
            {wakeTime ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-cream-200/70 px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink-600 dark:bg-slate-800 dark:text-slate-300">
                <span aria-hidden="true">🌅</span> Awake {wakeTime}
              </span>
            ) : null}
            {sleep !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-cream-200/70 px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink-600 dark:bg-slate-800 dark:text-slate-300">
                <span aria-hidden="true">🌙</span> Slept {formatSleep(sleep)}
              </span>
            ) : null}
          </div>
          <h1 className="mt-1 font-display text-5xl font-semibold leading-[1.05] tracking-tight max-md:text-4xl">
            {greeting(new Date().getHours())}. {headline}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-500 dark:text-slate-400">
            {mainTotal === 0
              ? 'A fresh route. Add your first daily quest below.'
              : allDone
                ? `All daily quests cleared${quests.length > 0 ? ' · side quests are optional.' : '.'} Rest easy — you earned it.`
                : `${mainDone} of ${mainTotal} daily quests behind you · +${game.xp} XP banked. One tap per habit.`}
          </p>
          <AscentTrail done={mainDone} total={mainTotal} />
        </div>
        <div className="col-span-2 max-md:col-span-1">
          <AscentCard
            ascent={game.ascent}
            progress={game.progress}
            next={game.nextAscent}
            rank={game.rank}
            nextRank={game.nextRank}
          />
        </div>
      </div>

      <LeftoverBanner
        leftovers={leftovers}
        today={today}
        onBring={bringLeftovers}
        onDrop={dropLeftovers}
      />

      <div className="mx-auto mt-8 max-w-4xl space-y-6 border-t border-cream-200 pt-8 dark:border-slate-800">
        <section
          aria-label="Daily quest"
          className="relative overflow-hidden rounded-3xl border border-sage-200/80 border-l-4 border-l-sage-500 bg-gradient-to-br from-cream-50 via-cream-50 to-sage-50/70 p-5 max-md:p-4 dark:border-slate-700 dark:border-l-emerald-500 dark:from-slate-900/70 dark:via-slate-900/50 dark:to-emerald-950/20"
        >
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p className="section-title flex items-center gap-1.5 text-sage-600 dark:text-emerald-300">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sage-500" />
                Primary route
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
                <span aria-hidden="true">🗡️ </span>Daily Quest
              </h2>
              <p className="mt-1 text-[13px] text-ink-500 dark:text-slate-400">
                Your habit routine · only these feed the streak.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {archivedHabits.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setArchivedOpen(true)}
                  aria-haspopup="dialog"
                  className="flex min-h-[32px] items-center gap-1 rounded-full bg-cream-200 px-2.5 py-1 text-xs font-bold text-ink-600 hover:bg-cream-300 max-md:min-h-[44px] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <span aria-hidden="true">🗂️</span> Archived {archivedHabits.length}
                </button>
              ) : null}
              {showsStreak(game.streak) ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 tabular-nums dark:bg-amber-950 dark:text-amber-200">
                  🔥 {game.streak}
                </span>
              ) : null}
              {mainTotal > 0 ? (
                <span className="rounded-full bg-sage-100 px-2.5 py-1 text-xs font-bold text-sage-700 tabular-nums dark:bg-emerald-950/50 dark:text-emerald-200">
                  {mainDone}/{mainTotal} · +20 XP each
                </span>
              ) : null}
            </div>
          </div>

          {mainTotal === 0 ? (
            <EmptyState
              message="No daily quests yet."
              hint="Add your first daily habit below — one clear target is enough. 🌱"
            />
          ) : (
            <ul className="mt-2 divide-y divide-cream-200 dark:divide-slate-800">
              {activeHabits.map((h, index) => {
                const c = checkinFor(h.id, today);
                return (
                  <HabitCard
                    key={h.id}
                    habit={h}
                    checkins={checkins}
                    weekMonday={weekMonday}
                    todayKey={today}
                    checked={Boolean(c)}
                    onToggle={() => toggleCheckin(h.id, today)}
                    onUpdate={(input) => updateHabit(h.id, input)}
                    onDelete={() => deleteHabit(h.id)}
                    onArchive={() => archiveHabit(h.id)}
                    onOpenDetail={() => setDetailHabitId(h.id)}
                    canMoveUp={index > 0}
                    canMoveDown={index < activeHabits.length - 1}
                    onMoveUp={() => moveHabit(h.id, -1)}
                    onMoveDown={() => moveHabit(h.id, 1)}
                    onDropHabit={(draggedId) => reorderHabit(draggedId, h.id)}
                  />
                );
              })}
            </ul>
          )}

          <YesterdayBackfill
            habits={backfillHabits}
            checkins={checkins}
            date={yesterday}
            onSet={(habitId, done) => setCheckin(habitId, yesterday, done)}
          />

          <div className="mt-5">
            <HabitForm onAdd={addHabit} disabled={activeHabits.length >= MAX_ACTIVE_HABITS} />
          </div>
        </section>

        <section
          aria-label="Side quests"
          className="relative overflow-hidden rounded-3xl border border-dashed border-amber-200/70 border-l-4 border-l-summit-500/60 bg-gradient-to-br from-cream-50/80 via-cream-50/60 to-amber-100/40 p-5 max-md:p-4 dark:border-slate-700 dark:border-l-amber-500/70 dark:from-slate-900/55 dark:via-slate-900/35 dark:to-amber-950/15"
        >
          <TaskList
            quiet
            eyebrow="Optional detour"
            title="Side Quests"
            subtitle="Optional extras · +15 XP each."
            tasks={quests}
            onToggle={toggleTask}
            onRemove={removeTask}
            onAdd={addTask}
            icon="📜"
          />
        </section>
      </div>

      {archivedOpen ? (
        <ArchivedHabits
          habits={archivedHabits}
          checkins={checkins}
          onRestore={restoreHabit}
          onDelete={deleteHabit}
          onClose={closeArchived}
        />
      ) : null}

      {detailHabit ? (
        <HabitDetail
          habit={detailHabit}
          checkins={checkins}
          onClose={() => setDetailHabitId(null)}
        />
      ) : null}
    </div>
  );
}
