/**
 * Spielwelten (Phase 153): Jede Welt läuft als eigener Serverprozess mit eigenem Port, Datenordner und eigener Tickzeit.
 * Die gemeinsame Liste steht in einer JSON-Datei (WORLDS_FILE, im Betrieb `deploy/worlds.json`); jeder Prozess kennt seine
 * Welt über WORLD_ID. Die Liste ist Betriebskonfiguration, kein Balancing.
 *
 * Format: `{ "worlds": [{ "id": "vega", "name": "Vega", "path": "/w/vega", "port": 8790, "tickSeconds": 3600 }, …] }`.
 * Die Reihenfolge ist die Anzeigereihenfolge. `port` und `tickSeconds` braucht nur das Deploy-Skript (Start-Tickzeit,
 * danach im Admin-Bereich der Welt änderbar); der Spielserver liest daraus nur `id`, `name`, `path` und `opensAt`.
 * Optional `opensAt` (Phase 153, ISO-Zeitpunkt mit Zeitzone, z. B. "2027-01-10T18:00:00+01:00"): Eröffnung einer neu
 * angelegten Welt; gilt nur beim ersten Start (neuer Spielstand), danach im Admin-Bereich änderbar.
 * Optional `channel` (Phase 157): `"edge"` (Vorgabe) bekommt jeden Minor-Tag automatisch, `"stable"` nur nach manueller
 * Freigabe (`deploy-server.yml` mit target stable/all); liest nur das Deploy-Skript.
 */
import { readFileSync } from 'node:fs';
import type { WorldInfo } from '@quadrant-reign/game-core';

/** Kennung einer Welt: Kleinbuchstaben, Ziffern und Bindestrich (steht im Dienstnamen und im Pfad) */
const WORLD_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
/** Pfad einer Welt: `/` oder `/w/<id>`-artig, ohne Abfrage und ohne / am Ende */
const WORLD_PATH_PATTERN = /^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/;
/** Deploy-Kanäle einer Welt (Phase 157) */
export const WORLD_CHANNELS = ['edge', 'stable'] as const;
export type WorldChannel = (typeof WORLD_CHANNELS)[number];
/** Höchstlänge des Weltnamens (Anzeige auf der Startseite) */
export const MAX_WORLD_NAME_LENGTH = 32;

export interface WorldConfig extends WorldInfo {
  port: number;
  /** Start-Tickzeit für das Deploy-Skript; null = Vorgabe aus der Umgebung lassen */
  tickSeconds: number | null;
  /** Eröffnung einer neu angelegten Welt (ms seit 1970); null = sofort offen */
  opensAt: number | null;
  /** Deploy-Kanal: edge = jeder Minor-Tag, stable = nur nach Freigabe */
  channel: WorldChannel;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Prüft den Inhalt der Weltdatei; wirft mit einer verständlichen Meldung bei Fehlern. */
export function parseWorlds(value: unknown): WorldConfig[] {
  if (!isRecord(value) || !Array.isArray(value.worlds) || value.worlds.length === 0) {
    throw new Error('Weltdatei: erwartet { "worlds": [ … ] } mit mindestens einer Welt');
  }
  const worlds: WorldConfig[] = [];
  for (const [i, raw] of value.worlds.entries()) {
    const where = `Weltdatei, Eintrag ${i + 1}`;
    if (!isRecord(raw)) throw new Error(`${where}: kein Objekt`);
    const { id, name, path, port, tickSeconds, opensAt, channel } = raw;
    if (typeof id !== 'string' || !WORLD_ID_PATTERN.test(id)) throw new Error(`${where}: ungültige id (Kleinbuchstaben, Ziffern, -)`);
    if (typeof name !== 'string' || name.trim() === '' || name.length > MAX_WORLD_NAME_LENGTH) {
      throw new Error(`${where}: ungültiger name (1–${MAX_WORLD_NAME_LENGTH} Zeichen)`);
    }
    if (typeof path !== 'string' || !WORLD_PATH_PATTERN.test(path)) throw new Error(`${where}: ungültiger path (z. B. / oder /w/${id})`);
    if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65_535) throw new Error(`${where}: ungültiger port`);
    if (tickSeconds !== undefined && tickSeconds !== null && (typeof tickSeconds !== 'number' || !Number.isInteger(tickSeconds) || tickSeconds < 1)) {
      throw new Error(`${where}: ungültige tickSeconds`);
    }
    const opening = typeof opensAt === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(opensAt) ? Date.parse(opensAt) : Number.NaN;
    if (opensAt !== undefined && opensAt !== null && !Number.isFinite(opening)) {
      throw new Error(`${where}: ungültiges opensAt (ISO-Zeitpunkt mit Zeitzone, z. B. 2027-01-10T18:00:00+01:00)`);
    }
    if (channel !== undefined && !WORLD_CHANNELS.includes(channel as WorldChannel)) {
      throw new Error(`${where}: ungültiger channel (${WORLD_CHANNELS.join(' oder ')})`);
    }
    for (const other of worlds) {
      if (other.id === id) throw new Error(`${where}: id ${id} doppelt`);
      if (other.path === path) throw new Error(`${where}: path ${path} doppelt`);
      if (other.port === port) throw new Error(`${where}: port ${port} doppelt`);
    }
    worlds.push({ id, name: name.trim(), path, port, tickSeconds: typeof tickSeconds === 'number' ? tickSeconds : null, opensAt: Number.isFinite(opening) ? opening : null, channel: (channel as WorldChannel | undefined) ?? 'edge' });
  }
  return worlds;
}

export function loadWorlds(file: string): WorldConfig[] {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Weltdatei ${file} nicht lesbar: ${String(error)}`);
  }
  return parseWorlds(raw);
}

/** Öffentlicher Teil einer Welt (ohne Port und Start-Tickzeit). */
export function publicWorld(world: WorldInfo): WorldInfo {
  return { id: world.id, name: world.name, path: world.path };
}

export interface WorldSetup {
  world: WorldInfo | null;
  worlds: WorldInfo[];
  /** Eröffnung dieser Welt aus der Weltdatei (nur für einen neuen Spielstand); null ohne */
  opensAt: number | null;
}

/**
 * Welt dieses Prozesses: ohne WORLDS_FILE keine Weltkonfiguration (ein einzelner Server wie bisher).
 * Mit WORLDS_FILE muss WORLD_ID eine der Welten nennen.
 */
export function worldSetup(worldsFile: string | null, worldId: string | null): WorldSetup {
  if (worldsFile === null) {
    if (worldId !== null) throw new Error('WORLD_ID ist gesetzt, aber WORLDS_FILE fehlt');
    return { world: null, worlds: [], opensAt: null };
  }
  const worlds = loadWorlds(worldsFile);
  if (worldId === null) throw new Error('WORLDS_FILE ist gesetzt, aber WORLD_ID fehlt');
  const world = worlds.find((w) => w.id === worldId);
  if (!world) throw new Error(`WORLD_ID ${worldId} steht nicht in ${worldsFile} (${worlds.map((w) => w.id).join(', ')})`);
  return { world: publicWorld(world), worlds: worlds.map(publicWorld), opensAt: world.opensAt };
}
