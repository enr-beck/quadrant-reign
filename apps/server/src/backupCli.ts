/**
 * Sicherungen auf der Kommandozeile (auch während der Server läuft).
 *   npm run backup            jetzt ein Sicherungsset anlegen (Spielstand, Konten, Feedback, Protokoll der Angriffe), danach rotieren
 *   npm run backup -- list    vorhandene Sets, neueste zuerst
 * Dateien und Ordner kommen aus DATA_FILE, ACCOUNTS_FILE, FEEDBACK_FILE, HOSTILITY_FILE, BACKUP_DIR und BACKUP_KEEP, wie beim Server.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createBackup, listBackups, snapshotFileSource, sqliteSource, type BackupSource } from './backup';
import { backupDirFor, readConfig, type ServerConfig } from './config';
import { loadSnapshot } from './storage';

const USAGE = 'Aufruf: npm run backup [-- list]';

/** Die Dateien eines Sets aus den Dateien auf der Platte. */
export function fileSources(config: Pick<ServerConfig, 'dataFile' | 'accountsFile' | 'feedbackFile' | 'hostilityFile'>): BackupSource[] {
  return [
    snapshotFileSource(resolve(config.dataFile)),
    sqliteSource('accounts.db', resolve(config.accountsFile)),
    sqliteSource('feedback.db', resolve(config.feedbackFile)),
    sqliteSource('hostility.db', resolve(config.hostilityFile)),
  ];
}

/** Führt einen Befehl aus; gibt den Exit-Code zurück. Ausgaben über `out`/`err`, damit es testbar ist. */
export function runBackupCommand(args: readonly string[], config: ServerConfig, now: number, out: (line: string) => void, err: (line: string) => void): number {
  const dir = resolve(backupDirFor(config));
  if (args.length === 1 && args[0] === 'list') {
    const sets = listBackups(dir);
    if (sets.length === 0) out(`Noch keine Sicherungen in ${dir}.`);
    for (const s of sets) out(`${s.name}  ${new Date(s.at).toISOString()}  Tick ${s.tick}  ${Math.round(s.bytes / 1024)} KB  (${s.files.join(', ')})`);
    return 0;
  }
  if (args.length > 0) {
    err(USAGE);
    return 2;
  }
  const loaded = loadSnapshot(resolve(config.dataFile));
  const tick = loaded.status === 'ok' ? loaded.snapshot.state.tick : 0;
  try {
    const result = createBackup(dir, fileSources(config), { now, tick, keep: config.backupKeep });
    out(`Sicherung angelegt: ${resolve(dir, result.name)} (${result.files.join(', ')}; ${Math.round(result.bytes / 1024)} KB)`);
    if (result.removed.length > 0) out(`Entfernt (älter als die neuesten ${config.backupKeep}): ${result.removed.join(', ')}`);
    return 0;
  } catch (error) {
    err(`Sicherung fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = runBackupCommand(process.argv.slice(2), readConfig(process.env), Date.now(), console.log, console.error);
  } catch (error: unknown) {
    console.error(error);
    process.exit(1);
  }
}
