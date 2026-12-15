/**
 * Sicherungssets: je Sicherung ein Ordner `<Zeit UTC>-tick<N>` mit Spielstand und Datenbanken.
 * Geschrieben wird erst in `<Name>.tmp`, dann umbenannt – ein Absturz hinterlässt kein halbes Set.
 * Die Rotation löscht nur Ordner im eigenen Namensschema; fremde Dateien im Ordner bleiben.
 * Seit Phase 96 liegt jede Datei gzip-gepackt im Set (`game.json.gz`, `accounts.db.gz` …); ältere, ungepackte
 * Sets lassen sich weiter auflisten und zurückspielen.
 */
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { RoomSnapshot } from './room';
import { parseStoredSettings } from './settings';
import { loadSnapshot } from './storage';

/**
 * `2026-12-06T04-30-00Z-tick1234`, bei Namensgleichheit mit `-2`, `-3` …
 * Sicherungen vor dem Wiederherstellen heißen `…-tick1234-before-restore`; sie zählen nicht zur normalen Rotation,
 * von ihnen bleiben nach jedem Wiederherstellen die neuesten `keepBeforeRestore` (Phase 113) und höchstens
 * `BEFORE_RESTORE_MAX_AGE_MS` lang (Phase 138, Datenschutz: gelöschte Konten sollen nicht beliebig lange in Sicherungen stecken).
 */
const BACKUP_NAME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})Z-tick(\d+)(-before-restore)?(?:-\d+)?$/;
const BEFORE_RESTORE = '-before-restore';
/** Liegengebliebene `.tmp`-Ordner erst nach dieser Zeit entfernen (ein anderer Prozess könnte gerade sichern) */
export const STALE_TMP_MS = 60 * 60 * 1000;
/** Sicherungen vor einem Wiederherstellen höchstens so lange behalten (Phase 138; die Datenschutzerklärung nennt 14 Tage) */
export const BEFORE_RESTORE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

/** Endung gepackter Dateien im Set. */
export const GZIP_SUFFIX = '.gz';
/** Größe der Abschnitte beim Packen: begrenzt den Speicherbedarf auch bei großen Datenbanken. */
const GZIP_CHUNK_BYTES = 16 * 1024 * 1024;

/**
 * Packt `file` nach `file.gz` und löscht das Original. Jeder Abschnitt wird ein eigenes gzip-Glied;
 * `gunzip`, `zcat` und `zlib` lesen aufeinanderfolgende Glieder als eine Datei.
 */
export function gzipFile(file: string, chunkBytes = GZIP_CHUNK_BYTES): void {
  const input = openSync(file, 'r');
  let output: number | null = null;
  try {
    output = openSync(file + GZIP_SUFFIX, 'w');
    const chunk = Buffer.allocUnsafe(chunkBytes);
    let written = false;
    for (let n = readSync(input, chunk); n > 0; n = readSync(input, chunk)) {
      writeSync(output, gzipSync(chunk.subarray(0, n)));
      written = true;
    }
    if (!written) writeSync(output, gzipSync(Buffer.alloc(0)));
  } catch (error) {
    if (output !== null) closeSync(output);
    output = null;
    rmSync(file + GZIP_SUFFIX, { force: true });
    throw error;
  } finally {
    closeSync(input);
    if (output !== null) closeSync(output);
  }
  rmSync(file);
}

/** Pfad einer Datei im Set: gepackt (`<name>.gz`) oder, bei älteren Sets, ungepackt; null, wenn sie fehlt. */
export function setFilePath(setDir: string, name: string): string | null {
  const packed = join(setDir, name + GZIP_SUFFIX);
  if (existsSync(packed)) return packed;
  const plain = join(setDir, name);
  return existsSync(plain) ? plain : null;
}

/** Schreibt eine Datei des Sets entpackt nach `target`. */
function extractSetFile(source: string, target: string): void {
  if (source.endsWith(GZIP_SUFFIX)) writeFileSync(target, gunzipSync(readFileSync(source)));
  else copyFileSync(source, target);
}

/** Name der Datei im Set ohne die Endung `.gz` (so heißt sie auch beim Zurückspielen). */
function logicalName(file: string): string {
  return file.endsWith(GZIP_SUFFIX) ? file.slice(0, -GZIP_SUFFIX.length) : file;
}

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

/** Name der Server-Einstellungen im Set (Phase 100) */
export const SETTINGS_SET_FILE = 'settings.json';

/** Lesbare Einstellungsdatei (Phase 100)? Unbekannte oder ungültige Einträge stören nicht, die fallen beim Laden weg. */
function isSettingsFile(file: string): boolean {
  try {
    return parseStoredSettings(JSON.parse(readFileSync(file, 'utf8')), () => {}) !== null;
  } catch {
    return false;
  }
}

/** Server-Einstellungen aus dem Admin-Bereich (Phase 100); fehlt die Datei, gibt es nichts zu sichern. */
export function settingsSource(file: string): BackupSource {
  return {
    name: SETTINGS_SET_FILE,
    write: (target) => {
      if (!existsSync(file)) return false;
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
  /** vor einem Wiederherstellen angelegt; fällt nicht unter die Rotation */
  beforeRestore: boolean;
  /** Dateien des Sets, ohne die Endung `.gz` */
  files: string[];
  /** Platz auf der Platte */
  bytes: number;
  /** Dateien liegen gepackt vor (seit Phase 96); false bei älteren Sets */
  compressed: boolean;
}

export interface BackupResult extends BackupInfo {
  /** Größe der Dateien vor dem Packen */
  rawBytes: number;
  ms: number;
  /** durch die Rotation gelöschte Sets */
  removed: string[];
}

function parseName(name: string): { at: number; tick: number; beforeRestore: boolean } | null {
  const m = BACKUP_NAME.exec(name);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, tick, before] = m;
  return {
    at: Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)),
    tick: Number(tick),
    beforeRestore: before !== undefined,
  };
}

function setInfo(dir: string, name: string): BackupInfo | null {
  const parsed = parseName(name);
  const path = join(dir, name);
  if (!parsed || !statSync(path).isDirectory()) return null;
  const stored = readdirSync(path);
  const bytes = stored.reduce((sum, f) => sum + statSync(join(path, f)).size, 0);
  const files = stored.map(logicalName).sort();
  return { name, ...parsed, files, bytes, compressed: stored.some((f) => f.endsWith(GZIP_SUFFIX)) };
}

/** Alle Sets im eigenen Namensschema, neueste zuerst. */
export function listBackups(dir: string): BackupInfo[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => setInfo(dir, name))
    .filter((info): info is BackupInfo => info !== null)
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

/**
 * Behält die neuesten `keep` Sets; entfernt ältere und alte `.tmp`-Ordner. Gibt die gelöschten Namen zurück.
 * Sicherungen vor einem Wiederherstellen zählen nicht mit; sie fallen erst nach `beforeRestoreMaxAgeMs` weg.
 */
export function pruneBackups(dir: string, keep: number, now: number, beforeRestoreMaxAgeMs = BEFORE_RESTORE_MAX_AGE_MS): string[] {
  const removed: string[] = [];
  const sets = listBackups(dir);
  const expired = sets.filter((b) => b.beforeRestore && now - b.at > beforeRestoreMaxAgeMs);
  for (const info of [...sets.filter((b) => !b.beforeRestore).slice(keep), ...expired]) {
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

/**
 * Behält die neuesten `keep` Sicherungen vor einem Wiederherstellen (Phase 113); `protect` (das gerade
 * zurückgespielte Set) bleibt in jedem Fall. Gibt die gelöschten Namen zurück.
 */
export function pruneBeforeRestore(dir: string, keep: number, protect?: string): string[] {
  const removed: string[] = [];
  for (const info of listBackups(dir).filter((b) => b.beforeRestore).slice(keep)) {
    if (info.name === protect) continue;
    rmSync(join(dir, info.name), { recursive: true, force: true });
    removed.push(info.name);
  }
  return removed;
}

/**
 * Legt ein Set an und rotiert danach. Wirft bei Fehlern; ein halbes Set bleibt nicht zurück.
 * Die Dateien werden erst geschrieben, dann einzeln gepackt (`compress: false` nur für Tests alter Sets).
 */
export function createBackup(
  dir: string,
  sources: readonly BackupSource[],
  options: { now: number; tick: number; keep: number; clock?: () => number; beforeRestore?: boolean; compress?: boolean },
): BackupResult {
  const clock = options.clock ?? (() => performance.now());
  const started = clock();
  mkdirSync(dir, { recursive: true });
  const base = backupName(options.now, options.tick) + (options.beforeRestore ? BEFORE_RESTORE : '');
  let name = base;
  for (let n = 2; existsSync(join(dir, name)) || existsSync(join(dir, `${name}.tmp`)); n++) name = `${base}-${n}`;
  const tmp = join(dir, `${name}.tmp`);
  mkdirSync(tmp);
  let rawBytes = 0;
  try {
    let written = 0;
    for (const source of sources) if (source.write(join(tmp, source.name))) written++;
    if (written === 0) throw new Error('Nichts zu sichern: keine der Dateien ist vorhanden');
    for (const file of readdirSync(tmp)) {
      rawBytes += statSync(join(tmp, file)).size;
      if (options.compress !== false) gzipFile(join(tmp, file));
    }
    renameSync(tmp, join(dir, name));
  } catch (error) {
    rmSync(tmp, { recursive: true, force: true });
    throw error;
  }
  const info = setInfo(dir, name)!;
  const removed = pruneBackups(dir, options.keep, options.now);
  return { ...info, rawBytes, ms: clock() - started, removed };
}

// ---------------------------------------------------------------------------
// Wiederherstellen (nur bei gestopptem Server, siehe backupCli.ts)
// ---------------------------------------------------------------------------

/** Eine Datei, die aus einem Set zurückgespielt werden kann: Name im Set und Ziel auf der Platte. */
export interface RestoreTarget {
  name: string;
  file: string;
  /** `settings`: Server-Einstellungen (Phase 100), nur auf Wunsch zurückgespielt */
  kind: 'snapshot' | 'sqlite' | 'settings';
}

export interface RestoreResult {
  set: BackupInfo;
  /** ersetzte Dateien (Namen im Set) */
  replaced: string[];
  /** fehlen im Set, Ziel bleibt unverändert */
  missing: string[];
  /** Sicherung des Stands vor dem Zurückspielen; null, wenn es noch nichts zu sichern gab */
  before: BackupResult | null;
  /** entfernte ältere Sicherungen „…-before-restore“ (Phase 113) */
  removedBeforeRestore: string[];
}

const WAL_SUFFIXES = ['-wal', '-shm'] as const;

/** Das Set mit diesem Namen; `latest` ist das neueste Set ohne die Sicherungen vor einem Wiederherstellen. */
export function findBackup(dir: string, name: string): BackupInfo | null {
  const sets = listBackups(dir);
  if (name === 'latest') return sets.find((s) => !s.beforeRestore) ?? null;
  return sets.find((s) => s.name === name) ?? null;
}

/** Wirft mit verständlicher Meldung, wenn eine Datei des Sets nicht brauchbar ist. */
function checkSetFile(path: string, target: RestoreTarget): void {
  if (target.kind === 'snapshot') {
    const loaded = loadSnapshot(path);
    if (loaded.status !== 'ok') throw new Error(`${target.name} im Set ist nicht brauchbar (${loaded.status})`);
    return;
  }
  if (target.kind === 'settings') {
    if (!isSettingsFile(path)) throw new Error(`${target.name} im Set ist nicht lesbar`);
    return;
  }
  let result: string;
  try {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const rows = db.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[];
      result = rows.map((r) => r.integrity_check).join('; ');
    } finally {
      db.close();
    }
  } catch (error) {
    throw new Error(`${target.name} im Set ist keine lesbare Datenbank (${error instanceof Error ? error.message : String(error)})`);
  }
  if (result !== 'ok') throw new Error(`${target.name} im Set ist beschädigt (${result})`);
}

/**
 * Aktuelle Dateien unverändert ins Vorher-Set kopieren – auch wenn sie kaputt sind, denn gerade dann
 * wird oft zurückgespielt. Datenbanken möglichst über `VACUUM INTO`, sonst roh mit ihren WAL-Dateien.
 */
function currentFileSource(target: RestoreTarget): BackupSource {
  return {
    name: target.name,
    write: (out) => {
      if (!existsSync(target.file)) return false;
      if (target.kind === 'sqlite') {
        try {
          return sqliteSource(target.name, target.file).write(out);
        } catch {
          rmSync(out, { force: true });
          for (const suffix of WAL_SUFFIXES) if (existsSync(target.file + suffix)) copyFileSync(target.file + suffix, out + suffix);
        }
      }
      copyFileSync(target.file, out);
      return true;
    },
  };
}

/**
 * Spielt ein Set zurück. Der Aufrufer stellt sicher, dass kein Server läuft (Sperrdatei).
 * Ablauf: alle Dateien des Sets entpackt neben die Ziele legen und prüfen → aktuellen Stand sichern (ohne Rotation) →
 * erst dann WAL-Dateien der Ziele entfernen und umbenennen. Ein Fehler beim Entpacken, Prüfen oder Sichern ändert nichts.
 * Gepackte und ältere, ungepackte Sets werden gleich behandelt.
 */
export function restoreBackup(
  dir: string,
  name: string,
  targets: readonly RestoreTarget[],
  options: { now: number; keep: number; keepBeforeRestore?: number },
): RestoreResult {
  const set = findBackup(dir, name);
  if (!set) throw new Error(name === 'latest' ? `Keine Sicherung in ${dir}` : `Sicherung ${name} gibt es nicht in ${dir}`);
  const setDir = join(dir, set.name);
  const present = targets.filter((t) => set.files.includes(t.name));
  const missing = targets.filter((t) => !set.files.includes(t.name)).map((t) => t.name);
  if (!present.some((t) => t.kind === 'snapshot')) throw new Error(`Im Set ${set.name} fehlt der Spielstand (game.json)`);

  // erst alles entpackt neben die Ziele legen und prüfen; ein Fehler hier ändert nichts
  const staged: { target: RestoreTarget; tmp: string }[] = [];
  let before: BackupResult | null;
  try {
    for (const target of present) {
      mkdirSync(dirname(target.file), { recursive: true });
      const tmp = `${target.file}.restore-tmp`;
      staged.push({ target, tmp });
      try {
        extractSetFile(setFilePath(setDir, target.name)!, tmp);
      } catch (error) {
        throw new Error(`${target.name} im Set lässt sich nicht entpacken (${error instanceof Error ? error.message : String(error)})`);
      }
      checkSetFile(tmp, target);
    }

    const snapshotTarget = targets.find((t) => t.kind === 'snapshot');
    const current = snapshotTarget ? loadSnapshot(snapshotTarget.file) : null;
    const tick = current?.status === 'ok' ? current.snapshot.state.tick : 0;
    before = targets.some((t) => existsSync(t.file))
      ? createBackup(dir, targets.map(currentFileSource), { now: options.now, tick, keep: options.keep, beforeRestore: true })
      : null;
  } catch (error) {
    for (const s of staged) rmSync(s.tmp, { force: true });
    throw error;
  }
  const replaced: string[] = [];
  try {
    for (const { target, tmp } of staged) {
      // alte WAL-Dateien zuerst weg: sie gehören zur alten Datenbank und würden die neue verfälschen
      for (const suffix of WAL_SUFFIXES) rmSync(target.file + suffix, { force: true });
      renameSync(tmp, target.file);
      replaced.push(target.name);
      for (const suffix of WAL_SUFFIXES) {
        const walFile = setFilePath(setDir, target.name + suffix);
        if (walFile) extractSetFile(walFile, target.file + suffix);
      }
    }
  } catch (error) {
    for (const s of staged) rmSync(s.tmp, { force: true });
    throw new RestorePartialError(error, replaced, before?.name ?? null);
  }
  // Erst nach dem vollständigen Zurückspielen rotieren: das zurückgespielte Set wird dabei nicht gelöscht
  const removedBeforeRestore = options.keepBeforeRestore === undefined ? [] : pruneBeforeRestore(dir, options.keepBeforeRestore, set.name);
  return { set, replaced, missing, before, removedBeforeRestore };
}

/** Fehler beim Ersetzen, nachdem schon Dateien getauscht wurden: Der Stand ist gemischt. */
export class RestorePartialError extends Error {
  constructor(
    cause: unknown,
    readonly replaced: string[],
    readonly before: string | null,
  ) {
    super(`Fehler beim Ersetzen (${cause instanceof Error ? cause.message : String(cause)}); schon ersetzt: ${replaced.join(', ') || 'nichts'}`);
  }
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
    private options: {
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
      log(`Sicherung angelegt: ${result.name} (${Math.round(result.bytes / 1024)} KB gepackt aus ${Math.round(result.rawBytes / 1024)} KB, ${Math.round(result.ms)} ms${removed})`);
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

  /** Zahl behaltener Sets ändern (Admin-Einstellungen, Phase 100); ältere fallen bei der nächsten Sicherung weg. */
  setKeep(keep: number): void {
    this.options = { ...this.options, keep };
  }
}
