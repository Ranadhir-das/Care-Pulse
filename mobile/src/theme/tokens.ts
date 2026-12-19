export interface ThemePalette {
  mode: 'light' | 'dark';
  canvas: string;
  surface: string;
  surfaceRaised: string;
  surfaceSoft: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkSecondary: string;
  muted: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primarySoft: string;
  primaryBorder: string;
  accent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  heroGradient: [string, string, string];
  softCardGradient: [string, string];
  tabBarBg: string;
  statusBarStyle: 'light' | 'dark';
}

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  canvas: '#f4f8ff',
  surface: '#ffffff',
  surfaceRaised: '#f8fbff',
  surfaceSoft: '#eff6ff',
  border: '#dbeafe',
  borderStrong: '#bfdbfe',
  ink: '#0f172a',
  inkSecondary: '#334155',
  muted: '#64748b',
  primary: '#2563eb',
  primaryDark: '#1d4ed8',
  primaryLight: '#3b82f6',
  primarySoft: '#eff6ff',
  primaryBorder: '#bfdbfe',
  accent: '#0284c7',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  heroGradient: ['#1d4ed8', '#2563eb', '#0284c7'],
  softCardGradient: ['#ffffff', '#eff6ff'],
  tabBarBg: '#ffffff',
  statusBarStyle: 'dark',
};

export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  canvas: '#0b1220',
  surface: '#111c30',
  surfaceRaised: '#16243d',
  surfaceSoft: '#172554',
  border: '#1e3254',
  borderStrong: '#2c4673',
  ink: '#f1f5f9',
  inkSecondary: '#cbd5e1',
  muted: '#94a3b8',
  primary: '#3b82f6',
  primaryDark: '#2563eb',
  primaryLight: '#60a5fa',
  primarySoft: '#172554',
  primaryBorder: '#1e40af',
  accent: '#38bdf8',
  success: '#10b981',
  successSoft: '#064e3b',
  warning: '#f59e0b',
  warningSoft: '#451a03',
  danger: '#f87171',
  dangerSoft: '#450a0a',
  heroGradient: ['#0f2557', '#1d4ed8', '#0369a1'],
  softCardGradient: ['#111c30', '#162744'],
  tabBarBg: '#0f172a',
  statusBarStyle: 'light',
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
};
