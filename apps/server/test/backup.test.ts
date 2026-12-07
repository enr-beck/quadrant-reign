import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  BackupService,
  backupName,
  createBackup,
  listBackups,
  pruneBackups,
  snapshotFileSource,
  snapshotSource,
  sqliteSource,
  STALE_TMP_MS,
  type BackupSource,
} from '../src/backup';
import { fileSources, runBackupCommand } from '../src/backupCli';
import { backupDirFor, readConfig } from '../src/config';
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
    expect(JSON.parse(readFileSync(join(set, 'game.json'), 'utf8')).state.tick).toBe(0);
    const copy = new DatabaseSync(join(set, 'accounts.db'), { readOnly: true });
    expect(copy.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 3 });
    copy.close();
    expect(readdirSync(set).some((f) => f.endsWith('-wal'))).toBe(false);
    expect(result.bytes).toBeGreaterThan(0);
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
    expect(lines[0]).toMatch(/^Sicherung angelegt: 2026-12-06T04-30-00Z-tick0 \(\d+ KB, \d+ ms\)$/);
    fail = true;
    expect(service.run()).toEqual({ at: T0, ok: false, name: null, error: 'kein Platz' });
    expect(service.status()?.ok).toBe(false);
    expect(lines[1]).toBe('FEHLER bei der Sicherung: kein Platz');
  });
});

describe('npm run backup', () => {
  function setup() {
    const dir = tempDir();
    const config = readConfig({ DATA_FILE: join(dir, 'game.json'), ACCOUNTS_FILE: join(dir, 'accounts.db'), FEEDBACK_FILE: join(dir, 'feedback.db'), HOSTILITY_FILE: join(dir, 'hostility.db'), BACKUP_KEEP: '2' });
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
    expect(out[0]).toMatch(/Sicherung angelegt: .*2026-12-06T04-30-00Z-tick1 \(accounts\.db, game\.json; \d+ KB\)/);
    expect(out.at(-1)).toBe('Entfernt (älter als die neuesten 2): 2026-12-06T04-30-00Z-tick1');
    const listed: string[] = [];
    expect(runBackupCommand(['list'], config, T0, (l) => listed.push(l), () => {})).toBe(0);
    expect(listed).toHaveLength(2);
    expect(listed[0]).toMatch(/^2026-12-06T06-30-00Z-tick1 {2}2026-12-06T06:30:00\.000Z {2}Tick 1 {2}\d+ KB {2}\(accounts\.db, game\.json\)$/);
    expect(readdirSync(join(dir, 'backups'))).toHaveLength(2);
    expect(fileSources(config).map((s) => s.name)).toEqual(['game.json', 'accounts.db', 'feedback.db', 'hostility.db']);
  });

  it('meldet Fehler und falsche Aufrufe', () => {
    const { config } = setup();
    writeFileSync(config.dataFile, '{kaputt');
    const err: string[] = [];
    expect(runBackupCommand([], config, T0, () => {}, (l) => err.push(l))).toBe(1);
    expect(err[0]).toMatch(/^Sicherung fehlgeschlagen: Spielstand .* ist nicht lesbar \(corrupt\)$/);
    expect(runBackupCommand(['restore'], config, T0, () => {}, (l) => err.push(l))).toBe(2);
    expect(err[1]).toBe('Aufruf: npm run backup [-- list]');
    const empty = readConfig({ DATA_FILE: join(tempDir(), 'game.json') });
    const out: string[] = [];
    expect(runBackupCommand(['list'], empty, T0, (l) => out.push(l), () => {})).toBe(0);
    expect(out[0]).toMatch(/^Noch keine Sicherungen in /);
  });
});
