/**
 * Bereiche der Webseite (Phase 165): Ein Build läuft unter jeder Adresse und erkennt am Pfad, was er zeigt.
 *
 *  - `/`          Übersicht: Weltauswahl, Konto, Hilfe, Neuigkeiten, rechtliche Seiten (immer der neueste Build)
 *  - `/w/<id>/`   eine Welt, mit dem Build ihrer Server-Version
 *  - `/solo/`     Einzelspiel (immer der neueste Build)
 *
 * Rein, ohne Zugriff auf den Browser.
 */
import { SOLO_WEB_PATH, worldWebPath } from '@quadrant-reign/game-core';
import { loadOnlineRecord } from './game/online';
import { SAVE_KEY, type StorageLike } from './game/persistence';
import { worldForUrl, type WorldEntry } from './game/worlds';
import { parseRoute } from './route';

export type AppMode = { kind: 'overview' } | { kind: 'solo' } | { kind: 'world'; id: string };

export function modeFromPath(pathname: string): AppMode {
  if (/^\/solo(\/|$)/.test(pathname)) return { kind: 'solo' };
  const world = /^\/w\/([a-z][a-z0-9-]*)(\/|$)/.exec(pathname);
  return world ? { kind: 'world', id: world[1]! } : { kind: 'overview' };
}

/** „Zur Weltauswahl“: mit diesem Hash bleibt die Übersicht stehen, statt in die zuletzt gespielte Welt weiterzuleiten. */
export const WORLDS_HASH = '#worlds';
export const OVERVIEW_HREF = `/${WORLDS_HASH}`;

/** Adressen, die die Übersicht selbst zeigt; alles andere (leer, Reiter des Spiels) gehört in ein Spiel. */
export function belongsToOverview(hash: string): boolean {
  if (hash === WORLDS_HASH || hash.startsWith('#import=')) return true;
  const route = parseRoute(hash);
  return route.kind === 'gameplay' || route.kind === 'legal' || (route.kind === 'tab' && ['help', 'news', 'account'].includes(route.tab));
}

/**
 * Zuletzt gespielt: `solo` oder die id einer Welt. Alle Builds derselben Adresse teilen sich den Eintrag, sein Format
 * bleibt deshalb wie das der Sitzung (`ONLINE_KEY`) dauerhaft gleich.
 */
export const LAST_PLAYED_KEY = 'quadrant-reign.last-world';

export function rememberLastPlayed(storage: StorageLike | null, mode: AppMode): void {
  if (mode.kind === 'overview') return;
  try {
    storage?.setItem(LAST_PLAYED_KEY, mode.kind === 'solo' ? 'solo' : mode.id);
  } catch {
    // Speicher voll oder gesperrt: Die Übersicht leitet dann nicht weiter
  }
}

/**
 * Ziel der Weiterleitung von `/`: die zuletzt gespielte Welt bei gespeicherter Anmeldung bzw. das Einzelspiel mit
 * Spielstand; null = in der Übersicht bleiben. Wer vor Phase 165 gespielt hat, hat noch keinen Eintrag: Dann zählt
 * eine laufende Online-Partie, sonst der Spielstand, sonst die gespeicherte Anmeldung (`worlds` wird nur dafür geladen).
 */
export async function startTarget(storage: StorageLike | null, worlds: () => Promise<readonly WorldEntry[]>): Promise<string | null> {
  if (!storage) return null;
  const last = storage.getItem(LAST_PLAYED_KEY);
  const record = loadOnlineRecord(storage);
  const hasSave = storage.getItem(SAVE_KEY) !== null;
  if (last === 'solo') return hasSave ? SOLO_WEB_PATH : null;
  if (last !== null && /^[a-z][a-z0-9-]*$/.test(last)) return record ? worldWebPath(last) : null;
  if (hasSave && !record?.active) return SOLO_WEB_PATH;
  if (!record) return null;
  return worldForUrl(await worlds(), record.url)?.webPath ?? null;
}
