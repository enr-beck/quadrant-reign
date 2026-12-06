/**
 * „Während du weg warst“: Lesemarke je Partie im localStorage und die Entscheidung, wann die
 * Zusammenfassung erscheint. Die Auswertung selbst liegt in game-core (summarizeSince).
 */
import { hasAwayNews, summarizeSince, type AwaySummary, type PlayerView, type SeenMarker } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';

export const AWAY_KEY = 'quadrant-reign.seen';

/** Ab so vielen Ticks seit der Lesemarke lohnt eine Zusammenfassung (Bedienung, kein Balancing). */
export const AWAY_MIN_TICKS = 3;

/** Schlüssel der Partie: online je Server und Imperium, im Einzelspiel einer für den Spielstand im Browser. */
export function awayGameKey(online: { serverUrl: string } | null, playerId: string): string {
  return online ? `online|${online.serverUrl}|${playerId}` : 'local';
}

type Markers = Record<string, SeenMarker>;

function loadAll(storage: StorageLike): Markers {
  try {
    const raw = storage.getItem(AWAY_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const markers: Markers = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const m = value as Partial<SeenMarker> | null;
      if (m && Number.isInteger(m.tick) && Number.isInteger(m.eventId)) {
        Object.defineProperty(markers, key, { value: { tick: m.tick!, eventId: m.eventId! }, enumerable: true, writable: true, configurable: true });
      }
    }
    return markers;
  } catch {
    return {};
  }
}

export function loadMarker(storage: StorageLike, key: string): SeenMarker | null {
  const markers = loadAll(storage);
  return Object.prototype.hasOwnProperty.call(markers, key) ? markers[key]! : null;
}

export function saveMarker(storage: StorageLike, key: string, marker: SeenMarker): void {
  const markers = loadAll(storage);
  const current = Object.prototype.hasOwnProperty.call(markers, key) ? markers[key] : undefined;
  if (current && current.tick === marker.tick && current.eventId === marker.eventId) return;
  Object.defineProperty(markers, key, { value: marker, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(AWAY_KEY, JSON.stringify(markers));
  } catch {
    // Speicher voll oder gesperrt: dann eben ohne Zusammenfassung
  }
}

/**
 * Zusammenfassung seit der Marke, wenn sich eine lohnt: mindestens AWAY_MIN_TICKS Ticks und etwas Neues.
 * Eine Marke aus der Zukunft (neue Partie im Einzelspiel) zählt nicht.
 */
export function awaySummaryFor(view: PlayerView, marker: SeenMarker | null): AwaySummary | null {
  if (!marker || marker.tick > view.tick || view.tick - marker.tick < AWAY_MIN_TICKS) return null;
  const summary = summarizeSince(view, marker);
  return hasAwayNews(summary) ? summary : null;
}

/** Tab-Titel: Anzahl neuer Angriffe und Spionagefälle vorne, sonst der normale Titel. */
export function alertTitle(baseTitle: string, alerts: number): string {
  return alerts > 0 ? `(${alerts}) ${baseTitle}` : baseTitle;
}
