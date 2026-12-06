import { useCallback, useEffect, useRef, useState } from 'react';
import { countAlertsSince, seenMarker, summarizeSince, type AwaySummary, type SeenMarker } from '@quadrant-reign/game-core';
import { alertTitle, awayGameKey, awaySummaryFor, loadMarker, saveMarker } from './away';
import { browserStorage, type GameApi } from './useGame';

function pageVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

export interface AwayController {
  /** Zusammenfassung seit dem letzten Besuch, bis der Spieler sie schließt */
  summary: AwaySummary | null;
  dismiss: () => void;
}

/**
 * Lesemarke fortschreiben, solange die Seite sichtbar ist; beim Öffnen oder Zurückkehren die Zusammenfassung
 * bilden. Im Hintergrund zeigt der Tab-Titel neue Angriffe und Spionagefälle.
 */
export function useAway(game: GameApi | null): AwayController {
  const [visible, setVisible] = useState(pageVisible);
  const [summary, setSummary] = useState<AwaySummary | null>(null);
  /** Marke, ab der die angezeigte Zusammenfassung zählt (kommt beim nächsten Zurückkehren dazu) */
  const shownFrom = useRef<SeenMarker | null>(null);
  /** beim nächsten sichtbaren Stand prüfen (Seite geöffnet, Partie gewechselt, Tab wieder sichtbar) */
  const checkPending = useRef(true);
  /** Marke beim Wechsel in den Hintergrund, für den Tab-Titel */
  const hiddenAt = useRef<SeenMarker | null>(null);
  const baseTitle = useRef(typeof document === 'undefined' ? '' : document.title);

  useEffect(() => {
    const onChange = () => {
      const now = pageVisible();
      if (now) checkPending.current = true;
      setVisible(now);
    };
    document.addEventListener('visibilitychange', onChange);
    // Zwischen erstem Rendern und diesem Effekt kann die Seite sichtbar geworden sein (WebKit beim Laden)
    if (pageVisible()) setVisible(true);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const view = game?.view ?? null;
  const key = game && view ? awayGameKey(game.online, view.playerId) : null;

  // Neue Partie (oder keine): alte Zusammenfassung verwerfen und neu prüfen
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    checkPending.current = true;
    shownFrom.current = null;
    setSummary(null);
  }, [key]);

  useEffect(() => {
    if (!view || !key) return;
    if (!visible) {
      hiddenAt.current ??= seenMarker(view);
      document.title = alertTitle(baseTitle.current, countAlertsSince(view, hiddenAt.current));
      return;
    }
    hiddenAt.current = null;
    document.title = baseTitle.current;
    const storage = browserStorage();
    if (!storage) return;
    if (checkPending.current) {
      checkPending.current = false;
      const marker = loadMarker(storage, key);
      // Eine noch offene Zusammenfassung wächst weiter, statt verloren zu gehen
      const from = shownFrom.current ?? marker;
      const next = shownFrom.current ? summarizeSince(view, shownFrom.current) : awaySummaryFor(view, marker);
      if (next) {
        shownFrom.current = from;
        setSummary(next);
      }
    }
    saveMarker(storage, key, seenMarker(view));
  }, [view, key, visible]);

  // Beim Abbau (Partie verlassen) den normalen Titel wiederherstellen
  useEffect(() => {
    const title = baseTitle.current;
    return () => {
      document.title = title;
    };
  }, []);

  const dismiss = useCallback(() => {
    shownFrom.current = null;
    setSummary(null);
  }, []);

  return { summary, dismiss };
}
