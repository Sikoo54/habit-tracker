/**
 * Date & Calendar Utilities
 * Provides side-effect-free date string formatting, arithmetic (adding days),
 * week boundaries, localized date descriptions, and collision-resistant ID generators.
 */

// Pure date helpers (no side effects). Key format: local YYYY-MM-DD.

/** Pads single-digit numbers with leading zero */
export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** Formats a Date object into YYYY-MM-DD local date key */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Returns today's date key in YYYY-MM-DD format */
export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

/** Parses a YYYY-MM-DD key into a local Date object */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Adds or subtracts N days from a YYYY-MM-DD date key */
export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Monday as week start (Mon..Sun). */
export function startOfWeekMonday(key: string): string {
  const d = parseDateKey(key);
  const dow = (d.getDay() + 6) % 7; // Senin=0
  d.setDate(d.getDate() - dow);
  return toDateKey(d);
}

/** Returns array of all 7 date keys for a week starting on mondayKey */
export function weekKeys(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayKey, i));
}

const HARI = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BULAN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Formats date key into human readable date string */
export function formatTanggalID(key: string): string {
  const d = parseDateKey(key);
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

/** Compact date label for lists, such as "19 Nov 2026". */
export function formatDateShort(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${BULAN[d.getMonth()]?.slice(0, 3)} ${d.getFullYear()}`;
}

/** Compact weekday and date, such as "Thu 9 Dec", for tight tiles. */
export function formatWeekdayShort(key: string): string {
  const d = parseDateKey(key);
  return `${HARI[d.getDay()]?.slice(0, 3)} ${d.getDate()} ${BULAN[d.getMonth()]?.slice(0, 3)}`;
}

/** Local wall-clock time as HH:MM, used to prefill the attendance picker. */
export function timeInputLabel(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Turns a local date key plus an HH:MM value into an ISO timestamp.
 * Returns null for malformed times so callers can fall back to "now".
 */
export function isoFromLocalTime(dateKey: string, hhmm: string): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const d = parseDateKey(dateKey);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

/** Generates a unique collision-resistant ID with a given prefix */
export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
