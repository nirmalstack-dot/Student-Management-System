import { cn } from '@/lib/utils';

export function Card({ className, elevated = false, children, ...props }) {
  return (
    <div
      className={cn(
        'transition-all duration-200',
        elevated ? 'glass-card-elevated' : 'glass-card',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--theme-border)]', className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }) {
  return (
    <h3 className={cn('text-base font-semibold text-[var(--theme-text)] tracking-tight', className)} {...props}>
      {children}
    </h3>
  );
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('p-5', className)} {...props}>
      {children}
    </div>
  );
}
