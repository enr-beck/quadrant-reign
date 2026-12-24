/**
 * Protokoll der Angriffe und Spionage in der Admin-Ansicht: Seiten vom Server zu einer Liste
 * zusammenführen (neu laden, ältere anhängen, Neues bei jedem Tick oben einfügen).
 */
import { useEffect, useRef, useState } from 'react';
import type { HostileFilter, HostileLogEntry } from '@quadrant-reign/game-core';
import { useFailedRequest } from './failedRequest';
import type { HostilePage } from './online';
import type { AdminApi } from './useGame';

/** reset: neue Liste (Filter geändert); more: ältere anhängen; refresh: neuere oben einfügen */
export type HostileRequestMode = 'reset' | 'more' | 'refresh';

export interface HostileList {
  /** neueste zuerst */
  entries: HostileLogEntry[];
  /** es gibt ältere passende Einträge auf dem Server */
  hasMore: boolean;
  /** mindestens eine Antwort ist da */
  loaded: boolean;
}

export const EMPTY_HOSTILE_LIST: HostileList = { entries: [], hasMore: false, loaded: false };

/** Führt eine Antwort des Servers in die Liste ein. */
export function applyHostilePage(list: HostileList, mode: HostileRequestMode, page: Pick<HostilePage, 'entries' | 'hasMore'>): HostileList {
  if (mode === 'reset' || !list.loaded) return { entries: page.entries, hasMore: page.hasMore, loaded: true };
  if (mode === 'more') {
    const known = new Set(list.entries.map((e) => e.id));
    return { entries: [...list.entries, ...page.entries.filter((e) => !known.has(e.id))], hasMore: page.hasMore, loaded: true };
  }
  // refresh: nur Einträge, die neuer sind als der neueste bekannte
  const top = list.entries[0]?.id ?? 0;
  const newer = page.entries.filter((e) => e.id > top);
  if (newer.length === 0) return list;
  // Lücke: Die Seite reicht nicht bis zum bisher neuesten Eintrag zurück → neu beginnen
  const oldest = page.entries[page.entries.length - 1]!;
  if (page.hasMore && oldest.id > top) {
    return { entries: page.entries, hasMore: true, loaded: true };
  }
  return { ...list, entries: [...newer, ...list.entries] };
}

/** Schlüssel eines Filters (für Effekte). */
export function hostileFilterKey(filter: HostileFilter): string {
  return [filter.targetId ?? '', filter.actorId ?? '', filter.involvedId ?? '', filter.kind ?? ''].join('|');
}

/**
 * Lädt das Protokoll für einen Filter, hält es bei jedem Tick aktuell und lädt auf Wunsch ältere Einträge.
 * Es läuft höchstens eine Anfrage gleichzeitig; ein Tick während einer Anfrage wird übersprungen.
 */
export function useHostileLog(admin: AdminApi, filter: HostileFilter, pageSize?: number) {
  const [list, setList] = useState<HostileList>(EMPTY_HOSTILE_LIST);
  const pending = useRef<{ requestId: number; mode: HostileRequestMode } | null>(null);
  const [busy, setBusy] = useState(false);
  const { query, last } = admin.hostile;
  const key = hostileFilterKey(filter);
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const tick = admin.view?.tick ?? 0;

  const request = (mode: HostileRequestMode, beforeId?: number) => {
    const requestId = query(filterRef.current, beforeId, pageSize);
    pending.current = requestId === null ? null : { requestId, mode };
    setBusy(requestId !== null);
  };

  // Neuer Filter: Liste neu laden
  useEffect(() => {
    setList(EMPTY_HOSTILE_LIST);
    request('reset');
    // nur bei anderem Filter (request liest den Filter aus filterRef)
  }, [key]);

  // Neuer Tick: Neues oben einfügen (nicht während einer laufenden Anfrage)
  const firstTick = useRef(true);
  useEffect(() => {
    if (firstTick.current) {
      firstTick.current = false;
      return;
    }
    if (pending.current === null) request('refresh');
    // nur bei neuem Tick
  }, [tick]);

  // Antwort auf die eigene Anfrage
  useEffect(() => {
    const p = pending.current;
    if (!last || !p || last.requestId !== p.requestId) return;
    pending.current = null;
    setBusy(false);
    setList((l) => applyHostilePage(l, p.mode, last));
  }, [last]);

  useFailedRequest((failed) => {
    if (failed.requestId !== pending.current?.requestId) return;
    pending.current = null;
    setBusy(false);
  });

  const loadMore = () => {
    const oldest = list.entries[list.entries.length - 1];
    if (!oldest || pending.current !== null) return;
    request('more', oldest.id);
  };

  return { list, busy, loadMore };
}
