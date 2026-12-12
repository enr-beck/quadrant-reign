/**
 * Server-Einstellungen, die Admins zur Laufzeit ändern (Phase 100). Der Standard jeder Einstellung kommt aus der
 * Umgebungsvariable (config.ts); eine Änderung im Admin-Bereich speichert der Server als Überschreibung in
 * SETTINGS_FILE, damit sie auch nach einem Neustart gilt. Zurücksetzen entfernt die Überschreibung.
 * Die Datei gehört zum Serverbetrieb, nicht zur Partie: Sie bleibt über Seasons hinweg bestehen.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { SERVER_SETTING_KEYS, isServerSettingKey, type ServerSettingChange, type ServerSettingKey, type ServerSettingsView } from '@quadrant-reign/game-core';
import { SETTING_RANGES, type ServerConfig } from './config';

export type SettingValues = Record<ServerSettingKey, number>;

/** gespeicherte Änderungen im Verlauf (neueste zuerst) */
export const SETTINGS_HISTORY_SIZE = 100;
const SETTINGS_FORMAT = 1;

/** Reason, wenn ein Wert außerhalb des erlaubten Bereichs liegt bzw. die Datei nicht geschrieben werden konnte */
export const SETTING_OUT_OF_RANGE = 'SETTING_OUT_OF_RANGE';
export const SETTINGS_SAVE_FAILED = 'SETTINGS_SAVE_FAILED';

export type SettingResult = { ok: true; changed: boolean; before: number; after: number } | { ok: false; reason: string };

/** Wird nach jeder wirksamen Änderung aufgerufen (Zeitgeber neu planen, Grenzen übernehmen …). */
export type SettingListener = (key: ServerSettingKey, value: number, before: number) => void;

interface StoredSettings {
  format: typeof SETTINGS_FORMAT;
  overrides: Partial<SettingValues>;
  history: ServerSettingChange[];
}

export function settingDefaults(config: Pick<ServerConfig, ServerSettingKey>): SettingValues {
  const values = {} as SettingValues;
  for (const key of SERVER_SETTING_KEYS) values[key] = config[key];
  return values;
}

export function inRange(key: ServerSettingKey, value: number): boolean {
  const r = SETTING_RANGES[key];
  return Number.isInteger(value) && value >= r.min && value <= r.max;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Liest die Datei; unbekannte Schlüssel und Werte außerhalb der Grenzen fallen mit Warnung weg. */
export function parseStoredSettings(value: unknown, warn: (message: string) => void): StoredSettings | null {
  if (!isRecord(value) || value.format !== SETTINGS_FORMAT || !isRecord(value.overrides)) return null;
  const overrides: Partial<SettingValues> = {};
  for (const [key, v] of Object.entries(value.overrides)) {
    if (!isServerSettingKey(key)) warn(`Unbekannte Einstellung ignoriert: ${key}`);
    else if (typeof v !== 'number' || !inRange(key, v)) warn(`Ungültiger Wert für ${key} ignoriert: ${JSON.stringify(v)}`);
    else overrides[key] = v;
  }
  const history: ServerSettingChange[] = [];
  for (const e of Array.isArray(value.history) ? value.history : []) {
    if (
      isRecord(e) &&
      isServerSettingKey(e.key) &&
      typeof e.at === 'number' &&
      typeof e.admin === 'string' &&
      typeof e.before === 'number' &&
      typeof e.after === 'number' &&
      typeof e.reset === 'boolean'
    ) {
      history.push({ at: e.at, admin: e.admin, key: e.key, before: e.before, after: e.after, reset: e.reset });
    }
  }
  return { format: SETTINGS_FORMAT, overrides, history: history.slice(0, SETTINGS_HISTORY_SIZE) };
}

export class ServerSettings {
  private readonly overrides: Partial<SettingValues>;
  private readonly history: ServerSettingChange[];
  private readonly listeners: SettingListener[] = [];

  /** `file` null = nur im Speicher (Tests) */
  constructor(
    private readonly defaults: SettingValues,
    private readonly file: string | null = null,
    stored: StoredSettings | null = null,
  ) {
    this.overrides = { ...(stored?.overrides ?? {}) };
    this.history = [...(stored?.history ?? [])];
  }

  /**
   * Öffnet die Datei; fehlt sie, gelten die Standards. Eine unlesbare Datei wird zur Seite gelegt
   * (`<Datei>.<Zeit>.bak`), damit die nächste Änderung sie nicht still überschreibt.
   */
  static open(file: string, defaults: SettingValues, log: (message: string) => void, now = Date.now()): ServerSettings {
    if (!existsSync(file)) return new ServerSettings(defaults, file);
    let stored: StoredSettings | null = null;
    try {
      stored = parseStoredSettings(JSON.parse(readFileSync(file, 'utf8')), (m) => log(`WARNUNG (${file}): ${m}`));
    } catch {
      stored = null;
    }
    if (!stored) {
      const target = `${file}.${now}.bak`;
      renameSync(file, target);
      log(`WARNUNG: Einstellungsdatei unlesbar – verschoben nach ${target}; es gelten die Umgebungsvariablen`);
    }
    return new ServerSettings(defaults, file, stored);
  }

  get(key: ServerSettingKey): number {
    return this.overrides[key] ?? this.defaults[key];
  }

  /** Überschriebene Einstellungen mit Wert (für das Server-Log beim Start). */
  overridden(): { key: ServerSettingKey; value: number; defaultValue: number }[] {
    return SERVER_SETTING_KEYS.filter((key) => this.overrides[key] !== undefined).map((key) => ({ key, value: this.get(key), defaultValue: this.defaults[key] }));
  }

  view(): ServerSettingsView {
    return {
      settings: SERVER_SETTING_KEYS.map((key) => ({
        key,
        value: this.get(key),
        defaultValue: this.defaults[key],
        min: SETTING_RANGES[key].min,
        max: SETTING_RANGES[key].max,
        overridden: this.overrides[key] !== undefined,
      })),
      history: this.history.map((e) => ({ ...e })),
    };
  }

  onChange(listener: SettingListener): void {
    this.listeners.push(listener);
  }

  /**
   * Setzt eine Einstellung (`value` null = zurück auf den Standard), speichert die Datei und benachrichtigt die
   * Zuhörer. Ohne Wirkung (gleicher Wert, gleicher Zustand) bleibt alles, wie es ist (`changed: false`).
   */
  set(key: ServerSettingKey, value: number | null, admin: string, now: number): SettingResult {
    if (value !== null && !inRange(key, value)) return { ok: false, reason: SETTING_OUT_OF_RANGE };
    const before = this.get(key);
    const wasOverridden = this.overrides[key] !== undefined;
    const after = value ?? this.defaults[key];
    if (after === before && wasOverridden === (value !== null)) return { ok: true, changed: false, before, after };
    const previous = this.overrides[key];
    if (value === null) delete this.overrides[key];
    else this.overrides[key] = value;
    const entry: ServerSettingChange = { at: now, admin, key, before, after, reset: value === null };
    this.history.unshift(entry);
    if (this.history.length > SETTINGS_HISTORY_SIZE) this.history.length = SETTINGS_HISTORY_SIZE;
    try {
      this.save();
    } catch {
      // Speichern fehlgeschlagen: Zustand zurücknehmen, damit Datei und Laufzeit übereinstimmen
      if (previous === undefined) delete this.overrides[key];
      else this.overrides[key] = previous;
      this.history.shift();
      return { ok: false, reason: SETTINGS_SAVE_FAILED };
    }
    if (after !== before) for (const listener of this.listeners) listener(key, after, before);
    return { ok: true, changed: true, before, after };
  }

  private save(): void {
    if (!this.file) return;
    const stored: StoredSettings = { format: SETTINGS_FORMAT, overrides: this.overrides, history: this.history };
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(stored, null, 2)}\n`);
    renameSync(tmp, this.file);
  }
}

/**
 * Konfiguration mit den gespeicherten Überschreibungen, nur lesend (Kommandozeilen wie `season` und `backup`, die
 * neben dem Server laufen): Eine unlesbare Datei wird ignoriert, nicht verschoben.
 */
export function withStoredSettings<C extends ServerConfig>(config: C, warn: (message: string) => void): C {
  if (!existsSync(config.settingsFile)) return config;
  let stored: StoredSettings | null = null;
  try {
    stored = parseStoredSettings(JSON.parse(readFileSync(config.settingsFile, 'utf8')), warn);
  } catch {
    stored = null;
  }
  if (!stored) {
    warn(`Einstellungsdatei ${config.settingsFile} unlesbar – es gelten die Umgebungsvariablen`);
    return config;
  }
  return { ...config, ...stored.overrides };
}
