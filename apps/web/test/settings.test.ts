import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadSettings, saveSettings, SETTINGS_KEY } from '../src/settings';
import { DEFAULT_NOTIFICATIONS } from '../src/game/notifications';

const notifications = DEFAULT_NOTIFICATIONS;
import { applyTheme, THEME_IDS, THEME_VARIABLES, THEMES } from '../src/theme/themes';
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
  it('ohne gespeicherte Werte: Browsersprache und Standard-Theme', () => {
    expect(loadSettings(memoryStorage(), ['de-DE'])).toEqual({ language: 'de', theme: 'blue', notifications });
    expect(loadSettings(null, ['es'])).toEqual({ language: 'en', theme: 'blue', notifications });
  });

  it('gespeicherte Werte haben Vorrang vor der Browsersprache', () => {
    const storage = memoryStorage();
    saveSettings(storage, { language: 'en', theme: 'terminal', notifications });
    expect(loadSettings(storage, ['de'])).toEqual({ language: 'en', theme: 'terminal', notifications });
  });

  it('ungültige oder defekte Werte fallen auf Standardwerte zurück', () => {
    const storage = memoryStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ language: 'fr', theme: 'pink' }));
    expect(loadSettings(storage, ['de'])).toEqual({ language: 'de', theme: 'blue', notifications });
    storage.setItem(SETTINGS_KEY, '{kaputt');
    expect(loadSettings(storage, ['en'])).toEqual({ language: 'en', theme: 'blue', notifications });
  });
});

describe('Themes', () => {
  it('es gibt vier Themes', () => {
    expect(THEME_IDS).toEqual(['blue', 'terminal', 'imperial', 'light']);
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
