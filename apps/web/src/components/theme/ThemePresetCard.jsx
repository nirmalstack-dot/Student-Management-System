import { Check, Trash2 } from 'lucide-react';
import { resolveColorMode } from '@/lib/themeUtils';

export function ThemePresetCard({
  preset,
  mode = 'dark',
  selected = false,
  onSelect,
  onDelete = null,
  disabled = false,
}) {
  const resolved = resolveColorMode(mode);
  const palette = preset.dark && preset.light ? (resolved === 'light' ? preset.light : preset.dark) : preset.colors;

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onSelect?.(preset)}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.(preset);
        }
      }}
      className={`group relative rounded-2xl border p-3.5 text-left transition-all ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5'
      } ${
        selected
          ? 'border-[var(--theme-primary)] ring-2 ring-[var(--theme-primary)]/40 shadow-lg'
          : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]/60'
      }`}
      style={{ backgroundColor: palette.card }}
    >
      {/* Mini UI Preview */}
      <div
        className="mb-3 flex h-16 overflow-hidden rounded-xl border"
        style={{ backgroundColor: palette.background, borderColor: palette.border }}
      >
        <div
          className="w-7 shrink-0 p-1.5 flex flex-col gap-1 border-r"
          style={{ backgroundColor: palette.sidebar, borderColor: palette.border }}
        >
          <span
            className="h-2.5 w-full rounded"
            style={{
              background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
            }}
          />
          <span className="h-1.5 w-3/4 rounded opacity-30" style={{ backgroundColor: palette.text }} />
          <span className="h-1.5 w-2/3 rounded opacity-20" style={{ backgroundColor: palette.text }} />
        </div>
        <div className="flex-1 p-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="h-2 w-12 rounded opacity-75" style={{ backgroundColor: palette.text }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <span className="h-5 rounded-md border" style={{ backgroundColor: palette.card, borderColor: palette.border }} />
            <span className="h-5 rounded-md border" style={{ backgroundColor: palette.card, borderColor: palette.border }} />
            <span
              className="h-5 rounded-md"
              style={{
                background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Info & Swatches */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: palette.text }}>
            {preset.name}
          </p>
          <div className="mt-1.5 flex items-center gap-1">
            {[palette.primary, palette.secondary, palette.accent, palette.background].map((c, idx) => (
              <span
                key={idx}
                className="h-3 w-3 rounded-full border border-white/20"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(preset._id);
              }}
              className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
              aria-label={`Delete ${preset.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          {selected && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: palette.primary }}
            >
              <Check className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
