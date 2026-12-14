import type { OverviewPanelId, OverviewSpan } from '../types';

/** Panels der Kommandozentrale in der Standardreihenfolge (Phase 122 aus apps/web übernommen) */
export const OVERVIEW_PANELS: readonly OverviewPanelId[] = ['empire', 'quest', 'idle', 'queue', 'fleets', 'recent', 'history', 'threats', 'forecast', 'ranking', 'market', 'notes'];

/** Mögliche Breiten in Spalten; auf schmaleren Bildschirmen stehen breite Panels über die ganze Breite. */
export const OVERVIEW_SPANS: readonly OverviewSpan[] = [1, 2, 3];

export const OVERVIEW_DEFAULT_SPANS: Readonly<Record<OverviewPanelId, OverviewSpan>> = {
  empire: 3,
  quest: 3,
  idle: 3,
  queue: 1,
  fleets: 1,
  recent: 1,
  history: 3,
  threats: 1,
  forecast: 1,
  ranking: 1,
  market: 1,
  notes: 1,
};

/** Optionale Panels (Phase 120/121), die erst nach dem Einblenden erscheinen */
export const OVERVIEW_DEFAULT_HIDDEN: readonly OverviewPanelId[] = ['threats', 'forecast', 'ranking', 'market', 'notes'];

/** Version des gespeicherten Formats: 1 = nur die Liste (bis 0.93.0), 2 = mit Version (Phase 121), 3 = mit Einstellungen und Einklappen (Phase 122) */
export const OVERVIEW_LAYOUT_VERSION = 3;

/** Höchstlänge der gespeicherten Anordnung als JSON in Zeichen (Phase 122) */
export const OVERVIEW_LAYOUT_MAX_LENGTH = 4000;

/** Arten von Ereignissen für den Filter unter „Letzte Ereignisse“ */
export const RECENT_EVENT_KINDS = ['combat', 'espionage', 'construction', 'research', 'market', 'missions', 'other'] as const;
export type RecentEventKind = (typeof RECENT_EVENT_KINDS)[number];

/** Gruppen unter „In Arbeit“ */
export const OVERVIEW_QUEUE_GROUPS = ['quadrants', 'buildings', 'ships', 'research'] as const;
export type OverviewQueueGroup = (typeof OVERVIEW_QUEUE_GROUPS)[number];

/** Warnungen unter „Leerlauf“ (Arten aus `getIdleWarnings`) */
export const OVERVIEW_IDLE_WARNINGS = ['overCapacity', 'buildIdle', 'noFreeSlots', 'researchIdle', 'shipyardIdle'] as const;
export type OverviewIdleWarning = (typeof OVERVIEW_IDLE_WARNINGS)[number];

/** Beschreibung einer Panel-Einstellung mit Standardwert */
export type OverviewOptionSpec =
  | { kind: 'bool'; default: boolean }
  | { kind: 'choice'; values: readonly (string | number)[]; default: string | number }
  | { kind: 'set'; values: readonly string[]; default: readonly string[] };

/** Aufgelöste Einstellungen der einstellbaren Panels */
export interface OverviewPanelOptions {
  recent: { count: number; kinds: readonly RecentEventKind[]; highlightNew: boolean; time: 'tick' | 'ago' | 'clock' };
  queue: { groups: readonly OverviewQueueGroup[]; compact: boolean; endTime: 'ticks' | 'clock'; progress: boolean };
  idle: { warnings: readonly OverviewIdleWarning[]; hideWhenEmpty: boolean; shipyardMin: number; compact: boolean };
}
export type ConfigurableOverviewPanel = keyof OverviewPanelOptions;

/**
 * Einstellungen je Panel mit Standardwerten (Phase 122). Neue Einstellungen nur hier ergänzen; gespeichert werden
 * nur Abweichungen vom Standard. „Uhrzeit“ gibt es nur online, sonst gilt der nächste Wert davor.
 */
export const OVERVIEW_PANEL_OPTIONS: { readonly [P in ConfigurableOverviewPanel]: { readonly [K in keyof OverviewPanelOptions[P]]: OverviewOptionSpec } } = {
  recent: {
    count: { kind: 'choice', values: [5, 10, 20, 30], default: 10 },
    kinds: { kind: 'set', values: RECENT_EVENT_KINDS, default: RECENT_EVENT_KINDS },
    highlightNew: { kind: 'bool', default: false },
    time: { kind: 'choice', values: ['tick', 'ago', 'clock'], default: 'tick' },
  },
  queue: {
    groups: { kind: 'set', values: OVERVIEW_QUEUE_GROUPS, default: OVERVIEW_QUEUE_GROUPS },
    compact: { kind: 'bool', default: false },
    endTime: { kind: 'choice', values: ['ticks', 'clock'], default: 'ticks' },
    progress: { kind: 'bool', default: false },
  },
  idle: {
    warnings: { kind: 'set', values: OVERVIEW_IDLE_WARNINGS, default: OVERVIEW_IDLE_WARNINGS },
    hideWhenEmpty: { kind: 'bool', default: false },
    shipyardMin: { kind: 'choice', values: [1, 20, 100, 500], default: 1 },
    compact: { kind: 'bool', default: false },
  },
};
