/**
 * Hinweis kurz vor dem Ablauf eines Racherechts (Phase 105). Welche Racherechte bald ablaufen, entscheidet
 * game-core (`getExpiringRevenge`); hier steht nur, welche der Spieler schon ausgeblendet hat (localStorage je Partie).
 */
import { useCallback, useMemo, useState } from 'react';
import { getExpiringRevenge, type EmpireId, type PlayerView } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';
import { awayGameKey } from './away';
import { browserStorage, type GameApi } from './useGame';

export const REVENGE_DISMISSED_KEY = 'quadrant-reign.revenge-dismissed';

export interface ExpiringRevenge {
  targetId: EmpireId;
  until: number;
  ticksLeft: number;
}

/** Ein Racherecht ist durch Ziel und Ablauf-Tick eindeutig; ein neues Racherecht gegen dasselbe Ziel erscheint wieder. */
export const revengeMark = (r: { targetId: EmpireId; until: number }) => `${r.targetId}@${r.until}`;

function loadAll(storage: StorageLike): Record<string, string[]> {
  try {
    const raw = storage.getItem(REVENGE_DISMISSED_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
        Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function loadRevengeDismissed(storage: StorageLike, key: string): string[] {
  const all = loadAll(storage);
  return Object.prototype.hasOwnProperty.call(all, key) ? all[key]! : [];
}

export function saveRevengeDismissed(storage: StorageLike, key: string, marks: string[]): void {
  const all = loadAll(storage);
  Object.defineProperty(all, key, { value: marks, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(REVENGE_DISMISSED_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: der Hinweis erscheint dann nach dem Neuladen erneut
  }
}

/** Bald ablaufende Racherechte gegen noch bekannte Imperien, ohne die ausgeblendeten. */
export function visibleRevenge(view: PlayerView, dismissed: readonly string[]): ExpiringRevenge[] {
  return getExpiringRevenge(view, view.self).filter((r) => view.empires[r.targetId] !== undefined && !dismissed.includes(revengeMark(r)));
}

/** Bald ablaufende Racherechte der laufenden Partie und eine Funktion, die gezeigten auszublenden. */
export function useRevengeNotice(game: GameApi | null) {
  const view = game?.view ?? null;
  const key = game && view ? awayGameKey(game.online, view.playerId) : null;
  const [dismissed, setDismissed] = useState<{ key: string; marks: string[] } | null>(null);
  const marks = useMemo(() => {
    if (!key) return [];
    if (dismissed?.key === key) return dismissed.marks;
    const storage = browserStorage();
    return storage ? loadRevengeDismissed(storage, key) : [];
  }, [key, dismissed]);

  const entries = useMemo(() => (view ? visibleRevenge(view, marks) : []), [view, marks]);

  const dismiss = useCallback(() => {
    if (!key || !view) return;
    // Nur noch gültige Racherechte merken, damit die Liste nicht wächst
    const current = new Set(Object.entries(view.self.revengeUntilByTarget).map(([targetId, until]) => revengeMark({ targetId, until: until ?? 0 })));
    const next = [...new Set([...marks, ...entries.map(revengeMark)])].filter((mark) => current.has(mark));
    const storage = browserStorage();
    if (storage) saveRevengeDismissed(storage, key, next);
    setDismissed({ key, marks: next });
  }, [key, view, marks, entries]);

  return { entries, dismiss };
}
