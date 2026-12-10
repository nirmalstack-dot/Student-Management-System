import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Laptop,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/FormControls';
import { Switch } from '@/components/ui/Switch';
import { ColorPicker } from './ColorPicker';
import { ThemePresetCard } from './ThemePresetCard';
import { ThemePreview } from './ThemePreview';

export function ThemeCustomizer({ compact = false }) {
  const toast = useToast();
  const {
    draftTheme,
    hasUnsavedChanges,
    presets,
    customPresets,
    permissions,
    serverBundles,
    savingTheme,
    selectPreset,
    setDraftMode,
    updateDraftTheme,
    resetDraft,
    applyDraftTheme,
    resetPersistedTheme,
    saveCustomPreset,
    deleteCustomPreset,
  } = useTheme();

  const [targetScope, setTargetScope] = useState('user');
  const [allowUserCustomization, setAllowUserCustomization] = useState(
    permissions.allowUserCustomization ?? true
  );
  const [customPresetName, setCustomPresetName] = useState('');

  useEffect(() => {
    setAllowUserCustomization(
      serverBundles?.collegeTheme?.allowUserCustomization ??
        serverBundles?.globalTheme?.allowUserCustomization ??
        permissions.allowUserCustomization ??
        true
    );
  }, [serverBundles, permissions.allowUserCustomization]);

  // Warn user on tab close if unsaved preview changes exist
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const scopeLocked =
    (targetScope === 'user' && !permissions.canEditPersonal) ||
    (targetScope === 'college' && !permissions.canEditCollege) ||
    (targetScope === 'global' && !permissions.canEditGlobal);

  const updateColor = (key, hex) => {
    updateDraftTheme((prev) => ({
      ...prev,
      presetId: 'custom',
      colors: { ...prev.colors, [key]: hex },
      ...(key === 'primary'
        ? { gradient: { ...prev.gradient, startColor: hex } }
        : key === 'secondary'
          ? { gradient: { ...prev.gradient, endColor: hex } }
          : {}),
    }));
  };

  const handleApply = async () => {
    try {
      await applyDraftTheme({
        scope: targetScope,
        ...(targetScope !== 'user' ? { allowUserCustomization } : {}),
      });
      toast.success(
        'Theme Applied',
        `Saved ${targetScope === 'global' ? 'global default' : targetScope === 'college' ? 'college-wide' : 'personal'} theme preferences`
      );
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  const handleResetDefault = async () => {
    try {
      await resetPersistedTheme(targetScope);
      toast.info('Theme Reset', 'Restored inherited default theme');
    } catch (err) {
      toast.error('Reset Failed', getErrorMessage(err));
    }
  };

  const handleSaveCustom = async (e) => {
    e.preventDefault();
    if (!customPresetName.trim()) return;
    try {
      await saveCustomPreset(customPresetName.trim());
      setCustomPresetName('');
      toast.success('Custom Preset Saved', 'Added to your saved themes');
    } catch (err) {
      toast.error('Save Preset Failed', getErrorMessage(err));
    }
  };

  const applyCustomPresetToDraft = (preset) => {
    updateDraftTheme({
      presetId: preset._id || 'custom',
      mode: preset.mode || 'dark',
      colors: { ...preset.colors },
      gradient: { ...(preset.gradient || {}) },
      glassBlur: preset.glassBlur ?? 16,
      borderRadius: preset.borderRadius ?? 16,
    });
  };

  return (
    <div className="space-y-6">
      {/* Unsaved Changes Banner */}
      {hasUnsavedChanges && (
        <div className="sticky top-20 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 backdrop-blur-xl shadow-lg">
          <div className="flex items-center gap-2.5 text-xs">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="font-medium text-[var(--theme-text)]">
              Live preview active — you have unsaved theme changes.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="xs" variant="outline" onClick={resetDraft}>
              Discard
            </Button>
            <Button size="xs" loading={savingTheme} disabled={scopeLocked} onClick={handleApply}>
              <Check className="h-3.5 w-3.5" /> Apply Theme
            </Button>
          </div>
        </div>
      )}

      {/* Scope & Policy Bar */}
      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[var(--theme-secondary)]" />
              Theme Customization Studio
            </CardTitle>
            <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
              Customize presets, mode, colors, gradients, glass blur, and border radius with instant live preview.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'user', label: 'My Appearance', allowed: permissions.canEditPersonal },
              ...(permissions.canEditCollege
                ? [{ key: 'college', label: 'College Theme', allowed: true }]
                : []),
              ...(permissions.canEditGlobal
                ? [{ key: 'global', label: 'Global Default', allowed: true }]
                : []),
            ].map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => setTargetScope(sc.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  targetScope === sc.key
                    ? 'gradient-pill text-white'
                    : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {scopeLocked && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Appearance customization is currently restricted by your role permissions or institutional branding policy.
              </span>
            </div>
          )}

          {targetScope !== 'user' && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--theme-border)] p-3.5">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-text)]">
                  Allow Users to Customize Personal Appearance
                </p>
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  When disabled, HODs, Staff, and Students inherit your institutional branding lock.
                </p>
              </div>
              <Switch
                checked={allowUserCustomization}
                onCheckedChange={setAllowUserCustomization}
              />
            </div>
          )}

          {/* Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Label className="mb-0.5">Color Mode</Label>
              <p className="text-xs text-[var(--theme-text-muted)]">Switch between Dark, Light, or System preference</p>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--theme-border)] p-1 gap-1">
              {[
                { key: 'dark', label: 'Dark', icon: Moon },
                { key: 'light', label: 'Light', icon: Sun },
                { key: 'system', label: 'System', icon: Laptop },
              ].map((m) => {
                const Icon = m.icon;
                const active = draftTheme.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    disabled={scopeLocked}
                    onClick={() => setDraftMode(m.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                      active
                        ? 'gradient-pill text-white'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Preview Panel */}
      <Card>
        <CardContent>
          <ThemePreview theme={draftTheme} />
        </CardContent>
      </Card>

      {/* 8 Curated Presets */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--theme-secondary)]" />
            Curated Theme Presets ({presets.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className={`grid gap-3.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'}`}>
            {presets.map((preset) => (
              <ThemePresetCard
                key={preset.id}
                preset={preset}
                mode={draftTheme.mode}
                selected={draftTheme.presetId === preset.id}
                disabled={scopeLocked}
                onSelect={(p) => selectPreset(p.id)}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Custom Saved Presets */}
      {customPresets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>My Saved Custom Themes ({customPresets.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {customPresets.map((cp) => (
                <ThemePresetCard
                  key={cp._id}
                  preset={cp}
                  mode={cp.mode}
                  selected={draftTheme.presetId === cp._id}
                  disabled={scopeLocked}
                  onSelect={applyCustomPresetToDraft}
                  onDelete={(id) => deleteCustomPreset(id)}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Color Pickers, Gradient & Glass Controls */}
      <div className={`grid gap-6 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        <Card className={compact ? '' : 'lg:col-span-8'}>
          <CardHeader>
            <CardTitle>Color Tokens & Accessible Contrast</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            <ColorPicker
              label="Primary Brand"
              value={draftTheme.colors.primary}
              onChange={(hex) => updateColor('primary', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Secondary Gradient"
              value={draftTheme.colors.secondary}
              onChange={(hex) => updateColor('secondary', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Accent Highlight"
              value={draftTheme.colors.accent}
              onChange={(hex) => updateColor('accent', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Canvas Background"
              value={draftTheme.colors.background}
              onChange={(hex) => updateColor('background', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Sidebar Surface"
              value={draftTheme.colors.sidebar}
              onChange={(hex) => updateColor('sidebar', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Card Background"
              value={draftTheme.colors.card}
              onChange={(hex) => updateColor('card', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Primary Text"
              value={draftTheme.colors.text}
              contrastAgainst={draftTheme.colors.card}
              onChange={(hex) => updateColor('text', hex)}
              disabled={scopeLocked}
            />
            <ColorPicker
              label="Border Tint"
              value={draftTheme.colors.border}
              onChange={(hex) => updateColor('border', hex)}
              disabled={scopeLocked}
            />
          </CardContent>
        </Card>

        <Card className={compact ? '' : 'lg:col-span-4'}>
          <CardHeader>
            <CardTitle>Gradient & Glass Geometry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Enable Gradient Accents</span>
              <Switch
                disabled={scopeLocked}
                checked={draftTheme.gradient?.enabled !== false}
                onCheckedChange={(checked) =>
                  updateDraftTheme((p) => ({
                    ...p,
                    gradient: { ...(p.gradient || {}), enabled: checked },
                  }))
                }
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span>Gradient Angle</span>
                <span className="font-mono font-semibold">{draftTheme.gradient?.angle ?? 135}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                disabled={scopeLocked}
                value={draftTheme.gradient?.angle ?? 135}
                onChange={(e) =>
                  updateDraftTheme((p) => ({
                    ...p,
                    gradient: { ...(p.gradient || {}), angle: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[var(--theme-primary)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span>Glassmorphism Blur</span>
                <span className="font-mono font-semibold">{draftTheme.glassBlur ?? 16}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                disabled={scopeLocked}
                value={draftTheme.glassBlur ?? 16}
                onChange={(e) =>
                  updateDraftTheme((p) => ({ ...p, glassBlur: Number(e.target.value) }))
                }
                className="w-full accent-[var(--theme-primary)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span>Border Radius</span>
                <span className="font-mono font-semibold">{draftTheme.borderRadius ?? 16}px</span>
              </div>
              <input
                type="range"
                min={6}
                max={26}
                disabled={scopeLocked}
                value={draftTheme.borderRadius ?? 16}
                onChange={(e) =>
                  updateDraftTheme((p) => ({ ...p, borderRadius: Number(e.target.value) }))
                }
                className="w-full accent-[var(--theme-primary)]"
              />
            </div>

            {/* Save Custom Theme */}
            <form onSubmit={handleSaveCustom} className="pt-3 border-t border-[var(--theme-border)] space-y-2">
              <Label>Save as Custom Preset</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Campus Neon"
                  disabled={scopeLocked}
                  value={customPresetName}
                  onChange={(e) => setCustomPresetName(e.target.value)}
                />
                <Button type="submit" size="sm" variant="outline" disabled={scopeLocked || !customPresetName.trim()}>
                  <BookmarkPlus className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl glass-card p-4">
        <Button
          variant="outline"
          size="sm"
          disabled={scopeLocked || savingTheme}
          onClick={handleResetDefault}
        >
          <RotateCcw className="h-4 w-4" /> Reset to Default
        </Button>

        <div className="flex items-center gap-2.5">
          {hasUnsavedChanges && (
            <Button variant="ghost" size="sm" onClick={resetDraft}>
              Revert Preview
            </Button>
          )}
          <Button size="sm" loading={savingTheme} disabled={scopeLocked} onClick={handleApply}>
            <Check className="h-4 w-4" /> Apply & Sync Theme
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ThemeCustomizerDrawer() {
  const { customizerDrawerOpen, setCustomizerDrawerOpen } = useTheme();

  return (
    <AnimatePresence>
      {customizerDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCustomizerDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 h-full w-full max-w-2xl overflow-y-auto border-l border-[var(--theme-border)] bg-[var(--theme-background)] p-5 sm:p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-[var(--theme-border)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl gradient-pill text-white">
                  <Palette className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[var(--theme-text)]">Live Theme Studio</h2>
                  <p className="text-[11px] text-[var(--theme-text-muted)]">
                    Preview changes across the dashboard before applying
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomizerDrawerOpen(false)}
                className="rounded-xl p-2 text-[var(--theme-text-muted)] hover:bg-white/10 hover:text-[var(--theme-text)] cursor-pointer"
                aria-label="Close theme customizer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ThemeCustomizer compact />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
