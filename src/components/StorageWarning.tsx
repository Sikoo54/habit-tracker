/**
 * Storage Warning Component
 * Slim banner shown when a browser write fails, so the user knows changes are
 * not being saved before closing the tab.
 */

import { useSyncExternalStore, type ReactNode } from 'react';
import { getStorageFailures, subscribeStorageHealth } from '../storage/storageHealth';

/** Renders an alert only while at least one collection failed to save. */
export function StorageWarning(): ReactNode {
  const failures = useSyncExternalStore(subscribeStorageHealth, getStorageFailures);
  if (failures.length === 0) return null;

  return (
    <div
      role="alert"
      className="mx-auto mb-4 flex max-w-5xl items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-100"
    >
      <span aria-hidden="true" className="text-base leading-5">
        ⚠️
      </span>
      <p className="min-w-0 flex-1">
        <strong>Changes aren&rsquo;t being saved in this browser.</strong> Storage may be full or
        blocked (for example in private mode). Free up space or leave private mode, then reload —
        keep this tab open until then.
      </p>
    </div>
  );
}
