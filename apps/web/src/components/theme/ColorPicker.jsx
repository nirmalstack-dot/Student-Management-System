import { useState, useEffect } from 'react';
import { getContrastRatio } from '@/lib/themeUtils';

export function ColorPicker({ label, value = '#635BFF', onChange, contrastAgainst = null, disabled = false }) {
  const [hexInput, setHexInput] = useState(value);

  useEffect(() => {
    setHexInput(value);
  }, [value]);

  const handleHexChange = (e) => {
    const val = e.target.value;
    setHexInput(val);
    if (/^#([0-9A-Fa-f]{6})$/.test(val)) {
      onChange?.(val.toUpperCase());
    }
  };

  const contrastRatio = contrastAgainst ? getContrastRatio(value, contrastAgainst) : null;

  return (
    <div className="rounded-xl border border-[var(--theme-border)] bg-white/40 dark:bg-white/[0.02] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--theme-text)]">{label}</span>
        {contrastRatio !== null && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              contrastRatio >= 4.5
                ? 'bg-emerald-500/15 text-emerald-400'
                : contrastRatio >= 3
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-rose-500/15 text-rose-400'
            }`}
            title="WCAG Contrast Ratio"
          >
            {contrastRatio}:1 {contrastRatio >= 4.5 ? 'AA' : 'Low'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <label className="relative h-8 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--theme-border)] shadow-sm">
          <input
            type="color"
            disabled={disabled}
            value={/^#([0-9A-Fa-f]{6})$/.test(value) ? value : '#635BFF'}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setHexInput(v);
              onChange?.(v);
            }}
            className="absolute -inset-2 h-12 w-14 cursor-pointer border-0 bg-transparent p-0"
            aria-label={`${label} color picker`}
          />
        </label>
        <input
          type="text"
          disabled={disabled}
          value={hexInput}
          onChange={handleHexChange}
          placeholder="#635BFF"
          maxLength={7}
          className="h-8 w-full rounded-lg border border-[var(--theme-border)] bg-white/70 dark:bg-black/20 px-2.5 font-mono text-xs uppercase text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/50 disabled:opacity-50"
          aria-label={`${label} hex value`}
        />
      </div>
    </div>
  );
}
