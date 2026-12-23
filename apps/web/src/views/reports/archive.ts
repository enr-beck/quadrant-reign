import { useEffect, useState } from 'react';
import { getReportOpponent, type EmpireId, type GameEvent } from '@quadrant-reign/game-core';
import { useFailedRequest } from '../../game/failedRequest';
import type { GameApi, ReportsQuery } from '../../game/useGame';

type ArchiveFilter = Omit<ReportsQuery, 'beforeEventId'>;

/**
 * Berichte aus dem Archiv des Servers (Phase 66), seitenweise nachgeladen und nach `key` getrennt (Imperium, Ziel).
 * Ohne Server (Einzelspiel) ist `enabled` false. Antworten werden über die Anfrage-Nummer zugeordnet.
 */
export function useArchive(game: GameApi, key: string, filter: ArchiveFilter) {
  const reports = game.online?.reports ?? null;
  const { view } = game;
  type Archive = { key: string; events: GameEvent[]; hasMore: boolean; available: boolean; pending: number | null; loaded: boolean };
  const fresh = (): Archive => ({ key, events: [], hasMore: true, available: true, pending: null, loaded: false });
  const [archive, setArchive] = useState<Archive>(fresh);
  // Anderes Imperium bzw. Ziel: von vorn
  const current = archive.key === key ? archive : fresh();
  const page = current.pending === null ? undefined : reports?.pages.find((p) => p.requestId === current.pending);
  useEffect(() => {
    if (!page) return;
    setArchive(() => {
      const known = new Set(current.events.map((e) => e.id));
      const added = page.events.filter((e) => e.empireId === view.playerId && !known.has(e.id));
      return { ...current, events: [...current.events, ...added], hasMore: page.hasMore, available: page.available, pending: null, loaded: true };
    });
  }, [page]);
  useFailedRequest((failed) => {
    if (failed.requestId === current.pending) setArchive({ ...current, pending: null });
  });
  const load = (beforeEventId?: number) => {
    if (!reports || current.pending !== null) return;
    const requestId = reports.query({ ...filter, ...(beforeEventId !== undefined ? { beforeEventId } : {}) });
    if (requestId !== null) setArchive({ ...current, pending: requestId });
  };
  return { enabled: reports !== null, ...current, load };
}

/** Unterziel für alle Berichte zu einem Imperium (Phase 66): `#reports/with-<Imperium>`. */
export const reportsWithSub = (empireId: EmpireId) => `with-${empireId}`;

export function parseReportsWithSub(sub: string | undefined): EmpireId | null {
  const match = sub === undefined ? null : /^with-([A-Za-z0-9_-]{1,64})$/.exec(sub);
  return match ? match[1]! : null;
}

/** Imperium, um das es in einem Ereignis geht: Gegner eines Berichts oder Ziel einer gestarteten Flotte. */
export function eventOpponent(event: GameEvent): EmpireId | null {
  return getReportOpponent(event) ?? (event.type === 'FLEET_LAUNCHED' || event.type === 'FLEET_RECALLED' ? event.targetId : null);
}

/**
 * Ältere Berichte für die Liste: alle archivierten Arten (bzw. nur die zu einem Imperium), unterhalb des ältesten
 * bekannten Ereignisses.
 */
export function useReportArchive(game: GameApi, opponent: EmpireId | null) {
  const archive = useArchive(game, `${game.view.playerId}:${opponent ?? '*'}`, opponent ? { opponentId: opponent } : {});
  const oldestId = Math.min(...game.view.events.map((e) => e.id), ...archive.events.map((e) => e.id));
  return { ...archive, load: () => archive.load(Number.isFinite(oldestId) ? oldestId : undefined) };
}
