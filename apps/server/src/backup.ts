/**
 * Sicherungssets: je Sicherung ein Ordner `<Zeit UTC>-tick<N>` mit Spielstand und Datenbanken.
 * Geschrieben wird erst in `<Name>.tmp`, dann umbenannt – ein Absturz hinterlässt kein halbes Set.
 * Die Rotation löscht nur Ordner im eigenen Namensschema; fremde Dateien im Ordner bleiben.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RoomSnapshot } from './room';
import { loadSnapshot } from './storage';

/** `2026-12-06T04-30-00Z-tick1234`, bei Namensgleichheit mit `-2`, `-3` … */
const BACKUP_NAME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})Z-tick(\d+)(?:-\d+)?$/;
/** Liegengebliebene `.tmp`-Ordner erst nach dieser Zeit entfernen (ein anderer Prozess könnte gerade sichern) */
export const STALE_TMP_MS = 60 * 60 * 1000;

export function backupName(now: number, tick: number): string {
  const iso = new Date(now).toISOString().slice(0, 19).replace(/:/g, '-');
  return `${iso}Z-tick${tick}`;
}

/** Eine Datei des Sets: Name im Ordner und wie sie geschrieben wird. Fehlt die Quelle, liefert `write` false. */
export interface BackupSource {
  name: string;
  write: (target: string) => boolean;
}

/** Spielstand aus dem Speicher des Servers. */
export function snapshotSource(snapshot: () => RoomSnapshot): BackupSource {
  return {
    name: 'game.json',
    write: (target) => {
      writeFileSync(target, JSON.stringify(snapshot()));
      return true;
    },
  };
}

/** Spielstand-Datei (Kommandozeile): wird vorher geprüft, damit kein kaputter Stand als Sicherung gilt. */
export function snapshotFileSource(file: string): BackupSource {
  return {
    name: 'game.json',
    write: (target) => {
      const loaded = loadSnapshot(file);
      if (loaded.status === 'none') return false;
      if (loaded.status !== 'ok') throw new Error(`Spielstand ${file} ist nicht lesbar (${loaded.status})`);
      copyFileSync(file, target);
      return true;
    },
  };
}

/** SQLite-Datenbank über `VACUUM INTO`: konsistente Kopie auch bei laufendem Server, ohne WAL-Dateien. */
export function sqliteSource(name: string, file: string): BackupSource {
  return {
    name,
    write: (target) => {
      if (!existsSync(file)) return false;
      const db = new DatabaseSync(file, { readOnly: true });
      try {
        db.prepare('VACUUM INTO ?').run(target);
      } finally {
        db.close();
      }
      return true;
    },
  };
}

export interface BackupInfo {
  name: string;
  /** Zeitpunkt aus dem Namen (ms seit Epoche) */
  at: number;
  tick: number;
  files: string[];
  bytes: number;
}

export interface BackupResult extends BackupInfo {
  ms: number;
  /** durch die Rotation gelöschte Sets */
  removed: string[];
}

function parseName(name: string): { at: number; tick: number } | null {
  const m = BACKUP_NAME.exec(name);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, tick] = m;
  return { at: Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)), tick: Number(tick) };
}

function setInfo(dir: string, name: string): BackupInfo | null {
  const parsed = parseName(name);
  const path = join(dir, name);
  if (!parsed || !statSync(path).isDirectory()) return null;
  const files = readdirSync(path).sort();
  const bytes = files.reduce((sum, f) => sum + statSync(join(path, f)).size, 0);
  return { name, ...parsed, files, bytes };
}

/** Alle Sets im eigenen Namensschema, neueste zuerst. */
export function listBackups(dir: string): BackupInfo[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => setInfo(dir, name))
    .filter((info): info is BackupInfo => info !== null)
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

/** Behält die neuesten `keep` Sets; entfernt ältere und alte `.tmp`-Ordner. Gibt die gelöschten Namen zurück. */
export function pruneBackups(dir: string, keep: number, now: number): string[] {
  const removed: string[] = [];
  for (const info of listBackups(dir).slice(keep)) {
    rmSync(join(dir, info.name), { recursive: true, force: true });
    removed.push(info.name);
  }
  if (!existsSync(dir)) return removed;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.tmp') || !parseName(name.slice(0, -4))) continue;
    const path = join(dir, name);
    if (now - statSync(path).mtimeMs > STALE_TMP_MS) {
      rmSync(path, { recursive: true, force: true });
      removed.push(name);
    }
  }
  return removed;
}

/** Legt ein Set an und rotiert danach. Wirft bei Fehlern; ein halbes Set bleibt nicht zurück. */
export function createBackup(
  dir: string,
  sources: readonly BackupSource[],
  options: { now: number; tick: number; keep: number; clock?: () => number },
): BackupResult {
  const clock = options.clock ?? (() => performance.now());
  const started = clock();
  mkdirSync(dir, { recursive: true });
  const base = backupName(options.now, options.tick);
  let name = base;
  for (let n = 2; existsSync(join(dir, name)) || existsSync(join(dir, `${name}.tmp`)); n++) name = `${base}-${n}`;
  const tmp = join(dir, `${name}.tmp`);
  mkdirSync(tmp);
  try {
    let written = 0;
    for (const source of sources) if (source.write(join(tmp, source.name))) written++;
    if (written === 0) throw new Error('Nichts zu sichern: keine der Dateien ist vorhanden');
    renameSync(tmp, join(dir, name));
  } catch (error) {
    rmSync(tmp, { recursive: true, force: true });
    throw error;
  }
  const info = setInfo(dir, name)!;
  const removed = pruneBackups(dir, options.keep, options.now);
  return { ...info, ms: clock() - started, removed };
}

export interface BackupStatus {
  /** Zeitpunkt des letzten Versuchs (ms seit Epoche) */
  at: number;
  ok: boolean;
  name: string | null;
  error: string | null;
}

/** Sicherungen des laufenden Servers: Ergebnis merken, Fehler melden statt werfen. */
export class BackupService {
  private last: BackupStatus | null = null;

  constructor(
    private readonly options: {
      dir: string;
      keep: number;
      sources: () => readonly BackupSource[];
      tick: () => number;
      now?: () => number;
      log?: (message: string) => void;
    },
  ) {}

  run(): BackupStatus {
    const now = (this.options.now ?? Date.now)();
    const log = this.options.log ?? (() => {});
    try {
      const result = createBackup(this.options.dir, this.options.sources(), { now, tick: this.options.tick(), keep: this.options.keep });
      const removed = result.removed.length > 0 ? `, ${result.removed.length} alte entfernt` : '';
      log(`Sicherung angelegt: ${result.name} (${Math.round(result.bytes / 1024)} KB, ${Math.round(result.ms)} ms${removed})`);
      this.last = { at: now, ok: true, name: result.name, error: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log(`FEHLER bei der Sicherung: ${message}`);
      this.last = { at: now, ok: false, name: null, error: message };
    }
    return this.last;
  }

  status(): BackupStatus | null {
    return this.last;
  }
}
