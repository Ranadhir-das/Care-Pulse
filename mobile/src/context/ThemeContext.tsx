import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DARK_THEME, LIGHT_THEME, type ThemePalette } from '@/src/theme/tokens';
import { getSavedThemeMode, saveThemeMode } from '@/src/lib/storage';

interface ThemeContextValue {
  mode: 'light' | 'dark';
  theme: ThemePalette;
  isDark: boolean;
  toggleTheme: () => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function CareThemeProvider({ children }: { children: React.ReactNode }) {
  // Default to CarePulse signature light-blue & white theme
  const [mode, setMode] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    getSavedThemeMode().then((saved) => {
      if (saved) setMode(saved);
    });
  }, []);

  const setThemeMode = (next: 'light' | 'dark') => {
    setMode(next);
    saveThemeMode(next);
  };

  const toggleTheme = () => {
    setThemeMode(mode === 'light' ? 'dark' : 'light');
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      theme: mode === 'dark' ? DARK_THEME : LIGHT_THEME,
      isDark: mode === 'dark',
      toggleTheme,
      setThemeMode,
    }),
    [mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useCareTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useCareTheme must be used inside CareThemeProvider');
  }
  return ctx;
}
