/**
 * Sicherungen auf der Kommandozeile.
 *   npm run backup                                    jetzt ein Sicherungsset anlegen (auch bei laufendem Server), danach rotieren
 *   npm run backup -- list                            vorhandene Sets, neueste zuerst
 *   npm run backup -- restore <name|latest>           ein Set zurückspielen (nur bei gestopptem Server)
 *   npm run backup -- restore <name|latest> --game-only   nur Spielstand und Protokoll der Angriffe; Konten, Feedback, Chat und Season-Archiv bleiben
 *   npm run backup -- restore <name|latest> --with-settings   zusätzlich die Server-Einstellungen aus dem Admin-Bereich (Phase 100);
 *                                                          ohne die Option bleiben die aktuellen Einstellungen, damit ein altes Set sie nicht still zurückdreht
 * Dateien und Ordner kommen aus DATA_FILE, ACCOUNTS_FILE, FEEDBACK_FILE, HOSTILITY_FILE, CHAT_FILE, SEASONS_FILE, SETTINGS_FILE, BACKUP_DIR, BACKUP_KEEP und BACKUP_KEEP_BEFORE_RESTORE, wie beim Server.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AccountStore } from './accounts';
import { createBackup, listBackups, RestorePartialError, restoreBackup, SETTINGS_SET_FILE, settingsSource, snapshotFileSource, sqliteSource, type BackupSource, type RestoreTarget } from './backup';
import { backupDirFor, readConfig, type ServerConfig } from './config';
import { withStoredSettings } from './settings';
import { acquireLock, describeHolder, lockFileFor, processAlive } from './lock';
import { loadSnapshot } from './storage';

const USAGE = 'Aufruf: npm run backup [-- list | -- restore <name|latest> [--game-only] [--with-settings]]';
const RESTORE_FLAGS = new Set(['--game-only', '--with-settings']);

/** `backupAccounts` fehlt = true (Phase 153: false bei Welten, die die Kontendatenbank einer anderen Welt mitbenutzen) */
/** Dateien, die sich alle Welten teilen; nur die Welt mit `BACKUP_ACCOUNTS` sichert und ersetzt sie. */
const SHARED_FILES: ReadonlySet<string> = new Set(['accounts.db', 'push.db', 'achievements.db']);

type FileConfig = Pick<ServerConfig, 'dataFile' | 'accountsFile' | 'pushFile' | 'achievementsFile' | 'feedbackFile' | 'hostilityFile' | 'chatFile' | 'seasonsFile' | 'settingsFile'> & Partial<Pick<ServerConfig, 'backupAccounts'>>;

/** Die Dateien eines Sets aus den Dateien auf der Platte. */
export function fileSources(config: FileConfig): BackupSource[] {
  return [
    snapshotFileSource(resolve(config.dataFile)),
    // Push-Abos (Phase 158) und Achievements (Phase 170) gehören zu den Konten und werden mit ihnen gesichert
    ...(config.backupAccounts === false
      ? []
      : [
          sqliteSource('accounts.db', resolve(config.accountsFile)),
          sqliteSource('push.db', resolve(config.pushFile)),
          sqliteSource('achievements.db', resolve(config.achievementsFile)),
        ]),
    sqliteSource('feedback.db', resolve(config.feedbackFile)),
    sqliteSource('hostility.db', resolve(config.hostilityFile)),
    sqliteSource('chat.db', resolve(config.chatFile)),
    sqliteSource('seasons.db', resolve(config.seasonsFile)),
    settingsSource(resolve(config.settingsFile)),
  ];
}

/**
 * Was zurückgespielt wird: alles oder nur Spielstand und Protokoll der Angriffe (das zum Spielstand gehört); der Chat bleibt dann wie Konten und Feedback.
 * Die Server-Einstellungen nur mit `withSettings` (Phase 100).
 */
export function restoreTargets(config: FileConfig, gameOnly: boolean, withSettings = false): RestoreTarget[] {
  const targets: RestoreTarget[] = [
    { name: 'game.json', file: resolve(config.dataFile), kind: 'snapshot' },
    { name: 'accounts.db', file: resolve(config.accountsFile), kind: 'sqlite' },
    { name: 'push.db', file: resolve(config.pushFile), kind: 'sqlite' },
    { name: 'achievements.db', file: resolve(config.achievementsFile), kind: 'sqlite' },
    { name: 'feedback.db', file: resolve(config.feedbackFile), kind: 'sqlite' },
    { name: 'hostility.db', file: resolve(config.hostilityFile), kind: 'sqlite' },
    { name: 'chat.db', file: resolve(config.chatFile), kind: 'sqlite' },
    { name: 'seasons.db', file: resolve(config.seasonsFile), kind: 'sqlite' },
  ];
  const own = config.backupAccounts === false ? targets.filter((t) => !SHARED_FILES.has(t.name)) : targets;
  const chosen = gameOnly ? own.filter((t) => t.name === 'game.json' || t.name === 'hostility.db') : own;
  return withSettings ? [...chosen, { name: SETTINGS_SET_FILE, file: resolve(config.settingsFile), kind: 'settings' }] : chosen;
}

/** Für Tests: eigene PID und Prüfung, ob ein Prozess läuft. */
export interface CommandDeps {
  pid?: number;
  alive?: (pid: number) => boolean;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Reserve beim Zurückspielen der Konten (Phase 167): Seit der Sicherung vergebene Nummern stehen in der ersetzten Datei;
 * ist sie nicht lesbar, deckt der Zuschlag sie ab.
 */
const ACCOUNT_ID_MARGIN = 1000;

/** Höchste vergebene Kontonummer der vorhandenen Datei; 0, wenn sie fehlt oder unlesbar ist (der Grund fürs Zurückspielen). */
function lastAccountId(file: string): number {
  if (!existsSync(file)) return 0;
  try {
    return AccountStore.lastIdIn(file);
  } catch {
    return 0;
  }
}

function reserveAccountIds(file: string, lastId: number): void {
  const store = AccountStore.open(file);
  try {
    store.reserveIds(Math.max(lastId, store.lastId()) + ACCOUNT_ID_MARGIN);
  } finally {
    store.close();
  }
}

function restoreCommand(args: readonly string[], config: ServerConfig, now: number, out: (line: string) => void, err: (line: string) => void, deps: CommandDeps): number {
  const flags = args.filter((a) => a.startsWith('--'));
  const names = args.filter((a) => !a.startsWith('--'));
  if (names.length !== 1 || flags.some((f) => !RESTORE_FLAGS.has(f))) {
    err(USAGE);
    err('Vorhandene Sicherungen zeigt: npm run backup -- list');
    return 2;
  }
  const gameOnly = flags.includes('--game-only');
  const withSettings = flags.includes('--with-settings');
  const dir = resolve(backupDirFor(config));
  const dataFile = resolve(config.dataFile);
  const lockFile = lockFileFor(dataFile);
  const lock = acquireLock(lockFile, { pid: deps.pid ?? process.pid, role: 'restore', startedAt: now }, deps.alive ?? processAlive);
  if (!lock.ok) {
    err(`Wiederherstellen abgebrochen: ${describeHolder(lock.holder)} nutzt ${dataFile}. Erst den Server beenden.`);
    return 1;
  }
  const lastId = lastAccountId(resolve(config.accountsFile));
  try {
    const result = restoreBackup(dir, names[0]!, restoreTargets(config, gameOnly, withSettings), {
      now,
      keep: config.backupKeep,
      keepBeforeRestore: config.backupKeepBeforeRestore,
    });
    out(`Wiederhergestellt: ${result.set.name} (Tick ${result.set.tick}, ${new Date(result.set.at).toISOString()})`);
    out(`Ersetzt: ${result.replaced.join(', ')}`);
    if (result.missing.length > 0) out(`Nicht im Set, unverändert: ${result.missing.join(', ')}`);
    if (gameOnly) out('Konten, Feedback, Chat und Season-Archiv bleiben auf dem aktuellen Stand (--game-only).');
    if (!withSettings) out('Server-Einstellungen bleiben auf dem aktuellen Stand (zurückspielen mit --with-settings).');
    if (config.worldsFile !== null && result.replaced.includes('accounts.db')) {
      out('Die Kontendatenbank gilt für alle Welten (Phase 153): laufende Welten danach ebenfalls neu starten, sonst schreiben sie in die alte Datei.');
    }
    if (result.before) {
      out(`Vorheriger Stand gesichert: ${result.before.name} (die neuesten ${config.backupKeepBeforeRestore} dieser Art bleiben)`);
      out(`Rückgängig machen: npm run backup -- restore ${result.before.name}`);
    }
    if (result.removedBeforeRestore.length > 0) out(`Entfernt (ältere Stände vor dem Wiederherstellen): ${result.removedBeforeRestore.join(', ')}`);
    if (result.replaced.includes('accounts.db')) {
      reserveAccountIds(resolve(config.accountsFile), lastId);
      out('Neue Konten bekommen nur Nummern, die noch nie vergeben waren (Phase 167).');
    }
    out('Jetzt den Server starten.');
    return 0;
  } catch (error) {
    err(`Wiederherstellen fehlgeschlagen: ${message(error)}`);
    if (error instanceof RestorePartialError) {
      err('ACHTUNG: Die Dateien sind nur zum Teil ersetzt. Server nicht starten.');
      if (error.before) err(`Vorheriger Stand: npm run backup -- restore ${error.before}`);
    } else {
      err('Die Dateien des Servers sind unverändert.');
    }
    return 1;
  } finally {
    lock.release();
  }
}

/** Führt einen Befehl aus; gibt den Exit-Code zurück. Ausgaben über `out`/`err`, damit es testbar ist. */
export function runBackupCommand(
  args: readonly string[],
  config: ServerConfig,
  now: number,
  out: (line: string) => void,
  err: (line: string) => void,
  deps: CommandDeps = {},
): number {
  const dir = resolve(backupDirFor(config));
  if (args.length === 1 && args[0] === 'list') {
    const sets = listBackups(dir);
    if (sets.length === 0) out(`Noch keine Sicherungen in ${dir}.`);
    for (const s of sets) {
      const note = (s.compressed ? '' : '  [ungepackt]') + (s.beforeRestore ? '  [vor Wiederherstellung, eigene Rotation]' : '');
      out(`${s.name}  ${new Date(s.at).toISOString()}  Tick ${s.tick}  ${Math.round(s.bytes / 1024)} KB  (${s.files.join(', ')})${note}`);
    }
    return 0;
  }
  if (args[0] === 'restore') return restoreCommand(args.slice(1), config, now, out, err, deps);
  if (args.length > 0) {
    err(USAGE);
    return 2;
  }
  const loaded = loadSnapshot(resolve(config.dataFile));
  const tick = loaded.status === 'ok' ? loaded.snapshot.state.tick : 0;
  try {
    const result = createBackup(dir, fileSources(config), { now, tick, keep: config.backupKeep });
    out(`Sicherung angelegt: ${resolve(dir, result.name)} (${result.files.join(', ')}; ${Math.round(result.bytes / 1024)} KB gepackt aus ${Math.round(result.rawBytes / 1024)} KB)`);
    if (result.removed.length > 0) out(`Entfernt (älter als die neuesten ${config.backupKeep}): ${result.removed.join(', ')}`);
    return 0;
  } catch (error) {
    err(`Sicherung fehlgeschlagen: ${message(error)}`);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = runBackupCommand(process.argv.slice(2), withStoredSettings(readConfig(process.env), console.error), Date.now(), console.log, console.error);
  } catch (error: unknown) {
    console.error(error);
    process.exit(1);
  }
}
