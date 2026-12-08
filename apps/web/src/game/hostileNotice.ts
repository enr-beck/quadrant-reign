/**
 * Hinweis auf feindliche Aktionen (Angriffe, bemerkte Spionage), solange der Spieler im Spiel ist.
 * Lesemarke je Partie im localStorage: die höchste gesehene Ereignis-ID. Ob ein Ereignis feindlich ist,
 * entscheidet game-core (isIncomingHostile, wie beim Hinweis im Fenstertitel).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { isIncomingHostile, type GameEvent, type PlayerView } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';
import { awayGameKey } from './away';
import { browserStorage, type GameApi } from './useGame';

export const HOSTILE_SEEN_KEY = 'quadrant-reign.hostile-seen';

function loadAll(storage: StorageLike): Record<string, number> {
  try {
    const raw = storage.getItem(HOSTILE_SEEN_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (Number.isInteger(value)) Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
    }
    return result;
  } catch {
    return {};
  }
}

export function loadHostileSeen(storage: StorageLike, key: string): number | null {
  const all = loadAll(storage);
  return Object.prototype.hasOwnProperty.call(all, key) ? all[key]! : null;
}

export function saveHostileSeen(storage: StorageLike, key: string, eventId: number): void {
  const all = loadAll(storage);
  Object.defineProperty(all, key, { value: eventId, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(HOSTILE_SEEN_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: der Hinweis erscheint dann nach dem Neuladen erneut
  }
}

/** Höchste Ereignis-ID der Sicht (0 ohne Ereignisse). */
export function latestEventId(view: PlayerView): number {
  return view.events.reduce((max, e) => Math.max(max, e.id), 0);
}

/** Feindliche Ereignisse nach der Lesemarke, neueste zuerst. */
export function unseenHostile(view: PlayerView, seenEventId: number): GameEvent[] {
  return view.events.filter((e) => e.id > seenEventId && isIncomingHostile(e)).sort((a, b) => b.id - a.id);
}

/**
 * Ungesehene feindliche Aktionen der laufenden Partie und eine Funktion, sie als gesehen zu markieren.
 * Ohne Lesemarke (erster Start, neue Partie) gilt alles Bisherige als gesehen: Vergangenes zeigt die Rückkehr-Zusammenfassung.
 */
export function useHostileNotice(game: GameApi | null) {
  const view = game?.view ?? null;
  const key = game && view ? awayGameKey(game.online, view.playerId) : null;
  const [seen, setSeen] = useState<{ key: string; eventId: number } | null>(null);

  useEffect(() => {
    if (!key || !view || seen?.key === key) return;
    const storage = browserStorage();
    const stored = storage ? loadHostileSeen(storage, key) : null;
    const eventId = stored ?? latestEventId(view);
    if (storage && stored === null) saveHostileSeen(storage, key, eventId);
    setSeen({ key, eventId });
  }, [key, view, seen?.key]);

  const events = useMemo(() => (view && seen && seen.key === key ? unseenHostile(view, seen.eventId) : []), [view, seen, key]);

  const markSeen = useCallback(() => {
    if (!key || !view) return;
    const eventId = latestEventId(view);
    const storage = browserStorage();
    if (storage) saveHostileSeen(storage, key, eventId);
    setSeen({ key, eventId });
  }, [key, view]);

  return { events, markSeen };
}
