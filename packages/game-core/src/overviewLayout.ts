/**
 * Anordnung und Einstellungen der Kommandozentrale (Phase 122): gemeinsames Format für alle Panels,
 * nachsichtiges Lesen gespeicherter Stände (auch der Browser-Formate bis Phase 121), strenge Prüfung für
 * `SET_OVERVIEW_LAYOUT` und die Filter der einstellbaren Panels. Keine Anzeigetexte.
 */
import {
  OVERVIEW_DEFAULT_HIDDEN,
  OVERVIEW_DEFAULT_SPANS,
  OVERVIEW_LAYOUT_MAX_LENGTH,
  OVERVIEW_LAYOUT_VERSION,
  OVERVIEW_PANEL_OPTIONS,
  OVERVIEW_PANELS,
  OVERVIEW_ROWS,
  OVERVIEW_SPANS,
  type ConfigurableOverviewPanel,
  type OverviewOptionSpec,
  type OverviewPanelOptions,
  type RecentEventKind,
} from './constants';
import { getIdleWarnings, type IdleWarning } from './idle';
import { hasOwn } from './reasons';
import type { Empire, GameEvent, OverviewLayout, OverviewLayoutEntry, OverviewOptionValue, OverviewPanelId, OverviewRows, OverviewSpan, StoredOverviewLayout } from './types';



export const isOverviewPanel = (v: unknown): v is OverviewPanelId => typeof v === 'string' && (OVERVIEW_PANELS as readonly string[]).includes(v);
const isSpan = (v: unknown): v is OverviewSpan => typeof v === 'number' && (OVERVIEW_SPANS as readonly number[]).includes(v);
const isRows = (v: unknown): v is OverviewRows => typeof v === 'number' && (OVERVIEW_ROWS as readonly number[]).includes(v);
export const isConfigurablePanel = (id: OverviewPanelId): id is ConfigurableOverviewPanel => hasOwn(OVERVIEW_PANEL_OPTIONS, id);

function optionSpecs(id: OverviewPanelId): Readonly<Record<string, OverviewOptionSpec>> | null {
  return isConfigurablePanel(id) ? (OVERVIEW_PANEL_OPTIONS[id] as Readonly<Record<string, OverviewOptionSpec>>) : null;
}

/** Wert passt zur Einstellung (Menge: nur bekannte Werte, keine Doppelten) */
function isValidOption(spec: OverviewOptionSpec, value: unknown): boolean {
  switch (spec.kind) {
    case 'bool':
      return typeof value === 'boolean';
    case 'choice':
      return (typeof value === 'string' || typeof value === 'number') && spec.values.includes(value);
    case 'set':
      return Array.isArray(value) && value.every((v, i) => typeof v === 'string' && spec.values.includes(v) && value.indexOf(v) === i);
  }
}

function sameValue(a: OverviewOptionValue, b: OverviewOptionValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v) => b.includes(v));
  return a === b;
}

const defaultEntry = (id: OverviewPanelId): OverviewLayoutEntry =>
  OVERVIEW_DEFAULT_HIDDEN.includes(id) ? { id, span: OVERVIEW_DEFAULT_SPANS[id], hidden: true } : { id, span: OVERVIEW_DEFAULT_SPANS[id] };

/** Standard: Imperium zuerst (User, 0.74.3); auf breiten Bildschirmen der Auftrag ganz oben (User, 0.90.4). */
export function defaultOverviewLayout(wide: boolean): OverviewLayout {
  const order = wide ? ['quest' as const, ...OVERVIEW_PANELS.filter((id) => id !== 'quest')] : OVERVIEW_PANELS;
  return order.map(defaultEntry);
}

/** Eintrag ohne leere oder dem Standard gleiche Teile (feste Reihenfolge der Felder, damit Vergleiche per JSON klappen) */
function entry(id: OverviewPanelId, span: OverviewSpan, rows: OverviewRows, hidden: boolean, collapsed: boolean, options: Record<string, OverviewOptionValue>): OverviewLayoutEntry {
  return {
    id,
    span,
    ...(rows > 1 ? { rows: rows as Exclude<OverviewRows, 1> } : {}),
    ...(hidden ? { hidden: true as const } : {}),
    ...(collapsed ? { collapsed: true as const } : {}),
    ...(Object.keys(options).length > 0 ? { options } : {}),
  };
}

/** Nur gültige, vom Standard abweichende Einstellungen behalten */
function cleanOptions(id: OverviewPanelId, raw: unknown): Record<string, OverviewOptionValue> {
  const specs = optionSpecs(id);
  const result: Record<string, OverviewOptionValue> = {};
  if (!specs || typeof raw !== 'object' || raw === null) return result;
  for (const key of Object.keys(specs)) {
    const spec = specs[key]!;
    const value = (raw as Record<string, unknown>)[key];
    if (hasOwn(raw, key) && isValidOption(spec, value) && !sameValue(value as OverviewOptionValue, spec.default)) result[key] = value as OverviewOptionValue;
  }
  return result;
}

/**
 * Gespeicherte Anordnung nachsichtig lesen: Liste (bis 0.93.0), `{ version: 2 | 3, panels }`. Unbekannte oder doppelte
 * Einträge und ungültige Einstellungen fallen weg, fehlende (neue) Panels kommen ans Ende; `null`, wenn nichts lesbar ist.
 * In der Liste bis 0.93.0 zählt „Leerlauf ausgeblendet“ nicht, weil 0.93.0 es beim ersten „Anordnen“ so gespeichert hat.
 */
export function normalizeOverviewLayout(raw: unknown): OverviewLayout | null {
  const legacy = Array.isArray(raw);
  const version = !legacy && typeof raw === 'object' && raw !== null ? (raw as { version?: unknown }).version : undefined;
  const panels: unknown = legacy ? raw : typeof version === 'number' && version >= 2 && version <= OVERVIEW_LAYOUT_VERSION ? (raw as { panels?: unknown }).panels : null;
  if (!Array.isArray(panels)) return null;
  const result: OverviewLayoutEntry[] = [];
  for (const item of panels as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { id, span, rows, hidden, collapsed, options } = item as Record<string, unknown>;
    if (!isOverviewPanel(id) || result.some((r) => r.id === id)) continue;
    result.push(entry(id, isSpan(span) ? span : OVERVIEW_DEFAULT_SPANS[id], isRows(rows) ? rows : 1, hidden === true && !(legacy && id === 'idle'), collapsed === true, cleanOptions(id, options)));
  }
  for (const id of OVERVIEW_PANELS) if (!result.some((r) => r.id === id)) result.push(defaultEntry(id));
  return result;
}

/** Anordnung aus dem Imperium (`null` = Standard) */
export function getOverviewLayout(empire: Empire): OverviewLayout | null {
  return empire.overviewLayout ? normalizeOverviewLayout(empire.overviewLayout) : null;
}

export function storeOverviewLayout(layout: OverviewLayout): StoredOverviewLayout {
  return { version: OVERVIEW_LAYOUT_VERSION, panels: layout };
}

/** Strenge Prüfung für `SET_OVERVIEW_LAYOUT`: 'invalid' bei unbekannten Feldern oder Werten, 'tooLong' über der Höchstlänge. */
export function checkOverviewLayout(layout: unknown): 'ok' | 'invalid' | 'tooLong' {
  if (layout === null) return 'ok';
  if (!Array.isArray(layout)) return 'invalid';
  const seen = new Set<string>();
  for (const item of layout as unknown[]) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return 'invalid';
    const e = item as Record<string, unknown>;
    if (Object.keys(e).some((k) => !['id', 'span', 'rows', 'hidden', 'collapsed', 'options'].includes(k))) return 'invalid';
    if (!isOverviewPanel(e.id) || seen.has(e.id) || !isSpan(e.span)) return 'invalid';
    seen.add(e.id);
    if (hasOwn(e, 'rows') && (!isRows(e.rows) || e.rows === 1)) return 'invalid';
    if ((hasOwn(e, 'hidden') && e.hidden !== true) || (hasOwn(e, 'collapsed') && e.collapsed !== true)) return 'invalid';
    if (hasOwn(e, 'options')) {
      const specs = optionSpecs(e.id);
      const options = e.options;
      if (!specs || typeof options !== 'object' || options === null || Array.isArray(options)) return 'invalid';
      for (const [key, value] of Object.entries(options)) if (!hasOwn(specs, key) || !isValidOption(specs[key]!, value)) return 'invalid';
    }
  }
  return JSON.stringify(layout).length <= OVERVIEW_LAYOUT_MAX_LENGTH ? 'ok' : 'tooLong';
}

/** Aufgelöste Einstellungen eines Panels (Standardwerte, überschrieben von den gespeicherten Abweichungen) */
export function getOverviewPanelOptions<P extends ConfigurableOverviewPanel>(layout: OverviewLayout | null, id: P): OverviewPanelOptions[P] {
  const specs = OVERVIEW_PANEL_OPTIONS[id] as Readonly<Record<string, OverviewOptionSpec>>;
  const stored = layout?.find((p) => p.id === id)?.options ?? {};
  const result: Record<string, OverviewOptionValue> = {};
  for (const key of Object.keys(specs)) result[key] = hasOwn(stored, key) ? stored[key]! : specs[key]!.default;
  return result as unknown as OverviewPanelOptions[P];
}

const mapEntry = (layout: OverviewLayout, id: OverviewPanelId, f: (e: OverviewLayoutEntry) => OverviewLayoutEntry): OverviewLayout => layout.map((p) => (p.id === id ? f(p) : p));
const rebuild = (p: OverviewLayoutEntry, change: Partial<{ span: OverviewSpan; rows: OverviewRows; hidden: boolean; collapsed: boolean; options: Record<string, OverviewOptionValue> }>) =>
  entry(p.id, change.span ?? p.span, change.rows ?? p.rows ?? 1, change.hidden ?? p.hidden === true, change.collapsed ?? p.collapsed === true, change.options ?? { ...p.options });

/** Eine Einstellung setzen; entspricht der Wert dem Standard, wird er nicht gespeichert. Ungültige Werte ändern nichts. */
export function setOverviewPanelOption(layout: OverviewLayout, id: OverviewPanelId, key: string, value: OverviewOptionValue): OverviewLayout {
  const spec = optionSpecs(id)?.[key];
  if (!spec || !hasOwn(optionSpecs(id)!, key) || !isValidOption(spec, value)) return layout;
  return mapEntry(layout, id, (p) => {
    const { [key]: _old, ...rest } = p.options ?? {};
    return rebuild(p, { options: sameValue(value, spec.default) ? rest : { ...rest, [key]: value } });
  });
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
  return mapEntry(layout, id, (p) => rebuild(p, { span }));
}

/** Höhe in Zeilen (Phase 155); eine Zeile ist der Standard und wird nicht gespeichert. */
export function setOverviewRows(layout: OverviewLayout, id: OverviewPanelId, rows: OverviewRows): OverviewLayout {
  return mapEntry(layout, id, (p) => rebuild(p, { rows }));
}

/** Panel ein- oder ausblenden; Platz in der Reihenfolge, Breite, Höhe und Einstellungen bleiben erhalten. */
export function setOverviewHidden(layout: OverviewLayout, id: OverviewPanelId, hidden: boolean): OverviewLayout {
  return mapEntry(layout, id, (p) => rebuild(p, { hidden }));
}

export function setOverviewCollapsed(layout: OverviewLayout, id: OverviewPanelId, collapsed: boolean): OverviewLayout {
  return mapEntry(layout, id, (p) => rebuild(p, { collapsed }));
}

/** Einstellungen und Einklappen eines Panels auf Standard; Platz, Breite, Höhe und Sichtbarkeit bleiben. */
export function resetOverviewPanel(layout: OverviewLayout, id: OverviewPanelId): OverviewLayout {
  return mapEntry(layout, id, (p) => rebuild(p, { collapsed: false, options: {} }));
}

/** Hat das Panel vom Standard abweichende Einstellungen oder ist es eingeklappt? */
export function isOverviewPanelCustomized(layout: OverviewLayout | null, id: OverviewPanelId): boolean {
  const p = layout?.find((e) => e.id === id);
  return !!p && (p.collapsed === true || Object.keys(p.options ?? {}).length > 0);
}

/** Art eines Ereignisses für den Filter unter „Letzte Ereignisse“ (Flotten: Spione zählen zur Spionage) */
export function eventKind(event: GameEvent): RecentEventKind {
  switch (event.type) {
    case 'FLEET_LAUNCHED':
    case 'FLEET_RECALLED':
    case 'FLEET_RETURNED':
      return event.mission ? 'espionage' : 'combat';
    case 'COMBAT':
    case 'ALLY_COMBAT':
    case 'THREAT_SPOTTED':
      return 'combat';
    case 'SPY_REPORT':
    case 'SPY_INCIDENT':
      return 'espionage';
    case 'QUADRANTS_ANNEXED':
    case 'QUADRANTS_ARRIVED':
    case 'BUILDINGS_DEMOLISHED':
    case 'BUILDING_COMPLETED':
    case 'BUILDING_UPGRADED':
    case 'SHIPS_COMPLETED':
    case 'SHIPS_DISMISSED':
    case 'SHIPS_DECAYED':
    case 'RUNNING_CANCELLED':
    case 'QUEUE_STARTED':
    case 'QUEUE_DROPPED':
      return 'construction';
    case 'RESEARCH_COMPLETED':
    case 'RESEARCH_ABANDONED':
      return 'research';
    case 'MARKET_TRADE':
    case 'SYSTEM_TRADE':
    case 'MARKET_FILL':
    case 'MARKET_EXPIRED':
      return 'market';
    case 'MISSION_COMPLETED':
    case 'MISSION_UNLOCKED':
      return 'missions';
    default:
      return 'other';
  }
}

/** Letzte Ereignisse nach den Einstellungen: nur gewählte Arten, neueste zuerst, höchstens `count`. */
export function getRecentEvents(events: readonly GameEvent[], options: OverviewPanelOptions['recent']): GameEvent[] {
  const result: GameEvent[] = [];
  for (let i = events.length - 1; i >= 0 && result.length < options.count; i--) {
    const ev = events[i]!;
    if (options.kinds.includes(eventKind(ev))) result.push(ev);
  }
  return result;
}

/** Leerlauf-Warnungen nach den Einstellungen: abgeschaltete fallen weg, die Werft erst ab der eingestellten freien Kapazität. */
export function getVisibleIdleWarnings(empire: Empire, options: OverviewPanelOptions['idle']): IdleWarning[] {
  return getIdleWarnings(empire).filter((w) => options.warnings.includes(w.kind) && (w.kind !== 'shipyardIdle' || w.freeCapacity >= options.shipyardMin));
}
