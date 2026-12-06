/**
 * Farbthemes als Sätze von CSS-Variablen. Der Typ erzwingt, dass jedes Theme alle Farben festlegt.
 * Die Werte von `blue` stehen zusätzlich als Standard in styles.css (:root) – ein Test prüft die Übereinstimmung.
 */
export type ThemeId = 'blue' | 'terminal' | 'imperial' | 'light';
export const THEME_IDS: readonly ThemeId[] = ['blue', 'terminal', 'imperial', 'light'];
export const DEFAULT_THEME: ThemeId = 'blue';

export const THEME_VARIABLES = [
  'bg',
  'bg-top',
  'bg-panel',
  'bg-row',
  'line',
  'text',
  'dim',
  'accent',
  'accent-strong',
  'good',
  'bad',
  'warn',
  'control-bg',
  'control-border',
  'primary-bg',
  'primary-text',
  'active-bg',
  'highlight-row',
  'meter-bg',
  'meter-from',
  'glow',
  'glow-soft',
  'panel-ring',
  'shadow',
  'backdrop',
  // Fraktionsfarben: je Rasse ein fester Farbton, in jedem Theme lesbar abgestimmt
  'race-terran',
  'race-drakonid',
  'race-elonid',
  'race-collective',
  'race-korund',
  'race-lumen',
  'cushion-light',
  'cushion-shadow',
] as const;

export type ThemeVariable = (typeof THEME_VARIABLES)[number];

export interface Theme {
  /** Für Formularelemente und Scrollbalken des Browsers */
  scheme: 'dark' | 'light';
  vars: Record<ThemeVariable, string>;
}

export const THEMES: Record<ThemeId, Theme> = {
  blue: {
    scheme: 'dark',
    vars: {
      bg: '#070b14',
      'bg-top': '#0f1b33',
      'bg-panel': '#0d1424',
      'bg-row': '#101a2e',
      line: '#1d2b45',
      text: '#c9d6e8',
      dim: '#7186a5',
      accent: '#5fd4ff',
      'accent-strong': '#9be7ff',
      good: '#6fe3a1',
      bad: '#ff7a7a',
      warn: '#ffc46b',
      'control-bg': '#12203a',
      'control-border': '#2a4266',
      'primary-bg': '#134a6b',
      'primary-text': '#e6f8ff',
      'active-bg': '#16304f',
      'highlight-row': '#10253f',
      'meter-bg': '#0a1120',
      'meter-from': '#2a8fc0',
      glow: 'rgba(95, 212, 255, 0.5)',
      'glow-soft': 'rgba(95, 212, 255, 0.25)',
      'panel-ring': 'rgba(95, 212, 255, 0.03)',
      shadow: 'rgba(0, 0, 0, 0.35)',
      backdrop: 'rgba(0, 0, 0, 0.6)',
      'race-terran': '#7fb2ff',
      'race-drakonid': '#ff8f5a',
      'race-elonid': '#c79bff',
      'race-collective': '#e6c84f',
      'race-korund': '#e86a8a',
      'race-lumen': '#59d8c8',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
    },
  },
  terminal: {
    scheme: 'dark',
    vars: {
      bg: '#020602',
      'bg-top': '#08160b',
      'bg-panel': '#061009',
      'bg-row': '#0a1a0e',
      line: '#14391c',
      text: '#a6f5b0',
      dim: '#5a9c66',
      accent: '#39ff6a',
      'accent-strong': '#b8ffc6',
      good: '#7dff9a',
      bad: '#ff6b5e',
      warn: '#e8ff6b',
      'control-bg': '#0a1f0f',
      'control-border': '#22602e',
      'primary-bg': '#0f4a1f',
      'primary-text': '#eaffee',
      'active-bg': '#123a1b',
      'highlight-row': '#0d2a14',
      'meter-bg': '#031005',
      'meter-from': '#1f8a3a',
      glow: 'rgba(57, 255, 106, 0.5)',
      'glow-soft': 'rgba(57, 255, 106, 0.25)',
      'panel-ring': 'rgba(57, 255, 106, 0.04)',
      shadow: 'rgba(0, 0, 0, 0.5)',
      backdrop: 'rgba(0, 0, 0, 0.65)',
      'race-terran': '#7fb2ff',
      'race-drakonid': '#ff8f5a',
      'race-elonid': '#d0a3ff',
      'race-collective': '#e6c84f',
      'race-korund': '#ee7393',
      'race-lumen': '#5fdccc',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
    },
  },
  imperial: {
    scheme: 'dark',
    vars: {
      bg: '#0e0507',
      'bg-top': '#2a0b10',
      'bg-panel': '#1a0a0d',
      'bg-row': '#241014',
      line: '#3d1a1f',
      text: '#ecd9c6',
      dim: '#a8897d',
      accent: '#e0b04c',
      'accent-strong': '#ffd98a',
      good: '#a3d97c',
      bad: '#ff7366',
      warn: '#ffb347',
      'control-bg': '#2b1015',
      'control-border': '#6b2a2f',
      'primary-bg': '#7a1f25',
      'primary-text': '#fff3dc',
      'active-bg': '#3d151a',
      'highlight-row': '#33121a',
      'meter-bg': '#12070a',
      'meter-from': '#9a2b2b',
      glow: 'rgba(224, 176, 76, 0.5)',
      'glow-soft': 'rgba(224, 176, 76, 0.25)',
      'panel-ring': 'rgba(224, 176, 76, 0.04)',
      shadow: 'rgba(0, 0, 0, 0.45)',
      backdrop: 'rgba(0, 0, 0, 0.6)',
      'race-terran': '#8fbcff',
      'race-drakonid': '#ff8a4c',
      'race-elonid': '#cfa3ff',
      'race-collective': '#f2dc7a',
      'race-korund': '#f2849f',
      'race-lumen': '#6fe3d4',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
    },
  },
  light: {
    scheme: 'light',
    vars: {
      bg: '#eef2f8',
      'bg-top': '#ffffff',
      'bg-panel': '#ffffff',
      'bg-row': '#f1f5fb',
      line: '#d3dbe8',
      text: '#1b2638',
      dim: '#55657e',
      accent: '#0b6fa8',
      'accent-strong': '#064a73',
      good: '#17803d',
      bad: '#c62828',
      warn: '#955800',
      'control-bg': '#f4f7fc',
      'control-border': '#b7c4d9',
      'primary-bg': '#0b6fa8',
      'primary-text': '#ffffff',
      'active-bg': '#dcebf7',
      'highlight-row': '#e4f0fa',
      'meter-bg': '#e3e9f2',
      'meter-from': '#4aa3d8',
      glow: 'rgba(11, 111, 168, 0.25)',
      'glow-soft': 'rgba(11, 111, 168, 0.2)',
      'panel-ring': 'rgba(11, 111, 168, 0.05)',
      shadow: 'rgba(20, 40, 80, 0.08)',
      backdrop: 'rgba(20, 40, 80, 0.35)',
      'race-terran': '#1f5fbf',
      'race-drakonid': '#c2410c',
      'race-elonid': '#7b3fc4',
      'race-collective': '#a16207',
      'race-korund': '#be185d',
      'race-lumen': '#0f766e',
      'cushion-light': 'rgba(255, 255, 255, 0.4)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.4)',
    },
  },
};

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/** Minimale Element-Schnittstelle (document.documentElement oder Test-Attrappe). */
export interface ThemeTarget {
  style: { setProperty(name: string, value: string): void };
  setAttribute(name: string, value: string): void;
}

/** Setzt alle Farbvariablen des Themes und `data-theme` am Element. */
export function applyTheme(target: ThemeTarget, id: ThemeId): void {
  const theme = THEMES[id];
  for (const name of THEME_VARIABLES) target.style.setProperty(`--${name}`, theme.vars[name]);
  target.style.setProperty('color-scheme', theme.scheme);
  target.setAttribute('data-theme', id);
}
