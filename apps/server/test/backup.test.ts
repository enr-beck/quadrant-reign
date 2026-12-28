import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  BEFORE_RESTORE_MAX_AGE_MS,
  BackupService,
  backupName,
  createBackup,
  listBackups,
  findBackup,
  gzipFile,
  pruneBackups,
  pruneBeforeRestore,
  snapshotFileSource,
  snapshotSource,
  sqliteSource,
  STALE_TMP_MS,
  type BackupSource,
} from '../src/backup';
import { AccountStore } from '../src/accounts';
import { fileSources, restoreTargets, runBackupCommand } from '../src/backupCli';
import { backupDirFor, readConfig, type ServerConfig } from '../src/config';
import { ServerSettings, settingDefaults, withStoredSettings } from '../src/settings';
import { lockFileFor } from '../src/lock';
import { GameRoom } from '../src/room';
import { saveSnapshot } from '../src/storage';

const T0 = Date.UTC(2026, 11, 6, 4, 30, 0);
const HOUR = 60 * 60 * 1000;
const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qr-backup-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function room(): GameRoom {
  return GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => 't' });
}

/** Inhalt einer gepackten Datei im Set */
function unpack(file: string): Buffer {
  return gunzipSync(readFileSync(`${file}.gz`));
}

/** Datenbank mit einer Tabelle und Zeilen, im WAL-Modus wie die echten Speicher */
function sampleDb(file: string, rows: number): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; CREATE TABLE t (x INTEGER)');
  for (let i = 0; i < rows; i++) db.prepare('INSERT INTO t VALUES (?)').run(i);
  return db;
}

describe('Sicherungssets', () => {
  it('Name aus Zeit (UTC) und Tick', () => {
    expect(backupName(T0, 1234)).toBe('2026-12-06T04-30-00Z-tick1234');
  });

  it('legt Spielstand und Datenbanken als Set an, auch bei offener Datenbank', () => {
    const dir = tempDir();
    const r = room();
    const accounts = sampleDb(join(dir, 'accounts.db'), 3);
    const result = createBackup(join(dir, 'backups'), [snapshotSource(() => r.snapshot()), sqliteSource('accounts.db', join(dir, 'accounts.db')), sqliteSource('feedback.db', join(dir, 'fehlt.db'))], {
      now: T0,
      tick: r.state.tick,
      keep: 10,
    });
    accounts.close();
    expect(result.name).toBe('2026-12-06T04-30-00Z-tick0');
    // fehlende Datenbank wird übersprungen
    expect(result.files).toEqual(['accounts.db', 'game.json']);
    const set = join(dir, 'backups', result.name);
    // gepackt abgelegt, Namen in `files` ohne .gz
    expect(readdirSync(set).sort()).toEqual(['accounts.db.gz', 'game.json.gz']);
    expect(result.compressed).toBe(true);
    expect(JSON.parse(unpack(join(set, 'game.json')).toString('utf8')).state.tick).toBe(0);
    writeFileSync(join(dir, 'kopie.db'), unpack(join(set, 'accounts.db')));
    const copy = new DatabaseSync(join(dir, 'kopie.db'), { readOnly: true });
    expect(copy.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 3 });
    copy.close();
    expect(readdirSync(set).some((f) => f.includes('-wal'))).toBe(false);
    expect(result.bytes).toBeGreaterThan(0);
    expect(result.rawBytes).toBeGreaterThan(result.bytes);
  });

  it('packt in Abschnitten; die Glieder ergeben entpackt wieder die Datei', () => {
    const dir = tempDir();
    const file = join(dir, 'daten.bin');
    const data = Buffer.from(Array.from({ length: 10_000 }, (_, i) => `Zeile ${i}\n`).join(''));
    writeFileSync(file, data);
    gzipFile(file, 4096);
    expect(existsSync(file)).toBe(false);
    expect(gunzipSync(readFileSync(`${file}.gz`)).equals(data)).toBe(true);
    // leere Datei: gültige, leere gzip-Datei
    const empty = join(dir, 'leer.bin');
    writeFileSync(empty, '');
    gzipFile(empty);
    expect(gunzipSync(readFileSync(`${empty}.gz`)).length).toBe(0);
  });

  it('ungepackt (alte Sets): gleiche Dateinamen, in der Liste erkennbar', () => {
    const dir = tempDir();
    const result = createBackup(dir, [snapshotSource(() => room().snapshot())], { now: T0, tick: 0, keep: 10, compress: false });
    expect(readdirSync(join(dir, result.name))).toEqual(['game.json']);
    expect(result.files).toEqual(['game.json']);
    expect(result.compressed).toBe(false);
    expect(result.rawBytes).toBe(result.bytes);
  });

  it('kein halbes Set: Fehler einer Datei entfernt den Zwischenordner', () => {
    const dir = tempDir();
    const broken: BackupSource = {
      name: 'kaputt',
      write: () => {
        throw new Error('Platte voll');
      },
    };
    expect(() => createBackup(dir, [snapshotSource(() => room().snapshot()), broken], { now: T0, tick: 1, keep: 10 })).toThrow('Platte voll');
    expect(readdirSync(dir)).toEqual([]);
    // nichts vorhanden: ebenfalls kein Set
    expect(() => createBackup(dir, [sqliteSource('a.db', join(dir, 'fehlt.db'))], { now: T0, tick: 1, keep: 10 })).toThrow(/Nichts zu sichern/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('gleicher Name: Zähler statt Überschreiben', () => {
    const dir = tempDir();
    const source = [snapshotSource(() => room().snapshot())];
    expect(createBackup(dir, source, { now: T0, tick: 5, keep: 10 }).name).toBe('2026-12-06T04-30-00Z-tick5');
    expect(createBackup(dir, source, { now: T0, tick: 5, keep: 10 }).name).toBe('2026-12-06T04-30-00Z-tick5-2');
    expect(listBackups(dir).map((b) => b.name)).toEqual(['2026-12-06T04-30-00Z-tick5-2', '2026-12-06T04-30-00Z-tick5']);
  });

  it('Rotation behält die neuesten Sets und lässt fremde Dateien stehen', () => {
    const dir = tempDir();
    const source = [snapshotSource(() => room().snapshot())];
    for (let i = 0; i < 5; i++) createBackup(dir, source, { now: T0 + i * HOUR, tick: i * 100, keep: 100 });
    // manuelle Sicherung und fremder Ordner
    writeFileSync(join(dir, 'game-2026-12-05-tick214.json'), '{}');
    mkdirSync(join(dir, 'vor-dem-update'));
    const removed = pruneBackups(dir, 2, T0 + 5 * HOUR);
    expect(removed).toEqual(['2026-12-06T06-30-00Z-tick200', '2026-12-06T05-30-00Z-tick100', '2026-12-06T04-30-00Z-tick0']);
    expect(listBackups(dir).map((b) => b.tick)).toEqual([400, 300]);
    expect(existsSync(join(dir, 'game-2026-12-05-tick214.json'))).toBe(true);
    expect(existsSync(join(dir, 'vor-dem-update'))).toBe(true);
  });

  it('liegengebliebene Zwischenordner verschwinden erst nach einer Stunde', () => {
    const dir = tempDir();
    const tmp = join(dir, `${backupName(T0, 1)}.tmp`);
    mkdirSync(tmp);
    expect(pruneBackups(dir, 10, Date.now())).toEqual([]);
    const old = (Date.now() - STALE_TMP_MS - 60_000) / 1000;
    utimesSync(tmp, old, old);
    expect(pruneBackups(dir, 10, Date.now())).toEqual([`${backupName(T0, 1)}.tmp`]);
    expect(existsSync(tmp)).toBe(false);
  });

  it('Spielstand-Datei wird vor dem Kopieren geprüft', () => {
    const dir = tempDir();
    const file = join(dir, 'game.json');
    writeFileSync(file, '{kaputt');
    expect(() => snapshotFileSource(file).write(join(dir, 'kopie.json'))).toThrow(/nicht lesbar/);
    expect(snapshotFileSource(join(dir, 'fehlt.json')).write(join(dir, 'kopie.json'))).toBe(false);
    saveSnapshot(file, room().snapshot());
    expect(snapshotFileSource(file).write(join(dir, 'kopie.json'))).toBe(true);
  });
});

describe('Sicherungen im Server', () => {
  it('meldet Erfolg und Fehler, statt zu werfen', () => {
    const dir = tempDir();
    const lines: string[] = [];
    let fail = false;
    const r = room();
    const service = new BackupService({
      dir,
      keep: 3,
      sources: () => [
        fail
          ? {
              name: 'x',
              write: () => {
                throw new Error('kein Platz');
              },
            }
          : snapshotSource(() => r.snapshot()),
      ],
      tick: () => r.state.tick,
      now: () => T0,
      log: (l) => lines.push(l),
    });
    expect(service.status()).toBeNull();
    expect(service.run()).toEqual({ at: T0, ok: true, name: '2026-12-06T04-30-00Z-tick0', error: null });
    expect(lines[0]).toMatch(/^Sicherung angelegt: 2026-12-06T04-30-00Z-tick0 \(\d+ KB gepackt aus \d+ KB, \d+ ms\)$/);
    fail = true;
    expect(service.run()).toEqual({ at: T0, ok: false, name: null, error: 'kein Platz' });
    expect(service.status()?.ok).toBe(false);
    expect(lines[1]).toBe('FEHLER bei der Sicherung: kein Platz');
  });
});

describe('npm run backup', () => {
  function setup() {
    const dir = tempDir();
    const config = readConfig({ DATA_FILE: join(dir, 'game.json'), ACCOUNTS_FILE: join(dir, 'accounts.db'), FEEDBACK_FILE: join(dir, 'feedback.db'), HOSTILITY_FILE: join(dir, 'hostility.db'), CHAT_FILE: join(dir, 'chat.db'), SEASONS_FILE: join(dir, 'seasons.db'), BACKUP_KEEP: '2' });
    const r = room();
    r.tick();
    saveSnapshot(config.dataFile, r.snapshot());
    sampleDb(config.accountsFile, 1).close();
    return { dir, config };
  }

  it('Ordner standardmäßig neben dem Spielstand', () => {
    expect(backupDirFor(readConfig({}))).toBe(join('data', 'backups'));
    expect(backupDirFor(readConfig({ DATA_FILE: '/srv/qr/game.json' }))).toBe(join('/srv/qr', 'backups'));
    expect(backupDirFor(readConfig({ BACKUP_DIR: '/mnt/sicher' }))).toBe('/mnt/sicher');
  });

  it('legt ein Set aus den Dateien an, rotiert und listet', () => {
    const { dir, config } = setup();
    const out: string[] = [];
    const err: string[] = [];
    for (let i = 0; i < 3; i++) expect(runBackupCommand([], config, T0 + i * HOUR, (l) => out.push(l), (l) => err.push(l))).toBe(0);
    expect(err).toEqual([]);
    expect(out[0]).toMatch(/Sicherung angelegt: .*2026-12-06T04-30-00Z-tick1 \(accounts\.db, game\.json; \d+ KB gepackt aus \d+ KB\)/);
    expect(out.at(-1)).toBe('Entfernt (älter als die neuesten 2): 2026-12-06T04-30-00Z-tick1');
    const listed: string[] = [];
    expect(runBackupCommand(['list'], config, T0, (l) => listed.push(l), () => {})).toBe(0);
    expect(listed).toHaveLength(2);
    expect(listed[0]).toMatch(/^2026-12-06T06-30-00Z-tick1 {2}2026-12-06T06:30:00\.000Z {2}Tick 1 {2}\d+ KB {2}\(accounts\.db, game\.json\)$/);
    expect(readdirSync(join(dir, 'backups'))).toHaveLength(2);
    expect(fileSources(config).map((s) => s.name)).toEqual(['game.json', 'accounts.db', 'push.db', 'achievements.db', 'feedback.db', 'hostility.db', 'chat.db', 'seasons.db', 'settings.json']);
  });

  it('Welt mit gemeinsamer Kontendatenbank (BACKUP_ACCOUNTS=false) sichert und ersetzt keine Konten (Phase 153)', () => {
    const { config } = setup();
    const world = { ...config, backupAccounts: false };
    expect(fileSources(world).map((s) => s.name)).toEqual(['game.json', 'feedback.db', 'hostility.db', 'chat.db', 'seasons.db', 'settings.json']);
    expect(restoreTargets(world, false).map((t) => t.name)).toEqual(['game.json', 'feedback.db', 'hostility.db', 'chat.db', 'seasons.db']);
    expect(restoreTargets(config, false).map((t) => t.name)).toContain('accounts.db');
    expect(readConfig({ BACKUP_ACCOUNTS: 'false' }).backupAccounts).toBe(false);
    expect(readConfig({}).backupAccounts).toBe(true);
  });

  it('meldet Fehler und falsche Aufrufe', () => {
    const { config } = setup();
    writeFileSync(config.dataFile, '{kaputt');
    const err: string[] = [];
    expect(runBackupCommand([], config, T0, () => {}, (l) => err.push(l))).toBe(1);
    expect(err[0]).toMatch(/^Sicherung fehlgeschlagen: Spielstand .* ist nicht lesbar \(corrupt\)$/);
    expect(runBackupCommand(['restore'], config, T0, () => {}, (l) => err.push(l))).toBe(2);
    expect(err[1]).toBe('Aufruf: npm run backup [-- list | -- restore <name|latest> [--game-only] [--with-settings]]');
    expect(runBackupCommand(['sonstwas'], config, T0, () => {}, (l) => err.push(l))).toBe(2);
    expect(runBackupCommand(['restore', 'latest', '--alles'], config, T0, () => {}, (l) => err.push(l))).toBe(2);
    const empty = readConfig({ DATA_FILE: join(tempDir(), 'game.json') });
    const out: string[] = [];
    expect(runBackupCommand(['list'], empty, T0, (l) => out.push(l), () => {})).toBe(0);
    expect(out[0]).toMatch(/^Noch keine Sicherungen in /);
  });
});

describe('Wiederherstellen', () => {
  const DAY = 24 * HOUR;

  it('vergibt nach dem Zurückspielen keine Kontonummer erneut (Phase 167)', () => {
    const dir = tempDir();
    const config = readConfig({ DATA_FILE: join(dir, 'game.json'), ACCOUNTS_FILE: join(dir, 'accounts.db'), PUSH_FILE: join(dir, 'push.db') });
    saveSnapshot(config.dataFile, room().snapshot());
    const accounts = <T>(work: (store: AccountStore) => T): T => {
      const store = AccountStore.open(config.accountsFile);
      try {
        return work(store);
      } finally {
        store.close();
      }
    };
    const old = accounts((s) => s.create('Alt', 'hash', 1)!);
    expect(runBackupCommand([], config, T0, () => {}, () => {})).toBe(0);
    const later = accounts((s) => s.create('Neu', 'hash', 2)!);
    expect(runBackupCommand(['restore', 'latest'], config, T0 + HOUR, () => {}, () => {})).toBe(0);
    const next = accounts((s) => s.create('Danach', 'hash', 3)!);
    expect(next.id).toBeGreaterThan(later.id);
    expect(accounts((s) => s.account(old.id)?.username)).toBe('Alt');
  });

  /** Zeilen einer Testdatenbank (Tabelle t aus sampleDb) */
  function rows(file: string): number {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return (db.prepare('SELECT count(*) AS n FROM t').get() as { n: number }).n;
    } finally {
      db.close();
    }
  }

  function tickOf(file: string): number {
    return (JSON.parse(readFileSync(file, 'utf8')) as { state: { tick: number } }).state.tick;
  }

  /** Server-Dateien mit Spielstand (Tick 1) und drei Datenbanken; ein Set bei T0; danach weitergespielt. */
  function played(options: { withFeedback?: boolean } = {}) {
    const dir = tempDir();
    const config = readConfig({
      DATA_FILE: join(dir, 'game.json'),
      ACCOUNTS_FILE: join(dir, 'accounts.db'),
      FEEDBACK_FILE: join(dir, 'feedback.db'),
      HOSTILITY_FILE: join(dir, 'hostility.db'),
      CHAT_FILE: join(dir, 'chat.db'),
      SEASONS_FILE: join(dir, 'seasons.db'),
      BACKUP_KEEP: '2',
    });
    const r = room();
    r.tick();
    saveSnapshot(config.dataFile, r.snapshot());
    sampleDb(config.accountsFile, 1).close();
    sampleDb(config.pushFile, 1).close();
    sampleDb(config.achievementsFile, 1).close();
    if (options.withFeedback !== false) sampleDb(config.feedbackFile, 1).close();
    sampleDb(config.hostilityFile, 1).close();
    sampleDb(config.chatFile, 1).close();
    sampleDb(config.seasonsFile, 1).close();
    expect(runBackupCommand([], config, T0, () => {}, () => {})).toBe(0);
    const [set] = listBackups(join(dir, 'backups'));

    // weitergespielt: Tick 3, mehr Zeilen, dazu liegengebliebene WAL-Dateien
    r.tick();
    r.tick();
    saveSnapshot(config.dataFile, r.snapshot());
    for (const file of [config.accountsFile, config.hostilityFile, config.chatFile]) {
      const db = new DatabaseSync(file);
      db.exec('INSERT INTO t VALUES (100); INSERT INTO t VALUES (101)');
      db.close();
    }
    if (options.withFeedback === false) sampleDb(config.feedbackFile, 5).close();
    return { dir, config, set: set!, backups: join(dir, 'backups') };
  }

  function run(args: string[], config: ServerConfig, now = T0 + DAY, deps = {}) {
    const out: string[] = [];
    const err: string[] = [];
    const code = runBackupCommand(args, config, now, (l) => out.push(l), (l) => err.push(l), deps);
    return { code, out, err };
  }

  it('spielt das ganze Set zurück und sichert vorher den aktuellen Stand', () => {
    const { config, set, backups } = played();
    writeFileSync(`${config.accountsFile}-wal`, 'alt');
    writeFileSync(`${config.accountsFile}-shm`, 'alt');
    const { code, out, err } = run(['restore', set.name], config);
    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(existsSync(`${config.accountsFile}-wal`)).toBe(false);
    expect(existsSync(`${config.accountsFile}-shm`)).toBe(false);
    expect(tickOf(config.dataFile)).toBe(1);
    expect(rows(config.accountsFile)).toBe(1);
    expect(rows(config.hostilityFile)).toBe(1);
    expect(rows(config.chatFile)).toBe(1);
    expect(existsSync(lockFileFor(config.dataFile))).toBe(false);
    expect(readdirSync(join(config.dataFile, '..')).filter((f) => f.endsWith('.restore-tmp'))).toEqual([]);

    const before = listBackups(backups).find((b) => b.beforeRestore)!;
    expect(before.name).toBe('2026-12-07T04-30-00Z-tick3-before-restore');
    expect(before.files).toEqual(expect.arrayContaining(['accounts.db', 'chat.db', 'feedback.db', 'game.json', 'hostility.db', 'seasons.db']));
    expect(out).toEqual([
      `Wiederhergestellt: ${set.name} (Tick 1, 2026-12-06T04:30:00.000Z)`,
      'Ersetzt: game.json, accounts.db, push.db, achievements.db, feedback.db, hostility.db, chat.db, seasons.db',
      'Server-Einstellungen bleiben auf dem aktuellen Stand (zurückspielen mit --with-settings).',
      `Vorheriger Stand gesichert: ${before.name} (die neuesten 5 dieser Art bleiben)`,
      `Rückgängig machen: npm run backup -- restore ${before.name}`,
      'Neue Konten bekommen nur Nummern, die noch nie vergeben waren (Phase 167).',
      'Jetzt den Server starten.',
    ]);

    // rückgängig: zurück auf Tick 3 mit den neuen Zeilen
    expect(run(['restore', before.name], config, T0 + 2 * DAY).code).toBe(0);
    expect(tickOf(config.dataFile)).toBe(3);
    expect(rows(config.accountsFile)).toBe(3);
  });

  it('--game-only: Spielstand und Angriffsprotokoll zurück, Konten und Chat bleiben', () => {
    const { config } = played();
    const { code, out } = run(['restore', 'latest', '--game-only'], config);
    expect(code).toBe(0);
    expect(out[1]).toBe('Ersetzt: game.json, hostility.db');
    expect(out[2]).toBe('Konten, Feedback, Chat und Season-Archiv bleiben auf dem aktuellen Stand (--game-only).');
    expect(tickOf(config.dataFile)).toBe(1);
    expect(rows(config.hostilityFile)).toBe(1);
    expect(rows(config.accountsFile)).toBe(3);
    expect(rows(config.chatFile)).toBe(3);
    expect(rows(config.chatFile)).toBe(3);
  });

  it('Server-Einstellungen (Phase 100): gesichert, aber nur mit --with-settings zurückgespielt', () => {
    const dir = tempDir();
    const config = readConfig({ DATA_FILE: join(dir, 'game.json'), BACKUP_KEEP: '5' });
    const r = room();
    saveSnapshot(config.dataFile, r.snapshot());
    const settingsAt = (tickSeconds: number) => new ServerSettings(settingDefaults(config), config.settingsFile).set('tickSeconds', tickSeconds, 'Cap', T0);
    settingsAt(60);
    const created: string[] = [];
    expect(runBackupCommand([], config, T0, (l) => created.push(l), () => {})).toBe(0);
    expect(created[0]).toContain('settings.json');
    const [set] = listBackups(join(dir, 'backups'));
    expect(set!.files).toContain('settings.json');

    // danach geändert: ohne Option bleibt der neue Wert
    settingsAt(120);
    const plain = run(['restore', set!.name], config, T0 + HOUR);
    expect(plain.code).toBe(0);
    expect(plain.out[1]).not.toContain('settings.json');
    expect(withStoredSettings(config, () => {}).tickSeconds).toBe(120);

    // mit Option zurück auf 60; das Vorher-Set enthält die Einstellungen von eben
    const full = run(['restore', set!.name, '--with-settings'], config, T0 + 2 * HOUR);
    expect(full.code).toBe(0);
    expect(full.out[1]).toContain('settings.json');
    expect(full.out.join('\n')).not.toContain('--with-settings).');
    expect(withStoredSettings(config, () => {}).tickSeconds).toBe(60);
    const before = listBackups(join(dir, 'backups')).find((b) => b.beforeRestore && b.files.includes('settings.json'));
    expect(before).toBeDefined();

    // kaputte Einstellungen im Set: nichts wird ersetzt
    const broken = createBackup(join(dir, 'backups'), [{ name: 'game.json', write: (t) => (writeFileSync(t, readFileSync(config.dataFile)), true) }, { name: 'settings.json', write: (t) => (writeFileSync(t, 'kaputt'), true) }], { now: T0 + 3 * HOUR, tick: 0, keep: 10 });
    const bad = run(['restore', broken.name, '--with-settings'], config, T0 + 4 * HOUR);
    expect(bad.code).toBe(1);
    expect(bad.err[0]).toContain('settings.json im Set ist nicht lesbar');
    expect(withStoredSettings(config, () => {}).tickSeconds).toBe(60);
  });

  it('bricht ab, solange der Server läuft, und ändert nichts', () => {
    const { config, backups } = played();
    writeFileSync(lockFileFor(config.dataFile), JSON.stringify({ pid: 424242, role: 'server', startedAt: T0, port: 8787 }));
    const { code, err } = run(['restore', 'latest'], config, T0 + DAY, { pid: 1, alive: () => true });
    expect(code).toBe(1);
    expect(err[0]).toMatch(/^Wiederherstellen abgebrochen: Server \(PID 424242, Port 8787\) seit .* Erst den Server beenden\.$/);
    expect(tickOf(config.dataFile)).toBe(3);
    expect(listBackups(backups).some((b) => b.beforeRestore)).toBe(false);
    // Sperre eines beendeten Servers stört nicht
    expect(run(['restore', 'latest'], config, T0 + DAY, { pid: 1, alive: () => false }).code).toBe(0);
    expect(tickOf(config.dataFile)).toBe(1);
  });

  it('unbekanntes Set oder keine Sicherung: Fehler, nichts geändert', () => {
    const { config, backups } = played();
    const unknown = run(['restore', '2020-01-01T00-00-00Z-tick1'], config);
    expect(unknown.code).toBe(1);
    expect(unknown.err[0]).toMatch(/^Wiederherstellen fehlgeschlagen: Sicherung 2020-01-01T00-00-00Z-tick1 gibt es nicht in /);
    expect(unknown.err[1]).toBe('Die Dateien des Servers sind unverändert.');
    expect(listBackups(backups)).toHaveLength(1);

    const empty = readConfig({ DATA_FILE: join(tempDir(), 'game.json') });
    expect(run(['restore', 'latest'], empty).err[0]).toMatch(/^Wiederherstellen fehlgeschlagen: Keine Sicherung in /);
  });

  it('kaputtes Set wird vor jeder Änderung erkannt', () => {
    const { config, set, backups } = played();
    writeFileSync(join(backups, set.name, 'game.json'), '{kaputt');
    rmSync(join(backups, set.name, 'game.json.gz'));
    const broken = run(['restore', set.name], config);
    expect(broken.code).toBe(1);
    expect(broken.err[0]).toBe('Wiederherstellen fehlgeschlagen: game.json im Set ist nicht brauchbar (corrupt)');
    expect(tickOf(config.dataFile)).toBe(3);

    const { set: other, backups: otherBackups, config: otherConfig } = played();
    writeFileSync(join(otherBackups, other.name, 'accounts.db.gz'), gzipSync(Buffer.from('keine Datenbank')));
    const badDb = run(['restore', other.name], otherConfig);
    expect(badDb.code).toBe(1);
    expect(badDb.err[0]).toMatch(/^Wiederherstellen fehlgeschlagen: accounts\.db im Set ist keine lesbare Datenbank/);
    expect(rows(otherConfig.accountsFile)).toBe(3);

    // kaputte gzip-Datei: Fehler vor jeder Änderung, keine Zwischendateien
    writeFileSync(join(otherBackups, other.name, 'chat.db.gz'), 'kein gzip');
    rmSync(join(otherBackups, other.name, 'accounts.db.gz'));
    const badGz = run(['restore', other.name], otherConfig);
    expect(badGz.code).toBe(1);
    expect(badGz.err[0]).toMatch(/^Wiederherstellen fehlgeschlagen: chat\.db im Set lässt sich nicht entpacken/);
    expect(rows(otherConfig.chatFile)).toBe(3);
    expect(readdirSync(join(otherConfig.dataFile, '..')).filter((f) => f.endsWith('.restore-tmp'))).toEqual([]);
    expect(listBackups(otherBackups).some((b) => b.beforeRestore)).toBe(false);
  });

  it('Datei fehlt im Set: bleibt unverändert und wird genannt', () => {
    const { config } = played({ withFeedback: false });
    const { code, out } = run(['restore', 'latest'], config);
    expect(code).toBe(0);
    expect(out[1]).toBe('Ersetzt: game.json, accounts.db, push.db, achievements.db, hostility.db, chat.db, seasons.db');
    expect(out[2]).toBe('Nicht im Set, unverändert: feedback.db');
    expect(rows(config.feedbackFile)).toBe(5);
  });

  it('funktioniert auch, wenn der aktuelle Spielstand kaputt ist (der wird roh mitgesichert)', () => {
    const { config, backups } = played();
    writeFileSync(config.dataFile, '{kaputt');
    expect(run(['restore', 'latest'], config).code).toBe(0);
    expect(tickOf(config.dataFile)).toBe(1);
    const before = listBackups(backups).find((b) => b.beforeRestore)!;
    expect(before.tick).toBe(0);
    expect(unpack(join(backups, before.name, 'game.json')).toString('utf8')).toBe('{kaputt');
  });

  it('Sicherungen vor dem Wiederherstellen: nicht rotiert, nicht „latest“, in der Liste markiert', () => {
    const { config, set, backups } = played();
    expect(run(['restore', 'latest'], config).code).toBe(0);
    // drei weitere normale Sets bei BACKUP_KEEP=2: das erste Set fällt weg, die Vorher-Sicherung bleibt
    for (let i = 1; i <= 3; i++) expect(run([], config, T0 + DAY + i * HOUR).code).toBe(0);
    const sets = listBackups(backups);
    expect(sets.filter((b) => !b.beforeRestore)).toHaveLength(2);
    expect(sets.some((b) => b.name === set.name)).toBe(false);
    const before = sets.find((b) => b.beforeRestore)!;
    expect(findBackup(backups, 'latest')?.name).toBe('2026-12-07T07-30-00Z-tick1');
    expect(pruneBackups(backups, 0, T0 + 2 * DAY)).not.toContain(before.name);
    const listed = run(['list'], config).out;
    expect(listed.find((l) => l.startsWith(before.name))).toMatch(/\[vor Wiederherstellung, eigene Rotation\]$/);
    // Phase 138: nach BEFORE_RESTORE_MAX_AGE_MS fällt auch die Vorher-Sicherung weg (Datenschutz)
    expect(pruneBackups(backups, 10, before.at + BEFORE_RESTORE_MAX_AGE_MS)).not.toContain(before.name);
    expect(pruneBackups(backups, 10, before.at + BEFORE_RESTORE_MAX_AGE_MS + 1)).toEqual([before.name]);
    expect(listBackups(backups).some((b) => b.beforeRestore)).toBe(false);
  });

  it('Phase 113: nach jedem Wiederherstellen bleiben die neuesten BACKUP_KEEP_BEFORE_RESTORE Vorher-Sicherungen', () => {
    const { config: base, set, backups } = played();
    expect(readConfig({}).backupKeepBeforeRestore).toBe(5);
    expect(readConfig({ BACKUP_KEEP_BEFORE_RESTORE: '2' }).backupKeepBeforeRestore).toBe(2);
    const config = { ...base, backupKeepBeforeRestore: 2 };
    for (let i = 0; i < 4; i++) expect(run(['restore', set.name], config, T0 + DAY + i * HOUR).code).toBe(0);
    const before = listBackups(backups).filter((b) => b.beforeRestore);
    expect(before.map((b) => b.name)).toEqual(['2026-12-07T07-30-00Z-tick1-before-restore', '2026-12-07T06-30-00Z-tick1-before-restore']);
    // Ein älteres Vorher-Set zurückspielen löscht es nicht, auch wenn es aus der Rotation fiele
    const oldest = before[1]!.name;
    const result = run(['restore', oldest], { ...config, backupKeepBeforeRestore: 1 }, T0 + 2 * DAY);
    expect(result.code).toBe(0);
    expect(result.out.some((l) => l.startsWith('Entfernt (ältere Stände vor dem Wiederherstellen): '))).toBe(true);
    const names = listBackups(backups).filter((b) => b.beforeRestore).map((b) => b.name);
    expect(names).toContain(oldest);
    expect(names).toHaveLength(2);
    expect(pruneBeforeRestore(backups, 0)).toHaveLength(2);
  });

  it('alte, ungepackte Sets lassen sich weiter auflisten und zurückspielen', () => {
    const { config, set, backups } = played();
    // Set wie vor Phase 96: dieselben Dateien, ungepackt
    const old = createBackup(backups, fileSources(config), { now: T0 + HOUR, tick: 3, keep: 10, compress: false });
    expect(readdirSync(join(backups, old.name)).some((f) => f.endsWith('.gz'))).toBe(false);
    const listed = run(['list'], config).out;
    expect(listed.find((l) => l.startsWith(old.name))).toMatch(/\(accounts\.db, achievements\.db, chat\.db, feedback\.db, game\.json, hostility\.db, push\.db, seasons\.db\) {2}\[ungepackt\]$/);
    expect(listed.filter((l) => l.includes('[ungepackt]'))).toHaveLength(1);

    // erst das gepackte Set (Tick 1), dann das ungepackte (Tick 3)
    expect(run(['restore', set.name], config).code).toBe(0);
    expect(tickOf(config.dataFile)).toBe(1);
    expect(rows(config.accountsFile)).toBe(1);
    const { code, out, err } = run(['restore', old.name], config, T0 + 2 * DAY);
    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(out[0]).toBe(`Wiederhergestellt: ${old.name} (Tick 3, 2026-12-06T05:30:00.000Z)`);
    expect(tickOf(config.dataFile)).toBe(3);
    expect(rows(config.accountsFile)).toBe(3);
    // die Vorher-Sicherung ist gepackt
    expect(listBackups(backups).filter((b) => b.beforeRestore).every((b) => b.compressed)).toBe(true);
  });
});
