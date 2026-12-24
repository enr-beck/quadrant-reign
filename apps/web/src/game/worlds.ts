/**
 * Spielwelten (Phase 153) ohne React: Jede Welt ist ein eigener Serverprozess unter einem Pfad des Spielservers
 * (`/` = die Adresse des Spielservers selbst, sonst z. B. `/w/vega`). Alle Welten eines Servers teilen sich die Konten,
 * eine Sitzung gilt deshalb in jeder Welt desselben Servers.
 */
import { worldWebPath, type WorldInfo } from '@quadrant-reign/game-core';
import type { SeasonsInfoOutcome } from './seasonsInfo';

/** Welt samt Adresse ihres Servers und ihrer Oberfläche (`/w/<id>/`, Phase 165) */
export interface WorldEntry extends WorldInfo {
  url: string;
  webPath: string;
}

/** Adresse einer Welt: Pfad relativ zur Adresse des Spielservers; `/` lässt die Adresse unverändert. */
export function worldUrl(serverUrl: string, path: string): string {
  if (path === '/' || path === '') return serverUrl;
  const base = serverUrl.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
}

/** Schema, Rechner und Port einer Adresse; null, wenn sie keine gültige Adresse ist. */
function serverOf(url: string): string | null {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/** Gehören beide Adressen zum selben Spielserver (also womöglich zu verschiedenen Welten mit gemeinsamen Konten)? */
export function sameServer(a: string, b: string): boolean {
  const sa = serverOf(a);
  return sa !== null && sa === serverOf(b);
}

/** Welten mit ihren Adressen, in Anzeigereihenfolge. */
export function worldEntries(serverUrl: string, worlds: readonly (WorldInfo & { webPath?: string })[]): WorldEntry[] {
  return worlds.map((w) => ({ id: w.id, name: w.name, path: w.path, url: worldUrl(serverUrl, w.path), webPath: w.webPath ?? worldWebPath(w.id) }));
}

/**
 * Vorauswahl ohne eigene Wahl und ohne gespeicherte Anmeldung (0.110.1): die erste Welt der Liste, die nicht noch auf ihre
 * Eröffnung wartet. Solange eine Welt nicht geantwortet hat, gilt sie als offen; ist keine offen, die erste der Liste.
 */
export function defaultWorld(worlds: readonly WorldEntry[], infos: Readonly<Record<string, SeasonsInfoOutcome>>): WorldEntry | null {
  const waiting = (w: WorldEntry) => {
    const info = infos[w.url];
    return info?.ok === true && info.current.opensAt !== undefined;
  };
  return worlds.find((w) => !waiting(w)) ?? worlds[0] ?? null;
}

/** Welt zu einer Adresse (z. B. der gespeicherten Anmeldung); Adressen werden ohne / am Ende verglichen. */
export function worldForUrl(worlds: readonly WorldEntry[], url: string | null | undefined): WorldEntry | null {
  if (!url) return null;
  const norm = (u: string) => u.replace(/\/+$/, '');
  return worlds.find((w) => norm(w.url) === norm(url)) ?? null;
}
