/**
 * Speichern und Laden der Partie als JSON-Datei.
 * Geschrieben wird erst in eine temporäre Datei und dann umbenannt, damit ein Absturz
 * mitten im Schreiben keinen halben Spielstand hinterlässt.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { STATE_VERSION } from '@quadrant-reign/game-core';
import { checkSnapshot, type RoomSnapshot } from './room';

export type LoadSnapshotResult =
  | { status: 'ok'; snapshot: RoomSnapshot }
  | { status: 'none' }
  | { status: 'corrupt'; detail: string }
  | { status: 'incompatible'; detail: string };

/** Speichert den Spielstand; gibt die Größe in Bytes zurück. */
export function saveSnapshot(file: string, snapshot: RoomSnapshot): number {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  const json = JSON.stringify(snapshot);
  writeFileSync(tmp, json);
  renameSync(tmp, file);
  return Buffer.byteLength(json);
}

/** Liest den Spielstand; ändert die Datei nie. `detail` nennt den Grund für die Meldung an den Betreiber. */
export function loadSnapshot(file: string): LoadSnapshotResult {
  if (!existsSync(file)) return { status: 'none' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    // Lesefehler (Rechte, Datenträger) oder kein gültiges JSON; die JSON-Meldung enthält Teile der Datei und bleibt draußen
    const code = (error as NodeJS.ErrnoException).code;
    return { status: 'corrupt', detail: code ? `Datei nicht lesbar (${code})` : 'kein gültiges JSON, die Datei ist leer oder unvollständig' };
  }
  try {
    const checked = checkSnapshot(parsed);
    if (checked.ok) return { status: 'ok', snapshot: checked.snapshot };
    if (checked.reason === 'corrupt') return { status: 'corrupt', detail: 'Aufbau unvollständig' };
  } catch (error) {
    return { status: 'corrupt', detail: `Umstellung auf die aktuelle Version fehlgeschlagen: ${String(error)}` };
  }
  const { version } = (parsed as { state: { version?: unknown } }).state;
  return { status: 'incompatible', detail: `Spielstand hat Version ${String(version)}, dieser Server liest bis Version ${STATE_VERSION}` };
}

/** Kurzfassung eines nicht ladbaren Spielstands für Meldungen */
export const unreadableText = (loaded: { status: 'corrupt' | 'incompatible'; detail: string }): string =>
  `${loaded.status === 'corrupt' ? 'beschädigt' : 'inkompatibel'}: ${loaded.detail}`;

/** Verschiebt eine unbrauchbare Datei zur Seite, statt sie zu überschreiben. */
export function setAsideSnapshot(file: string, now: number): string {
  const target = `${file}.${now}.bak`;
  renameSync(file, target);
  return target;
}
