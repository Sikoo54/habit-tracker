/**
 * Pomodoro Timer Component
 * 25-minute focus work interval followed by a 5-minute rest period, with start,
 * pause, reset controls, a completion chime, and an optional system alert.
 */

import { useState, type ReactNode } from 'react';
import { usePomodoro } from '../hooks/usePomodoro';
import type { PomodoroMode } from '../utils/pomodoro';
import {
  canNotify,
  notificationsAllowed,
  notifyIntervalEnd,
  playAlarm,
  requestNotifications,
  unlockAlarm,
} from '../utils/alarm';

function fmt(s: number): string {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** Message shown when an interval runs out. */
function alertText(finished: PomodoroMode): string {
  return finished === 'focus'
    ? 'Focus block done. Take 5 — stretch, water, breathe.'
    : 'Break over. Back to one thing for 25 minutes.';
}

/** 25/5 Pomodoro timer widget */
export function Pomodoro({ focusTitle }: { focusTitle: string }): ReactNode {
  const [finished, setFinished] = useState<PomodoroMode | null>(null);
  const [alertsOn, setAlertsOn] = useState(notificationsAllowed);

  // Every completed interval rings once, then the next one waits paused.
  const { mode, seconds, running, start, pause, reset } = usePomodoro((done) => {
    playAlarm();
    notifyIntervalEnd(done);
    setFinished(done);
  });

  /** Starts the timer and unlocks audio inside the click gesture. */
  const begin = (): void => {
    unlockAlarm();
    setFinished(null);
    start();
  };

  /** Resets to a full interval and clears the completion banner. */
  const restart = (next: PomodoroMode): void => {
    setFinished(null);
    reset(next);
  };

  const canAskForAlerts = !alertsOn && canNotify() && Notification.permission === 'default';

  return (
    <section
      aria-label="Pomodoro timer"
      className="relative overflow-hidden rounded-3xl border border-lagoon-200/80 border-l-4 border-l-lagoon-500 bg-gradient-to-br from-lagoon-50/80 via-cream-50 to-cream-50 p-8 text-center max-sm:p-5 dark:border-slate-700 dark:border-l-lagoon-500 dark:from-lagoon-900/50 dark:via-slate-900/60 dark:to-slate-900/40"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full border border-lagoon-300/30 dark:border-lagoon-800/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full border border-lagoon-300/20 dark:border-lagoon-800/20"
      />
      <h2 className="section-title relative text-lagoon-600 dark:text-lagoon-300">Pomodoro 25 / 5</h2>
      <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
        Focusing on{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {focusTitle || '— pick a task above'}
        </span>
      </p>
      <p
        className="mt-4 text-7xl font-extrabold tabular-nums tracking-tight max-sm:text-6xl"
        aria-live="polite"
      >
        {fmt(seconds)}
      </p>
      <p className="mt-1 text-sm text-slate-400">
        {mode === 'focus'
          ? 'Focus time — one thing only.'
          : 'Break time — stretch, water, breathe.'}
      </p>

      <div role="status" aria-live="assertive">
        {finished ? (
          <div className="mx-auto mt-5 flex max-w-sm items-start gap-3 rounded-2xl border border-lagoon-300/70 bg-lagoon-100/80 px-4 py-3 text-left dark:border-lagoon-700/60 dark:bg-lagoon-900/50">
            <span aria-hidden="true" className="text-lg leading-6">
              ⏰
            </span>
            <p className="flex-1 text-sm font-semibold text-lagoon-800 dark:text-lagoon-100">
              {alertText(finished)}
            </p>
            <button
              type="button"
              onClick={() => setFinished(null)}
              aria-label="Dismiss timer alert"
              className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-lagoon-700 hover:bg-lagoon-200/70 dark:text-lagoon-200 dark:hover:bg-lagoon-800/60"
            >
              ✕
            </button>
          </div>
        ) : null}
      </div>

      <div className="mx-auto mt-5 flex max-w-xs gap-2">
        <button
          type="button"
          onClick={running ? pause : begin}
          className="min-h-[48px] flex-1 rounded-full bg-lagoon-600 px-4 font-semibold text-white hover:bg-lagoon-700 dark:bg-lagoon-400 dark:text-slate-950 dark:hover:bg-lagoon-300"
        >
          {running ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => restart('focus')}
          aria-label="Reset to 25 minutes focus"
          className="min-h-[48px] min-w-[48px] rounded-full border border-cream-300 text-sm font-semibold dark:border-slate-600"
        >
          25′
        </button>
        <button
          type="button"
          onClick={() => restart('break')}
          aria-label="Reset to 5 minutes break"
          className="min-h-[48px] min-w-[48px] rounded-full border border-cream-300 text-sm font-semibold dark:border-slate-600"
        >
          5′
        </button>
      </div>

      {canAskForAlerts ? (
        <button
          type="button"
          onClick={() => {
            void requestNotifications().then(setAlertsOn);
          }}
          className="mt-3 text-xs font-semibold text-lagoon-700 underline decoration-lagoon-400/50 underline-offset-2 hover:text-lagoon-600 dark:text-lagoon-300 dark:hover:text-lagoon-200"
        >
          🔔 Also alert me when this tab is in the background
        </button>
      ) : null}

      <div className="mx-auto mt-8 max-w-xs border-t border-lagoon-600/15 pt-5 dark:border-slate-700">
        <p className="text-sm text-ink-500 dark:text-slate-400">
          🎧 Try to focus with cozy lofi hiphop songs?
        </p>
        <a
          href="https://sikozy.vercel.app/"
          target="_blank"
          rel="noreferrer"
          className="mt-2 flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-cream-300 px-4 text-sm font-semibold hover:bg-cream-200/60 dark:border-slate-600 dark:hover:bg-slate-700"
        >
          <span aria-hidden="true">▶</span> Open Sikozy Lofi
        </a>
      </div>
    </section>
  );
}
