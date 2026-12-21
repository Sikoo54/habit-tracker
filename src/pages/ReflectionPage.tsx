/**
 * Reflection Page View ("Campfire Tales")
 * Provides daily evening journaling for recording how the day actually went,
 * plus areas to improve and mood & energy ratings, with past reflection logs.
 */

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ScorePicker } from '../components/ScorePicker';
import type { useReflections } from '../hooks/useReflections';
import type { Reflection } from '../types';
import { formatTanggalID, todayKey } from '../utils/dates';
import {
  clearReflectionDraft,
  hasReflectionContent,
  readReflectionDraft,
  saveReflectionDraft,
} from '../utils/reflectionDraft';

/** Shared journaling textarea styling with the dusk focus ring. */
const fieldCls =
  'mt-2 min-h-[44px] w-full resize-y rounded-2xl border border-cream-200 bg-cream-50 px-4 py-3 leading-relaxed placeholder:text-slate-400 focus:border-dusk-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900';

/** Decorative crescent moon and stars for the reflection header. */
function ReflectMark(): ReactNode {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="pointer-events-none absolute right-4 top-1/2 hidden h-32 w-32 -translate-y-1/2 text-dusk-500/30 sm:block dark:text-dusk-300/20"
    >
      <path
        d="M84 22a38 38 0 1 0 0 76 30 30 0 1 1 0-76Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M30 34l2.2 6.3 6.3 2.2-6.3 2.2L30 51l-2.2-6.3L21.5 42.5l6.3-2.2Z"
        fill="currentColor"
        opacity="0.75"
      />
      <circle cx="95" cy="30" r="1.8" fill="currentColor" />
      <circle cx="36" cy="90" r="1.6" fill="currentColor" />
      <circle cx="98" cy="74" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** Daily reflection journaling component */
export function ReflectionPage({
  reflectionsApi,
}: {
  reflectionsApi: ReturnType<typeof useReflections>;
}): ReactNode {
  const today = todayKey();
  const { reflections, saveReflection, deleteReflection } = reflectionsApi;
  const existing = reflections.find((r) => r.date === today);

  // An unsaved draft wins over the saved tale, so a tab switch never loses edits.
  const [initial] = useState(() => {
    const source = readReflectionDraft(today) ?? existing;
    return {
      wentWell: source?.wentWell ?? '',
      toImprove: source?.toImprove ?? '',
      mood: source?.mood ?? null,
      energy: source?.energy ?? null,
    };
  });
  const [wentWell, setWentWell] = useState(initial.wentWell);
  const [toImprove, setToImprove] = useState(initial.toImprove);
  const [mood, setMood] = useState<number | null>(initial.mood);
  const [energy, setEnergy] = useState<number | null>(initial.energy);
  const [saved, setSaved] = useState(false);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editWentWell, setEditWentWell] = useState('');
  const [editToImprove, setEditToImprove] = useState('');
  const [editMood, setEditMood] = useState<number | null>(null);
  const [editEnergy, setEditEnergy] = useState<number | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSavedDate, setEditSavedDate] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Reflection | null>(null);
  const hydrated = useRef(false);

  const hasContent = hasReflectionContent(wentWell, toImprove, mood, energy);
  const editHasContent = hasReflectionContent(editWentWell, editToImprove, editMood, editEnergy);

  // Late storage reads: fill the form once, but never over a draft or typing.
  useEffect(() => {
    if (hydrated.current || !existing) return;
    hydrated.current = true;
    if (readReflectionDraft(today) || hasContent) return;
    setWentWell(existing.wentWell);
    setToImprove(existing.toImprove);
    setMood(existing.mood);
    setEnergy(existing.energy);
  }, [existing, today, hasContent]);

  // Mirror every edit to local storage; blank drafts remove themselves.
  useEffect(() => {
    saveReflectionDraft({ date: today, wentWell, toImprove, mood, energy });
  }, [today, wentWell, toImprove, mood, energy]);

  /** Persist the current tale and flash the saved note. */
  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (!hasContent) return;
    saveReflection(today, wentWell.trim(), toImprove.trim(), mood, energy);
    clearReflectionDraft();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  /** Opens a past tale for editing with its saved values loaded. */
  const startEdit = (tale: Reflection): void => {
    setEditingDate(tale.date);
    setEditWentWell(tale.wentWell);
    setEditToImprove(tale.toImprove);
    setEditMood(tale.mood);
    setEditEnergy(tale.energy);
    setEditError(null);
  };

  /** Closes the past-tale editor without keeping unsaved changes. */
  const cancelEdit = (): void => {
    setEditingDate(null);
    setEditError(null);
  };

  /** Saves an edited past tale in place, keeping its date and original id. */
  const submitEdit = (e: FormEvent): void => {
    e.preventDefault();
    if (!editingDate) return;
    if (!editHasContent) {
      setEditError('Write a line or tap a score to save.');
      return;
    }
    const savedDate = editingDate;
    saveReflection(savedDate, editWentWell.trim(), editToImprove.trim(), editMood, editEnergy);
    setEditingDate(null);
    setEditError(null);
    setEditSavedDate(savedDate);
    window.setTimeout(() => {
      setEditSavedDate((current) => (current === savedDate ? null : current));
    }, 2500);
  };

  /** Removes a tale and empties the form when it was today's. */
  const removeTale = (tale: Reflection): void => {
    deleteReflection(tale.id);
    if (tale.date === today) {
      setWentWell('');
      setToImprove('');
      setMood(null);
      setEnergy(null);
      setSaved(false);
      clearReflectionDraft();
    }
    if (editingDate === tale.date) cancelEdit();
    if (openDate === tale.date) setOpenDate(null);
    setDeleting(null);
  };

  const sorted = [...reflections].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <header className="relative overflow-hidden rounded-3xl border border-dusk-200/80 border-l-4 border-l-dusk-500 bg-gradient-to-br from-cream-50 via-cream-50 to-dusk-50/70 p-6 max-md:p-4 dark:border-slate-700 dark:border-l-dusk-500 dark:from-slate-900/70 dark:via-slate-900/50 dark:to-dusk-950/30">
        <ReflectMark />
        <div className="relative max-w-xl sm:pr-32">
          <p className="section-title flex items-center gap-1.5 text-dusk-600 dark:text-dusk-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-dusk-500" />
            Evening log · {formatTanggalID(today)}
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight max-sm:text-3xl">
            <span aria-hidden="true">🌙 </span>Campfire tales
          </h1>
          <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-500 dark:text-slate-400">
            A quiet moment by the fire. No grades &mdash; honest beats perfect.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-dusk-100/80 px-2.5 py-1 text-[11px] font-bold text-dusk-700 dark:bg-dusk-950/50 dark:text-dusk-200">
              +15 XP
            </span>
            <span className="inline-flex items-center rounded-full bg-cream-200/70 px-2.5 py-1 text-[11px] font-bold text-ink-600 dark:bg-slate-800 dark:text-slate-300">
              Mood &amp; energy +5
            </span>
          </div>
        </div>
      </header>

      <form onSubmit={submit} aria-label="Today's reflection">
        <section
          aria-label="Tonight's page"
          className="rounded-3xl border border-cream-200 bg-cream-50/80 p-5 max-md:p-4 dark:border-slate-700 dark:bg-slate-900/40"
        >
          <h2 className="section-title flex items-center gap-1.5 text-dusk-600 dark:text-dusk-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-dusk-500" />
            Tonight&rsquo;s page
          </h2>

          <label htmlFor="rw" className="mt-3 block text-lg font-bold">
            What happened today?
          </label>
          <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
            The whole day, not just the wins — the mess and the ordinary count too.
          </p>
          <textarea
            id="rw"
            value={wentWell}
            onChange={(e) => setWentWell(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="e.g. Snoozed twice, still did the walk, skipped reading, felt flat after lunch…"
            className={fieldCls}
          />
          <label htmlFor="ri" className="mt-6 block text-lg font-bold">
            What do you want to fix tomorrow?
          </label>
          <textarea
            id="ri"
            value={toImprove}
            onChange={(e) => setToImprove(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="e.g. Leave the phone outside the bedroom at 10pm…"
            className={fieldCls}
          />

          <div className="mt-6 border-t border-cream-200 pt-5 dark:border-slate-800">
            <div className="flex items-baseline justify-between gap-2">
              <p className="section-title text-dusk-600 dark:text-dusk-300">How did it feel?</p>
              <span className="text-[11px] font-semibold text-ink-500 dark:text-slate-400">
                Optional
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4 max-md:grid-cols-1">
              <ScorePicker label="Mood" value={mood} onChange={setMood} />
              <ScorePicker label="Energy" value={energy} onChange={setEnergy} />
            </div>
          </div>

          <button
            type="submit"
            disabled={!hasContent}
            className="mt-5 min-h-[48px] w-full rounded-full bg-dusk-600 px-4 font-semibold text-white hover:bg-dusk-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dusk-400 dark:text-slate-950 dark:hover:bg-dusk-300"
          >
            Save tale
          </button>
          {!hasContent ? (
            <p className="mt-2 text-center text-xs text-ink-500 dark:text-slate-400">
              Write a line or tap a score to save.
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="mt-2 text-center text-sm text-dusk-700 dark:text-dusk-300">
              Saved to the adventure log. 🌙
            </p>
          ) : null}
        </section>
      </form>

      <section
        aria-label="Past tales"
        className="rounded-3xl border border-cream-200 bg-cream-50/80 p-5 max-md:p-4 dark:border-slate-700 dark:bg-slate-900/40"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title flex items-center gap-1.5 text-dusk-600 dark:text-dusk-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-dusk-500" />
            Past tales
          </h2>
          <span className="text-[11px] font-semibold text-ink-500 tabular-nums dark:text-slate-400">
            {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            message="No tales recorded yet."
            hint="Write the first one tonight — one sentence is enough. 🌙"
            icon="🌙"
          />
        ) : (
          <ul className="mt-3 divide-y divide-cream-200 dark:divide-slate-800">
            {sorted.map((r) => {
              const open = openDate === r.date;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingDate) cancelEdit();
                      setOpenDate(open ? null : r.date);
                    }}
                    aria-expanded={open}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left font-medium"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-dusk-400 dark:bg-dusk-300"
                      />
                      {formatTanggalID(r.date)}
                    </span>
                    <span aria-hidden="true" className="text-dusk-400 dark:text-dusk-300">
                      {open ? '▾' : '▸'}
                    </span>
                  </button>
                  {open ? (
                    <div className="mb-3 rounded-2xl border border-dusk-200/60 bg-dusk-50/60 px-4 py-3 text-[15px] leading-relaxed dark:border-dusk-900/40 dark:bg-dusk-950/30">
                      {editingDate === r.date ? (
                        <form
                          onSubmit={submitEdit}
                          aria-label={`Edit tale from ${formatTanggalID(r.date)}`}
                          className="space-y-3"
                        >
                          <div>
                            <label htmlFor={`ew-${r.id}`} className="block text-sm font-bold">
                              What happened?
                            </label>
                            <textarea
                              id={`ew-${r.id}`}
                              value={editWentWell}
                              onChange={(e) => setEditWentWell(e.target.value)}
                              rows={3}
                              maxLength={500}
                              className={fieldCls}
                            />
                          </div>
                          <div>
                            <label htmlFor={`ei-${r.id}`} className="block text-sm font-bold">
                              What do you want to fix tomorrow?
                            </label>
                            <textarea
                              id={`ei-${r.id}`}
                              value={editToImprove}
                              onChange={(e) => setEditToImprove(e.target.value)}
                              rows={3}
                              maxLength={500}
                              className={fieldCls}
                            />
                          </div>
                          <div className="border-t border-dusk-200/60 pt-3 dark:border-dusk-900/40">
                            <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
                              <ScorePicker label="Mood" value={editMood} onChange={setEditMood} />
                              <ScorePicker
                                label="Energy"
                                value={editEnergy}
                                onChange={setEditEnergy}
                              />
                            </div>
                          </div>
                          {editError ? (
                            <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">
                              {editError}
                            </p>
                          ) : null}
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="min-h-[44px] rounded-lg border border-cream-300 px-3 text-xs font-semibold hover:bg-cream-200/60 dark:border-slate-600 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!editHasContent}
                              className="min-h-[44px] rounded-lg bg-dusk-600 px-4 text-xs font-semibold text-white hover:bg-dusk-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dusk-400 dark:text-slate-950 dark:hover:bg-dusk-300"
                            >
                              Save changes
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <p>
                            <strong>Happened:</strong> {r.wentWell || '—'}
                          </p>
                          <p className="mt-1">
                            <strong>To fix:</strong> {r.toImprove || '—'}
                          </p>
                          <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
                            Mood: {r.mood ?? '—'} · Energy: {r.energy ?? '—'}
                            {r.updatedAt !== r.createdAt ? ' · edited' : ''}
                          </p>
                          {editSavedDate === r.date ? (
                            <p
                              role="status"
                              className="mt-2 text-sm text-dusk-700 dark:text-dusk-300"
                            >
                              Tale updated. ✅
                            </p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                            {r.date !== today ? (
                              <button
                                type="button"
                                onClick={() => startEdit(r)}
                                aria-label={`Edit tale from ${formatTanggalID(r.date)}`}
                                className="min-h-[44px] rounded-lg border border-dusk-300 px-3 text-xs font-semibold text-dusk-700 hover:bg-dusk-100/60 dark:border-dusk-800 dark:text-dusk-200 dark:hover:bg-dusk-900/40"
                              >
                                Edit tale
                              </button>
                            ) : (
                              <span className="mr-auto text-[11px] text-ink-500 dark:text-slate-400">
                                Today&rsquo;s tale — edit it in the form above.
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleting(r)}
                              aria-label={`Delete tale from ${formatTanggalID(r.date)}`}
                              className="min-h-[44px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                            >
                              Delete tale
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {deleting ? (
        <ConfirmDialog
          tone="danger"
          title="Delete this tale?"
          description={`This tale from ${formatTanggalID(deleting.date)} leaves the logbook. Its XP is removed and that day's credit is recalculated.`}
          detail="This cannot be undone."
          confirmLabel="Delete tale"
          onConfirm={() => removeTale(deleting)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </div>
  );
}
