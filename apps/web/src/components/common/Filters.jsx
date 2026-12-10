import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Input, Select } from '@/components/ui/FormControls';
import { Button } from '@/components/ui/Button';
import { useState } from 'react';

export function SearchFilter({
  value,
  onChange,
  placeholder = 'Search records...',
  className = '',
}) {
  return (
    <div className={`relative flex-1 min-w-[220px] ${className}`}>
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
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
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
      <Input
        type="date"
        value={startDate || ''}
        onChange={(e) => onStartChange(e.target.value)}
        className="w-auto min-w-[145px]"
        aria-label="Start date"
      />
      <span className="text-xs text-slate-400">to</span>
      <Input
        type="date"
        value={endDate || ''}
        onChange={(e) => onEndChange(e.target.value)}
        className="w-auto min-w-[145px]"
        aria-label="End date"
      />
    </div>
  );
}
