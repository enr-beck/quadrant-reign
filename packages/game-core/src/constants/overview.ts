import type { OverviewPanelId, OverviewRows, OverviewSpan } from '../types';
import { OVERVIEW_HOSTILE_EVENTS, OVERVIEW_RANKING_NEIGHBOURS } from './general';

/** Panels der Kommandozentrale in der Standardreihenfolge (Phase 122 aus apps/web übernommen) */
export const OVERVIEW_PANELS: readonly OverviewPanelId[] = ['empire', 'quest', 'idle', 'queue', 'fleets', 'recent', 'history', 'threats', 'forecast', 'ranking', 'market', 'notes'];

/** Mögliche Breiten in Spalten; auf schmaleren Bildschirmen stehen breite Panels über die ganze Breite. */
export const OVERVIEW_SPANS: readonly OverviewSpan[] = [1, 2, 3];

/** Mögliche Höhen in Zeilen (Phase 155); wirken nur im dreispaltigen Raster auf breiten Bildschirmen. */
export const OVERVIEW_ROWS: readonly OverviewRows[] = [1, 2, 3];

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

/** Version des gespeicherten Formats: 1 = nur die Liste (bis 0.93.0), 2 = mit Version (Phase 121), 3 = mit Einstellungen und Einklappen (Phase 122); das optionale `rows` (Phase 155) braucht keine neue Version */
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

/** Abschnitte des Imperium-Panels (Phase 123) */
export const OVERVIEW_EMPIRE_SECTIONS = ['resources', 'territory', 'buildings'] as const;
/** Aufträge eigener Flotten für den Filter unter „Flottenbewegungen“ (Phase 123; feindliche Flotten sind nicht sichtbar) */
export const OVERVIEW_FLEET_MISSIONS = ['attack', 'spy'] as const;
/** Kennzahlen des Verlaufs (Schlüssel von `EmpireSample`) */
export const OVERVIEW_HISTORY_METRICS = ['points', 'rank', 'quadrants', 'credits', 'titanium'] as const;
/** Trend im Verlauf: mittlere Änderung je Tick über so viele Ticks (Phase 123) */
export const OVERVIEW_HISTORY_TREND_TICKS = 10;
/** Abschnitte von „Schutz & Bedrohung“ */
export const OVERVIEW_THREAT_SECTIONS = ['status', 'revenge', 'hostile'] as const;
/** Warteschlangen und Rohstoffe der Prognose */
export const OVERVIEW_FORECAST_QUEUES = ['annex', 'building', 'ship', 'research', 'upgrade'] as const;
export const OVERVIEW_RESOURCES = ['credits', 'titanium', 'nexium'] as const;
/** Waren im Markt-Panel */
export const OVERVIEW_MARKET_GOODS = ['titanium', 'nexium'] as const;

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
  empire: { sections: readonly (typeof OVERVIEW_EMPIRE_SECTIONS)[number][]; production: boolean; shares: boolean; emblem: boolean; inProgress: boolean };
  fleets: { missions: readonly (typeof OVERVIEW_FLEET_MISSIONS)[number][]; returning: boolean; home: boolean; sort: 'start' | 'arrival'; homeKinds: readonly ('combat' | 'spy')[] };
  history: { metric: (typeof OVERVIEW_HISTORY_METRICS)[number]; period: number | 'all'; trend: boolean };
  threats: { sections: readonly (typeof OVERVIEW_THREAT_SECTIONS)[number][]; spy: boolean; hostileCount: number; onlyWhenThreatened: boolean };
  forecast: { queues: readonly (typeof OVERVIEW_FORECAST_QUEUES)[number][]; resources: readonly (typeof OVERVIEW_RESOURCES)[number][]; wholeQueue: boolean; onlyMissing: boolean };
  ranking: { neighbours: number; by: 'points' | 'quadrants'; onlyAttackable: boolean; scope: 'empires' | 'alliances' };
  market: { goods: readonly (typeof OVERVIEW_MARKET_GOODS)[number][]; ownOrders: boolean; changeTicks: number | 'all' };
  quest: { onlyNext: boolean; reward: boolean };
  notes: { height: 'small' | 'medium' | 'large' };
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
  empire: {
    sections: { kind: 'set', values: OVERVIEW_EMPIRE_SECTIONS, default: OVERVIEW_EMPIRE_SECTIONS },
    production: { kind: 'bool', default: true },
    shares: { kind: 'bool', default: true },
    emblem: { kind: 'bool', default: true },
    /** 0.97.1: Einrichtungen und Quadranten im Bau hinter der Anzahl („+ n im Bau“) */
    inProgress: { kind: 'bool', default: true },
  },
  fleets: {
    missions: { kind: 'set', values: OVERVIEW_FLEET_MISSIONS, default: OVERVIEW_FLEET_MISSIONS },
    returning: { kind: 'bool', default: true },
    home: { kind: 'bool', default: true },
    sort: { kind: 'choice', values: ['start', 'arrival'], default: 'start' },
    homeKinds: { kind: 'set', values: ['combat', 'spy'], default: ['combat', 'spy'] },
  },
  history: {
    metric: { kind: 'choice', values: OVERVIEW_HISTORY_METRICS, default: 'points' },
    period: { kind: 'choice', values: [50, 200, 'all'], default: 'all' },
    trend: { kind: 'bool', default: false },
  },
  threats: {
    sections: { kind: 'set', values: OVERVIEW_THREAT_SECTIONS, default: OVERVIEW_THREAT_SECTIONS },
    spy: { kind: 'bool', default: true },
    hostileCount: { kind: 'choice', values: [OVERVIEW_HOSTILE_EVENTS, 5, 10], default: OVERVIEW_HOSTILE_EVENTS },
    onlyWhenThreatened: { kind: 'bool', default: false },
  },
  forecast: {
    queues: { kind: 'set', values: OVERVIEW_FORECAST_QUEUES, default: OVERVIEW_FORECAST_QUEUES },
    resources: { kind: 'set', values: OVERVIEW_RESOURCES, default: OVERVIEW_RESOURCES },
    wholeQueue: { kind: 'bool', default: false },
    onlyMissing: { kind: 'bool', default: false },
  },
  ranking: {
    neighbours: { kind: 'choice', values: [OVERVIEW_RANKING_NEIGHBOURS, 5], default: OVERVIEW_RANKING_NEIGHBOURS },
    by: { kind: 'choice', values: ['points', 'quadrants'], default: 'points' },
    onlyAttackable: { kind: 'bool', default: false },
    scope: { kind: 'choice', values: ['empires', 'alliances'], default: 'empires' },
  },
  market: {
    goods: { kind: 'set', values: OVERVIEW_MARKET_GOODS, default: OVERVIEW_MARKET_GOODS },
    ownOrders: { kind: 'bool', default: true },
    changeTicks: { kind: 'choice', values: [1, 24, 168, 'all'], default: 'all' },
  },
  quest: {
    onlyNext: { kind: 'bool', default: false },
    reward: { kind: 'bool', default: true },
  },
  notes: {
    height: { kind: 'choice', values: ['small', 'medium', 'large'], default: 'medium' },
  },
};
