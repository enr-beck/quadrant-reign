/**
 * Farbthemes als Sätze von CSS-Variablen. Der Typ erzwingt, dass jedes Theme alle Farben festlegt.
 * Die Werte von `blue` stehen zusätzlich als Standard in styles.css (:root) – ein Test prüft die Übereinstimmung.
 */
export type ThemeId = 'blue' | 'terminal' | 'imperial' | 'light' | 'sand' | 'arctic' | 'biosphere' | 'nebula' | 'amber' | 'contrast';
export const THEME_IDS: readonly ThemeId[] = ['blue', 'terminal', 'imperial', 'light', 'sand', 'arctic', 'biosphere', 'nebula', 'amber', 'contrast'];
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
  'race-nyxari',
  'race-collective',
  'race-korund',
  'race-lumen',
  'race-sylph',
  'race-chitari',
  'race-pyrarch',
  'race-umbrite',
  'cushion-light',
  'cushion-shadow',
  // Himmel, Schriftzug und Planet der Startszene (Phase 176)
  'sky-top',
  'sky-bottom',
  'sky-star',
  'sky-title',
  'planet-glow',
  'planet-shade',
  // Kategorien im Reiter Neuigkeiten: drei klar unterscheidbare Farbtöne je Theme
  'news-added',
  'news-changed',
  'news-fixed',
  // Wintereffekte (Phase 162): Schnee, Flocken, Mütze und Schlitten, vier Lämpchen der Lichterkette
  'snow',
  'snow-shade',
  'snow-flake',
  'hat',
  'hat-dark',
  'light-1',
  'light-2',
  'light-3',
  'light-4',
  // Abzeichen der Achievements (Phase 170)
  'medal-bronze',
  'medal-silver',
  'medal-gold',
  'medal-platinum',
] as const;

export type ThemeVariable = (typeof THEME_VARIABLES)[number];

export interface Theme {
  /** Für Formularelemente und Scrollbalken des Browsers */
  scheme: 'dark' | 'light';
  vars: Record<ThemeVariable, string>;
}

/** Wintereffekte auf dunklem Grund: für alle Themes dieser Helligkeit gleich */
const WINTER_ON_DARK = {
  snow: '#eef6ff',
  'snow-shade': '#9dbbe0',
  'snow-flake': '#eef6ff',
  hat: '#d8343f',
  'hat-dark': '#8f1c2b',
  'light-1': '#ff5d5d',
  'light-2': '#ffd166',
  'light-3': '#66e08f',
  'light-4': '#6cc4ff',
} as const;

/** Wintereffekte auf hellem Grund: Schnee leicht bläulich, damit er sich abhebt: für alle Themes dieser Helligkeit gleich */
const WINTER_ON_LIGHT = {
  snow: '#e4eefa',
  'snow-shade': '#8fb0d6',
  'snow-flake': '#8fb0d6',
  hat: '#d8343f',
  'hat-dark': '#8f1c2b',
  'light-1': '#d93636',
  'light-2': '#e09b12',
  'light-3': '#1f9d55',
  'light-4': '#2c7fd0',
} as const;

/** Abzeichen der Achievements (Phase 170): je Helligkeit für alle Themes gleich */
const MEDALS_ON_DARK = {
  'medal-bronze': '#d9905a',
  'medal-silver': '#b9c4d4',
  'medal-gold': '#ffcf4d',
  'medal-platinum': '#8be8e0',
} as const;

const MEDALS_ON_LIGHT = {
  'medal-bronze': '#a85a24',
  'medal-silver': '#6f7d90',
  'medal-gold': '#b58100',
  'medal-platinum': '#118a94',
} as const;

export const THEMES: Record<ThemeId, Theme> = {
  blue: {
    scheme: 'dark',
    vars: {
      bg: '#0d1a28',
      'bg-top': '#1b4363',
      'bg-panel': '#152a40',
      'bg-row': '#193550',
      line: '#315978',
      text: '#c9d6e8',
      dim: '#9cadc6',
      accent: '#5fd4ff',
      'accent-strong': '#9be7ff',
      good: '#6fe3a1',
      bad: '#ff7a7a',
      warn: '#ffc46b',
      'control-bg': '#1b3f5f',
      'control-border': '#417ca3',
      'primary-bg': '#5fd4ff',
      'primary-text': '#070b14',
      'active-bg': '#2b6184',
      'highlight-row': '#162d43',
      'meter-bg': '#0a1120',
      'meter-from': '#2a8fc0',
      glow: 'rgba(95, 212, 255, 0.5)',
      'glow-soft': 'rgba(95, 212, 255, 0.25)',
      'panel-ring': 'rgba(95, 212, 255, 0.03)',
      shadow: 'rgba(0, 0, 0, 0.35)',
      backdrop: 'rgba(0, 0, 0, 0.6)',
      'race-terran': '#7fb2ff',
      'race-drakonid': '#ff8f5a',
      'race-nyxari': '#c79bff',
      'race-collective': '#e6c84f',
      'race-korund': '#e86a8a',
      'race-lumen': '#59d8c8',
      'race-sylph': '#9be37a',
      'race-chitari': '#c9b27a',
      'race-pyrarch': '#ff5d4a',
      'race-umbrite': '#a3aed0',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
      'sky-top': '#112434',
      'sky-bottom': '#1f5878',
      'sky-star': '#c9d6e8',
      'sky-title': '#c9d6e8',
      'planet-glow': '#dcf5ff',
      'planet-shade': '#24485c',
      'news-added': '#6fe3a1',
      'news-changed': '#5fd4ff',
      'news-fixed': '#ffc46b',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
    },
  },
  terminal: {
    scheme: 'dark',
    vars: {
      bg: '#051506',
      'bg-top': '#164c22',
      'bg-panel': '#0c2513',
      'bg-row': '#113419',
      line: '#216f32',
      text: '#a6f5b0',
      dim: '#7fc88a',
      accent: '#39ff6a',
      'accent-strong': '#b8ffc6',
      good: '#7dff9a',
      bad: '#ff6b5e',
      warn: '#e8ff6b',
      'control-bg': '#123c1b',
      'control-border': '#2e9f47',
      'primary-bg': '#39ff6a',
      'primary-text': '#020602',
      'active-bg': '#1d6a2e',
      'highlight-row': '#103219',
      'meter-bg': '#031005',
      'meter-from': '#1f8a3a',
      glow: 'rgba(57, 255, 106, 0.5)',
      'glow-soft': 'rgba(57, 255, 106, 0.25)',
      'panel-ring': 'rgba(57, 255, 106, 0.04)',
      shadow: 'rgba(0, 0, 0, 0.5)',
      backdrop: 'rgba(0, 0, 0, 0.65)',
      'race-terran': '#7fb2ff',
      'race-drakonid': '#ff8f5a',
      'race-nyxari': '#d0a3ff',
      'race-collective': '#e6c84f',
      'race-korund': '#ee7393',
      'race-lumen': '#5fdccc',
      'race-sylph': '#9be37a',
      'race-chitari': '#c9b27a',
      'race-pyrarch': '#ff5d4a',
      'race-umbrite': '#a3aed0',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
      'sky-top': '#071e0a',
      'sky-bottom': '#19692b',
      'sky-star': '#a6f5b0',
      'sky-title': '#a6f5b0',
      'planet-glow': '#dbffdd',
      'planet-shade': '#14501f',
      'news-added': '#7dff9a',
      'news-changed': '#5fd8ff',
      'news-fixed': '#ffa94d',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
    },
  },
  imperial: {
    scheme: 'dark',
    vars: {
      bg: '#1f0a0c',
      'bg-top': '#5f1b1e',
      'bg-panel': '#311113',
      'bg-row': '#40181b',
      line: '#6a432f',
      text: '#ecd9c6',
      dim: '#cab0a1',
      accent: '#e0b04c',
      'accent-strong': '#ffd98a',
      good: '#a3d97c',
      bad: '#ff7366',
      warn: '#ffb347',
      'control-bg': '#4a191c',
      'control-border': '#9b613e',
      'primary-bg': '#e0b04c',
      'primary-text': '#0e0507',
      'active-bg': '#6f3e2a',
      'highlight-row': '#44221a',
      'meter-bg': '#12070a',
      'meter-from': '#9a2b2b',
      glow: 'rgba(224, 176, 76, 0.5)',
      'glow-soft': 'rgba(224, 176, 76, 0.25)',
      'panel-ring': 'rgba(224, 176, 76, 0.04)',
      shadow: 'rgba(0, 0, 0, 0.45)',
      backdrop: 'rgba(0, 0, 0, 0.6)',
      'race-terran': '#8fbcff',
      'race-drakonid': '#ff8a4c',
      'race-nyxari': '#cfa3ff',
      'race-collective': '#f2dc7a',
      'race-korund': '#f2849f',
      'race-lumen': '#6fe3d4',
      'race-sylph': '#9be37a',
      'race-chitari': '#c9b27a',
      'race-pyrarch': '#ff5d4a',
      'race-umbrite': '#a3aed0',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
      'sky-top': '#290d0f',
      'sky-bottom': '#782323',
      'sky-star': '#ecd9c6',
      'sky-title': '#ecd9c6',
      'planet-glow': '#f8ecd5',
      'planet-shade': '#4e3820',
      'news-added': '#a3d97c',
      'news-changed': '#7cc4ff',
      'news-fixed': '#ffa04d',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
    },
  },
  /** Labor Grau (0.90.0, vorher „Hell“): neutrales Grau ohne Farbstich mit Petrol als Akzent */
  light: {
    scheme: 'light',
    vars: {
      bg: '#e9ebea',
      'bg-top': '#cfdfe1',
      'bg-panel': '#ffffff',
      'bg-row': '#e8eceb',
      line: '#aebebe',
      text: '#1c1c1c',
      dim: '#42423f',
      accent: '#0f6b78',
      'accent-strong': '#0a4a53',
      good: '#157a3a',
      bad: '#c62828',
      warn: '#955800',
      'control-bg': '#f7f7f5',
      'control-border': '#8fa4a4',
      'primary-bg': '#0f6b78',
      'primary-text': '#ffffff',
      'active-bg': '#dcecee',
      'highlight-row': '#f6f9f9',
      'meter-bg': '#e4e4e0',
      'meter-from': '#3fa3b0',
      glow: 'rgba(15, 107, 120, 0.25)',
      'glow-soft': 'rgba(15, 107, 120, 0.2)',
      'panel-ring': 'rgba(15, 107, 120, 0.05)',
      shadow: 'rgba(30, 30, 28, 0.08)',
      backdrop: 'rgba(30, 30, 28, 0.35)',
      'race-terran': '#1f5fbf',
      'race-drakonid': '#c2410c',
      'race-nyxari': '#7b3fc4',
      'race-collective': '#a16207',
      'race-korund': '#be185d',
      'race-lumen': '#0f766e',
      'race-sylph': '#3f7d20',
      'race-chitari': '#7a5c1e',
      'race-pyrarch': '#b91c1c',
      'race-umbrite': '#475569',
      'cushion-light': 'rgba(255, 255, 255, 0.4)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.4)',
      'sky-top': '#9dbabe',
      'sky-bottom': '#dce3e3',
      'sky-star': '#ffffff',
      'sky-title': '#0f6b78',
      'planet-glow': '#c6d9dc',
      'planet-shade': '#074650',
      'news-added': '#157a3a',
      'news-changed': '#0f6b78',
      'news-fixed': '#955800',
      ...WINTER_ON_LIGHT,
      ...MEDALS_ON_LIGHT,
    },
  },
  /** Sand (0.63.2): helles, warmes Pergament mit Braun und Petrol */
  sand: {
    scheme: 'light',
    vars: {
      bg: '#ede1d1',
      'bg-top': '#eeddce',
      'bg-panel': '#fffcf5',
      'bg-row': '#f0e3d4',
      line: '#d0b294',
      text: '#2e2416',
      dim: '#554632',
      accent: '#9a4f12',
      'accent-strong': '#6a3307',
      good: '#2f6b1c',
      bad: '#b3261e',
      warn: '#8a5300',
      'control-bg': '#fbf6ec',
      'control-border': '#bb956f',
      'primary-bg': '#9a4f12',
      'primary-text': '#fffcf5',
      'active-bg': '#f0e0c4',
      'highlight-row': '#fbf5ec',
      'meter-bg': '#ebe1cf',
      'meter-from': '#c98a3f',
      glow: 'rgba(154, 79, 18, 0.25)',
      'glow-soft': 'rgba(154, 79, 18, 0.18)',
      'panel-ring': 'rgba(154, 79, 18, 0.06)',
      shadow: 'rgba(70, 50, 20, 0.1)',
      backdrop: 'rgba(60, 40, 15, 0.35)',
      'race-terran': '#1f5fbf',
      'race-drakonid': '#b93b0a',
      'race-nyxari': '#7b3fc4',
      'race-collective': '#8a5a00',
      'race-korund': '#be185d',
      'race-lumen': '#0f766e',
      'race-sylph': '#3f7d20',
      'race-chitari': '#6e521a',
      'race-pyrarch': '#b91c1c',
      'race-umbrite': '#475569',
      'cushion-light': 'rgba(255, 255, 255, 0.4)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.4)',
      'sky-top': '#d4b196',
      'sky-bottom': '#ecddcd',
      'sky-star': '#fffcf5',
      'sky-title': '#9a4f12',
      'planet-glow': '#e8d2c5',
      'planet-shade': '#673308',
      'news-added': '#2f6b1c',
      'news-changed': '#1d5a96',
      'news-fixed': '#9a4a12',
      ...WINTER_ON_LIGHT,
      ...MEDALS_ON_LIGHT,
    },
  },
  /** Arktis (0.63.2): kühles, helles Eisblau mit Violett als Akzent */
  arctic: {
    scheme: 'light',
    vars: {
      bg: '#e3ecf4',
      'bg-top': '#c8c9f1',
      'bg-panel': '#fbfdfe',
      'bg-row': '#e6ecf6',
      line: '#abb8dd',
      text: '#14232c',
      dim: '#384b57',
      accent: '#5b3cc4',
      'accent-strong': '#3b2390',
      good: '#0f7a45',
      bad: '#c0262d',
      warn: '#8f5200',
      'control-bg': '#f3f8fb',
      'control-border': '#8e9dcf',
      'primary-bg': '#5b3cc4',
      'primary-text': '#fbfdfe',
      'active-bg': '#e2dcf7',
      'highlight-row': '#f7f9fd',
      'meter-bg': '#dbe7ed',
      'meter-from': '#5fa8c8',
      glow: 'rgba(91, 60, 196, 0.22)',
      'glow-soft': 'rgba(91, 60, 196, 0.16)',
      'panel-ring': 'rgba(91, 60, 196, 0.05)',
      shadow: 'rgba(20, 50, 70, 0.08)',
      backdrop: 'rgba(15, 35, 50, 0.35)',
      'race-terran': '#1f5fbf',
      'race-drakonid': '#c2410c',
      'race-nyxari': '#7b3fc4',
      'race-collective': '#a16207',
      'race-korund': '#be185d',
      'race-lumen': '#0f766e',
      'race-sylph': '#3f7d20',
      'race-chitari': '#7a5c1e',
      'race-pyrarch': '#b91c1c',
      'race-umbrite': '#475569',
      'cushion-light': 'rgba(255, 255, 255, 0.4)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.4)',
      'sky-top': '#a2a3e3',
      'sky-bottom': '#d8e0f2',
      'sky-star': '#fbfdfe',
      'sky-title': '#5b3cc4',
      'planet-glow': '#d1d0f4',
      'planet-shade': '#3b2685',
      'news-added': '#0f7a45',
      'news-changed': '#5b3cc4',
      'news-fixed': '#8f5200',
      ...WINTER_ON_LIGHT,
      ...MEDALS_ON_LIGHT,
    },
  },
  /** Biosphäre Grün (0.90.0): helles Mintgrün mit Waldgrün als Akzent; „gut“ ist hier Blau, damit es sich vom Akzent abhebt */
  biosphere: {
    scheme: 'light',
    vars: {
      bg: '#dee9e2',
      'bg-top': '#d1e1d7',
      'bg-panel': '#fbfdfc',
      'bg-row': '#e2ece5',
      line: '#a8c3b2',
      text: '#14241a',
      dim: '#364b3d',
      accent: '#1f6f4a',
      'accent-strong': '#144d33',
      good: '#1a5fb4',
      bad: '#c0262d',
      warn: '#8f5200',
      'control-bg': '#f3f8f5',
      'control-border': '#82aa92',
      'primary-bg': '#1f6f4a',
      'primary-text': '#fbfdfc',
      'active-bg': '#d7ebdf',
      'highlight-row': '#f4f9f6',
      'meter-bg': '#dbe8df',
      'meter-from': '#4fae7c',
      glow: 'rgba(31, 111, 74, 0.22)',
      'glow-soft': 'rgba(31, 111, 74, 0.16)',
      'panel-ring': 'rgba(31, 111, 74, 0.05)',
      shadow: 'rgba(20, 50, 30, 0.08)',
      backdrop: 'rgba(15, 40, 25, 0.35)',
      'race-terran': '#1f5fbf',
      'race-drakonid': '#c2410c',
      'race-nyxari': '#7b3fc4',
      'race-collective': '#a16207',
      'race-korund': '#be185d',
      'race-lumen': '#0f766e',
      'race-sylph': '#3f7d20',
      'race-chitari': '#7a5c1e',
      'race-pyrarch': '#b91c1c',
      'race-umbrite': '#475569',
      'cushion-light': 'rgba(255, 255, 255, 0.4)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.4)',
      'sky-top': '#9ebeab',
      'sky-bottom': '#d8e5dc',
      'sky-star': '#fbfdfc',
      'sky-title': '#1f6f4a',
      'planet-glow': '#c8dacf',
      'planet-shade': '#11492f',
      'news-added': '#1a5fb4',
      'news-changed': '#1f6f4a',
      'news-fixed': '#8f5200',
      ...WINTER_ON_LIGHT,
      ...MEDALS_ON_LIGHT,
    },
  },
  /** Nebel (0.63.2): Violett und Magenta auf tiefem Indigo */
  nebula: {
    scheme: 'dark',
    vars: {
      bg: '#1a0f2b',
      'bg-top': '#522a7b',
      'bg-panel': '#2a1743',
      'bg-row': '#361f55',
      line: '#5f4180',
      text: '#ddd3f2',
      dim: '#bbaed7',
      accent: '#d58bff',
      'accent-strong': '#f0c8ff',
      good: '#7ee8b0',
      bad: '#ff7a9a',
      warn: '#ffc977',
      'control-bg': '#3d225f',
      'control-border': '#8257af',
      'primary-bg': '#d58bff',
      'primary-text': '#0b0716',
      'active-bg': '#613b86',
      'highlight-row': '#40265c',
      'meter-bg': '#0f0a1d',
      'meter-from': '#8e44c9',
      glow: 'rgba(213, 139, 255, 0.5)',
      'glow-soft': 'rgba(213, 139, 255, 0.25)',
      'panel-ring': 'rgba(213, 139, 255, 0.05)',
      shadow: 'rgba(0, 0, 0, 0.5)',
      backdrop: 'rgba(5, 2, 12, 0.65)',
      'race-terran': '#8fbcff',
      'race-drakonid': '#ff9a5c',
      'race-nyxari': '#e0b3ff',
      'race-collective': '#f2dc7a',
      'race-korund': '#ff8fb0',
      'race-lumen': '#6fe3d4',
      'race-sylph': '#a5e889',
      'race-chitari': '#d2bc86',
      'race-pyrarch': '#ff6f5e',
      'race-umbrite': '#b3bddc',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
      'sky-top': '#241338',
      'sky-bottom': '#532a79',
      'sky-star': '#ddd3f2',
      'sky-title': '#ddd3f2',
      'planet-glow': '#f5e3ff',
      'planet-shade': '#482f5e',
      'news-added': '#7ee8b0',
      'news-changed': '#d58bff',
      'news-fixed': '#ffc977',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
    },
  },
  /** Bernstein (0.63.2): warmer Monochrom-Monitor, Gegenstück zu Terminal Grün */
  amber: {
    scheme: 'dark',
    vars: {
      bg: '#1b1104',
      'bg-top': '#613f0c',
      'bg-panel': '#2d1d07',
      'bg-row': '#3d280c',
      line: '#704d16',
      text: '#ffd9a0',
      dim: '#d8b17a',
      accent: '#ffb000',
      'accent-strong': '#ffe0a3',
      good: '#c8e66a',
      bad: '#ff6f4f',
      warn: '#ffd75e',
      'control-bg': '#472e0d',
      'control-border': '#a67318',
      'primary-bg': '#ffb000',
      'primary-text': '#080502',
      'active-bg': '#734d11',
      'highlight-row': '#432c0a',
      'meter-bg': '#0c0803',
      'meter-from': '#b37400',
      glow: 'rgba(255, 176, 0, 0.5)',
      'glow-soft': 'rgba(255, 176, 0, 0.25)',
      'panel-ring': 'rgba(255, 176, 0, 0.04)',
      shadow: 'rgba(0, 0, 0, 0.5)',
      backdrop: 'rgba(0, 0, 0, 0.65)',
      'race-terran': '#8fbcff',
      'race-drakonid': '#ff8f5a',
      'race-nyxari': '#d6adff',
      'race-collective': '#f2dc7a',
      'race-korund': '#f2849f',
      'race-lumen': '#6fe3d4',
      'race-sylph': '#9be37a',
      'race-chitari': '#d2bc86',
      'race-pyrarch': '#ff6b52',
      'race-umbrite': '#b3bddc',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.55)',
      'sky-top': '#271905',
      'sky-bottom': '#6d4608',
      'sky-star': '#ffd9a0',
      'sky-title': '#ffd9a0',
      'planet-glow': '#ffecd0',
      'planet-shade': '#52380b',
      'news-added': '#c8e66a',
      'news-changed': '#7cc8ff',
      'news-fixed': '#ff9a4f',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
    },
  },
  /** Hoher Kontrast (0.63.2): Schwarz, Weiß und Gelb für gute Lesbarkeit */
  contrast: {
    scheme: 'dark',
    vars: {
      bg: '#000000',
      'bg-top': '#000000',
      'bg-panel': '#000000',
      'bg-row': '#141414',
      line: '#aba67c',
      text: '#ffffff',
      dim: '#d0d0d0',
      accent: '#ffe600',
      'accent-strong': '#fff59a',
      good: '#5dff7a',
      bad: '#ff8a8a',
      warn: '#ffc400',
      'control-bg': '#000000',
      'control-border': '#fef6b7',
      'primary-bg': '#ffe600',
      'primary-text': '#000000',
      'active-bg': '#3d3600',
      'highlight-row': '#262000',
      'meter-bg': '#1a1a1a',
      'meter-from': '#b3a100',
      glow: 'rgba(255, 230, 0, 0.6)',
      'glow-soft': 'rgba(255, 230, 0, 0.3)',
      'panel-ring': 'rgba(255, 255, 255, 0.25)',
      shadow: 'rgba(0, 0, 0, 0.6)',
      backdrop: 'rgba(0, 0, 0, 0.8)',
      'race-terran': '#9cc6ff',
      'race-drakonid': '#ffa06b',
      'race-nyxari': '#e0b8ff',
      'race-collective': '#ffe58a',
      'race-korund': '#ff9cb6',
      'race-lumen': '#7ff0e2',
      'race-sylph': '#b2f08f',
      'race-chitari': '#e0cc9a',
      'race-pyrarch': '#ff8070',
      'race-umbrite': '#c8d0ea',
      'cushion-light': 'rgba(255, 255, 255, 0.45)',
      'cushion-shadow': 'rgba(0, 0, 0, 0.6)',
      'sky-top': '#0f0c00',
      'sky-bottom': '#726600',
      'sky-star': '#ffffff',
      'sky-title': '#ffffff',
      'planet-glow': '#fffad5',
      'planet-shade': '#3a3400',
      'news-added': '#5dff7a',
      'news-changed': '#6ecbff',
      'news-fixed': '#ffb000',
      ...WINTER_ON_DARK,
      ...MEDALS_ON_DARK,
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

/** Mehr Kontrast in jedem Theme (Phase 164): `text` nur Schriftfarben, `full` auch Rahmen und Linien. */
export const CONTRAST_LEVELS = ['off', 'text', 'full'] as const;
export type ContrastLevel = (typeof CONTRAST_LEVELS)[number];

export function isContrastLevel(value: unknown): value is ContrastLevel {
  return CONTRAST_LEVELS.some((level) => level === value);
}

/** Zielwerte nach WCAG: Text auf Flächen (AAA), Text auf hervorgehobenen Flächen (AA), Rahmen (AA wäre 3) */
export const CONTRAST_TEXT = 7;
export const CONTRAST_TEXT_ON_HIGHLIGHT = 4.5;
export const CONTRAST_FRAME = 4.5;

const SURFACES: readonly ThemeVariable[] = ['bg', 'bg-top', 'bg-panel', 'bg-row'];
const HIGHLIGHTS: readonly ThemeVariable[] = ['control-bg', 'active-bg', 'highlight-row'];
/** Variablen, die als Schriftfarbe dienen */
export const CONTRAST_TEXT_VARIABLES: readonly ThemeVariable[] = [
  'text', 'dim', 'accent', 'accent-strong', 'good', 'bad', 'warn',
  'race-terran', 'race-drakonid', 'race-nyxari', 'race-collective', 'race-korund', 'race-lumen', 'race-sylph', 'race-chitari', 'race-pyrarch', 'race-umbrite',
  'news-added', 'news-changed', 'news-fixed',
];
export const CONTRAST_FRAME_VARIABLES: readonly ThemeVariable[] = ['line', 'control-border'];

type Rgb = readonly [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const parseHex = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
const toHex = (color: Rgb): string => `#${color.map((c) => c.toString(16).padStart(2, '0')).join('')}`;

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as unknown as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Kontrastverhältnis zweier Farben (`#rrggbb`) nach WCAG, 1 bis 21 */
export function contrastRatio(a: string, b: string): number {
  return ratio(parseHex(a), parseHex(b));
}

/** Schritte, in denen eine Farbe zu Weiß bzw. Schwarz gemischt wird: der erste ausreichende gewinnt, der Farbton bleibt also möglichst erhalten */
const MIX_STEPS = 50;

function raise(color: string, toward: Rgb, goals: readonly { on: string; min: number }[]): string {
  const from = parseHex(color);
  const backgrounds = goals.map((g) => ({ on: parseHex(g.on), min: g.min }));
  for (let step = 0; step < MIX_STEPS; step++) {
    const mixed = from.map((c, i) => Math.round(c + ((toward[i]! - c) * step) / MIX_STEPS)) as unknown as Rgb;
    if (backgrounds.every((b) => ratio(mixed, b.on) >= b.min)) return toHex(mixed);
  }
  return toHex(toward);
}

/** Farben des Themes in der gewählten Kontraststufe; Flächen und Schmuck bleiben, wie sie sind. */
export function themeVars(id: ThemeId, contrast: ContrastLevel = 'off'): Record<ThemeVariable, string> {
  const { scheme, vars } = THEMES[id];
  if (contrast === 'off') return vars;
  const toward = scheme === 'dark' ? WHITE : BLACK;
  const result = { ...vars };
  const surfaces = SURFACES.map((name) => vars[name]);
  const textGoals = [...surfaces.map((on) => ({ on, min: CONTRAST_TEXT })), ...HIGHLIGHTS.map((name) => ({ on: vars[name], min: CONTRAST_TEXT_ON_HIGHLIGHT }))];
  for (const name of CONTRAST_TEXT_VARIABLES) result[name] = raise(vars[name], toward, textGoals);
  // Fließtext ganz hell bzw. dunkel, damit er sich weiter von den angehobenen Nebentexten abhebt
  result.text = toHex(toward);
  // Der Hauptknopf hat eine eigene Fläche; ihre Schrift geht zu dem Ende, das sich stärker abhebt
  const primary = parseHex(vars['primary-bg']);
  result['primary-text'] = raise(vars['primary-text'], ratio(WHITE, primary) >= ratio(BLACK, primary) ? WHITE : BLACK, [{ on: vars['primary-bg'], min: CONTRAST_TEXT }]);
  if (contrast === 'full') {
    const frameGoals = surfaces.map((on) => ({ on, min: CONTRAST_FRAME }));
    for (const name of CONTRAST_FRAME_VARIABLES) result[name] = raise(vars[name], toward, frameGoals);
  }
  return result;
}

/** Setzt alle Farbvariablen des Themes (in der Kontraststufe) und `data-theme` am Element. */
export function applyTheme(target: ThemeTarget, id: ThemeId, contrast: ContrastLevel = 'off'): void {
  const theme = THEMES[id];
  const vars = themeVars(id, contrast);
  for (const name of THEME_VARIABLES) target.style.setProperty(`--${name}`, vars[name]);
  target.style.setProperty('color-scheme', theme.scheme);
  target.setAttribute('data-theme', id);
  target.setAttribute('data-scheme', theme.scheme);
}
