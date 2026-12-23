/**
 * Umgebung der Seite (Phase 165): Bereich nach dem Pfad und Liste der Welten, vor dem ersten Rendern geladen (main.tsx).
 */
import { parseWorldsFile, SOLO_WEB_PATH } from '@quadrant-reign/game-core';
import { defaultServerUrl, serverSelectionEnabled } from './game/online';
import { fetchSeasonsInfo } from './game/seasonsInfo';
import { worldEntries, type WorldEntry } from './game/worlds';
import type { AppMode } from './mode';

export const DEFAULT_SERVER_URL = defaultServerUrl(
  import.meta.env,
  typeof location === 'undefined' ? undefined : location.hostname,
  typeof location === 'undefined' ? undefined : location.protocol,
);
/** Ohne Serverwahl verbindet sich der Client immer mit DEFAULT_SERVER_URL bzw. dessen Welten. */
export const SERVER_SELECTION = serverSelectionEnabled(import.meta.env);

export const WORLDS_URL = '/worlds.json';
/** So lange wartet der Start höchstens auf die Weltliste (Datei bzw. ersatzweise der Spielserver) */
export const WORLDS_TIMEOUT_MS = 3_000;

export interface Site {
  mode: AppMode;
  /** Welten in Anzeigereihenfolge; ohne Weltliste in einer Welt nur diese, in der Übersicht womöglich leer */
  worlds: WorldEntry[];
  /** Welt dieser Seite, sonst null */
  world: WorldEntry | null;
  /** Adresse des Einzelspiels; null, wenn die Seite keins anbietet */
  solo: string | null;
}

type FetchLike = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

/** Weltliste aus `/worlds.json`; null, wenn sie fehlt oder ungültig ist. */
export async function fetchWorldsFile(fetchFn: FetchLike, serverUrl: string, now = Date.now()): Promise<Pick<Site, 'worlds' | 'solo'> | null> {
  try {
    // Eigene Adresse je Abruf wie bei version.json: weder Browser noch ein alter Service Worker sollen eine alte Fassung liefern
    const res = await fetchFn(`${WORLDS_URL}?t=${now}`, { cache: 'no-store', signal: AbortSignal.timeout(WORLDS_TIMEOUT_MS) });
    const file = res.ok ? parseWorldsFile(await res.json()) : null;
    return file && { worlds: worldEntries(serverUrl, file.worlds), solo: file.solo?.webPath ?? null };
  } catch {
    return null;
  }
}

/** Welten ohne `/worlds.json`: Der Spielserver nennt sie ebenfalls (SEASONS_INFO, Phase 153). */
async function worldsFromServer(serverUrl: string): Promise<WorldEntry[]> {
  const info = await fetchSeasonsInfo(serverUrl, { timeoutMs: WORLDS_TIMEOUT_MS });
  return info.ok ? worldEntries(serverUrl, info.worlds) : [];
}

export interface SiteSources {
  file: () => Promise<Pick<Site, 'worlds' | 'solo'> | null>;
  server: () => Promise<WorldEntry[]>;
}

const browserSources: SiteSources = {
  file: () => fetchWorldsFile((url, init) => fetch(url, init), DEFAULT_SERVER_URL),
  server: () => worldsFromServer(DEFAULT_SERVER_URL),
};

/**
 * Stellt die Umgebung zusammen. Ohne Weltliste zeigt ein Build nur die eigene Welt (ihre Serveradresse nennt der
 * Spielserver, sonst gilt der gleiche Pfad wie der der Oberfläche); das Einzelspiel braucht dann keine Welten.
 */
export async function loadSite(mode: AppMode, sources: SiteSources = browserSources): Promise<Site> {
  const file = await sources.file();
  const known = file?.worlds ?? (mode.kind === 'solo' ? [] : await sources.server());
  const solo = file ? file.solo : SOLO_WEB_PATH;
  if (mode.kind !== 'world') return { mode, worlds: known, world: null, solo };
  const world =
    known.find((w) => w.id === mode.id) ??
    worldEntries(DEFAULT_SERVER_URL, [{ id: mode.id, name: mode.id.charAt(0).toUpperCase() + mode.id.slice(1), path: `/w/${mode.id}` }])[0]!;
  return { mode, worlds: file ? known : [world], world, solo: file ? solo : null };
}
