import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { applyManifestLanguage } from './pwa';
import { browserStorage } from './game/useGame';
import { loadSettings, saveSettings, type Settings } from './settings';
import { applyTheme, THEMES } from './theme/themes';

function preferredLanguages(): readonly string[] {
  return typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
}

/** Gespeicherte Einstellungen bzw. Standardwerte aus der Browsersprache. */
export function initialSettings(): Settings {
  return loadSettings(browserStorage(), preferredLanguages());
}

/** Wendet Sprache (lang-Attribut) und Theme auf das Dokument an. */
export function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.lang = settings.language;
  applyManifestLanguage(settings.language);
  applyTheme(root, settings.theme);
  // Farbe der Browser- bzw. App-Leiste (installierte App, Mobilbrowser) passend zum Theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[settings.theme].vars['bg-top']);
}

export function useSettings(): [Settings, (s: Settings) => void] {
  const [settings, setSettingsState] = useState<Settings>(initialSettings);

  useEffect(() => {
    applySettings(settings);
    const storage = browserStorage();
    if (storage) saveSettings(storage, settings);
  }, [settings]);

  const setSettings = useCallback((s: Settings) => setSettingsState(s), []);
  return [settings, setSettings];
}

/** Einstellungen und Setter für Ansichten tief im Baum (z. B. Benachrichtigungen in der Ansicht „Einstellungen“). */
export const SettingsContext = createContext<{ settings: Settings; setSettings: (s: Settings) => void } | null>(null);

export function useSettingsContext() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettingsContext: kein SettingsContext');
  return ctx;
}
