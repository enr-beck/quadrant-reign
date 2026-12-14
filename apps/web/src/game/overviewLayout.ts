/**
 * Anordnung der Kommandozentrale im Browser. Seit Phase 122 liegen Anordnung und Einstellungen am Imperium
 * (Aktion SET_OVERVIEW_LAYOUT, Format und Prüfung in game-core `overviewLayout.ts`). Bis Phase 121 lagen sie nur im
 * localStorage (bis 0.93.0 nur die Liste, dann `{ version: 2, panels }`); diese Datei liest den alten Eintrag einmalig
 * aus, damit er ins Imperium übernommen werden kann. Außerdem: verzögertes Speichern und der zuletzt gesehene Tick
 * für die „Neu“-Markierung unter „Letzte Ereignisse“ (reiner UI-Zustand).
 */
import { getOverviewLayout, normalizeOverviewLayout, type OverviewLayout } from '@quadrant-reign/game-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StorageLike } from './persistence';
import { browserStorage, type GameApi } from './useGame';

/** Schlüssel der Anordnung bis Phase 121 (nur noch zum Übernehmen) */
export const OVERVIEW_LAYOUT_KEY = 'quadrant-reign.overview-layout';
/** Zuletzt gesehener Tick der Kommandozentrale je Imperium */
export const OVERVIEW_SEEN_KEY = 'quadrant-reign.overview-seen';

/** Pause nach dem letzten Klick, bevor die Anordnung gespeichert wird (schont die Nachrichtenlimits des Servers). */
export const OVERVIEW_LAYOUT_SAVE_DELAY_MS = 800;

/** Anordnung aus dem Browser (bis Phase 121), `null` ohne lesbaren Eintrag. */
export function loadLegacyOverviewLayout(storage: StorageLike | null): OverviewLayout | null {
  try {
    const raw = storage?.getItem(OVERVIEW_LAYOUT_KEY) ?? null;
    return raw === null ? null : normalizeOverviewLayout(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearLegacyOverviewLayout(storage: StorageLike | null): void {
  try {
    storage?.removeItem(OVERVIEW_LAYOUT_KEY);
  } catch {
    // Speicher gesperrt: der alte Eintrag wird nur übernommen, solange das Imperium keine Anordnung hat
  }
}

function readSeen(storage: StorageLike | null): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(OVERVIEW_SEEN_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Zuletzt gesehener Tick; `null` ohne Eintrag oder wenn er nach dem aktuellen Tick liegt (neue Partie). */
export function loadSeenTick(storage: StorageLike | null, empireId: string, tick: number): number | null {
  const seen = readSeen(storage)[empireId];
  return typeof seen === 'number' && Number.isFinite(seen) && seen <= tick ? seen : null;
}

export function saveSeenTick(storage: StorageLike | null, empireId: string, tick: number): void {
  try {
    storage?.setItem(OVERVIEW_SEEN_KEY, JSON.stringify({ ...readSeen(storage), [empireId]: tick }));
  } catch {
    // Speicher gesperrt: dann gibt es keine „Neu“-Markierung
  }
}

/**
 * Anordnung des eigenen Imperiums (`null` = Standard) mit Setter und `flush` (sofort speichern). Änderungen gelten
 * sofort; im Einzelspiel wird gleich gespeichert, online nach einer kurzen Pause, mit `flush` und beim Verlassen der
 * Ansicht oder Seite. Eine Anordnung aus dem Browser wird einmalig übernommen.
 */
export function useOverviewLayout(game: GameApi): [OverviewLayout | null, (next: OverviewLayout | null) => void, () => void] {
  const storedRaw = game.view.self.overviewLayout;
  const stored = useMemo(() => getOverviewLayout(game.view.self), [storedRaw]); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState<{ layout: OverviewLayout | null } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ layout: OverviewLayout | null } | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    const result = gameRef.current.dispatch({ type: 'SET_OVERVIEW_LAYOUT', empireId: gameRef.current.view.playerId, layout: next.layout });
    if (!result.ok) setDraft(null);
  };

  // Neuer gespeicherter Stand (eigene Antwort oder anderes Gerät) ersetzt den Entwurf, sobald nichts mehr aussteht
  useEffect(() => {
    if (pending.current === null) setDraft(null);
  }, [storedRaw]);

  // Einmalig: Anordnung aus dem Browser (bis Phase 121) ins Imperium übernehmen, solange es noch keine hat
  useEffect(() => {
    const legacy = loadLegacyOverviewLayout(browserStorage());
    if (legacy && !gameRef.current.view.self.overviewLayout) {
      if (!gameRef.current.dispatch({ type: 'SET_OVERVIEW_LAYOUT', empireId: gameRef.current.view.playerId, layout: legacy }).ok) return;
      setDraft({ layout: legacy });
    }
    clearLegacyOverviewLayout(browserStorage());
  }, []);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (layout: OverviewLayout | null) => {
    setDraft({ layout });
    pending.current = { layout };
    if (timer.current) clearTimeout(timer.current);
    if (gameRef.current.online) timer.current = setTimeout(flush, OVERVIEW_LAYOUT_SAVE_DELAY_MS);
    else flush();
  };
  return [draft ? draft.layout : stored, update, flush];
}
