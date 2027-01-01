import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RACES } from '@quadrant-reign/game-core';
import { CHAT_SCALES, loadSettings, RACE_STYLES, saveSettings, SETTINGS_KEY, SETTINGS_SECTIONS, settingsSection, UI_SCALES } from '../src/settings';
import { DEFAULT_NOTIFICATIONS } from '../src/game/notifications';

const notifications = DEFAULT_NOTIFICATIONS;
/** Vorgaben der Einstellungen aus Phase 164 */
const defaults164 = { contrast: 'off', chatAllianceTags: true, chatTimes: true, chatScale: 1, tabKeys: true } as const;
import { applyTheme, CONTRAST_FRAME, CONTRAST_FRAME_VARIABLES, CONTRAST_LEVELS, CONTRAST_TEXT, CONTRAST_TEXT_ON_HIGHLIGHT, CONTRAST_TEXT_VARIABLES, contrastRatio, THEME_IDS, THEME_VARIABLES, THEMES, themeVars } from '../src/theme/themes';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('Einstellungen', () => {
  it('Unterseite aus der Adresse, sonst Darstellung (Phase 163)', () => {
    for (const id of SETTINGS_SECTIONS) expect(settingsSection(id)).toBe(id);
    expect(settingsSection(undefined)).toBe('display');
    expect(settingsSection('unbekannt')).toBe('display');
  });

  it('eine ältere Oberfläche löscht nichts, was sie nicht kennt (Phase 165)', () => {
    const storage = memoryStorage();
    const newer = { language: 'de', theme: 'zukunft', later: true, notifications: { ...notifications, laterKind: 1 }, uiScale: 1.1 };
    storage.setItem(SETTINGS_KEY, JSON.stringify(newer));
    const loaded = loadSettings(storage, ['de']);
    expect(loaded.theme).toBe('blue');
    const stored = () => JSON.parse(storage.getItem(SETTINGS_KEY)!) as Record<string, unknown>;
    // Speichern beim Start: unbekannte Werte und Schlüssel bleiben
    saveSettings(storage, loaded, loaded);
    expect(stored()).toMatchObject({ theme: 'zukunft', later: true, uiScale: 1.1, notifications: { laterKind: 1 } });
    // nur die geänderte Einstellung wird geschrieben, auch wenn ein anderes Fenster inzwischen etwas geändert hat
    storage.setItem(SETTINGS_KEY, JSON.stringify({ ...stored(), uiScale: 1.25 }));
    saveSettings(storage, { ...loaded, tabKeys: false }, loaded);
    expect(stored()).toMatchObject({ theme: 'zukunft', uiScale: 1.25, tabKeys: false });
    saveSettings(storage, { ...loaded, theme: 'terminal' }, loaded);
    expect(stored().theme).toBe('terminal');
  });

  it('ohne gespeicherte Werte: Browsersprache und Standard-Theme', () => {
    expect(loadSettings(memoryStorage(), ['de-DE'])).toEqual({ language: 'de', theme: 'blue', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    expect(loadSettings(null, ['it'])).toEqual({ language: 'en', theme: 'blue', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
  });

  it('gespeicherte Werte haben Vorrang vor der Browsersprache', () => {
    const storage = memoryStorage();
    saveSettings(storage, { language: 'en', theme: 'terminal', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    expect(loadSettings(storage, ['de'])).toEqual({ language: 'en', theme: 'terminal', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
  });

  it('Zusatzgrafiken: fest an/aus wird gespeichert, sonst automatisch (null)', () => {
    const storage = memoryStorage();
    saveSettings(storage, { language: 'de', theme: 'blue', notifications, illustrations: false, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    expect(loadSettings(storage, ['de']).illustrations).toBe(false);
    saveSettings(storage, { language: 'de', theme: 'blue', notifications, illustrations: true, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    expect(loadSettings(storage, ['de']).illustrations).toBe(true);
    saveSettings(storage, { language: 'de', theme: 'blue', notifications, illustrations: true, racePattern: false, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    expect(loadSettings(storage, ['de']).racePattern).toBe(false);
    storage.setItem(SETTINGS_KEY, JSON.stringify({ illustrations: 'ja' }));
    expect(loadSettings(storage, ['de']).illustrations).toBeNull();
  });

  it('ungültige oder defekte Werte fallen auf Standardwerte zurück', () => {
    const storage = memoryStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ language: 'it', theme: 'pink' }));
    expect(loadSettings(storage, ['de'])).toEqual({ language: 'de', theme: 'blue', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
    storage.setItem(SETTINGS_KEY, '{kaputt');
    expect(loadSettings(storage, ['en'])).toEqual({ language: 'en', theme: 'blue', notifications, illustrations: null, racePattern: true, raceStyle: 'soft', seasonalEffects: true, shareSpyReports: true, uiScale: 1, ...defaults164 });
  });

  it('Rassen-Stil (Phase 161): Aus, Dezent und Voll werden gespeichert, sonst Dezent', () => {
    const storage = memoryStorage();
    for (const raceStyle of RACE_STYLES) {
      saveSettings(storage, { ...loadSettings(storage, ['de']), raceStyle });
      expect(loadSettings(storage, ['de']).raceStyle).toBe(raceStyle);
    }
    for (const bad of ['voll', true, null]) {
      storage.setItem(SETTINGS_KEY, JSON.stringify({ raceStyle: bad }));
      expect(loadSettings(storage, ['de']).raceStyle).toBe('soft');
    }
  });

  it('Saisonale Effekte (Phase 162): an, solange nicht abgeschaltet; Tests und Screenshots starten ohne', () => {
    const storage = memoryStorage();
    expect(loadSettings(storage, ['de'], false).seasonalEffects).toBe(false);
    saveSettings(storage, { ...loadSettings(storage, ['de']), seasonalEffects: false });
    expect(loadSettings(storage, ['de']).seasonalEffects).toBe(false);
    saveSettings(storage, { ...loadSettings(storage, ['de']), seasonalEffects: true });
    expect(loadSettings(storage, ['de'], false).seasonalEffects).toBe(true);
  });

  it('Saisonale Effekte: der alte Wert `winterEffects` (bis 0.112.3) gilt weiter', () => {
    const storage = memoryStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ winterEffects: false }));
    expect(loadSettings(storage, ['de']).seasonalEffects).toBe(false);
    storage.setItem(SETTINGS_KEY, JSON.stringify({ winterEffects: false, seasonalEffects: true }));
    expect(loadSettings(storage, ['de']).seasonalEffects).toBe(true);
  });

  it('race-ui.css gibt jeder Rasse Farbe und Zierleiste und enthält keine festen Farben', () => {
    const css = readFileSync(new URL('../src/race-ui.css', import.meta.url), 'utf8');
    for (const race of Object.keys(RACES)) {
      expect(css).toContain(`[data-ui-race='${race}'] { --rui: var(--race-${race}); }`);
      expect(css).toMatch(new RegExp(`:root\\[data-ui-race='${race}'\\] \\{\\s*--trim: url`));
    }
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it('Kontrast und Chat-Schriftgröße (Phase 164): nur die wählbaren Stufen, sonst der Standard', () => {
    const storage = memoryStorage();
    for (const contrast of CONTRAST_LEVELS) {
      saveSettings(storage, { ...loadSettings(storage, ['de']), contrast });
      expect(loadSettings(storage, ['de']).contrast).toBe(contrast);
    }
    for (const chatScale of CHAT_SCALES) {
      saveSettings(storage, { ...loadSettings(storage, ['de']), chatScale });
      expect(loadSettings(storage, ['de']).chatScale).toBe(chatScale);
    }
    storage.setItem(SETTINGS_KEY, JSON.stringify({ contrast: true, chatScale: 2, chatTimes: 'nein', chatAllianceTags: 0, tabKeys: null }));
    expect(loadSettings(storage, ['de'])).toMatchObject(defaults164);
  });

  it('Darstellungsgröße: nur die wählbaren Stufen, sonst 100 %', () => {
    const storage = memoryStorage();
    expect(UI_SCALES).toEqual([0.8, 0.9, 1, 1.1, 1.25, 1.5]);
    for (const uiScale of UI_SCALES) {
      saveSettings(storage, { ...loadSettings(storage, ['de']), uiScale });
      expect(loadSettings(storage, ['de']).uiScale).toBe(uiScale);
    }
    for (const bad of [1.3, 0, '1', null]) {
      storage.setItem(SETTINGS_KEY, JSON.stringify({ uiScale: bad }));
      expect(loadSettings(storage, ['de']).uiScale).toBe(1);
    }
  });

  it('styles.css rechnet die Grundschrift an :root mit --ui-scale', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    expect(root).toContain('font-size: calc(14px * var(--ui-scale, 1))');
  });
});

describe('Themes', () => {
  it('es gibt zehn Themes', () => {
    expect(THEME_IDS).toEqual(['blue', 'terminal', 'imperial', 'light', 'sand', 'arctic', 'biosphere', 'nebula', 'amber', 'contrast']);
  });

  it('Kontraststufen (Phase 164): Schrift und Rahmen erreichen in jedem Theme ihr Ziel, Flächen bleiben', () => {
    for (const id of THEME_IDS) {
      const plain = THEMES[id].vars;
      expect(themeVars(id)).toBe(plain);
      const text = themeVars(id, 'text');
      const full = themeVars(id, 'full');
      for (const v of [text, full]) {
        for (const name of CONTRAST_TEXT_VARIABLES) {
          for (const on of ['bg', 'bg-top', 'bg-panel', 'bg-row'] as const) expect(contrastRatio(v[name], v[on]), `${id}: ${name} auf ${on}`).toBeGreaterThanOrEqual(CONTRAST_TEXT);
          for (const on of ['control-bg', 'active-bg', 'highlight-row'] as const) expect(contrastRatio(v[name], v[on]), `${id}: ${name} auf ${on}`).toBeGreaterThanOrEqual(CONTRAST_TEXT_ON_HIGHLIGHT);
        }
        expect(contrastRatio(v['primary-text'], v['primary-bg']), `${id}: Hauptknopf`).toBeGreaterThanOrEqual(CONTRAST_TEXT_ON_HIGHLIGHT);
        for (const name of ['bg', 'bg-panel', 'control-bg', 'active-bg', 'primary-bg', 'snow'] as const) expect(v[name]).toBe(plain[name]);
      }
      for (const name of CONTRAST_FRAME_VARIABLES) {
        expect(text[name]).toBe(plain[name]);
        for (const on of ['bg', 'bg-panel', 'bg-row'] as const) expect(contrastRatio(full[name], full[on]), `${id}: ${name}`).toBeGreaterThanOrEqual(CONTRAST_FRAME);
      }
    }
  });

  it('jedes Theme hat genug Kontrast für Text, Zustände, Knöpfe und Rassenfarben', () => {
    const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    for (const id of THEME_IDS) {
      const v = THEMES[id].vars;
      for (const bg of [v.bg, v['bg-panel'], v['bg-row']]) {
        expect(ratio(v.text, bg), `${id}: text`).toBeGreaterThanOrEqual(7);
        expect(ratio(v.dim, bg), `${id}: dim`).toBeGreaterThanOrEqual(4.5);
        for (const name of ['accent', 'good', 'bad', 'warn', 'news-added', 'news-changed', 'news-fixed'] as const) expect(ratio(v[name], bg), `${id}: ${name}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(v['primary-text'], v['primary-bg']), `${id}: primary`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(v.text, v['control-bg']), `${id}: control`).toBeGreaterThanOrEqual(7);
      for (const name of THEME_VARIABLES.filter((n) => n.startsWith('race-'))) {
        expect(ratio(v[name], v['bg-panel']), `${id}: ${name}`).toBeGreaterThanOrEqual(4.5);
        // Hervorgehobene Zeile (eigenes Imperium, laufende Forschung): Rassennamen und Zustände (Phase 176)
        expect(ratio(v[name], v['highlight-row']), `${id}: ${name} hervorgehoben`).toBeGreaterThanOrEqual(4.5);
      }
      for (const name of ['text', 'dim', 'accent', 'good', 'bad', 'warn'] as const) expect(ratio(v[name], v['highlight-row']), `${id}: ${name} hervorgehoben`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(v['accent-strong'], v['active-bg']), `${id}: aktiver Knopf`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('Schrift auf dem Himmel der Startszene bleibt lesbar (Phase 176)', () => {
    for (const id of THEME_IDS) {
      const v = THEMES[id].vars;
      // Unterzeile und Überschrift stehen unten am Himmel, der große Schriftzug in der Mitte
      for (const name of ['text', 'accent'] as const) expect(contrastRatio(v[name], v['sky-bottom']), `${id}: ${name}`).toBeGreaterThanOrEqual(4.5);
      for (const sky of ['sky-top', 'sky-bottom'] as const) expect(contrastRatio(v['sky-title'], v[sky]), `${id}: ${sky}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('die drei Arten im Reiter Neuigkeiten haben je Theme klar verschiedene Farbtöne', () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    for (const id of THEME_IDS) {
      const v = THEMES[id].vars;
      const hues = (['news-added', 'news-changed', 'news-fixed'] as const).map((n) => hue(v[n]));
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          const diff = Math.abs(hues[i]! - hues[j]!);
          expect(Math.min(diff, 360 - diff), `${id}: ${i}/${j}`).toBeGreaterThanOrEqual(40);
        }
      }
    }
  });

  it('jedes Theme setzt alle Variablen mit gültigen Farbwerten', () => {
    for (const id of THEME_IDS) {
      expect(Object.keys(THEMES[id].vars).sort()).toEqual([...THEME_VARIABLES].sort());
      for (const value of Object.values(THEMES[id].vars)) expect(value).toMatch(/^(#[0-9a-f]{6}|rgba\([\d.,\s]+\))$/);
    }
  });

  it('der Standard in styles.css entspricht dem Theme „blue“', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    for (const name of THEME_VARIABLES) {
      const match = root.match(new RegExp(`--${name}:\s*([^;]+);`));
      expect(match?.[1]?.trim(), name).toBe(THEMES.blue.vars[name]);
    }
  });

  it('styles.css enthält außerhalb von :root keine festen Farben', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    const rest = css.slice(css.indexOf('}', css.indexOf(':root {')) + 1);
    expect(rest.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g)).toBeNull();
  });

  it('applyTheme setzt Variablen, color-scheme und data-theme', () => {
    const props = new Map<string, string>();
    const attrs = new Map<string, string>();
    applyTheme({ style: { setProperty: (k, v) => void props.set(k, v) }, setAttribute: (k, v) => void attrs.set(k, v) }, 'light');
    expect(props.get('--bg')).toBe(THEMES.light.vars.bg);
    expect(props.get('color-scheme')).toBe('light');
    expect(props.size).toBe(THEME_VARIABLES.length + 1);
    expect(attrs.get('data-theme')).toBe('light');
  });
});
