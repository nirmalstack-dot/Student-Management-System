import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef(({ className, type = 'text', error, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'flex h-10 w-full rounded-xl border bg-white/75 dark:bg-[var(--theme-card-elevated)] px-3.5 py-2 text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/60 disabled:cursor-not-allowed disabled:opacity-50',
      error
        ? 'border-rose-500/70 focus:ring-rose-500/50'
        : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]/40',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = forwardRef(({ className, error, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[90px] w-full rounded-xl border bg-white/75 dark:bg-[var(--theme-card-elevated)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/60 disabled:cursor-not-allowed disabled:opacity-50',
      error
        ? 'border-rose-500/70 focus:ring-rose-500/50'
        : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]/40',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef(({ className, error, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-xl border bg-white/85 dark:bg-[var(--theme-card-solid)] px-3 py-2 text-sm text-[var(--theme-text)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/60 disabled:cursor-not-allowed disabled:opacity-50',
      error
        ? 'border-rose-500/70 focus:ring-rose-500/50'
        : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]/40',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Label = forwardRef(({ className, required, children, ...props }, ref) => (
  <label
    ref={ref}
    className={cn('block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5', className)}
    {...props}
  >
    {children}
    {required && <span className="ml-1 text-rose-500">*</span>}
  </label>
));
Label.displayName = 'Label';
