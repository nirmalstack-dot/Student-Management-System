import { DEFAULT_THEME_CONFIG, getPresetById } from '@edunexus/constants';

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return { r: 99, g: 91, b: 255 };
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return { r: 99, g: 91, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexToRgba(hex, alpha = 1) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getRelativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const transform = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

export function getContrastRatio(hexA, hexB) {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return Number(((brightest + 0.05) / (darkest + 0.05)).toFixed(2));
}

export function resolveColorMode(mode = 'dark') {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return mode === 'light' ? 'light' : 'dark';
}

export function buildThemeFromPreset(presetId, mode = 'dark') {
  const preset = getPresetById(presetId);
  const resolvedMode = resolveColorMode(mode);
  const palette = resolvedMode === 'light' ? preset.light : preset.dark;
  return {
    presetId: preset.id,
    mode,
    colors: { ...palette },
    gradient: {
      enabled: preset.gradient?.enabled ?? true,
      angle: preset.gradient?.angle ?? 135,
      startColor: palette.primary,
      endColor: palette.secondary,
    },
    glassBlur: preset.glassBlur ?? 16,
    borderRadius: preset.borderRadius ?? 16,
  };
}

export function applyThemeVariablesToDocument(themeConfig) {
  if (typeof document === 'undefined') return;
  const config = themeConfig || DEFAULT_THEME_CONFIG;
  const colors = { ...DEFAULT_THEME_CONFIG.colors, ...(config.colors || {}) };
  const resolvedMode = resolveColorMode(config.mode);
  const isDark = resolvedMode === 'dark';

  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const gradStart = config.gradient?.startColor || colors.primary;
  const gradEnd = config.gradient?.endColor || colors.secondary;
  const gradAngle = config.gradient?.angle ?? 135;
  const gradEnabled = config.gradient?.enabled !== false;

  const gradientCss = gradEnabled
    ? `linear-gradient(${gradAngle}deg, ${gradStart} 0%, ${gradEnd} 100%)`
    : colors.primary;

  const cardSurface = isDark
    ? hexToRgba(colors.card, 0.74)
    : hexToRgba(colors.card, 0.85);
  const cardElevatedSurface = isDark
    ? hexToRgba(colors.card, 0.92)
    : hexToRgba(colors.card, 0.96);
  const sidebarSurface = isDark
    ? hexToRgba(colors.sidebar, 0.88)
    : hexToRgba(colors.sidebar, 0.9);
  const borderSubtle = isDark
    ? hexToRgba(colors.border, 0.52)
    : hexToRgba(colors.border, 0.78);

  const vars = {
    '--theme-primary': colors.primary,
    '--theme-secondary': colors.secondary,
    '--theme-accent': colors.accent,
    '--theme-background': colors.background,
    '--theme-sidebar': colors.sidebar,
    '--theme-sidebar-surface': sidebarSurface,
    '--theme-card': cardSurface,
    '--theme-card-solid': colors.card,
    '--theme-card-elevated': cardElevatedSurface,
    '--theme-text': colors.text,
    '--theme-text-muted': colors.textMuted || (isDark ? '#94A3B8' : '#64748B'),
    '--theme-border': borderSubtle,
    '--theme-border-solid': colors.border,
    '--theme-glass-blur': `${config.glassBlur ?? 16}px`,
    '--theme-radius': `${config.borderRadius ?? 16}px`,
    '--theme-gradient': gradientCss,
    '--theme-primary-soft': hexToRgba(colors.primary, 0.14),
    '--theme-secondary-soft': hexToRgba(colors.secondary, 0.14),
    '--theme-accent-soft': hexToRgba(colors.accent, 0.14),
    '--theme-primary-glow': hexToRgba(colors.primary, 0.24),
    '--theme-secondary-glow': hexToRgba(colors.secondary, 0.2),
    '--theme-accent-glow': hexToRgba(colors.accent, 0.12),
    '--theme-primary-shadow': `0 8px 24px -4px ${hexToRgba(colors.primary, 0.5)}`,
    '--theme-shadow-glass': isDark
      ? '0 18px 40px -12px rgba(3, 6, 18, 0.65)'
      : '0 12px 32px -8px rgba(15, 23, 42, 0.08)',
  };

  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
}
