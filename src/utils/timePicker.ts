/**
 * Time Picker Helpers
 * Pure conversions between stored 24-hour HH:MM values and the 12-hour
 * hour/minute/AM-PM parts used by the custom mobile time picker.
 */

/** Half-of-day label used by the 12-hour picker. */
export type DayPeriod = 'AM' | 'PM';

/** 12-hour clock parts ready for the picker controls. */
export interface TimeParts {
  /** Hour on the 12-hour clock, 1 through 12. */
  hour12: number;
  /** Minute, 0 through 59. */
  minute: number;
  /** Morning or evening half of the day. */
  period: DayPeriod;
}

/** Pads one clock number to two digits. */
function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** Parses stored HH:MM into 12-hour parts, or null when unset or invalid. */
export function parseTimeParts(value?: string): TimeParts | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  const period: DayPeriod = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return { hour12, minute: minutes, period };
}

/** Converts 12-hour picker parts back into stored 24-hour HH:MM. */
export function to24Hour(parts: TimeParts): string {
  const base = parts.hour12 % 12;
  const hours = parts.period === 'PM' ? base + 12 : base;
  return `${pad2(hours)}:${pad2(parts.minute)}`;
}

/** Formats picker parts such as "07:05 PM". */
export function formatTimeParts(parts: TimeParts): string {
  return `${pad2(parts.hour12)}:${pad2(parts.minute)} ${parts.period}`;
}

/** Formats stored HH:MM as an explicit 12-hour clock, or empty when unset. */
export function formatTime12(value?: string): string {
  const parts = parseTimeParts(value);
  return parts ? formatTimeParts(parts) : '';
}
