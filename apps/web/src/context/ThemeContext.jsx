import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { DEFAULT_THEME_CONFIG, THEME_PRESETS } from '@edunexus/constants';
import { apiClient } from '@/lib/apiClient';
import {
  applyThemeVariablesToDocument,
  buildThemeFromPreset,
  resolveColorMode,
} from '@/lib/themeUtils';

const STORAGE_KEY = 'edunexus-theme-config';

function readCachedTheme() {
  try {
    if (typeof window === 'undefined' || typeof window.localStorage?.getItem !== 'function') {
      return DEFAULT_THEME_CONFIG;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_THEME_CONFIG,
      ...parsed,
      colors: { ...DEFAULT_THEME_CONFIG.colors, ...(parsed.colors || {}) },
      gradient: { ...DEFAULT_THEME_CONFIG.gradient, ...(parsed.gradient || {}) },
    };
  } catch {
    return DEFAULT_THEME_CONFIG;
  }
}

function writeCachedTheme(config) {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore storage quota errors
  }
}

export const ThemeContext = createContext({
  theme: 'dark',
  mode: 'dark',
  appliedTheme: DEFAULT_THEME_CONFIG,
  draftTheme: DEFAULT_THEME_CONFIG,
  hasUnsavedChanges: false,
  customPresets: [],
  presets: THEME_PRESETS,
  permissions: {
    canEditGlobal: false,
    canEditCollege: false,
    canEditPersonal: true,
    allowUserCustomization: true,
  },
  customizerDrawerOpen: false,
  setCustomizerDrawerOpen: () => {},
  loadingTheme: false,
  savingTheme: false,
  toggleTheme: () => {},
  setTheme: () => {},
  updateDraftTheme: () => {},
  selectPreset: () => {},
  setDraftMode: () => {},
  resetDraft: () => {},
  applyDraftTheme: async () => {},
  resetPersistedTheme: async () => {},
  saveCustomPreset: async () => {},
  deleteCustomPreset: async () => {},
  refreshThemeFromServer: async () => {},
});

export function ThemeProvider({ children }) {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const [appliedTheme, setAppliedTheme] = useState(() => readCachedTheme());
  const [draftTheme, setDraftTheme] = useState(() => readCachedTheme());
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [customPresets, setCustomPresets] = useState([]);
  const [permissions, setPermissions] = useState({
    canEditGlobal: false,
    canEditCollege: false,
    canEditPersonal: true,
    allowUserCustomization: true,
  });
  const [serverBundles, setServerBundles] = useState({
    userTheme: null,
    collegeTheme: null,
    globalTheme: null,
  });
  const [customizerDrawerOpen, setCustomizerDrawerOpen] = useState(false);
  const [loadingTheme, setLoadingTheme] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);

  const activeTheme = isPreviewing ? draftTheme : appliedTheme;
  const resolvedMode = resolveColorMode(activeTheme.mode);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftTheme) !== JSON.stringify(appliedTheme),
    [draftTheme, appliedTheme]
  );

  // Apply CSS variables whenever active theme changes
  useEffect(() => {
    applyThemeVariablesToDocument(activeTheme);
  }, [activeTheme]);

  // Listen to OS color-scheme changes when mode is 'system'
  useEffect(() => {
    if (activeTheme.mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemeVariablesToDocument(activeTheme);
    mql.addEventListener?.('change', handler);
    return () => mql.removeEventListener?.('change', handler);
  }, [activeTheme]);

  const hydrateFromServerPayload = useCallback((data) => {
    if (!data?.effectiveTheme) return;
    const eff = {
      ...DEFAULT_THEME_CONFIG,
      ...data.effectiveTheme,
      colors: { ...DEFAULT_THEME_CONFIG.colors, ...(data.effectiveTheme.colors || {}) },
      gradient: { ...DEFAULT_THEME_CONFIG.gradient, ...(data.effectiveTheme.gradient || {}) },
    };
    setAppliedTheme(eff);
    setDraftTheme(eff);
    setIsPreviewing(false);
    setCustomPresets(data.customPresets || []);
    if (data.permissions) setPermissions(data.permissions);
    setServerBundles({
      userTheme: data.userTheme || null,
      collegeTheme: data.collegeTheme || null,
      globalTheme: data.globalTheme || null,
    });
    writeCachedTheme(eff);
  }, []);

  const refreshThemeFromServer = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingTheme(true);
    try {
      const res = await apiClient.get('/themes/effective');
      hydrateFromServerPayload(res.data?.data);
    } catch {
      // Keep cached theme if offline/unauthenticated
    } finally {
      setLoadingTheme(false);
    }
  }, [isAuthenticated, hydrateFromServerPayload]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshThemeFromServer();
    }
  }, [isAuthenticated, refreshThemeFromServer]);

  const updateDraftTheme = useCallback((updater) => {
    setIsPreviewing(true);
    setDraftTheme((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  }, []);

  const selectPreset = useCallback((presetId, modeOverride = null) => {
    setIsPreviewing(true);
    setDraftTheme((prev) => {
      const targetMode = modeOverride || prev.mode || 'dark';
      return buildThemeFromPreset(presetId, targetMode);
    });
  }, []);

  const setDraftMode = useCallback((mode) => {
    setIsPreviewing(true);
    setDraftTheme((prev) => {
      const preset = THEME_PRESETS.find((p) => p.id === prev.presetId);
      const nextResolved = resolveColorMode(mode);
      if (preset) {
        const nextPalette = nextResolved === 'light' ? preset.light : preset.dark;
        return {
          ...prev,
          mode,
          colors: { ...nextPalette },
          gradient: {
            ...(prev.gradient || {}),
            startColor: nextPalette.primary,
            endColor: nextPalette.secondary,
          },
        };
      }
      return { ...prev, mode };
    });
  }, []);

  const resetDraft = useCallback(() => {
    setDraftTheme(appliedTheme);
    setIsPreviewing(false);
  }, [appliedTheme]);

  const applyDraftTheme = useCallback(
    async ({ scope = 'user', allowUserCustomization } = {}) => {
      setSavingTheme(true);
      try {
        const payload = {
          presetId: draftTheme.presetId,
          mode: draftTheme.mode,
          colors: draftTheme.colors,
          gradient: draftTheme.gradient,
          glassBlur: Number(draftTheme.glassBlur ?? 16),
          borderRadius: Number(draftTheme.borderRadius ?? 16),
          ...(typeof allowUserCustomization === 'boolean' ? { allowUserCustomization } : {}),
        };

        if (isAuthenticated) {
          const endpoint =
            scope === 'global'
              ? '/themes/global'
              : scope === 'college'
                ? '/themes/college'
                : '/themes/user';
          const res = await apiClient.put(endpoint, payload);
          hydrateFromServerPayload(res.data?.data);
          return res.data?.data;
        } else {
          setAppliedTheme(draftTheme);
          setIsPreviewing(false);
          writeCachedTheme(draftTheme);
        }
      } finally {
        setSavingTheme(false);
      }
    },
    [draftTheme, isAuthenticated, hydrateFromServerPayload]
  );

  const resetPersistedTheme = useCallback(
    async (scope = 'user') => {
      setSavingTheme(true);
      try {
        if (isAuthenticated) {
          const res = await apiClient.post('/themes/reset', { scope });
          hydrateFromServerPayload(res.data?.data);
          return res.data?.data;
        } else {
          setAppliedTheme(DEFAULT_THEME_CONFIG);
          setDraftTheme(DEFAULT_THEME_CONFIG);
          setIsPreviewing(false);
          writeCachedTheme(DEFAULT_THEME_CONFIG);
        }
      } finally {
        setSavingTheme(false);
      }
    },
    [isAuthenticated, hydrateFromServerPayload]
  );

  const saveCustomPreset = useCallback(
    async (name) => {
      setSavingTheme(true);
      try {
        const res = await apiClient.post('/themes/custom-presets', {
          name,
          mode: draftTheme.mode,
          colors: draftTheme.colors,
          gradient: draftTheme.gradient,
          glassBlur: Number(draftTheme.glassBlur ?? 16),
          borderRadius: Number(draftTheme.borderRadius ?? 16),
        });
        hydrateFromServerPayload(res.data?.data);
        return res.data?.data;
      } finally {
        setSavingTheme(false);
      }
    },
    [draftTheme, hydrateFromServerPayload]
  );

  const deleteCustomPreset = useCallback(
    async (presetId) => {
      setSavingTheme(true);
      try {
        const res = await apiClient.delete(`/themes/custom-presets/${presetId}`);
        hydrateFromServerPayload(res.data?.data);
      } finally {
        setSavingTheme(false);
      }
    },
    [hydrateFromServerPayload]
  );

  // Quick toggle between dark and light (persisted when permitted)
  const toggleTheme = useCallback(async () => {
    const nextMode = resolvedMode === 'dark' ? 'light' : 'dark';
    const preset = THEME_PRESETS.find((p) => p.id === appliedTheme.presetId);
    const nextColors = preset ? (nextMode === 'light' ? preset.light : preset.dark) : appliedTheme.colors;
    const nextConfig = {
      ...appliedTheme,
      mode: nextMode,
      colors: { ...nextColors },
      gradient: {
        ...(appliedTheme.gradient || {}),
        startColor: nextColors.primary,
        endColor: nextColors.secondary,
      },
    };
    setAppliedTheme(nextConfig);
    setDraftTheme(nextConfig);
    setIsPreviewing(false);
    writeCachedTheme(nextConfig);
    if (isAuthenticated && permissions.canEditPersonal) {
      apiClient.put('/themes/user', nextConfig).catch(() => {});
    }
  }, [resolvedMode, appliedTheme, isAuthenticated, permissions.canEditPersonal]);

  const setTheme = useCallback(
    (modeValue) => {
      if (modeValue === 'light' || modeValue === 'dark' || modeValue === 'system') {
        setDraftMode(modeValue);
      }
    },
    [setDraftMode]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme: resolvedMode,
        mode: activeTheme.mode,
        appliedTheme,
        draftTheme,
        activeTheme,
        hasUnsavedChanges,
        isPreviewing,
        customPresets,
        presets: THEME_PRESETS,
        permissions,
        serverBundles,
        customizerDrawerOpen,
        setCustomizerDrawerOpen,
        loadingTheme,
        savingTheme,
        toggleTheme,
        setTheme,
        updateDraftTheme,
        selectPreset,
        setDraftMode,
        resetDraft,
        applyDraftTheme,
        resetPersistedTheme,
        saveCustomPreset,
        deleteCustomPreset,
        refreshThemeFromServer,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
