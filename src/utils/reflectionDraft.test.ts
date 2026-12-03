/**
 * Reflection Draft Tests
 * Guards the unsaved-tale storage: same-day round trips, stale date
 * rejection, corrupted data, and blank drafts cleaning themselves up.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  REFLECTION_DRAFT_KEY,
  clearReflectionDraft,
  hasReflectionContent,
  readReflectionDraft,
  saveReflectionDraft,
} from './reflectionDraft';

const DRAFT = {
  date: '2026-12-03',
  wentWell: 'Walked before work',
  toImprove: 'Phone outside the bedroom',
  mood: 4,
  energy: 3,
};

describe('reflection draft', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('treats a blank tale as empty', () => {
    expect(hasReflectionContent('', '   ', null, null)).toBe(false);
  });

  it('accepts any single field or score as content', () => {
    expect(hasReflectionContent('a', '', null, null)).toBe(true);
    expect(hasReflectionContent('', 'b', null, null)).toBe(true);
    expect(hasReflectionContent('', '', 3, null)).toBe(true);
    expect(hasReflectionContent('', '', null, 2)).toBe(true);
  });

  it('round-trips a draft for the same day', () => {
    saveReflectionDraft(DRAFT);
    expect(readReflectionDraft('2026-12-03')).toEqual(DRAFT);
  });

  it('ignores a draft from another day', () => {
    saveReflectionDraft(DRAFT);
    expect(readReflectionDraft('2026-12-04')).toBeNull();
  });

  it('removes the stored draft when everything is blank', () => {
    saveReflectionDraft(DRAFT);
    saveReflectionDraft({ ...DRAFT, wentWell: '  ', toImprove: '', mood: null, energy: null });
    expect(window.localStorage.getItem(REFLECTION_DRAFT_KEY)).toBeNull();
  });

  it('survives corrupted storage', () => {
    window.localStorage.setItem(REFLECTION_DRAFT_KEY, 'not-json{');
    expect(readReflectionDraft('2026-12-03')).toBeNull();
  });

  it('coerces invalid scores to null', () => {
    window.localStorage.setItem(
      REFLECTION_DRAFT_KEY,
      JSON.stringify({ ...DRAFT, mood: 9, energy: 'high' }),
    );
    expect(readReflectionDraft('2026-12-03')).toMatchObject({ mood: null, energy: null });
  });

  it('clears on demand', () => {
    saveReflectionDraft(DRAFT);
    clearReflectionDraft();
    expect(readReflectionDraft('2026-12-03')).toBeNull();
  });
});
