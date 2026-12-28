/**
 * Attendance Gate Component
 * Full-screen blocking modal displayed in morning (from 04:00) and night (from 22:00)
 * prompting climbers to log their wake-up and bed-time attendance. Both gates let
 * them correct the actual time before it is stamped.
 */

import { useState, type ReactNode } from 'react';
import { MORNING_START_HOUR, NIGHT_EARLIEST_HOUR, type AttendanceSlot } from '../game/attendance';
import { formatTanggalID, isoFromLocalTime, pad2, timeInputLabel } from '../utils/dates';
import { showsStreak } from '../utils/streak';
import { TimeField } from './TimeField';

interface Props {
  slot: AttendanceSlot;
  date: string;
  streak: number;
  /** Receives the chosen wake or bed time; falls back to "now" when invalid. */
  onConfirm: (at?: string) => void;
}

/**
 * Full-screen absen gate: opens before the app at wake (from 04:00)
 * and before bed (from 22:00). One tap logs it and unlocks the day.
 */
export function AttendanceGate({ slot, date, streak, onConfirm }: Props): ReactNode {
  const morning = slot === 'morning';
  const [stampAt, setStampAt] = useState(() => timeInputLabel(new Date()));
  // Recomputed on render: the picker must never accept a future time.
  const maxStamp = timeInputLabel(new Date());
  const minHour = morning ? MORNING_START_HOUR : NIGHT_EARLIEST_HOUR;
  const inputId = morning ? 'wake-time' : 'bed-time';
  const hintId = morning ? 'wake-hint' : 'bed-hint';

  const confirm = () => {
    const picked = isoFromLocalTime(date, stampAt);
    const nowIso = new Date().toISOString();
    onConfirm(picked && picked <= nowIso ? picked : nowIso);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-pine-800 px-6 text-cream-50">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[140vmin] w-[140vmin] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
        viewBox="0 0 400 400"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <ellipse cx="200" cy="210" rx="185" ry="140" transform="rotate(-12 200 210)" />
        <ellipse cx="196" cy="198" rx="120" ry="88" transform="rotate(8 196 198)" />
        <ellipse cx="192" cy="190" rx="62" ry="45" transform="rotate(-4 192 190)" />
      </svg>

      <div className="relative w-full max-w-md text-center">
        <p className="section-title text-cream-200/70">{formatTanggalID(date)}</p>

        <p className="mt-8 text-6xl" aria-hidden="true">
          {morning ? '🌅' : '🌙'}
        </p>

        <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.05] tracking-tight">
          {morning ? 'Morning, climber.' : 'Lights out, climber.'}
        </h1>

        <p className="mx-auto mt-4 max-w-sm text-[15px] leading-relaxed text-cream-200/75">
          {morning
            ? 'Sign the logbook before the climb. Pick when you actually got up — the day starts there.'
            : 'Close the logbook before sleep. Pick when you actually turned in.'}
        </p>

        <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-cream-100">
          <span aria-hidden="true">{showsStreak(streak) ? '🔥' : '✦'}</span>
          {showsStreak(streak)
            ? `${streak}-day daily quest streak`
            : 'Daily habits build the streak'}
        </p>

        <form
          className="mt-8"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <div className="mx-auto w-full max-w-[264px]">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={inputId} className="section-title text-cream-200/60">
                {morning ? 'Woke at' : 'Bed at'}
              </label>
              <span
                aria-hidden="true"
                className="text-[11px] font-bold uppercase tracking-wide text-summit-500"
              >
                ✎ Tap time
              </span>
            </div>

            <TimeField
              id={inputId}
              value={stampAt}
              onChange={setStampAt}
              min={`${pad2(minHour)}:00`}
              max={maxStamp}
              ariaLabel={morning ? 'Wake time' : 'Bedtime'}
              className="mt-1 flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap border-b-2 border-white/15 bg-transparent pb-2 pt-1 text-center font-display text-[2.25rem] font-semibold leading-none tabular-nums text-cream-50 transition-colors hover:border-white/30 focus:border-summit-500 focus:outline-none"
            />

            <p
              id={hintId}
              className="mt-2.5 text-center text-[11px] leading-relaxed text-cream-200/55"
            >
              {morning
                ? 'Got up earlier? Tap the time and pick AM or PM.'
                : 'Turned in earlier? Tap the time and pick AM or PM.'}
            </p>
          </div>

          <button
            type="submit"
            autoFocus
            className="mt-5 min-h-[56px] w-full rounded-2xl bg-summit-500 px-6 text-base font-bold text-pine-800 transition-colors hover:bg-summit-600"
          >
            {morning ? "I'm awake — begin" : "I'm off to bed"}
          </button>
        </form>
      </div>
    </main>
  );
}
