/**
 * Speichern und Laden der Partie als JSON-Datei.
 * Geschrieben wird erst in eine temporäre Datei und dann umbenannt, damit ein Absturz
 * mitten im Schreiben keinen halben Spielstand hinterlässt.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkSnapshot, type RoomSnapshot } from './room';

export type LoadSnapshotResult =
  | { status: 'ok'; snapshot: RoomSnapshot }
  | { status: 'none' }
  | { status: 'corrupt' }
  | { status: 'incompatible' };

/** Speichert den Spielstand; gibt die Größe in Bytes zurück. */
export function saveSnapshot(file: string, snapshot: RoomSnapshot): number {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  const json = JSON.stringify(snapshot);
  writeFileSync(tmp, json);
  renameSync(tmp, file);
  return Buffer.byteLength(json);
}

export function loadSnapshot(file: string): LoadSnapshotResult {
  if (!existsSync(file)) return { status: 'none' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { status: 'corrupt' };
  }
  const checked = checkSnapshot(parsed);
  return checked.ok ? { status: 'ok', snapshot: checked.snapshot } : { status: checked.reason };
}

/** Verschiebt eine unbrauchbare Datei zur Seite, statt sie zu überschreiben. */
export function setAsideSnapshot(file: string, now: number): string {
  const target = `${file}.${now}.bak`;
  renameSync(file, target);
  return target;
}
