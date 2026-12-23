import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RaceId } from '@quadrant-reign/game-core';
import { applyManifestLanguage } from './pwa';
import { browserStorage } from './game/useGame';
import { loadSettings, saveSettings, type RaceStyle, type Settings } from './settings';
import { applyTheme, THEMES } from './theme/themes';

function preferredLanguages(): readonly string[] {
  return typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
}

/**
 * Gespeicherte Einstellungen bzw. Standardwerte aus der Browsersprache. Browser-Tests und Doku-Screenshots starten mit
 * `VITE_SEASONAL_EFFECTS=off`, sonst sähen sie je nach Datum anders aus; einschalten lassen sich die Effekte dort trotzdem.
 */
export function initialSettings(): Settings {
  return loadSettings(browserStorage(), preferredLanguages(), import.meta.env?.VITE_SEASONAL_EFFECTS !== 'off');
}

/** Wendet Sprache (lang-Attribut) und Theme auf das Dokument an. */
export function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.lang = settings.language;
  applyManifestLanguage(settings.language);
  applyTheme(root, settings.theme, settings.contrast);
  // Darstellungsgröße (0.99.0): styles.css rechnet die Grundschrift an :root mit --ui-scale, fast alle Maße sind rem
  root.style.setProperty('--ui-scale', String(settings.uiScale));
  // Farbe der Browser- bzw. App-Leiste (installierte App, Mobilbrowser) passend zum Theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[settings.theme].vars['bg-top']);
}

export function useSettings(): [Settings, (s: Settings) => void] {
  const [settings, setSettingsState] = useState<Settings>(initialSettings);
  /** Stand beim letzten Laden bzw. Speichern: gespeichert wird nur, was sich seitdem geändert hat (Phase 165) */
  const saved = useRef(settings);

  useEffect(() => {
    applySettings(settings);
    const storage = browserStorage();
    if (storage) saveSettings(storage, settings, saved.current);
    saved.current = settings;
  }, [settings]);

  const setSettings = useCallback((s: Settings) => setSettingsState(s), []);
  return [settings, setSettings];
}

/**
 * Rassen-Stil (Phase 161) am `<html>`, damit er auch für Fenster und Hinweise außerhalb von `.app` gilt; race-ui.css
 * hängt an den beiden Attributen. Vor dem Zeichnen gesetzt (kein Aufblitzen), beim Verlassen des Spiels wieder entfernt.
 */
export function useRaceStyle(race: RaceId | null, style: RaceStyle): void {
  useLayoutEffect(() => {
    if (race === null || style === 'off') return;
    const { dataset } = document.documentElement;
    dataset.uiRace = race;
    dataset.raceUi = style;
    return () => {
      delete dataset.uiRace;
      delete dataset.raceUi;
    };
  }, [race, style]);
}

/** Ab dieser Breite zeigt „Automatisch“ die Zusatzgrafiken; passt zur Kartenansicht der Tabellen (styles.css, max-width: 720px). */
const WIDE_SCREEN_QUERY = '(min-width: 721px)';

function isWideScreen(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(WIDE_SCREEN_QUERY).matches;
}

/** Ob die „Automatisch“-Einstellung gerade Zusatzgrafiken zeigt (folgt Größenänderungen und dem Drehen des Geräts). */
export function useWideScreen(): boolean {
  const [wide, setWide] = useState(isWideScreen);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(WIDE_SCREEN_QUERY);
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

/** Zusatzgrafiken anzeigen? Fest eingestellt oder automatisch nach Bildschirmbreite (auch ohne SettingsContext, z. B. in Render-Tests). */
export function useIllustrations(): boolean {
  const ctx = useContext(SettingsContext);
  const wide = useWideScreen();
  return ctx?.settings.illustrations ?? wide;
}

/** Einstellungen und Setter für Ansichten tief im Baum (z. B. Benachrichtigungen in der Ansicht „Einstellungen“). */
export const SettingsContext = createContext<{ settings: Settings; setSettings: (s: Settings) => void } | null>(null);

export function useSettingsContext() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettingsContext: kein SettingsContext');
  return ctx;
}

/** Kleiner Schmuck ohne eigenen Platzbedarf (0.110.1, Weltkarten): auch auf dem Smartphone, nur bei „Grafiken: Aus“ nicht. */
export function useDecorations(): boolean {
  const ctx = useContext(SettingsContext);
  return ctx?.settings.illustrations !== false;
}
