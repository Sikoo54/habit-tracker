/**
 * Habit Card Component
 * Interactive Main Quest row: one tap marks the habit done, with streak,
 * risk warning, clock-slot chips, weekly goal chip, and inline edit dialog. The
 * top unfinished row is flagged as the next quest; the menu offers Edit,
 * Skip today, Archive, and Delete; archive keeps history, delete does not.
 */

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { xpForCheckin } from '../game/xp';
import { goalProgress } from '../game/weeklyGoals';
import type { Checkin, Habit, HabitInput } from '../types';
import { habitTimes } from '../utils/habits';
import { isStreakAtRisk } from '../utils/streak';
import { ConfirmDialog } from './ConfirmDialog';
import { TimeField } from './TimeField';

interface Props {
  habit: Habit;
  checkins: Checkin[];
  weekMonday: string;
  todayKey: string;
  checked: boolean;
  /** True for the first habit still unchecked today — the board's next quest. */
  isNext: boolean;
  onToggle: () => void;
  onUpdate: (input: HabitInput) => { ok: boolean; reason?: string };
  onDelete: () => void;
  onArchive: () => void;
}

const inputCls =
  'min-h-[44px] w-full rounded-xl border border-cream-200 bg-cream-50 px-3 text-slate-800 placeholder:text-slate-400 focus:border-sage-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

/** Fixed viewport coordinates for the portalled options menu. */
interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
}

const MENU_WIDTH = 128;
const MENU_HEIGHT = 184;

/** Individual habit list card item */
export function HabitCard({
  habit,
  checkins,
  weekMonday,
  todayKey,
  checked,
  isNext,
  onToggle,
  onUpdate,
  onDelete,
  onArchive,
}: Props): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState<'delete' | 'archive' | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [full, setFull] = useState(habit.fullVersion);
  const [trigger, setTrigger] = useState(habit.trigger);
  const initialTimes = habitTimes(habit);
  const [time1, setTime1] = useState(initialTimes[0] ?? '');
  const [time2, setTime2] = useState(initialTimes[1] ?? '');
  const [error, setError] = useState<string | null>(null);
  // Only the plain fact: yesterday was missed. The reset story is not worth a line.
  const yesterdayMissed =
    isStreakAtRisk(
      checkins.filter((c) => c.habitId === habit.id).map((c) => c.date),
      todayKey,
    ) && !checked;
  const goal = goalProgress(habit, checkins, weekMonday);
  const checkinCount = checkins.filter((c) => c.habitId === habit.id).length;
  const checkinXp = checkinCount * xpForCheckin();

  // Dismiss the options menu on an outside pointer or Escape; Escape restores focus.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || menuPanelRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    const closeOnMove = (): void => setMenuOpen(false);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', closeOnMove);
    window.addEventListener('scroll', closeOnMove, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', closeOnMove);
      window.removeEventListener('scroll', closeOnMove, true);
    };
  }, [menuOpen]);

  /** Places the menu near the trigger, flipping above when the bottom is tight. */
  const openOptionsMenu = (): void => {
    const rect = menuButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < MENU_HEIGHT + 12 && rect.top > spaceBelow;
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    setMenuPos(
      openUp ? { left, bottom: window.innerHeight - rect.top + 4 } : { left, top: rect.bottom + 4 },
    );
    setMenuOpen(true);
  };

  const submitEdit = (e: FormEvent): void => {
    e.preventDefault();
    // Keep any legacy weekly goal untouched while editing the other fields.
    const res = onUpdate({
      name,
      fullVersion: full,
      trigger,
      weeklyGoal: habit.weeklyGoal,
      times: [time1, time2],
    });
    if (!res.ok) {
      setError(res.reason ?? 'Could not save changes.');
      return;
    }
    setError(null);
    setEditing(false);
  };

  /** Skips this habit for today only; the skipped panel offers Undo. */
  const skipToday = (): void => {
    onUpdate({
      name: habit.name,
      fullVersion: habit.fullVersion,
      trigger: habit.trigger,
      weeklyGoal: habit.weeklyGoal,
      times: habitTimes(habit),
      skippedDates: [...(habit.skippedDates ?? []), todayKey],
    });
    setMenuOpen(false);
  };

  // Target and trigger share one muted line so the row stays one glance tall.
  const meta = [
    habit.fullVersion && habit.fullVersion !== habit.name ? habit.fullVersion : '',
    habit.trigger ? `⏰ ${habit.trigger}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // Clock slots are the board's sorting keys, so they sit beside the name.
  const scheduledTimes = habitTimes(habit);
  const timeChip =
    scheduledTimes.length > 0 ? (
      <span className="flex shrink-0 items-center gap-1">
        {scheduledTimes.map((time) => (
          <span
            key={time}
            className="rounded-full bg-sage-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-sage-700 dark:bg-emerald-950/50 dark:text-emerald-200"
            title={`Scheduled for ${time}`}
          >
            {time}
          </span>
        ))}
      </span>
    ) : null;

  // The weekly goal lives on the meta line to keep the name roomy on narrow screens.
  const goalChip =
    habit.weeklyGoal > 0 ? (
      <span
        className={`shrink-0 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
          goal.met
            ? 'bg-sage-100 text-sage-700 dark:bg-emerald-900/40 dark:text-emerald-200'
            : 'bg-cream-200 text-ink-600 dark:bg-slate-800 dark:text-slate-300'
        }`}
        title={`Weekly goal: ${goal.done} of ${goal.goal} this week`}
      >
        {goal.met ? '✓ ' : ''}
        {goal.done}/{goal.goal} wk
      </span>
    ) : null;

  return (
    <li
      className={
        isNext
          ? 'relative my-1 -mx-2 rounded-2xl border-l-[3px] border-l-sage-500 bg-gradient-to-r from-sage-100/90 via-sage-50/70 to-transparent py-2.5 pl-2.5 pr-2 dark:border-l-emerald-400 dark:from-emerald-950/50 dark:via-emerald-950/25 dark:to-transparent'
          : 'py-2.5'
      }
    >
      {isNext ? (
        <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-sage-700 dark:text-emerald-300">
          <span aria-hidden="true">▸</span> Next quest
        </p>
      ) : null}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={checked}
          aria-label={checked ? `Uncheck ${habit.name}` : `Check ${habit.name}`}
          className={`check-pop mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 max-md:h-8 max-md:w-8 ${
            checked
              ? 'border-sage-600 bg-sage-500 text-white dark:border-emerald-400 dark:bg-emerald-500'
              : 'border-cream-300 dark:border-slate-600'
          }`}
        >
          {checked ? '✓' : ''}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={`truncate text-base font-semibold ${checked ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}
            >
              {habit.name}
            </p>
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs tabular-nums">
              {checked ? (
                <span className="font-extrabold text-amber-600 dark:text-amber-300">
                  +{xpForCheckin()}
                </span>
              ) : null}
            </span>
          </div>
          {meta || goalChip || timeChip ? (
            <div className="mt-0.5 flex items-center gap-2">
              {timeChip}
              {meta ? (
                <p className="min-w-0 flex-1 truncate text-[13px] text-ink-500 dark:text-slate-400">
                  {meta}
                </p>
              ) : (
                <span className="flex-1" />
              )}
              {goalChip}
            </div>
          ) : null}
          {yesterdayMissed ? (
            <p className="mt-0.5 text-[13px] font-medium text-amber-700 dark:text-amber-300">
              Yesterday missed.
            </p>
          ) : null}
          {editing ? (
            <form
              onSubmit={submitEdit}
              aria-label={`Edit ${habit.name}`}
              className="mt-3 space-y-2 rounded-xl bg-cream-100 p-3 dark:bg-slate-900/60"
            >
              <div>
                <label htmlFor={`en-${habit.id}`} className="text-xs font-semibold text-ink-500">
                  Name
                </label>
                <input
                  id={`en-${habit.id}`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor={`ef-${habit.id}`} className="text-xs font-semibold text-ink-500">
                  Target — what counts as done
                </label>
                <input
                  id={`ef-${habit.id}`}
                  value={full}
                  onChange={(e) => setFull(e.target.value)}
                  maxLength={80}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor={`et-${habit.id}`} className="text-xs font-semibold text-ink-500">
                  Trigger
                </label>
                <input
                  id={`et-${habit.id}`}
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  maxLength={80}
                  className={inputCls}
                />
              </div>
              <fieldset>
                <legend className="text-xs font-semibold text-ink-500 dark:text-slate-400">
                  Times of day — up to two slots
                </legend>
                <div className="mt-1 space-y-2">
                  <div>
                    <label
                      htmlFor={`eh-${habit.id}-1`}
                      className="text-[11px] font-semibold text-ink-500 dark:text-slate-400"
                    >
                      First time
                    </label>
                    <div className="mt-1 flex gap-2">
                      <TimeField
                        id={`eh-${habit.id}-1`}
                        value={time1}
                        onChange={setTime1}
                        ariaLabel="First time of day"
                        className={`${inputCls} flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left`}
                      />
                      <button
                        type="button"
                        onClick={() => setTime1('')}
                        disabled={time1 === ''}
                        aria-label="Clear first time of day"
                        className="min-h-[44px] shrink-0 rounded-xl border border-cream-300 px-3 text-sm font-semibold text-ink-600 hover:bg-cream-200/60 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor={`eh-${habit.id}-2`}
                      className="text-[11px] font-semibold text-ink-500 dark:text-slate-400"
                    >
                      Second time — optional
                    </label>
                    <div className="mt-1 flex gap-2">
                      <TimeField
                        id={`eh-${habit.id}-2`}
                        value={time2}
                        onChange={setTime2}
                        ariaLabel="Second time of day"
                        placeholder="Add a slot"
                        className={`${inputCls} flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left`}
                      />
                      <button
                        type="button"
                        onClick={() => setTime2('')}
                        disabled={time2 === ''}
                        aria-label="Clear second time of day"
                        className="min-h-[44px] shrink-0 rounded-xl border border-cream-300 px-3 text-sm font-semibold text-ink-600 hover:bg-cream-200/60 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-ink-500 dark:text-slate-400">
                  Reminders chime at each slot until done. Clear both to keep it at the bottom.
                </p>
              </fieldset>
              {error ? (
                <p role="alert" className="text-[13px] text-amber-700 dark:text-amber-300">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-sage-600 px-3 text-sm font-semibold text-white hover:bg-sage-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  className="min-h-[44px] rounded-xl border border-cream-300 px-4 text-sm dark:border-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </div>
        <div ref={menuRef} className="relative shrink-0">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => {
              if (menuOpen) setMenuOpen(false);
              else openOptionsMenu();
            }}
            aria-label={`Options for ${habit.name}`}
            aria-expanded={menuOpen}
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-slate-300 hover:bg-cream-200 hover:text-ink-600 max-md:min-h-[44px] max-md:min-w-[44px] dark:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-300"
          >
            ⋯
          </button>
          {menuOpen && menuPos
            ? createPortal(
                <div
                  ref={menuPanelRef}
                  style={{
                    position: 'fixed',
                    left: menuPos.left,
                    width: MENU_WIDTH,
                    ...(menuPos.top !== undefined
                      ? { top: menuPos.top }
                      : { bottom: menuPos.bottom }),
                  }}
                  className="z-[60] overflow-hidden rounded-xl border border-cream-200 bg-cream-50 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setName(habit.name);
                      setFull(habit.fullVersion);
                      setTrigger(habit.trigger);
                      const slots = habitTimes(habit);
                      setTime1(slots[0] ?? '');
                      setTime2(slots[1] ?? '');
                      setError(null);
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="block min-h-[44px] w-full px-3 text-left text-sm hover:bg-cream-100 dark:hover:bg-slate-700"
                  >
                    Edit
                  </button>
                  {!checked ? (
                    <button
                      type="button"
                      onClick={skipToday}
                      className="block min-h-[44px] w-full px-3 text-left text-sm hover:bg-cream-100 dark:hover:bg-slate-700"
                    >
                      Skip today
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming('archive');
                      setMenuOpen(false);
                    }}
                    className="block min-h-[44px] w-full px-3 text-left text-sm text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950"
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming('delete');
                      setMenuOpen(false);
                    }}
                    className="block min-h-[44px] w-full border-t border-cream-200 px-3 text-left text-sm text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    Delete
                  </button>
                </div>,
                document.body,
              )
            : null}
        </div>
      </div>

      {confirming === 'delete' ? (
        <ConfirmDialog
          tone="danger"
          title={`Delete "${habit.name}" forever?`}
          description="Its check-ins and XP will be removed, and past streak days, stats, and achievements can change. Archive is safer if you want to keep history."
          detail={
            checkinCount > 0
              ? `${checkinCount} ${checkinCount === 1 ? 'check-in' : 'check-ins'} (${checkinXp} XP) will be deleted with this habit. This cannot be undone.`
              : 'This habit has no check-ins yet, so your stats will not change. This cannot be undone.'
          }
          confirmLabel="Delete forever"
          onConfirm={() => {
            setConfirming(null);
            onDelete();
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : null}

      {confirming === 'archive' ? (
        <ConfirmDialog
          tone="archive"
          title={`Archive "${habit.name}"?`}
          description="It leaves today's board, but its check-ins, streak days, and heatmap stay exactly as they are."
          detail={
            checkinCount > 0
              ? `${checkinCount} ${checkinCount === 1 ? 'check-in' : 'check-ins'} will be kept. Restore it anytime from the Archived panel.`
              : 'Restore it anytime from the Archived panel.'
          }
          confirmLabel="Archive habit"
          onConfirm={() => {
            setConfirming(null);
            onArchive();
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </li>
  );
}
