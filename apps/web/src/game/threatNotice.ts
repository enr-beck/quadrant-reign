/**
 * Hinweis auf entdeckte feindliche Flotten im Anflug (Phase 128): Ereignisse THREAT_SPOTTED, deren Ankunft noch
 * bevorsteht. Welche der Spieler ausgeblendet hat, steht je Partie im localStorage (Ereignis-IDs).
 */
import { useCallback, useMemo, useState } from 'react';
import type { GameEvent, PlayerView } from '@quadrant-reign/game-core';
import { awayGameKey } from './away';
import { loadDismissedMarks, saveDismissedMarks } from './dismissedMarks';
import { browserStorage, type GameApi } from './useGame';

export const THREAT_DISMISSED_KEY = 'quadrant-reign.threat-dismissed';

export type ThreatEvent = Extract<GameEvent, { type: 'THREAT_SPOTTED' }>;

/** Entdeckte Flotten, die noch nicht angekommen sind, ohne die ausgeblendeten; die nächste Ankunft zuerst. */
export function activeThreats(view: PlayerView, dismissed: readonly string[]): ThreatEvent[] {
  return view.events
    .filter((e): e is ThreatEvent => e.type === 'THREAT_SPOTTED' && e.arrivalTick > view.tick && !dismissed.includes(String(e.id)))
    .sort((a, b) => a.arrivalTick - b.arrivalTick || a.id - b.id);
}

/** Laufende Warnungen der Partie und eine Funktion, die gezeigten auszublenden. */
export function useThreatNotice(game: GameApi | null) {
  const view = game?.view ?? null;
  const key = game && view ? awayGameKey(game.online, view.playerId) : null;
  const [dismissed, setDismissed] = useState<{ key: string; marks: string[] } | null>(null);
  const marks = useMemo(() => {
    if (!key) return [];
    if (dismissed?.key === key) return dismissed.marks;
    const storage = browserStorage();
    return storage ? loadDismissedMarks(storage, THREAT_DISMISSED_KEY, key) : [];
  }, [key, dismissed]);

  const threats = useMemo(() => (view ? activeThreats(view, marks) : []), [view, marks]);

  const dismiss = useCallback(() => {
    if (!key || !view) return;
    // Nur noch laufende Warnungen merken, damit die Liste nicht wächst
    const running = new Set(activeThreats(view, []).map((e) => String(e.id)));
    const next = [...new Set([...marks, ...threats.map((e) => String(e.id))])].filter((mark) => running.has(mark));
    const storage = browserStorage();
    if (storage) saveDismissedMarks(storage, THREAT_DISMISSED_KEY, key, next);
    setDismissed({ key, marks: next });
  }, [key, view, marks, threats]);

  return { threats, dismiss };
}
