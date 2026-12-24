/**
 * Anzeige-Einstellungen (Sprache, Theme, Benachrichtigungen, Zusatzgrafiken) – unabhängig vom Spielstand gespeichert.
 */
import { parseNotificationSettings, type NotificationSettings } from './game/notifications';
import { trySetItem, type StorageLike } from './game/persistence';
import { detectLanguage, isLanguage, type Language } from './i18n/i18n';
import { DEFAULT_THEME, isContrastLevel, isThemeId, type ContrastLevel, type ThemeId } from './theme/themes';

export const SETTINGS_KEY = 'quadrant-reign.settings';

/** Unterseiten der Ansicht „Einstellungen“ (Phase 163) in der angezeigten Reihenfolge; die ID steht in der Adresse (`#settings/<id>`). */
export const SETTINGS_SECTIONS = ['display', 'notifications', 'game', 'app'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
/** Unterseite ohne Unterziel (`#settings`) */
export const DEFAULT_SETTINGS_SECTION: SettingsSection = 'display';

/** Unterseite zum Unterziel der Adresse; Fehlendes oder Unbekanntes zeigt die erste. */
export function settingsSection(sub: string | undefined): SettingsSection {
  return SETTINGS_SECTIONS.find((s) => s === sub) ?? DEFAULT_SETTINGS_SECTION;
}

export interface Settings {
  language: Language;
  theme: ThemeId;
  notifications: NotificationSettings;
  /** Zusatzgrafiken für Gebäude (0.90.0): `null` = automatisch nach Bildschirmbreite, sonst fest an/aus. */
  illustrations: boolean | null;
  /** Muster der eigenen Rasse im Spielhintergrund (0.91.2): einzeln abschaltbar, wirkt nur mit Zusatzgrafiken. */
  racePattern: boolean;
  /** Phase 161: Stil-Elemente der eigenen Rasse an Menü, Panels und Knöpfen */
  raceStyle: RaceStyle;
  /**
   * Phase 162: saisonale Effekte, ein Schalter für jeden jahreszeitlichen Schmuck (bisher nur der Winter mit
   * Festtagsgrüßen, game/winter.ts). Bis 0.112.3 hieß der Wert `winterEffects`; der wird beim Laden noch gelesen.
   */
  seasonalEffects: boolean;
  /** Phase 124: Vorgabe für „Mit Allianz teilen“ beim Start einer Spionage */
  shareSpyReports: boolean;
  /** 0.99.0: Darstellungsgröße der ganzen Oberfläche (Faktor auf die Grundschrift, eine der `UI_SCALES`) */
  uiScale: UiScale;
  /** Phase 164: mehr Kontrast in jedem Theme, für Texte oder auch für Rahmen */
  contrast: ContrastLevel;
  /** Phase 164: Kürzel der Allianz an Namen im Chat */
  chatAllianceTags: boolean;
  /** Phase 164: Uhrzeit an jeder Nachricht im Chat */
  chatTimes: boolean;
  /** Phase 164: Schriftgröße der Nachrichten im Chat (Faktor auf die Schrift der Oberfläche, eine der `CHAT_SCALES`) */
  chatScale: ChatScale;
  /** Phase 164: Reiter mit den Zifferntasten öffnen (`KEY_TABS` in tabs.ts) */
  tabKeys: boolean;
}

/** Stufen des Rassen-Stils (Phase 161): `soft` nur Zierleiste, Emblem und aktiver Reiter, `full` auch die Form der Panels und Knöpfe. */
export const RACE_STYLES = ['off', 'soft', 'full'] as const;
export type RaceStyle = (typeof RACE_STYLES)[number];
export const DEFAULT_RACE_STYLE: RaceStyle = 'soft';

export function isRaceStyle(value: unknown): value is RaceStyle {
  return RACE_STYLES.some((s) => s === value);
}

/** Wählbare Darstellungsgrößen (0.99.0); 1 = 100 % ist der Standard. */
export const UI_SCALES = [0.8, 0.9, 1, 1.1, 1.25, 1.5] as const;
export type UiScale = (typeof UI_SCALES)[number];
export const DEFAULT_UI_SCALE: UiScale = 1;

export function isUiScale(value: unknown): value is UiScale {
  return UI_SCALES.some((s) => s === value);
}

/** Wählbare Schriftgrößen im Chat (Phase 164); 1 = wie die übrige Oberfläche. */
export const CHAT_SCALES = [0.9, 1, 1.15, 1.3] as const;
export type ChatScale = (typeof CHAT_SCALES)[number];
export const DEFAULT_CHAT_SCALE: ChatScale = 1;

export function isChatScale(value: unknown): value is ChatScale {
  return CHAT_SCALES.some((s) => s === value);
}

/** Gespeicherte Einstellungen; fehlende oder ungültige Werte → Browsersprache bzw. Standard-Theme. `seasonalDefault`: siehe `initialSettings`. */
export function loadSettings(storage: StorageLike | null, preferredLanguages: readonly string[], seasonalDefault = true): Settings {
  let stored: Record<string, unknown> = {};
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed === 'object' && parsed !== null) stored = parsed as Record<string, unknown>;
  } catch {
    // defekt → Standardwerte
  }
  return {
    language: isLanguage(stored.language) ? stored.language : detectLanguage(preferredLanguages),
    theme: isThemeId(stored.theme) ? stored.theme : DEFAULT_THEME,
    notifications: parseNotificationSettings(stored.notifications),
    illustrations: typeof stored.illustrations === 'boolean' ? stored.illustrations : null,
    racePattern: typeof stored.racePattern === 'boolean' ? stored.racePattern : true,
    raceStyle: isRaceStyle(stored.raceStyle) ? stored.raceStyle : DEFAULT_RACE_STYLE,
    seasonalEffects:
      typeof stored.seasonalEffects === 'boolean' ? stored.seasonalEffects : typeof stored.winterEffects === 'boolean' ? stored.winterEffects : seasonalDefault,
    shareSpyReports: typeof stored.shareSpyReports === 'boolean' ? stored.shareSpyReports : true,
    uiScale: isUiScale(stored.uiScale) ? stored.uiScale : DEFAULT_UI_SCALE,
    contrast: isContrastLevel(stored.contrast) ? stored.contrast : 'off',
    chatAllianceTags: typeof stored.chatAllianceTags === 'boolean' ? stored.chatAllianceTags : true,
    chatTimes: typeof stored.chatTimes === 'boolean' ? stored.chatTimes : true,
    chatScale: isChatScale(stored.chatScale) ? stored.chatScale : DEFAULT_CHAT_SCALE,
    tabKeys: typeof stored.tabKeys === 'boolean' ? stored.tabKeys : true,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** `stored` mit den Werten aus `next`, die sich gegenüber `base` geändert haben oder noch fehlen; alles andere bleibt. */
function mergeChanges(stored: Record<string, unknown>, base: Record<string, unknown> | null, next: Record<string, unknown>): Record<string, unknown> {
  const merged = { ...stored };
  for (const [key, value] of Object.entries(next)) {
    const before = base?.[key];
    if (isObject(value) && isObject(stored[key])) merged[key] = mergeChanges(stored[key], isObject(before) ? before : null, value);
    else if (!(key in stored) || base === null || JSON.stringify(before) !== JSON.stringify(value)) merged[key] = value;
  }
  return merged;
}

/**
 * Speichert die Einstellungen. Alle Welten teilen sich den Eintrag, ihre Oberflächen laufen aber auf verschiedenen Versionen
 * (Phase 165): Unbekannte Schlüssel bleiben stehen, und mit `base` (dem zuletzt geladenen Stand) auch unbekannte Werte,
 * z. B. ein Theme einer neueren Version, solange der Spieler hier nichts daran ändert.
 */
export function saveSettings(storage: StorageLike, settings: Settings, base: Settings | null = null): void {
  let stored: unknown = null;
  try {
    stored = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
  } catch {
    // defekt → überschreiben
  }
  const merged = mergeChanges(isObject(stored) ? stored : {}, base as Record<string, unknown> | null, settings as unknown as Record<string, unknown>);
  // Speicher voll oder gesperrt: die Wahl gilt dann nur bis zum Neuladen
  trySetItem(storage, SETTINGS_KEY, JSON.stringify(merged));
}
