/**
 * Reminder Settings Component
 * Settings drawer controls for habit-time reminders: turn the feature on or
 * off and request browser notification permission from a click.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { canNotify, notificationsAllowed, requestNotifications } from '../utils/alarm';
import { REMINDERS_CHANGED_EVENT, remindersEnabled, setRemindersEnabled } from '../utils/reminders';

/** Toggle and browser-notification status shown inside the settings drawer. */
export function ReminderSettings(): ReactNode {
  const [enabled, setEnabled] = useState(remindersEnabled);
  const [allowed, setAllowed] = useState(notificationsAllowed);
  const supported = canNotify();
  const permission = supported ? Notification.permission : 'denied';

  // Refresh when the switch changes in another tab or the drawer reopens.
  useEffect(() => {
    const sync = (): void => {
      setEnabled(remindersEnabled());
      setAllowed(notificationsAllowed());
    };
    window.addEventListener(REMINDERS_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  /** Asks the browser for notification permission after a user click. */
  const enableBrowserAlerts = async (): Promise<void> => {
    const ok = await requestNotifications();
    setAllowed(ok);
  };

  return (
    <div className="rounded-xl border border-cream-200 bg-cream-100/60 p-3 dark:border-slate-700 dark:bg-slate-800/60">
      <p className="section-title text-slate-400 dark:text-slate-500">Habit reminders</p>
      <label className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink-600 dark:text-slate-300">
          Chime at habit times
          <span className="block text-[11px] font-normal text-slate-400">
            Banner + chime while the app is open.
          </span>
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setRemindersEnabled(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-sage-600"
        />
      </label>

      {supported ? (
        allowed ? (
          <p className="text-[11px] font-semibold text-sage-700 dark:text-emerald-300">
            Browser notifications are on.
          </p>
        ) : permission === 'denied' ? (
          <p className="text-[11px] leading-relaxed text-slate-400">
            Browser notifications are blocked in this site&rsquo;s settings; the in-app reminder
            still appears.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void enableBrowserAlerts()}
            disabled={!enabled}
            className="mt-1 min-h-[36px] w-full rounded-lg border border-cream-300 px-3 text-xs font-semibold text-ink-600 hover:bg-cream-200/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            🔔 Also notify in browser
          </button>
        )
      ) : null}

      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
        Checks habit times while a tab or installed app is open. A fully closed app needs a push
        server.
      </p>
    </div>
  );
}
