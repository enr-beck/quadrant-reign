import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { OVERVIEW_LAYOUT_MAX_LENGTH, OVERVIEW_LAYOUT_VERSION, OVERVIEW_PANEL_OPTIONS, OVERVIEW_PANELS, RECENT_EVENT_KINDS, type OverviewOptionSpec } from '../src/constants';
import {
  checkOverviewLayout,
  defaultOverviewLayout,
  eventKind,
  getOverviewLayout,
  getOverviewPanelOptions,
  getRecentEvents,
  getVisibleIdleWarnings,
  isOverviewPanelCustomized,
  moveOverviewPanel,
  normalizeOverviewLayout,
  resetOverviewPanel,
  setOverviewCollapsed,
  setOverviewHidden,
  setOverviewPanelOption,
  setOverviewRows,
  setOverviewSpan,
} from '../src/overviewLayout';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import type { GameEvent, OverviewLayout, OverviewPanelId } from '../src/types';
import { getPlayerView } from '../src/view';
import { deepFreeze, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const base = defaultOverviewLayout(false);

describe('Anordnung der Kommandozentrale: Format (Phase 122)', () => {
  it('Standard: alle Panels, optionale ausgeblendet, breit mit dem Auftrag zuerst', () => {
    expect(base.map((p) => p.id)).toEqual(OVERVIEW_PANELS);
    expect(base.find((p) => p.id === 'notes')?.hidden).toBe(true);
    expect(base.find((p) => p.id === 'idle')?.hidden).toBeUndefined();
    expect(defaultOverviewLayout(true)[0]?.id).toBe('quest');
    expect(checkOverviewLayout(base)).toBe('ok');
  });

  it('liest die Liste bis 0.93.0 (Leerlauf wieder sichtbar) und ergänzt fehlende Panels', () => {
    const layout = normalizeOverviewLayout([
      { id: 'recent', span: 2 },
      { id: 'idle', span: 3, hidden: true },
      { id: 'notes', span: 1, hidden: true },
      { id: 'unknown', span: 1 },
      { id: 'recent', span: 1 },
    ])!;
    expect(layout.slice(0, 3)).toEqual([{ id: 'recent', span: 2 }, { id: 'idle', span: 3 }, { id: 'notes', span: 1, hidden: true }]);
    expect(layout.map((p) => p.id).sort()).toEqual([...OVERVIEW_PANELS].sort());
  });

  it('liest Version 2 (ausgeblendeter Leerlauf bleibt) und Version 3 mit Einstellungen', () => {
    const v2 = normalizeOverviewLayout({ version: 2, panels: [{ id: 'idle', span: 1, hidden: true }] })!;
    expect(v2[0]).toEqual({ id: 'idle', span: 1, hidden: true });
    const v3 = normalizeOverviewLayout({
      version: 3,
      panels: [{ id: 'recent', span: 1, collapsed: true, options: { count: 20, kinds: ['combat'], time: 'nope', bogus: 1, highlightNew: false } }],
    })!;
    // ungültige, unbekannte und dem Standard gleiche Werte fallen weg
    expect(v3[0]).toEqual({ id: 'recent', span: 1, collapsed: true, options: { count: 20, kinds: ['combat'] } });
  });

  it('unlesbare Stände ergeben null', () => {
    expect(normalizeOverviewLayout(null)).toBeNull();
    expect(normalizeOverviewLayout({ version: 99, panels: [] })).toBeNull();
    expect(normalizeOverviewLayout('x')).toBeNull();
  });

  it('strenge Prüfung: unbekannte Felder, Doppelte, Breiten und Werte', () => {
    expect(checkOverviewLayout(null)).toBe('ok');
    expect(checkOverviewLayout({})).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 4 }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1 }, { id: 'recent', span: 1 }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1, extra: 1 }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1, hidden: false }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1, options: { count: 7 } }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1, options: { kinds: ['combat', 'combat'] } }])).toBe('invalid');
    expect(checkOverviewLayout(JSON.parse('[{"id":"recent","span":1,"options":{"__proto__":{"count":5}}}]'))).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'empire', span: 1, options: { count: 5 } }])).toBe('invalid');
    expect(checkOverviewLayout([{ id: 'recent', span: 1, collapsed: true, options: { count: 20, kinds: ['combat', 'market'] } }])).toBe('ok');
  });
});

describe('Anordnung der Kommandozentrale: ändern', () => {
  it('Einstellungen: Standard wird nicht gespeichert, ungültige Werte ändern nichts', () => {
    const l1 = setOverviewPanelOption(base, 'recent', 'count', 20);
    expect(getOverviewPanelOptions(l1, 'recent').count).toBe(20);
    expect(isOverviewPanelCustomized(l1, 'recent')).toBe(true);
    const l2 = setOverviewPanelOption(l1, 'recent', 'count', 10);
    expect(l2.find((p) => p.id === 'recent')).toEqual({ id: 'recent', span: 1 });
    expect(setOverviewPanelOption(base, 'recent', 'count', 7)).toBe(base);
    expect(setOverviewPanelOption(base, 'empire', 'count', 5)).toBe(base);
    // Menge in anderer Reihenfolge gilt als Standard
    expect(setOverviewPanelOption(base, 'queue', 'groups', ['research', 'ships', 'buildings', 'quadrants']).find((p) => p.id === 'queue')?.options).toBeUndefined();
  });

  it('Standardwerte ohne gespeicherte Anordnung', () => {
    expect(getOverviewPanelOptions(null, 'recent')).toEqual({ count: 10, kinds: RECENT_EVENT_KINDS, highlightNew: false, time: 'tick' });
    expect(getOverviewPanelOptions(null, 'idle').shipyardMin).toBe(1);
  });

  it('Einklappen, Zurücksetzen, Breite, Sichtbarkeit und Reihenfolge behalten die übrigen Teile', () => {
    let l: OverviewLayout = setOverviewPanelOption(base, 'idle', 'compact', true);
    l = setOverviewCollapsed(l, 'idle', true);
    l = setOverviewSpan(l, 'idle', 1);
    l = setOverviewHidden(l, 'idle', true);
    expect(l.find((p) => p.id === 'idle')).toEqual({ id: 'idle', span: 1, hidden: true, collapsed: true, options: { compact: true } });
    l = resetOverviewPanel(setOverviewHidden(l, 'idle', false), 'idle');
    expect(l.find((p) => p.id === 'idle')).toEqual({ id: 'idle', span: 1 });
    expect(isOverviewPanelCustomized(l, 'idle')).toBe(false);
    expect(moveOverviewPanel(l, 'empire', -1)).toBe(l);
    expect(moveOverviewPanel(l, 'empire', 1)[1]?.id).toBe('empire');
  });
});

describe('Höhe in Zeilen (Phase 155)', () => {
  it('setzen, behalten und auf eine Zeile zurück (wird nicht gespeichert)', () => {
    let l: OverviewLayout = setOverviewRows(base, 'idle', 2);
    l = setOverviewSpan(setOverviewCollapsed(l, 'idle', true), 'idle', 1);
    expect(l.find((p) => p.id === 'idle')).toEqual({ id: 'idle', span: 1, rows: 2, collapsed: true });
    expect(resetOverviewPanel(l, 'idle').find((p) => p.id === 'idle')).toEqual({ id: 'idle', span: 1, rows: 2 });
    expect(setOverviewRows(base, 'idle', 3)).not.toBe(base);
    expect(setOverviewRows(setOverviewRows(base, 'idle', 3), 'idle', 1)).toEqual(base);
  });

  it('nachsichtig lesen, streng prüfen', () => {
    const read = (rows: unknown) => normalizeOverviewLayout({ version: OVERVIEW_LAYOUT_VERSION, panels: [{ id: 'recent', span: 1, rows }] })![0];
    expect(read(3)).toEqual({ id: 'recent', span: 1, rows: 3 });
    for (const bad of [undefined, 0, 1, 4, 1.5, '2', null]) expect(read(bad)).toEqual({ id: 'recent', span: 1 });
    for (const ok of [2, 3]) expect(checkOverviewLayout([{ id: 'recent', span: 1, rows: ok }])).toBe('ok');
    for (const bad of [0, 1, 4, 1.5, '2', null]) expect(checkOverviewLayout([{ id: 'recent', span: 1, rows: bad }])).toBe('invalid');
  });
});

describe('Filter der Panels', () => {
  const ev = (id: number, type: string, extra: object = {}) => ({ id, tick: id, type, ...extra }) as unknown as GameEvent;

  it('Art der Ereignisse', () => {
    expect(eventKind(ev(1, 'COMBAT'))).toBe('combat');
    expect(eventKind(ev(1, 'FLEET_LAUNCHED', { mission: 'spy' }))).toBe('espionage');
    expect(eventKind(ev(1, 'FLEET_LAUNCHED'))).toBe('combat');
    expect(eventKind(ev(1, 'BUILDING_COMPLETED'))).toBe('construction');
    expect(eventKind(ev(1, 'RESEARCH_COMPLETED'))).toBe('research');
    expect(eventKind(ev(1, 'MARKET_FILL'))).toBe('market');
    expect(eventKind(ev(1, 'MISSION_COMPLETED'))).toBe('missions');
    expect(eventKind(ev(1, 'PROTECTION_ENDED'))).toBe('other');
  });

  it('letzte Ereignisse: gewählte Arten, neueste zuerst, höchstens Anzahl', () => {
    const events = [ev(1, 'COMBAT'), ev(2, 'BUILDING_COMPLETED'), ev(3, 'COMBAT'), ev(4, 'MARKET_FILL'), ev(5, 'COMBAT')];
    const all = getOverviewPanelOptions(null, 'recent');
    expect(getRecentEvents(events, all).map((e) => e.id)).toEqual([5, 4, 3, 2, 1]);
    expect(getRecentEvents(events, { ...all, kinds: ['combat'], count: 2 }).map((e) => e.id)).toEqual([5, 3]);
    expect(getRecentEvents(events, { ...all, kinds: [] })).toEqual([]);
  });

  it('Leerlauf: abgeschaltete Warnungen und Schwelle der Werft', () => {
    const s = testGame({ players: ['terran', 'drakonid'] });
    const e = s.empires[A]!;
    const all = getOverviewPanelOptions(null, 'idle');
    const kinds = getVisibleIdleWarnings(e, all).map((w) => w.kind);
    expect(kinds).toContain('shipyardIdle');
    expect(getVisibleIdleWarnings(e, { ...all, warnings: all.warnings.filter((k) => k !== 'shipyardIdle') }).map((w) => w.kind)).not.toContain('shipyardIdle');
    expect(getVisibleIdleWarnings(e, { ...all, shipyardMin: 1_000_000 }).map((w) => w.kind)).not.toContain('shipyardIdle');
  });
});

describe('Aktion SET_OVERVIEW_LAYOUT', () => {
  it('speichert am Imperium mit Version, null setzt zurück, alter Stand bleibt unverändert', () => {
    const s = deepFreeze(testGame({ players: ['terran', 'drakonid'] }));
    const layout = setOverviewCollapsed(base, 'recent', true);
    const next = applyAction(s, { type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout });
    expect(next.empires[A]!.overviewLayout).toEqual({ version: OVERVIEW_LAYOUT_VERSION, panels: layout });
    expect(getOverviewLayout(next.empires[A]!)).toEqual(layout);
    expect(s.empires[A]!.overviewLayout).toBeUndefined();
    const reset = applyAction(next, { type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: null });
    expect('overviewLayout' in reset.empires[A]!).toBe(false);
    expect(getOverviewLayout(reset.empires[A]!)).toBeNull();
  });

  it('lehnt ungültige und zu lange Anordnungen ab', () => {
    const s = testGame({ players: ['terran', 'drakonid'] });
    expect(validateAction(s, { type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: base }).ok).toBe(true);
    expect(reasonOf(s, { type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: [{ id: 'nope', span: 1 }] as unknown as OverviewLayout })).toBe(REASONS.OVERVIEW_LAYOUT_INVALID);
    expect(OVERVIEW_LAYOUT_MAX_LENGTH).toBeGreaterThan(JSON.stringify(base).length * 2);
    // ein vollständig eingestelltes Layout passt immer
    let full: OverviewLayout = setOverviewPanelOption(base, 'recent', 'kinds', ['combat']);
    full = setOverviewPanelOption(full, 'queue', 'groups', ['research']);
    full = setOverviewPanelOption(full, 'idle', 'warnings', ['buildIdle']);
    for (const id of OVERVIEW_PANELS) full = setOverviewCollapsed(full, id, true);
    expect(checkOverviewLayout(full)).toBe('ok');
  });

  it('nur in der eigenen Spielersicht', () => {
    const s = applyAction(testGame({ players: ['terran', 'drakonid'] }), { type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: setOverviewPanelOption(base, 'recent', 'count', 30) });
    expect(getPlayerView(s, A).self.overviewLayout?.panels.find((p) => p.id === 'recent')?.options).toEqual({ count: 30 });
    expect(JSON.stringify(getPlayerView(s, B))).not.toContain('overviewLayout');
  });

  it('Protokoll: Liste oder null', () => {
    expect(parseAction({ type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: null })).toEqual({ type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: null });
    expect(parseAction({ type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: [{ id: 'recent', span: 1 }] })).toEqual({ type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: [{ id: 'recent', span: 1 }] });
    expect(parseAction({ type: 'SET_OVERVIEW_LAYOUT', empireId: A, layout: 'x' })).toBeNull();
    expect(parseAction({ type: 'SET_OVERVIEW_LAYOUT', empireId: A })).toBeNull();
  });
});

describe('Größe der Anordnung (Phase 123)', () => {
  it('alle Einstellungen aller Panels abweichend, alle eingeklappt: passt unter die Höchstlänge', () => {
    let layout: OverviewLayout = base;
    for (const [id, specs] of Object.entries(OVERVIEW_PANEL_OPTIONS) as [OverviewPanelId, Record<string, OverviewOptionSpec>][]) {
      for (const [key, spec] of Object.entries(specs)) {
        const value = spec.kind === 'bool' ? !spec.default : spec.kind === 'choice' ? spec.values.find((v) => v !== spec.default)! : spec.values.slice(0, -1);
        layout = setOverviewPanelOption(layout, id, key, value);
      }
      layout = setOverviewCollapsed(layout, id, true);
    }
    for (const { id } of layout) layout = setOverviewRows(layout, id, 3);
    expect(layout.every((p) => p.options && Object.keys(p.options).length === Object.keys(OVERVIEW_PANEL_OPTIONS[p.id as keyof typeof OVERVIEW_PANEL_OPTIONS]).length)).toBe(true);
    expect(checkOverviewLayout(layout)).toBe('ok');
    expect(JSON.stringify(layout).length).toBeLessThan(OVERVIEW_LAYOUT_MAX_LENGTH * 0.75);
  });
});
