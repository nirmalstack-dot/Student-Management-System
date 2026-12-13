import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownZA, ArrowUpAZ, Calendar, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/FormControls';
import { Button } from '@/components/ui/Button';

export function SearchFilter({
  value,
  onChange,
  placeholder = 'Search records...',
  className = '',
}) {
  return (
    <div className={`relative flex-1 min-w-[200px] ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-10 pr-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function AdvancedFilter({ filters = [], values = {}, onChange, onReset }) {
  const [open, setOpen] = useState(false);
  const activeCount = Object.values(values).filter((v) => v !== '' && v !== undefined && v !== null).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="md" onClick={() => setOpen((p) => !p)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-[#635BFF] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </Button>
        {activeCount > 0 && onReset && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Reset
          </Button>
        )}
      </div>

      {open && filters.length > 0 && (
        <div className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filters.map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                {f.label}
              </label>
              {f.type === 'select' ? (
                <Select
                  value={values[f.key] || ''}
                  onChange={(e) => onChange(f.key, e.target.value)}
                >
                  <option value="">All {f.label}</option>
                  {(f.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  type={f.type || 'text'}
                  value={values[f.key] || ''}
                  onChange={(e) => onChange(f.key, e.target.value)}
                  placeholder={f.placeholder || ''}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DateRangePicker({ startDate, endDate, onStartChange, onEndChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[140px]">
        <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="date"
          value={startDate || ''}
          onChange={(e) => onStartChange(e.target.value)}
          className="pl-9 text-xs"
          aria-label="Start date"
          title="From date"
        />
      </div>
      <span className="text-xs font-medium text-slate-400 shrink-0">to</span>
      <div className="relative flex-1 min-w-[140px]">
        <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="date"
          value={endDate || ''}
          onChange={(e) => onEndChange(e.target.value)}
          className="pl-9 text-xs"
          aria-label="End date"
          title="To date"
        />
      </div>
    </div>
  );
}

/**
 * Unified, responsive glassmorphic filter toolbar supporting Search, Select Filters,
 * Date Range, Asc/Desc Sort, Rows-per-Page selector, Count badge, and Reset.
 */
export function CommonFilterBar({
  query,
  searchPlaceholder = 'Search records...',
  filters = [],
  sortOptions = [],
  showDateFilter = true,
  dateLabel = 'Date Range',
  showLimit = true,
  limitDisabled = false,
  totalCount,
  itemLabel = 'records',
  extraActions = null,
}) {
  const {
    search,
    filters: filterValues,
    limit,
    sortBy,
    sortOrder,
    startDate,
    endDate,
    hasActiveFilters,
    setSearch,
    setFilter,
    setLimit,
    setStartDate,
    setEndDate,
    setSortBy,
    toggleSortOrder,
    resetAll,
  } = query;

  const hasSecondaryRow = filters.length > 0 || showDateFilter;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <Card className="p-4 space-y-3">
        {/* Top Control Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className={sortOptions.length > 0 ? 'sm:col-span-2 lg:col-span-4' : 'sm:col-span-2 lg:col-span-6'}>
            <SearchFilter
              value={search}
              onChange={setSearch}
              placeholder={searchPlaceholder}
            />
          </div>

          {sortOptions.length > 0 && (
            <div className="lg:col-span-3 flex items-center gap-2">
              <Select
                aria-label="Sort by field"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sort: {opt.label}
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={toggleSortOrder}
                aria-label={`Sort order ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
                title={`Switch to ${sortOrder === 'asc' ? 'Descending' : 'Ascending'} order`}
                className="shrink-0 px-3"
              >
                {sortOrder === 'asc' ? (
                  <>
                    <ArrowUpAZ className="h-4 w-4 text-[#8B5CF6]" />
                    <span className="text-xs font-semibold">Asc</span>
                  </>
                ) : (
                  <>
                    <ArrowDownZA className="h-4 w-4 text-[#8B5CF6]" />
                    <span className="text-xs font-semibold">Desc</span>
                  </>
                )}
              </Button>
            </div>
          )}

          {showLimit && (
            <div className="lg:col-span-2">
              <Select
                aria-label="Rows per page"
                value={limit}
                disabled={limitDisabled}
                onChange={(e) => setLimit(e.target.value)}
              >
                <option value={10}>10 / page</option>
                <option value={15}>15 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </Select>
            </div>
          )}

          <div
            className={`${
              sortOptions.length > 0 ? 'lg:col-span-3' : showLimit ? 'lg:col-span-4' : 'lg:col-span-6'
            } flex flex-wrap items-center justify-between lg:justify-end gap-2`}
          >
            {extraActions}
            {typeof totalCount === 'number' && (
              <span className="inline-flex h-10 items-center rounded-xl border border-[var(--theme-border)] bg-slate-100/60 dark:bg-white/[0.03] px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {totalCount} {totalCount === 1 ? itemLabel.replace(/s$/, '') : itemLabel}
              </span>
            )}
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="md" onClick={resetAll}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Secondary Aligned Filters + Date Range Row */}
        {hasSecondaryRow && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-200/60 dark:border-white/10 items-center">
            {filters.map((f) => (
              <div key={f.key} className={f.colSpan || 'lg:col-span-3'}>
                <Select
                  aria-label={`Filter by ${f.label}`}
                  value={filterValues[f.key] || ''}
                  onChange={(e) => setFilter(f.key, e.target.value, f.cascadeReset)}
                >
                  <option value="">All {f.label}</option>
                  {(f.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            ))}

            {showDateFilter && (
              <div
                className={
                  filters.length <= 2
                    ? 'sm:col-span-2 lg:col-span-6'
                    : filters.length === 3
                    ? 'sm:col-span-2 lg:col-span-3'
                    : 'sm:col-span-2 lg:col-span-12'
                }
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {dateLabel}:
                  </span>
                  <div className="flex-1">
                    <DateRangePicker
                      startDate={startDate}
                      endDate={endDate}
                      onStartChange={setStartDate}
                      onEndChange={setEndDate}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
