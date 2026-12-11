/**
 * Sperrdatei neben dem Spielstand (`<DATA_FILE>.lock`): Solange ein Server, ein Wiederherstellen oder ein Season-Abschluss läuft,
 * darf kein zweiter Prozess dieselben Dateien ändern. Die Datei enthält PID, Rolle und Startzeit.
 * Bleibt sie nach einem Absturz liegen, gilt sie als verwaist, sobald es den Prozess nicht mehr gibt.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

export type LockRole = 'server' | 'restore' | 'season';

export interface LockHolder {
  pid: number;
  role: LockRole;
  /** ms seit Epoche */
  startedAt: number;
  port?: number;
}

export type AcquireResult = { ok: true; release: () => void } | { ok: false; holder: LockHolder };

/** Prüft, ob ein Prozess mit dieser PID läuft (Signal 0 prüft nur, ohne etwas zu senden). */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: Prozess existiert, gehört aber einem anderen Benutzer
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export const lockFileFor = (dataFile: string) => `${dataFile}.lock`;

function parseHolder(text: string): LockHolder | null {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { pid, role, startedAt, port } = value as Record<string, unknown>;
    if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return null;
    if (role !== 'server' && role !== 'restore' && role !== 'season') return null;
    if (typeof startedAt !== 'number') return null;
    return { pid, role, startedAt, ...(typeof port === 'number' ? { port } : {}) };
  } catch {
    return null;
  }
}

/**
 * Wer die Sperre hält, oder null, wenn es keine gültige gibt. Unlesbare Dateien und Sperren
 * von Prozessen, die es nicht mehr gibt, zählen als frei.
 */
export function readLock(file: string, alive: (pid: number) => boolean = processAlive): LockHolder | null {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  const holder = parseHolder(text);
  return holder !== null && alive(holder.pid) ? holder : null;
}

/**
 * Sperre anlegen. Die Datei wird exklusiv erzeugt (`wx`), damit zwei gleichzeitig startende Prozesse
 * nicht beide gewinnen. Eine verwaiste Sperre wird ersetzt.
 */
export function acquireLock(file: string, holder: LockHolder, alive: (pid: number) => boolean = processAlive): AcquireResult {
  const content = JSON.stringify(holder);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(file, content, { flag: 'wx' });
      let released = false;
      return {
        ok: true,
        release: () => {
          if (released) return;
          released = true;
          // nur die eigene Sperre entfernen
          if (parseHolder(safeRead(file))?.pid === holder.pid) rmSync(file, { force: true });
        },
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const current = readLock(file, alive);
    if (current !== null && current.pid !== holder.pid) return { ok: false, holder: current };
    rmSync(file, { force: true });
  }
  const current = readLock(file, alive);
  if (current !== null) return { ok: false, holder: current };
  throw new Error(`Sperrdatei ${file} lässt sich nicht anlegen`);
}

function safeRead(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

/** Beschreibung für Meldungen, z. B. „Server (PID 1234, Port 8787) seit 2026-12-07T10:00:00.000Z“. */
export function describeHolder(holder: LockHolder): string {
  const who = holder.role === 'server' ? 'Server' : holder.role === 'season' ? 'Season-Abschluss' : 'Wiederherstellung';
  const port = holder.port !== undefined ? `, Port ${holder.port}` : '';
  return `${who} (PID ${holder.pid}${port}) seit ${new Date(holder.startedAt).toISOString()}`;
}
