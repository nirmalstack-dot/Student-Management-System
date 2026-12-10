import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const accentStyles = {
  indigo: {
    iconBg: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] border-[var(--theme-accent)]/25',
    glow: 'from-[var(--theme-accent-soft)] to-[var(--theme-primary-soft)]',
    wave: 'var(--theme-accent-soft)',
  },
  purple: {
    iconBg: 'bg-[var(--theme-secondary-soft)] text-[var(--theme-secondary)] border-[var(--theme-secondary)]/25',
    glow: 'from-[var(--theme-secondary-soft)] to-[var(--theme-primary-soft)]',
    wave: 'var(--theme-secondary-soft)',
  },
  blue: {
    iconBg: 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] border-[var(--theme-primary)]/25',
    glow: 'from-[var(--theme-primary-soft)] to-[var(--theme-accent-soft)]',
    wave: 'var(--theme-primary-soft)',
  },
  emerald: {
    iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/20',
    glow: 'from-emerald-500/10 to-teal-500/5',
    wave: 'rgba(34, 197, 94, 0.22)',
  },
  amber: {
    iconBg: 'bg-amber-500/15 text-amber-400 border-amber-400/20',
    glow: 'from-amber-500/10 to-orange-500/5',
    wave: 'rgba(245, 158, 11, 0.22)',
  },
};

export function StatCard({
  title,
  value,
  subtitle,
  trend,
  trendLabel,
  icon: Icon,
  accent = 'indigo',
  delay = 0,
  className,
  onClick,
}) {
  const palette = accentStyles[accent] || accentStyles.indigo;
  const isPositive = typeof trend === 'number' ? trend >= 0 : true;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={{ y: -2 }}
      onClick={onClick}
      className={cn(
        'relative overflow-hidden glass-card p-5 transition-shadow hover:shadow-xl',
        onClick && 'cursor-pointer',
        className
      )}
    >
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${palette.glow}`} />
      <svg
        viewBox="0 0 220 60"
        className="pointer-events-none absolute bottom-0 right-0 h-14 w-40 opacity-70"
        preserveAspectRatio="none"
      >
        <path
          d="M0,45 C40,25 75,55 120,30 C160,8 190,32 220,16 L220,60 L0,60 Z"
          fill={palette.wave}
        />
      </svg>

      <div className="relative flex items-center gap-4">
        {Icon && (
          <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border', palette.iconBg)}>
            <Icon className="h-6 w-6" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{title}</p>
          <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
              {value}
            </span>
            {typeof trend === 'number' && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 text-xs font-semibold',
                  isPositive ? 'text-emerald-500 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                )}
              >
                {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {isPositive ? '+' : ''}
                {trend}%
              </span>
            )}
          </div>
          {(subtitle || trendLabel) && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {subtitle || trendLabel}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
