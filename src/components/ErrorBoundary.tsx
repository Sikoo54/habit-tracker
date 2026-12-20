/**
 * Error Boundary Component
 * Catches unexpected render errors so the app shows a recovery screen with a
 * reload button and a JSON backup download instead of a blank page.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { localStorageAdapter } from '../storage/localStorageAdapter';

interface State {
  error: Error | null;
  backupMsg: string | null;
}

/** Top-level boundary wrapping the app shell. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, backupMsg: null };

  /** Switches to the recovery screen when a child throws during render. */
  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  /** Logs the crash for debugging without blocking the fallback UI. */
  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('App crashed:', error, info.componentStack);
  }

  /** Downloads a JSON snapshot straight from storage while the UI is broken. */
  private downloadBackup = async (): Promise<void> => {
    try {
      const data = await localStorageAdapter.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `habit-tracker-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.setState({ backupMsg: 'Backup downloaded. Keep the file somewhere safe.' });
    } catch {
      this.setState({ backupMsg: 'Could not export data from this browser.' });
    }
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-100 px-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div
          role="alert"
          className="w-full max-w-md rounded-3xl border border-cream-200 bg-cream-50 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <p className="section-title text-amber-700 dark:text-amber-300">Something went wrong</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            The trail hit a rock.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
            Your data is still in this browser. Reload the app first; if the screen stays broken,
            download a JSON backup so nothing is lost.
          </p>
          {this.state.error.message ? (
            <p className="mt-3 break-words rounded-xl bg-cream-200/70 px-3 py-2 font-mono text-xs text-ink-600 dark:bg-slate-800 dark:text-slate-300">
              {this.state.error.message}
            </p>
          ) : null}
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] w-full rounded-xl bg-sage-600 px-4 font-semibold text-white hover:bg-sage-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Reload app
            </button>
            <button
              type="button"
              onClick={() => void this.downloadBackup()}
              className="min-h-[44px] w-full rounded-xl border border-cream-300 px-4 text-sm font-semibold hover:bg-cream-200/60 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Download backup JSON
            </button>
          </div>
          {this.state.backupMsg ? (
            <p role="status" className="mt-3 text-center text-sm text-ink-500 dark:text-slate-400">
              {this.state.backupMsg}
            </p>
          ) : null}
        </div>
      </div>
    );
  }
}
