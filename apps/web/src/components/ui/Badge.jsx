import { cn } from '@/lib/utils';

const badgeVariants = {
  default: 'bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-slate-200 border-slate-300/60 dark:border-white/10',
  primary: 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] border-[var(--theme-primary)]/30',
  purple: 'bg-[var(--theme-secondary-soft)] text-[var(--theme-secondary)] border-[var(--theme-secondary)]/30',
  success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  danger: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  info: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
};

export function Badge({ className, variant = 'default', children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize',
        badgeVariants[variant] || badgeVariants.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
