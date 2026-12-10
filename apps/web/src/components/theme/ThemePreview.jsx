import { useState } from 'react';
import { Moon, Sun, TrendingUp } from 'lucide-react';
import { getPresetById } from '@edunexus/constants';

function MiniDashboardCanvas({ theme, forceMode }) {
  const preset = getPresetById(theme.presetId);
  const colors =
    forceMode && forceMode !== theme.mode && preset
      ? forceMode === 'light'
        ? { ...preset.light, primary: theme.colors.primary, secondary: theme.colors.secondary, accent: theme.colors.accent }
        : { ...preset.dark, primary: theme.colors.primary, secondary: theme.colors.secondary, accent: theme.colors.accent }
      : theme.colors;

  const grad =
    theme.gradient?.enabled !== false
      ? `linear-gradient(${theme.gradient?.angle ?? 135}deg, ${theme.gradient?.startColor || colors.primary}, ${theme.gradient?.endColor || colors.secondary})`
      : colors.primary;

  const radius = `${Math.min(20, theme.borderRadius ?? 16)}px`;

  return (
    <div
      className="overflow-hidden border p-3 transition-all"
      style={{
        backgroundColor: colors.background,
        borderColor: colors.border,
        borderRadius: radius,
        color: colors.text,
      }}
    >
      <div className="flex gap-3">
        {/* Mini Sidebar */}
        <div
          className="w-24 shrink-0 rounded-xl border p-2 space-y-1.5"
          style={{ backgroundColor: colors.sidebar, borderColor: colors.border }}
        >
          <div className="flex items-center gap-1.5 px-1 pb-1.5 border-b" style={{ borderColor: colors.border }}>
            <span className="h-4 w-4 rounded-md" style={{ background: grad }} />
            <span className="text-[10px] font-bold">EduNexus</span>
          </div>
          <div className="rounded-lg px-2 py-1 text-[10px] font-semibold text-white" style={{ background: grad }}>
            Dashboard
          </div>
          {['Students', 'Attendance', 'Results'].map((item) => (
            <div key={item} className="rounded-lg px-2 py-1 text-[10px] opacity-70">
              {item}
            </div>
          ))}
        </div>

        {/* Mini Workspace */}
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold">Campus Overview</p>
              <p className="text-[9px] opacity-65">Live {forceMode || theme.mode} preview</p>
            </div>
            <button
              type="button"
              className="px-2.5 py-1 text-[10px] font-semibold text-white shadow"
              style={{ background: grad, borderRadius: radius }}
            >
              Action
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div
              className="border p-2"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: radius,
                backdropFilter: `blur(${theme.glassBlur ?? 16}px)`,
              }}
            >
              <p className="text-[9px] opacity-70">Students</p>
              <p className="text-sm font-extrabold flex items-center gap-1">
                2,450 <TrendingUp className="h-3 w-3" style={{ color: colors.accent }} />
              </p>
            </div>
            <div
              className="border p-2"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: radius,
                backdropFilter: `blur(${theme.glassBlur ?? 16}px)`,
              }}
            >
              <p className="text-[9px] opacity-70">Attendance</p>
              <p className="text-sm font-extrabold" style={{ color: colors.primary }}>
                94.6%
              </p>
            </div>
          </div>

          {/* Mini Bar Chart Preview */}
          <div
            className="border p-2 flex items-end gap-1.5 h-12"
            style={{ backgroundColor: colors.card, borderColor: colors.border, borderRadius: radius }}
          >
            {[45, 72, 58, 88, 66, 95].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t"
                style={{
                  height: `${h}%`,
                  background: i % 2 === 0 ? grad : colors.accent,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ThemePreview({ theme }) {
  const [previewMode, setPreviewMode] = useState('dual');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
          Live Theme Preview
        </p>
        <div className="inline-flex rounded-lg border border-[var(--theme-border)] p-0.5 text-[11px]">
          {[
            { key: 'dual', label: 'Dual Mode' },
            { key: 'dark', label: 'Dark', icon: Moon },
            { key: 'light', label: 'Light', icon: Sun },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setPreviewMode(opt.key)}
              className={`rounded-md px-2 py-1 font-medium cursor-pointer transition-colors ${
                previewMode === opt.key
                  ? 'gradient-pill text-white'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {previewMode === 'dual' ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <MiniDashboardCanvas theme={theme} forceMode="dark" />
          <MiniDashboardCanvas theme={theme} forceMode="light" />
        </div>
      ) : (
        <MiniDashboardCanvas theme={theme} forceMode={previewMode} />
      )}
    </div>
  );
}
