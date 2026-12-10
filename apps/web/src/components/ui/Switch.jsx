import { cn } from '@/lib/utils';

export function Switch({ checked, onCheckedChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className="inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
    >
      <span
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors',
          checked
            ? 'bg-[var(--theme-primary)] border-[var(--theme-secondary)]'
            : 'bg-slate-300 dark:bg-white/10 border-slate-300 dark:border-white/15'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px]',
            checked ? 'translate-x-5' : 'translate-x-0.5'
          )}
        />
      </span>
      {label && <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>}
    </button>
  );
}
