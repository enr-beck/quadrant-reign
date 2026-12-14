/**
 * Eigene Anordnung der Kommandozentrale (0.91.1): Reihenfolge der Panels und ihre Breite in Spalten,
 * im localStorage gemerkt (gilt über Partien hinweg). Ohne gespeicherte Anordnung gilt die Standardanordnung.
 * Seit 0.92.2 lassen sich Panels ausblenden (`hidden`; fehlt das Flag, ist das Panel sichtbar).
 * Seit Phase 121 gespeichert als `{ version: 2, panels }`; ältere Anordnungen (nur die Liste) zeigen Leerlauf einmalig
 * wieder an, weil 0.93.0 es beim ersten „Anordnen“ als ausgeblendet gespeichert hat.
 */
import { useState } from 'react';
import type { StorageLike } from './persistence';
import { browserStorage } from './useGame';

export const OVERVIEW_LAYOUT_KEY = 'quadrant-reign.overview-layout';

export const OVERVIEW_PANELS = ['empire', 'quest', 'idle', 'queue', 'fleets', 'recent', 'history', 'threats', 'forecast', 'ranking', 'market', 'notes'] as const;
export type OverviewPanelId = (typeof OVERVIEW_PANELS)[number];

/** Breite in Spalten des Desktop-Rasters; auf schmaleren Bildschirmen stehen breite Panels über die ganze Breite. */
export const OVERVIEW_SPANS = [1, 2, 3] as const;
export type OverviewSpan = (typeof OVERVIEW_SPANS)[number];

export type OverviewLayoutEntry = { id: OverviewPanelId; span: OverviewSpan; hidden?: true };
export type OverviewLayout = readonly OverviewLayoutEntry[];

const DEFAULT_SPANS: Record<OverviewPanelId, OverviewSpan> = { empire: 3, quest: 3, idle: 3, queue: 1, fleets: 1, recent: 1, history: 3, threats: 1, forecast: 1, ranking: 1, market: 1, notes: 1 };

/** Optionale Panels (Phase 120/121), die erst nach dem Einblenden erscheinen; auch in älteren gespeicherten Anordnungen. Leerlauf ist seit Phase 121 sichtbar. */
const DEFAULT_HIDDEN: readonly OverviewPanelId[] = ['threats', 'forecast', 'ranking', 'market', 'notes'];

/** Version des gespeicherten Formats */
const LAYOUT_VERSION = 2;

const defaultEntry = (id: OverviewPanelId): OverviewLayoutEntry => (DEFAULT_HIDDEN.includes(id) ? { id, span: DEFAULT_SPANS[id], hidden: true } : { id, span: DEFAULT_SPANS[id] });

/** Standard: Imperium zuerst (User, 0.74.3); auf breiten Bildschirmen der Auftrag ganz oben (User, 0.90.4). */
export function defaultOverviewLayout(wide: boolean): OverviewLayout {
  const order: readonly OverviewPanelId[] = wide ? ['quest', ...OVERVIEW_PANELS.filter((id) => id !== 'quest')] : OVERVIEW_PANELS;
  return order.map(defaultEntry);
}

const isPanel = (v: unknown): v is OverviewPanelId => typeof v === 'string' && (OVERVIEW_PANELS as readonly string[]).includes(v);
const isSpan = (v: unknown): v is OverviewSpan => typeof v === 'number' && (OVERVIEW_SPANS as readonly number[]).includes(v);

/** Gespeicherte Anordnung; unbekannte oder doppelte Einträge fallen weg, fehlende (neue) Panels kommen ans Ende. */
export function loadOverviewLayout(storage: StorageLike | null): OverviewLayout | null {
  try {
    const raw = storage?.getItem(OVERVIEW_LAYOUT_KEY) ?? null;
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    // Bis 0.93.0 nur die Liste, seit Phase 121 mit Version
    const legacy = Array.isArray(parsed);
    const panels: unknown =
      legacy ? parsed : typeof parsed === 'object' && parsed !== null && (parsed as { version?: unknown }).version === LAYOUT_VERSION ? (parsed as { panels?: unknown }).panels : null;
    if (!Array.isArray(panels)) return null;
    const result: OverviewLayoutEntry[] = [];
    for (const entry of panels as unknown[]) {
      if (typeof entry !== 'object' || entry === null) continue;
      const { id, span, hidden } = entry as { id?: unknown; span?: unknown; hidden?: unknown };
      if (!isPanel(id) || result.some((r) => r.id === id)) continue;
      const width = isSpan(span) ? span : DEFAULT_SPANS[id];
      const keepHidden = hidden === true && !(legacy && id === 'idle');
      result.push(keepHidden ? { id, span: width, hidden: true } : { id, span: width });
    }
    for (const id of OVERVIEW_PANELS) if (!result.some((r) => r.id === id)) result.push(defaultEntry(id));
    return result;
  } catch {
    return null;
  }
}

export function saveOverviewLayout(storage: StorageLike | null, layout: OverviewLayout | null): void {
  try {
    if (layout) storage?.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify({ version: LAYOUT_VERSION, panels: layout }));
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
  return layout.map((p) => (p.id === id ? { ...p, span } : p));
}

/** Panel ein- oder ausblenden; Platz in der Reihenfolge und Breite bleiben erhalten. */
export function setOverviewHidden(layout: OverviewLayout, id: OverviewPanelId, hidden: boolean): OverviewLayout {
  return layout.map((p) => (p.id === id ? (hidden ? { id, span: p.span, hidden: true } : { id, span: p.span }) : p));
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
