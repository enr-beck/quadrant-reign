/**
 * Eingeklappte Panels (Warteschlangen, „In Bau“-Listen): je Panel-ID im localStorage gemerkt,
 * damit die Wahl nach dem Neuladen und über Partien hinweg gilt.
 */
import { useState } from 'react';
import type { StorageLike } from './persistence';
import { browserStorage } from './useGame';

export const COLLAPSED_PANELS_KEY = 'quadrant-reign.collapsed-panels';

export function loadCollapsed(storage: StorageLike | null): string[] {
  try {
    const raw = storage?.getItem(COLLAPSED_PANELS_KEY) ?? null;
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCollapsed(storage: StorageLike | null, id: string, collapsed: boolean): void {
  const others = loadCollapsed(storage).filter((other) => other !== id);
  try {
    storage?.setItem(COLLAPSED_PANELS_KEY, JSON.stringify(collapsed ? [...others, id] : others));
  } catch {
    // Speicher gesperrt: die Wahl gilt dann nur bis zum Neuladen
  }
}

/** Eingeklappt-Zustand eines Panels; ohne ID nicht einklappbar (immer offen). */
export function useCollapsed(id: string | undefined): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => (id ? loadCollapsed(browserStorage()).includes(id) : false));
  const toggle = () => {
    if (!id) return;
    setCollapsed((was) => {
      saveCollapsed(browserStorage(), id, !was);
      return !was;
    });
  };
  return [collapsed, toggle];
}
