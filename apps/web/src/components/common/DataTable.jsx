import { motion } from 'framer-motion';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState, ErrorState } from './EmptyAndErrorState';
import { Pagination } from './Pagination';
import { cn } from '@/lib/utils';

export function DataTable({
  columns = [],
  data = [],
  loading = false,
  error = null,
  onRetry,
  meta = null,
  onPageChange,
  sortBy,
  sortOrder = 'asc',
  onSort,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
  rowKey = (row) => row._id || row.id,
}) {
  const renderSortIcon = (col) => {
    if (!col.sortable) return null;
    if (sortBy !== col.key) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#8B5CF6]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#8B5CF6]" />
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : !data.length ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
          />
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/8 bg-slate-100/60 dark:bg-white/[0.02]">
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        onClick={() => col.sortable && onSort?.(col.key)}
                        className={cn(
                          'px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap',
                          col.sortable && 'cursor-pointer select-none hover:text-slate-900 dark:hover:text-white',
                          col.headerClassName
                        )}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {col.label}
                          {renderSortIcon(col)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                  {data.map((row, idx) => (
                    <motion.tr
                      key={rowKey(row, idx)}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.18) }}
                      onClick={() => onRowClick?.(row)}
                      className={cn(
                        'transition-colors hover:bg-slate-100/70 dark:hover:bg-white/[0.03]',
                        onRowClick && 'cursor-pointer'
                      )}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            'px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200',
                            col.cellClassName
                          )}
                        >
                          {col.render ? col.render(row, idx) : row[col.key] ?? '-'}
                        </td>
                      ))}
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Card List */}
            <div className="md:hidden divide-y divide-slate-200/60 dark:divide-white/[0.06]">
              {data.map((row, idx) => (
                <motion.div
                  key={rowKey(row, idx)}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.18) }}
                  onClick={() => onRowClick?.(row)}
                  className={cn('p-4 space-y-2', onRowClick && 'cursor-pointer active:bg-white/5')}
                >
                  {columns.map((col) => (
                    <div key={col.key} className="flex items-start justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        {col.label}
                      </span>
                      <div className="text-right text-slate-800 dark:text-slate-100">
                        {col.render ? col.render(row, idx) : row[col.key] ?? '-'}
                      </div>
                    </div>
                  ))}
                </motion.div>
              ))}
            </div>

            <Pagination meta={meta} onPageChange={onPageChange} />
          </>
        )}
      </Card>
    </motion.div>
  );
}
