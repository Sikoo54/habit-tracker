/**
 * Score Picker Component
 * 1-to-5 radio button selector for rating mood and energy levels
 * during daily reflection, tinted with the reflection dusk accent.
 */

import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}

/** 1-5 numerical score selection control */
export function ScorePicker({ label, value, onChange }: Props): ReactNode {
  return (
    <div>
      <p className="text-sm font-medium text-ink-600 dark:text-slate-300">{label}</p>
      <div className="mt-1 flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(value === n ? null : n)}
            className={`min-h-[44px] min-w-[44px] rounded-xl border text-lg ${
              value === n
                ? 'border-dusk-600 bg-dusk-500 text-white dark:border-dusk-300 dark:bg-dusk-400 dark:text-slate-950'
                : 'border-cream-300 hover:border-dusk-300 dark:border-slate-600 dark:hover:border-dusk-500'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
