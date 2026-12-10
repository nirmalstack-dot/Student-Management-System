import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

const variants = {
  primary:
    'gradient-pill text-white hover:opacity-95 focus-visible:ring-[var(--theme-primary)]',
  secondary:
    'bg-slate-200/80 dark:bg-white/10 text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/15 border border-slate-300/60 dark:border-white/10',
  outline:
    'border border-slate-300 dark:border-white/15 bg-transparent text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5',
  ghost:
    'bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10',
  danger:
    'bg-[#EF4444] text-white hover:bg-red-600 shadow-lg shadow-red-500/20',
  success:
    'bg-[#22C55E] text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20',
};

const sizes = {
  xs: 'h-7 px-2.5 text-xs rounded-lg',
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-xl',
  lg: 'h-11 px-5 text-sm rounded-xl',
  icon: 'h-9 w-9 rounded-xl p-0',
};

export const Button = forwardRef(
  ({ className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variants[variant] || variants.primary,
          sizes[size] || sizes.md,
          className
        )}
        {...props}
      >
        {loading && (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
