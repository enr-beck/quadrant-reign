import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_CONFIG, readConfig, SETTING_RANGES } from '../src/config';
import { SETTINGS_HISTORY_SIZE, ServerSettings, settingDefaults, withStoredSettings } from '../src/settings';

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qr-settings-'));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const defaults = settingDefaults(DEFAULT_CONFIG);
const quiet = () => {};

describe('Server-Einstellungen (Phase 100)', () => {
  it('Standard aus der Konfiguration; Änderung gilt, wird gespeichert und nach dem Neustart wieder geladen', () => {
    const file = join(tempDir(), 'settings.json');
    const settings = ServerSettings.open(file, defaults, quiet);
    expect(settings.get('tickSeconds')).toBe(30);
    const heard: string[] = [];
    settings.onChange((key, value, before) => heard.push(`${key} ${before}→${value}`));
    expect(settings.set('tickSeconds', 60, 'Cap', 1_000)).toEqual({ ok: true, changed: true, before: 30, after: 60 });
    expect(heard).toEqual(['tickSeconds 30→60']);
    expect(existsSync(file)).toBe(true);

    const reloaded = ServerSettings.open(file, defaults, quiet);
    expect(reloaded.get('tickSeconds')).toBe(60);
    expect(reloaded.overridden()).toEqual([{ key: 'tickSeconds', value: 60, defaultValue: 30 }]);
    const view = reloaded.view();
    expect(view.settings.find((s) => s.key === 'tickSeconds')).toEqual({ key: 'tickSeconds', value: 60, defaultValue: 30, min: 1, max: 86_400, overridden: true });
    expect(view.history).toEqual([{ at: 1_000, admin: 'Cap', key: 'tickSeconds', before: 30, after: 60, reset: false }]);
    // neuer Standard aus der Umgebungsvariable ändert nichts an der Überschreibung
    expect(ServerSettings.open(file, { ...defaults, tickSeconds: 10 }, quiet).get('tickSeconds')).toBe(60);
  });

  it('Zurücksetzen entfernt die Überschreibung; gleicher Wert ändert nichts und benachrichtigt niemanden', () => {
    const settings = new ServerSettings(defaults);
    let calls = 0;
    settings.onChange(() => calls++);
    settings.set('chatKeepDays', 30, 'Cap', 1);
    expect(settings.set('chatKeepDays', 30, 'Cap', 2)).toMatchObject({ ok: true, changed: false });
    expect(settings.set('chatKeepDays', null, 'Cap', 3)).toEqual({ ok: true, changed: true, before: 30, after: 90 });
    expect(settings.set('chatKeepDays', null, 'Cap', 4)).toMatchObject({ changed: false });
    expect(calls).toBe(2);
    expect(settings.view().history.map((h) => h.reset)).toEqual([true, false]);
    // Standardwert ausdrücklich setzen: überschrieben, aber ohne Wirkung auf die Zuhörer
    expect(settings.set('chatKeepDays', 90, 'Cap', 5)).toMatchObject({ ok: true, changed: true });
    expect(calls).toBe(2);
    expect(settings.view().settings.find((s) => s.key === 'chatKeepDays')?.overridden).toBe(true);
  });

  it('Werte außerhalb der Grenzen aus SETTING_RANGES werden abgelehnt', () => {
    const settings = new ServerSettings(defaults);
    for (const [key, r] of Object.entries(SETTING_RANGES) as [keyof typeof SETTING_RANGES, (typeof SETTING_RANGES)[keyof typeof SETTING_RANGES]][]) {
      expect(settings.set(key, r.min - 1, 'Cap', 1)).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
      expect(settings.set(key, r.max + 1, 'Cap', 1)).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
      expect(settings.set(key, r.min + 0.5, 'Cap', 1)).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
    }
    expect(settings.view().history).toEqual([]);
  });

  it('Verlauf ist begrenzt', () => {
    const settings = new ServerSettings(defaults);
    for (let i = 0; i < SETTINGS_HISTORY_SIZE + 5; i++) settings.set('chatHistory', i % 2 === 0 ? 10 : 20, 'Cap', i);
    expect(settings.view().history).toHaveLength(SETTINGS_HISTORY_SIZE);
    expect(settings.view().history[0]!.at).toBe(SETTINGS_HISTORY_SIZE + 4);
  });

  it('Speichern fehlgeschlagen: Wert bleibt, wie er war', () => {
    const dir = tempDir();
    // Ordner statt Datei: das Umbenennen schlägt fehl
    const settings = new ServerSettings(defaults, dir);
    let calls = 0;
    settings.onChange(() => calls++);
    expect(settings.set('tickSeconds', 60, 'Cap', 1)).toEqual({ ok: false, reason: 'SETTINGS_SAVE_FAILED' });
    expect(settings.get('tickSeconds')).toBe(30);
    expect(settings.view().history).toEqual([]);
    expect(calls).toBe(0);
  });

  it('unlesbare Datei wird zur Seite gelegt; ungültige Einträge fallen mit Warnung weg', () => {
    const dir = tempDir();
    const file = join(dir, 'settings.json');
    writeFileSync(file, '{kaputt');
    const log: string[] = [];
    const settings = ServerSettings.open(file, defaults, (m) => log.push(m), 42);
    expect(settings.get('tickSeconds')).toBe(30);
    expect(readdirSync(dir)).toEqual(['settings.json.42.bak']);
    expect(log.join()).toContain('unlesbar');

    writeFileSync(file, JSON.stringify({ format: 1, overrides: { tickSeconds: 0, maxPlayers: 10, port: 80 }, history: [{ nonsense: true }] }));
    log.length = 0;
    const partial = ServerSettings.open(file, defaults, (m) => log.push(m));
    expect(partial.get('tickSeconds')).toBe(30);
    expect(partial.get('maxPlayers')).toBe(10);
    expect(partial.view().history).toEqual([]);
    expect(log).toHaveLength(2);
  });

  it('Kommandozeilen lesen die Überschreibungen, ohne die Datei anzufassen', () => {
    const dir = tempDir();
    const config = readConfig({ DATA_FILE: join(dir, 'game.json') });
    expect(config.settingsFile).toBe(join(dir, 'settings.json'));
    expect(withStoredSettings(config, quiet).tickSeconds).toBe(30);
    new ServerSettings(settingDefaults(config), config.settingsFile).set('tickSeconds', 300, 'Cap', 1);
    expect(withStoredSettings(config, quiet).tickSeconds).toBe(300);
    writeFileSync(config.settingsFile, 'kaputt');
    const warnings: string[] = [];
    expect(withStoredSettings(config, (m) => warnings.push(m)).tickSeconds).toBe(30);
    expect(warnings).toHaveLength(1);
    expect(readFileSync(config.settingsFile, 'utf8')).toBe('kaputt');
  });

  it('SETTINGS_FILE und die Grenzen beim Start', () => {
    expect(readConfig({ SETTINGS_FILE: '/x/s.json' }).settingsFile).toBe('/x/s.json');
    expect(() => readConfig({ TICK_SECONDS: '0' })).toThrow(/TICK_SECONDS/);
    expect(readConfig({ BACKUP_KEEP: '7' }).backupKeep).toBe(7);
  });
});
