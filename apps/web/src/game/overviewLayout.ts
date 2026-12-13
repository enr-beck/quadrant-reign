/**
 * Eigene Anordnung der Kommandozentrale (0.91.1): Reihenfolge der Panels und ihre Breite in Spalten,
 * im localStorage gemerkt (gilt über Partien hinweg). Ohne gespeicherte Anordnung gilt die Standardanordnung.
 */
import { useState } from 'react';
import type { StorageLike } from './persistence';
import { browserStorage } from './useGame';

export const OVERVIEW_LAYOUT_KEY = 'quadrant-reign.overview-layout';

export const OVERVIEW_PANELS = ['empire', 'quest', 'queue', 'fleets', 'recent', 'history'] as const;
export type OverviewPanelId = (typeof OVERVIEW_PANELS)[number];

/** Breite in Spalten des Desktop-Rasters; auf schmaleren Bildschirmen stehen breite Panels über die ganze Breite. */
export const OVERVIEW_SPANS = [1, 2, 3] as const;
export type OverviewSpan = (typeof OVERVIEW_SPANS)[number];

export type OverviewLayout = readonly { id: OverviewPanelId; span: OverviewSpan }[];

const DEFAULT_SPANS: Record<OverviewPanelId, OverviewSpan> = { empire: 3, quest: 3, queue: 1, fleets: 1, recent: 1, history: 3 };

/** Standard: Imperium zuerst (User, 0.74.3); auf breiten Bildschirmen der Auftrag ganz oben (User, 0.90.4). */
export function defaultOverviewLayout(wide: boolean): OverviewLayout {
  const order: readonly OverviewPanelId[] = wide ? ['quest', ...OVERVIEW_PANELS.filter((id) => id !== 'quest')] : OVERVIEW_PANELS;
  return order.map((id) => ({ id, span: DEFAULT_SPANS[id] }));
}

const isPanel = (v: unknown): v is OverviewPanelId => typeof v === 'string' && (OVERVIEW_PANELS as readonly string[]).includes(v);
const isSpan = (v: unknown): v is OverviewSpan => typeof v === 'number' && (OVERVIEW_SPANS as readonly number[]).includes(v);

/** Gespeicherte Anordnung; unbekannte oder doppelte Einträge fallen weg, fehlende (neue) Panels kommen ans Ende. */
export function loadOverviewLayout(storage: StorageLike | null): OverviewLayout | null {
  try {
    const raw = storage?.getItem(OVERVIEW_LAYOUT_KEY) ?? null;
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const result: { id: OverviewPanelId; span: OverviewSpan }[] = [];
    for (const entry of parsed as unknown[]) {
      if (typeof entry !== 'object' || entry === null) continue;
      const { id, span } = entry as { id?: unknown; span?: unknown };
      if (isPanel(id) && !result.some((r) => r.id === id)) result.push({ id, span: isSpan(span) ? span : DEFAULT_SPANS[id] });
    }
    for (const id of OVERVIEW_PANELS) if (!result.some((r) => r.id === id)) result.push({ id, span: DEFAULT_SPANS[id] });
    return result;
  } catch {
    return null;
  }
}

export function saveOverviewLayout(storage: StorageLike | null, layout: OverviewLayout | null): void {
  try {
    if (layout) storage?.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify(layout));
    else storage?.removeItem(OVERVIEW_LAYOUT_KEY);
  } catch {
    // Speicher gesperrt: die Anordnung gilt dann nur bis zum Neuladen
  }
}

/** Panel um eine Stelle nach vorn (-1) oder hinten (+1) verschieben; am Rand bleibt alles, wie es ist. */
export function moveOverviewPanel(layout: OverviewLayout, id: OverviewPanelId, delta: -1 | 1): OverviewLayout {
  const from = layout.findIndex((p) => p.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= layout.length) return layout;
  const next = [...layout];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export function setOverviewSpan(layout: OverviewLayout, id: OverviewPanelId, span: OverviewSpan): OverviewLayout {
  return layout.map((p) => (p.id === id ? { id, span } : p));
}

/** Gespeicherte Anordnung (null = Standard) mit Setter, der sofort speichert. */
export function useOverviewLayout(): [OverviewLayout | null, (next: OverviewLayout | null) => void] {
  const [layout, setLayout] = useState(() => loadOverviewLayout(browserStorage()));
  const update = (next: OverviewLayout | null) => {
    saveOverviewLayout(browserStorage(), next);
    setLayout(next);
  };
  return [layout, update];
}
