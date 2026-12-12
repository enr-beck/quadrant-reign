import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { appendEvents, createInitialState, HOSTILE_QUERY_MAX_LIMIT, MAX_EVENTS_PER_EMPIRE, REPORT_QUERY_MAX_LIMIT, type EventEntry, type GameState, type SpyMission } from '@quadrant-reign/game-core';
import { DAY_MS, HostilityStore } from '../src/hostility';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const M = 'match-1';
const T0 = Date.UTC(2026, 11, 6, 12, 0, 0);

function game(): GameState {
  return createInitialState({
    seed: 3,
    players: [
      { name: 'Alpha', race: 'terran', isAI: false },
      { name: 'Beta', race: 'drakonid', isAI: false },
      { name: 'Gamma', race: 'nyxari', isAI: true },
    ],
  });
}

function spy(actor: string, target: string, mission: SpyMission, success = true): EventEntry {
  return {
    empireId: actor,
    payload: {
      type: 'SPY_REPORT',
      report: {
        attackerId: actor,
        targetId: target,
        mission,
        success,
        spiesSent: 10,
        spiesLost: success ? 1 : 3,
        ...(success && mission === 'theft' ? { stolen: { credits: 900, titanium: 40, nexium: 0 } } : {}),
        ...(success && mission === 'sabotage' ? { destroyed: { terranPatrolFighter: 2 } } : {}),
      },
    },
  };
}

function attack(actor: string, target: string): EventEntry[] {
  const report = {
    attackerId: actor,
    defenderId: target,
    attackPower: 10,
    defensePower: 5,
    attackerWon: true,
    attackerLosses: { drakonidClawFighter: 1 },
    defenderLosses: { terranPatrolFighter: 3 },
    quadrantsConquered: 2,
  };
  return [
    { empireId: actor, payload: { type: 'COMBAT', role: 'attacker', report } },
    { empireId: target, payload: { type: 'COMBAT', role: 'defender', report, revengeUntil: 50 } },
  ];
}

let dir: string | null = null;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

describe('HostilityStore – erfassen', () => {
  it('trägt neue Angriffe und Spionage ein, jede Aktion genau einmal, neueste zuerst', () => {
    const store = HostilityStore.open(':memory:');
    let s = appendEvents(game(), [spy(A, B, 'theft'), ...attack(B, A)]);
    expect(store.record(M, s, T0)).toBe(2);
    expect(store.record(M, s, T0 + 1)).toBe(0);
    s = appendEvents(s, [spy(C, B, 'recon', false)]);
    expect(store.record(M, s, T0 + 2)).toBe(1);

    const page = store.query(M, { filter: {} });
    expect(page.hasMore).toBe(false);
    expect(page.entries.map((e) => [e.kind, e.actorId, e.targetId, e.at])).toEqual([
      ['recon', C, B, T0 + 2],
      ['attack', B, A, T0],
      ['theft', A, B, T0],
    ]);
    expect(page.entries[2]).toEqual({
      id: 1,
      at: T0,
      eventId: s.events[0]!.id,
      tick: 0,
      kind: 'theft',
      actorId: A,
      actorName: 'Alpha',
      targetId: B,
      targetName: 'Beta',
      success: true,
      spiesSent: 10,
      spiesLost: 1,
      stolen: { credits: 900, titanium: 40, nexium: 0 },
    });
    expect(page.entries[1]).toMatchObject({
      kind: 'attack',
      success: true,
      attackerLosses: { drakonidClawFighter: 1 },
      defenderLosses: { terranPatrolFighter: 3 },
      quadrantsConquered: 2,
    });
    expect(page.entries[0]).toMatchObject({ success: false, spiesLost: 3 });
    expect(page.entries[0]).not.toHaveProperty('stolen');
    expect(store.count()).toBe(3);
  });

  it('trennt Partien: andere matchId, eigene Zählung und eigene Abfrage', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record(M, s, T0);
    expect(store.record('match-2', s, T0)).toBe(1);
    expect(store.query('match-2', { filter: {} }).entries).toHaveLength(1);
    expect(store.query('andere', { filter: {} }).entries).toEqual([]);
  });

  it('merkt sich den Stand in der Datei über einen Neustart hinweg', () => {
    dir = mkdtempSync(join(tmpdir(), 'qr-hostility-'));
    const file = join(dir, 'sub', 'hostility.db');
    const s = appendEvents(game(), [spy(A, B, 'theft'), spy(A, C, 'sabotage')]);
    const first = HostilityStore.open(file);
    expect(first.record(M, s, T0)).toBe(2);
    first.close();
    const second = HostilityStore.open(file);
    expect(second.lastEventId(M)).toBe(s.events[1]!.id);
    expect(second.record(M, s, T0)).toBe(0);
    expect(second.query(M, { filter: { kind: 'sabotage' } }).entries[0]).toMatchObject({ destroyed: { terranPatrolFighter: 2 } });
    second.close();
  });
});

describe('HostilityStore – abfragen', () => {
  function filled(): HostilityStore {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'theft'), spy(C, B, 'sabotage'), ...attack(A, C), spy(B, A, 'recon'), spy(A, B, 'theft', false)]);
    store.record(M, s, T0);
    return store;
  }
  const pairs = (store: HostilityStore, filter: Parameters<HostilityStore['query']>[1]['filter']) =>
    store.query(M, { filter }).entries.map((e) => `${e.kind}:${e.actorId}>${e.targetId}`);

  it('filtert nach Ziel, Täter, Beteiligtem und Art, auch kombiniert', () => {
    const store = filled();
    expect(pairs(store, { targetId: B })).toEqual([`theft:${A}>${B}`, `sabotage:${C}>${B}`, `theft:${A}>${B}`]);
    expect(pairs(store, { actorId: A })).toEqual([`theft:${A}>${B}`, `attack:${A}>${C}`, `theft:${A}>${B}`]);
    expect(pairs(store, { involvedId: C })).toEqual([`attack:${A}>${C}`, `sabotage:${C}>${B}`]);
    expect(pairs(store, { kind: 'recon' })).toEqual([`recon:${B}>${A}`]);
    expect(pairs(store, { targetId: B, actorId: A, kind: 'theft' })).toHaveLength(2);
    expect(pairs(store, { targetId: 'empire-99' })).toEqual([]);
  });

  it('lädt seitenweise mit beforeId; hasMore zeigt ältere Einträge an', () => {
    const store = filled();
    const first = store.query(M, { filter: {}, limit: 2 });
    expect(first.entries.map((e) => e.id)).toEqual([5, 4]);
    expect(first.hasMore).toBe(true);
    const second = store.query(M, { filter: {}, limit: 2, beforeId: first.entries.at(-1)!.id });
    expect(second.entries.map((e) => e.id)).toEqual([3, 2]);
    expect(second.hasMore).toBe(true);
    const last = store.query(M, { filter: {}, limit: 2, beforeId: 2 });
    expect(last).toEqual({ entries: [expect.objectContaining({ id: 1 })], hasMore: false });
  });

  it('begrenzt die Seitengröße auf HOSTILE_QUERY_MAX_LIMIT', () => {
    const store = HostilityStore.open(':memory:');
    const events = Array.from({ length: HOSTILE_QUERY_MAX_LIMIT + 5 }, (_, i) => spy(i % 2 === 0 ? A : C, B, 'recon'));
    store.record(M, appendEvents(game(), events), T0);
    const page = store.query(M, { filter: {}, limit: 10_000 });
    expect(page.entries).toHaveLength(HOSTILE_QUERY_MAX_LIMIT);
    expect(page.hasMore).toBe(true);
    expect(store.query(M, { filter: {} }).entries).toHaveLength(HOSTILE_QUERY_MAX_LIMIT);
  });
});

describe('HostilityStore – Abgleich und Aufräumen', () => {
  it('Absturz vor dem Speichern: Einträge aus verlorenen Ticks werden entfernt, die neuen Ereignisse danach erfasst', () => {
    const store = HostilityStore.open(':memory:');
    const saved = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record(M, saved, T0);
    // Nach dem Speichern weitergelaufen und erfasst, dann abgestürzt
    const lost = appendEvents(saved, [spy(C, B, 'sabotage'), ...attack(A, C)]);
    store.record(M, lost, T0 + 1);
    expect(store.count()).toBe(3);

    // Neustart mit dem gespeicherten Stand: die verlorenen Aktionen hat es nie gegeben
    expect(store.reconcile(M, saved, T0 + 2)).toEqual({ removed: 2, added: 0 });
    expect(store.lastEventId(M)).toBe(saved.nextEventId - 1);
    // Dieselben Ereignis-IDs werden neu vergeben, diesmal für etwas anderes
    const replay = appendEvents(saved, [spy(B, A, 'recon')]);
    expect(store.record(M, replay, T0 + 3)).toBe(1);
    expect(store.query(M, { filter: {} }).entries.map((e) => `${e.kind}:${e.actorId}>${e.targetId}`)).toEqual([`recon:${B}>${A}`, `theft:${A}>${B}`]);
  });

  it('trägt beim ersten Start alles aus den vorhandenen Ereignissen nach', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'theft'), ...attack(B, C)]);
    expect(store.reconcile(M, s, T0)).toEqual({ removed: 0, added: 2 });
  });

  it('löscht nach Alter; gelöschte Einträge kommen beim nächsten Erfassen nicht wieder', () => {
    const store = HostilityStore.open(':memory:');
    let s = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record(M, s, T0);
    s = appendEvents(s, [spy(C, B, 'recon')]);
    store.record(M, s, T0 + 10 * DAY_MS);
    expect(store.prune(T0 + 5 * DAY_MS)).toBe(1);
    expect(store.count()).toBe(1);
    expect(store.record(M, s, T0 + 11 * DAY_MS)).toBe(0);
    expect(store.reconcile(M, s, T0 + 11 * DAY_MS)).toEqual({ removed: 0, added: 0 });
    expect(store.prune(T0 + 5 * DAY_MS)).toBe(0);
  });

  it('lässt abgeschlossene Seasons beim Aufräumen aus', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record('alt', s, T0);
    store.record(M, s, T0);
    expect(store.prune(T0 + DAY_MS, ['alt'])).toBe(1);
    expect(store.count()).toBe(1);
    expect(store.query('alt', { filter: {} }).entries).toHaveLength(1);
  });
});

describe('HostilityStore – Berichtsarchiv der Spieler (Phase 66)', () => {
  const routine = (empireId: string, n: number): EventEntry[] => Array.from({ length: n }, () => ({ empireId, payload: { type: 'PROTECTION_ENDED' } }));

  it('archiviert Kampf- und Spionageberichte je Empfänger, in der Fassung der Spielersicht', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'recon'), ...attack(A, C), ...routine(A, 2)]);
    store.record(M, s, T0);
    const own = store.queryReports(M, A, {}).events;
    expect(own.map((e) => e.type)).toEqual(['COMBAT', 'SPY_REPORT']);
    // Angreifer sieht die Verteidigungskraft nicht (wie in getPlayerView)
    const combat = own[0]!;
    expect(combat.type === 'COMBAT' && combat.report.defensePower).toBeUndefined();
    // Der Verteidiger bekommt nur seinen eigenen Bericht, B nichts (Spionage von A blieb unbemerkt)
    const def = store.queryReports(M, C, {}).events;
    expect(def).toHaveLength(1);
    expect(def[0]!.type === 'COMBAT' && def[0]!.role).toBe('defender');
    expect(store.queryReports(M, B, {}).events).toEqual([]);
    expect(store.queryReports('match-2', A, {}).events).toEqual([]);
  });

  it('behält Berichte, auch wenn sie aus dem Spielstand verdrängt wurden', () => {
    const store = HostilityStore.open(':memory:');
    let s = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record(M, s, T0);
    s = appendEvents(s, routine(A, MAX_EVENTS_PER_EMPIRE + 5));
    store.record(M, s, T0 + 1);
    expect(s.events.some((e) => e.type === 'SPY_REPORT')).toBe(false);
    expect(store.queryReports(M, A, {}).events.map((e) => e.type)).toEqual(['SPY_REPORT']);
    expect(store.countReports()).toBe(1);
  });

  it('lädt seitenweise über beforeEventId, begrenzt auf REPORT_QUERY_MAX_LIMIT', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), Array.from({ length: REPORT_QUERY_MAX_LIMIT + 3 }, () => spy(A, B, 'recon')));
    store.record(M, s, T0);
    const first = store.queryReports(M, A, {});
    expect(first.events).toHaveLength(REPORT_QUERY_MAX_LIMIT);
    expect(first.hasMore).toBe(true);
    const ids = first.events.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    const next = store.queryReports(M, A, { beforeEventId: ids[ids.length - 1]!, limit: 10 });
    expect(next.events).toHaveLength(3);
    expect(next.hasMore).toBe(false);
    expect(store.queryReports(M, A, { limit: 1000 }).events).toHaveLength(REPORT_QUERY_MAX_LIMIT);
  });

  it('filtert nach Gegner und Art (Verlauf je Ziel)', () => {
    const store = HostilityStore.open(':memory:');
    const s = appendEvents(game(), [spy(A, B, 'recon'), spy(A, C, 'recon'), ...attack(A, B), spy(A, B, 'theft'), ...attack(C, A)]);
    store.record(M, s, T0);
    const aboutB = store.queryReports(M, A, { opponentId: B });
    expect(aboutB.events.map((e) => e.type)).toEqual(['SPY_REPORT', 'COMBAT', 'SPY_REPORT']);
    expect(store.queryReports(M, A, { opponentId: B, reportType: 'SPY_REPORT' }).events).toHaveLength(2);
    // Als Verteidiger: Gegner ist der Angreifer
    expect(store.queryReports(M, A, { opponentId: C, reportType: 'COMBAT' }).events.map((e) => e.type === 'COMBAT' && e.role)).toEqual(['defender']);
    // Fremde Berichte über B bleiben unsichtbar
    expect(store.queryReports(M, C, { opponentId: B }).events).toEqual([]);
  });

  it('Abgleich und Aufräumen gelten auch für das Archiv', () => {
    const store = HostilityStore.open(':memory:');
    const saved = appendEvents(game(), [spy(A, B, 'theft')]);
    store.record(M, saved, T0);
    store.record(M, appendEvents(saved, [spy(A, C, 'recon')]), T0 + 10 * DAY_MS);
    expect(store.countReports()).toBe(2);
    store.reconcile(M, saved, T0 + 10 * DAY_MS);
    expect(store.countReports()).toBe(1);
    store.prune(T0 + DAY_MS);
    expect(store.countReports()).toBe(0);
  });

  it('Umstieg von Schema 1: die noch im Spielstand vorhandenen Berichte werden nachgetragen', () => {
    dir = mkdtempSync(join(tmpdir(), 'qr-reports-'));
    const file = join(dir, 'hostility.db');
    const s = appendEvents(game(), [spy(A, B, 'recon'), ...attack(B, A)]);
    const first = HostilityStore.open(file);
    first.record(M, s, T0);
    first.close();
    // Zustand vor Phase 66 herstellen
    const raw = new DatabaseSync(file);
    raw.exec('DROP TABLE reports; DROP TABLE reports_progress; PRAGMA user_version = 1;');
    raw.close();
    const store = HostilityStore.open(file);
    expect(store.countReports()).toBe(0);
    expect(store.reconcile(M, s, T0 + 1)).toEqual({ removed: 0, added: 0 });
    expect(store.countReports()).toBe(3);
    expect(store.count()).toBe(2);
    store.close();
  });
});
