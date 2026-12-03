/**
 * Reflection Draft
 * Keeps an unsaved campfire tale in local storage so switching tabs or
 * refreshing never throws away what the user was writing.
 */

import { isRecord, isString } from '../storage/validation';

export const REFLECTION_DRAFT_KEY = 'habittracker.v2.reflectionDraft';

/** Fields captured while a tale is still being written. */
export interface ReflectionDraft {
  date: string;
  wentWell: string;
  toImprove: string;
  mood: number | null;
  energy: number | null;
}

/** True when at least one answer or score is worth keeping. */
export function hasReflectionContent(
  wentWell: string,
  toImprove: string,
  mood: number | null,
  energy: number | null,
): boolean {
  return (
    wentWell.trim().length > 0 ||
    toImprove.trim().length > 0 ||
    mood !== null ||
    energy !== null
  );
}

/** Keeps a 1-5 integer score and treats anything else as unset. */
function score(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
    ? value
    : null;
}

/** Reads a draft for the given day; drafts from other days are ignored. */
export function readReflectionDraft(date: string): ReflectionDraft | null {
  try {
    const raw = window.localStorage.getItem(REFLECTION_DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.date !== date) return null;
    return {
      date,
      wentWell: isString(parsed.wentWell) ? parsed.wentWell : '',
      toImprove: isString(parsed.toImprove) ? parsed.toImprove : '',
      mood: score(parsed.mood),
      energy: score(parsed.energy),
    };
  } catch {
    return null;
  }
}

/** Writes the draft, or removes it when every field is blank. */
export function saveReflectionDraft(draft: ReflectionDraft): void {
  try {
    if (!hasReflectionContent(draft.wentWell, draft.toImprove, draft.mood, draft.energy)) {
      window.localStorage.removeItem(REFLECTION_DRAFT_KEY);
      return;
    }
    window.localStorage.setItem(REFLECTION_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Private mode / quota: the open page still holds the text.
  }
}

/** Drops the draft after a save or delete. */
export function clearReflectionDraft(): void {
  try {
    window.localStorage.removeItem(REFLECTION_DRAFT_KEY);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}
