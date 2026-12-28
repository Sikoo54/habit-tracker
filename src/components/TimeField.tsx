/**
 * Time Field Component
 * Custom mobile-friendly 12-hour time picker with explicit AM/PM buttons,
 * large tap targets, and Save/Cancel actions so stray taps cannot dismiss it.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  formatTime12,
  formatTimeParts,
  parseTimeParts,
  to24Hour,
  type TimeParts,
} from '../utils/timePicker';

interface Props {
  /** Optional id so an external label can point at the trigger button. */
  id?: string;
  /** Stored 24-hour HH:MM value, or empty when unset. */
  value: string;
  /** Called with the new HH:MM value, or empty when cleared. */
  onChange: (value: string) => void;
  /** Accessible name for the trigger and dialog context. */
  ariaLabel?: string;
  /** Classes for the trigger; defaults to a standard form field. */
  className?: string;
  /** Trigger text when no time is set. */
  placeholder?: string;
  disabled?: boolean;
  /** Earliest HH:MM allowed before saving. */
  min?: string;
  /** Latest HH:MM allowed before saving. */
  max?: string;
  /** Shows a Clear action inside the picker when a time is set. */
  clearable?: boolean;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const DEFAULT_PARTS: TimeParts = { hour12: 7, minute: 0, period: 'AM' };
const TRIGGER_CLS =
  'flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-cream-200 bg-cream-50 px-3 text-left text-slate-800 focus:border-sage-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const SELECT_CLS =
  'min-h-[52px] w-full rounded-xl border border-cream-300 bg-cream-100 px-2 text-center text-lg font-bold tabular-nums text-ink-700 focus:border-sage-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

/** Small clock glyph marking a tappable time trigger. */
function ClockIcon(): ReactNode {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-50"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

/** Time trigger that opens a 12-hour picker sheet with explicit Save/Cancel. */
export function TimeField({
  id,
  value,
  onChange,
  ariaLabel,
  className,
  placeholder = 'Set time',
  disabled = false,
  min,
  max,
  clearable = false,
}: Props): ReactNode {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TimeParts>(DEFAULT_PARTS);
  const [error, setError] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const fieldId = id ?? autoId;
  const titleId = useId();
  const display = formatTime12(value) || placeholder;

  /** Opens the picker with draft controls seeded from the saved value. */
  const openPicker = (): void => {
    setDraft(parseTimeParts(value) ?? DEFAULT_PARTS);
    setError('');
    setOpen(true);
  };

  /** Dismisses the picker without changing the saved time. */
  const closePicker = (): void => {
    setOpen(false);
    setError('');
  };

  /** Validates the draft bounds, commits it, and closes the picker. */
  const save = (): void => {
    const candidate = to24Hour(draft);
    if (min && candidate < min) {
      setError(`Pick a time at or after ${formatTime12(min)}.`);
      return;
    }
    if (max && candidate > max) {
      setError(`Pick a time at or before ${formatTime12(max)}.`);
      return;
    }
    onChange(candidate);
    setOpen(false);
  };

  /** Removes the time entirely from inside the picker. */
  const clear = (): void => {
    onChange('');
    setOpen(false);
  };

  // Move focus into the dialog, trap Tab, close on Escape, and restore focus.
  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const dialog = dialogRef.current;
    dialog?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        setError('');
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.tabIndex !== -1);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        id={fieldId}
        ref={triggerRef}
        type="button"
        onClick={openPicker}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${value ? display : 'not set'}` : undefined}
        aria-haspopup="dialog"
        className={className ?? TRIGGER_CLS}
      >
        <span className={value ? 'tabular-nums' : 'text-slate-400 dark:text-slate-500'}>
          {display}
        </span>
        <ClockIcon />
      </button>

      {open
        ? createPortal(
            <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-t-3xl border border-cream-200 bg-cream-50 p-5 shadow-2xl outline-none dark:border-slate-700 dark:bg-slate-800 sm:rounded-3xl"
              >
                <div className="text-center">
                  <p id={titleId} className="section-title text-sage-600 dark:text-emerald-300">
                    Choose time
                  </p>
                  <p
                    aria-live="polite"
                    className="mt-1 font-display text-4xl font-semibold tabular-nums tracking-tight"
                  >
                    {formatTimeParts(draft)}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-ink-500 dark:text-slate-400">
                    24-hour: {to24Hour(draft)}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-ink-500 dark:text-slate-400">
                      Hour
                    </span>
                    <select
                      value={draft.hour12}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, hour12: Number(e.target.value) }))
                      }
                      aria-label="Hour"
                      className={`${SELECT_CLS} mt-1`}
                    >
                      {HOURS.map((hour) => (
                        <option key={hour} value={hour}>
                          {hour < 10 ? `0${hour}` : hour}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink-500 dark:text-slate-400">
                      Minute
                    </span>
                    <select
                      value={draft.minute}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, minute: Number(e.target.value) }))
                      }
                      aria-label="Minute"
                      className={`${SELECT_CLS} mt-1`}
                    >
                      {MINUTES.map((minute) => (
                        <option key={minute} value={minute}>
                          {minute < 10 ? `0${minute}` : minute}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-3">
                  <span
                    id={`${titleId}-period`}
                    className="text-xs font-semibold text-ink-500 dark:text-slate-400"
                  >
                    AM or PM
                  </span>
                  <div
                    role="group"
                    aria-labelledby={`${titleId}-period`}
                    className="mt-1 grid grid-cols-2 gap-2"
                  >
                    {(['AM', 'PM'] as const).map((period) => {
                      const active = draft.period === period;
                      return (
                        <button
                          key={period}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft((prev) => ({ ...prev, period }))}
                          className={`min-h-[56px] rounded-xl border px-3 text-center transition-colors ${
                            active
                              ? 'border-sage-600 bg-sage-600 text-white shadow-sm dark:border-emerald-500 dark:bg-emerald-600'
                              : 'border-cream-300 bg-cream-100 text-ink-600 hover:bg-cream-200/70 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span className="block text-base font-extrabold">{period}</span>
                          <span className="block text-[10px] font-medium opacity-80">
                            {period === 'AM' ? '00:00–11:59' : '12:00–23:59'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error ? (
                  <p role="alert" className="mt-3 text-sm text-amber-700 dark:text-amber-300">
                    {error}
                  </p>
                ) : null}

                <div className="mt-4 flex gap-2">
                  {clearable && value ? (
                    <button
                      type="button"
                      onClick={clear}
                      className="min-h-[48px] rounded-xl border border-cream-300 px-3 text-sm font-semibold text-ink-600 hover:bg-cream-200/60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      Clear
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={closePicker}
                    className="min-h-[48px] flex-1 rounded-xl border border-cream-300 px-3 text-sm font-semibold hover:bg-cream-200/60 dark:border-slate-600 dark:hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    className="min-h-[48px] flex-[1.4] rounded-xl bg-sage-600 px-4 text-sm font-bold text-white hover:bg-sage-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    Save time
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
