/**
 * Storage Health
 * Tracks which collections failed their latest browser write, so the UI can
 * warn when localStorage is full or blocked instead of losing changes silently.
 */

/** Listeners notified whenever the set of failed writes changes. */
const listeners = new Set<() => void>();

/** Keys of collections whose latest write failed; empty means all good. */
let failedKeys: string[] = [];

/** Notifies every subscriber about a health change. */
function emit(): void {
  for (const listener of listeners) listener();
}

/** Records that writing `key` failed (quota, private mode, or blocked). */
export function reportStorageFailure(key: string): void {
  if (failedKeys.includes(key)) return;
  failedKeys = [...failedKeys, key];
  emit();
}

/** Clears a key from the warning set once a later write succeeds. */
export function reportStorageSuccess(key: string): void {
  if (!failedKeys.includes(key)) return;
  failedKeys = failedKeys.filter((k) => k !== key);
  emit();
}

/** Snapshot used by React: failed keys, stable reference between changes. */
export function getStorageFailures(): string[] {
  return failedKeys;
}

/** Subscribes to storage health changes; returns an unsubscribe function. */
export function subscribeStorageHealth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Clears all failure flags; used by tests between cases. */
export function resetStorageHealth(): void {
  if (failedKeys.length === 0) return;
  failedKeys = [];
  emit();
}
