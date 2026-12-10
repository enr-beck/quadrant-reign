import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { getAdminView, getIncomingFleets } from '../src/admin';
import { FLEET_TRAVEL_TICKS, NEWBIE_PROTECTION_TICKS, RACES } from '../src/constants';
import { getSpyShipType } from '../src/espionage';
import { appendEvents } from '../src/events';
import { getHostileActions, getReportOpponent, HOSTILE_KINDS, isArchivedReport, isHostileKind, matchesHostileFilter } from '../src/hostility';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { CombatReport, GameState, HostileAction, SpyReport } from '../src/types';
import { deepFreeze } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const TRAVEL = FLEET_TRAVEL_TICKS + RACES.drakonid.modifiers.travelTicks;

/** Drei Imperien nach dem Anfängerschutz; A hat Kampfschiffe und Spione. */
function game(): GameState {
  let s = createInitialState({
    seed: 7,
    players: [
      { name: 'Angreifer', race: 'drakonid', isAI: false },
      { name: 'Opfer', race: 'terran', isAI: false },
      { name: 'Dritter', race: 'terran', isAI: true },
    ],
  });
  s = { ...s, tick: NEWBIE_PROTECTION_TICKS };
  return updateEmpire(s, A, (e) => ({
    ...e,
    ships: { drakonidWyrmDreadnought: 20, [getSpyShipType('drakonid')]: 500 },
  }));
}

const spyReport = (over: Partial<SpyReport> = {}): SpyReport => ({
  attackerId: A,
  targetId: B,
  mission: 'theft',
  success: true,
  spiesSent: 10,
  spiesLost: 1,
  stolen: { credits: 500, titanium: 20 },
  ...over,
});

const combatReport: CombatReport = {
  attackerId: A,
  defenderId: B,
  attackPower: 100,
  defensePower: 50,
  attackerWon: true,
  attackerLosses: { drakonidClawFighter: 2 },
  defenderLosses: { terranPatrolFighter: 5 },
  quadrantsConquered: 4,
};

describe('getHostileActions', () => {
  it('liest Spionage aus dem Bericht des Täters – mit Täter auch bei Erfolg', () => {
    const s = appendEvents(game(), [
      { empireId: A, payload: { type: 'SPY_REPORT', report: spyReport() } },
      { empireId: B, payload: { type: 'SPY_INCIDENT', mission: 'theft', success: true, attackerId: null, stolen: { credits: 500, titanium: 20 } } },
    ]);
    const [action, ...rest] = getHostileActions(s);
    expect(rest).toEqual([]);
    expect(action).toEqual({
      eventId: s.events[0]!.id,
      tick: s.tick,
      kind: 'theft',
      actorId: A,
      actorName: 'Angreifer',
      targetId: B,
      targetName: 'Opfer',
      success: true,
      spiesSent: 10,
      spiesLost: 1,
      stolen: { credits: 500, titanium: 20 },
    });
  });

  it('zählt einen Kampf nur einmal (Bericht des Angreifers), mit Verlusten und Quadranten', () => {
    const s = appendEvents(game(), [
      { empireId: A, payload: { type: 'COMBAT', role: 'attacker', report: combatReport } },
      { empireId: B, payload: { type: 'COMBAT', role: 'defender', report: combatReport, revengeUntil: 99 } },
    ]);
    expect(getHostileActions(s)).toEqual([
      expect.objectContaining({
        kind: 'attack',
        actorId: A,
        targetId: B,
        success: true,
        attackerLosses: { drakonidClawFighter: 2 },
        defenderLosses: { terranPatrolFighter: 5 },
        quadrantsConquered: 4,
      }),
    ]);
  });

  it('übernimmt keinen Aufklärungsbericht (nur Erfolg und Spione)', () => {
    const intel = { resources: { credits: 1, titanium: 2 }, quadrants: 3, buildings: game().empires[B]!.buildings, ships: {}, research: game().empires[B]!.research };
    const s = appendEvents(game(), [{ empireId: A, payload: { type: 'SPY_REPORT', report: spyReport({ mission: 'recon', stolen: undefined, intel }) } }]);
    const action = getHostileActions(s)[0]!;
    expect(action).not.toHaveProperty('intel');
    expect(action).not.toHaveProperty('stolen');
    expect(action).toMatchObject({ kind: 'recon', success: true });
  });

  it('liefert nur Ereignisse nach afterEventId, aufsteigend; andere Ereignisse werden übersprungen', () => {
    let s = appendEvents(game(), [
      { empireId: A, payload: { type: 'SPY_REPORT', report: spyReport({ mission: 'recon', stolen: undefined }) } },
      { empireId: A, payload: { type: 'PROTECTION_ENDED' } },
    ]);
    const first = getHostileActions(s);
    expect(first).toHaveLength(1);
    s = appendEvents(s, [{ empireId: A, payload: { type: 'SPY_REPORT', report: spyReport({ mission: 'sabotage', stolen: undefined, destroyed: { terranLineCruiser: 1 } }) } }]);
    const next = getHostileActions(s, first[0]!.eventId);
    expect(next.map((a) => a.kind)).toEqual(['sabotage']);
    expect(next[0]).toMatchObject({ destroyed: { terranLineCruiser: 1 } });
    expect(getHostileActions(s, s.nextEventId)).toEqual([]);
  });

  it('nimmt für unbekannte Imperien die ID als Namen', () => {
    const s = appendEvents(game(), [{ empireId: A, payload: { type: 'SPY_REPORT', report: spyReport({ targetId: 'empire-99' }) } }]);
    expect(getHostileActions(s)[0]).toMatchObject({ targetId: 'empire-99', targetName: 'empire-99' });
  });

  it('erfasst echte Spionage und echte Kämpfe aus applyAction/advanceTick, ohne den State zu ändern', () => {
    let s = applyAction(game(), { type: 'SPY', empireId: A, targetId: B, mission: 'theft', spies: { drakonidMistStalker: 100 } });
    s = applyAction(s, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidWyrmDreadnought: 20 } });
    for (let i = 0; i < TRAVEL; i++) s = advanceTick(s);
    deepFreeze(s);
    const actions = getHostileActions(s);
    expect(actions.map((a) => [a.kind, a.actorId, a.targetId])).toEqual([
      ['theft', A, B],
      ['attack', A, B],
    ]);
    expect(actions[1]!.tick).toBeGreaterThan(actions[0]!.tick);
  });
});

describe('matchesHostileFilter', () => {
  const action = { kind: 'theft', actorId: A, targetId: B } as HostileAction;

  it('filtert nach Ziel, Täter, Beteiligtem und Art; leerer Filter passt immer', () => {
    expect(matchesHostileFilter(action, {})).toBe(true);
    expect(matchesHostileFilter(action, { targetId: B })).toBe(true);
    expect(matchesHostileFilter(action, { targetId: A })).toBe(false);
    expect(matchesHostileFilter(action, { actorId: A })).toBe(true);
    expect(matchesHostileFilter(action, { actorId: C })).toBe(false);
    expect(matchesHostileFilter(action, { involvedId: A })).toBe(true);
    expect(matchesHostileFilter(action, { involvedId: B })).toBe(true);
    expect(matchesHostileFilter(action, { involvedId: C })).toBe(false);
    expect(matchesHostileFilter(action, { kind: 'theft', targetId: B })).toBe(true);
    expect(matchesHostileFilter(action, { kind: 'attack', targetId: B })).toBe(false);
  });

  it('kennt genau die vier Arten', () => {
    expect(HOSTILE_KINDS).toEqual(['attack', 'recon', 'theft', 'sabotage']);
    expect(isHostileKind('sabotage')).toBe(true);
    expect(isHostileKind('toString')).toBe(false);
    expect(isHostileKind(1)).toBe(false);
  });
});

describe('Admin-Ansicht: anfliegende Flotten', () => {
  it('zeigt Flotten auf dem Hinflug mit Besitzer, Ziel, Schiffen und Restflugzeit, nicht auf dem Rückflug', () => {
    let s = applyAction(game(), { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidWyrmDreadnought: 5 } });
    s = advanceTick(s);
    expect(getAdminView(s).incomingFleets).toEqual([
      { fleetId: s.empires[A]!.fleets[0]!.id, ownerId: A, targetId: B, ships: { drakonidWyrmDreadnought: 5 }, ticksLeft: TRAVEL - 1 },
    ]);
    for (let i = 1; i < TRAVEL; i++) s = advanceTick(s);
    expect(s.empires[A]!.fleets.map((f) => f.phase)).toEqual(['returning']);
    expect(getIncomingFleets(s)).toEqual([]);
  });

  it('sortiert nach Ankunft, bei Gleichstand nach Flotten-ID', () => {
    const s = updateEmpire(updateEmpire(game(), A, (e) => ({
      ...e,
      fleets: [
        { id: 5, targetId: B, ships: { drakonidClawFighter: 1 }, phase: 'outbound', ticksLeft: 9 },
        { id: 3, targetId: C, ships: { drakonidClawFighter: 1 }, phase: 'outbound', ticksLeft: 4 },
      ],
    })), C, (e) => ({ ...e, fleets: [{ id: 2, targetId: B, ships: { terranLineCruiser: 1 }, phase: 'outbound', ticksLeft: 9 }] }));
    expect(getIncomingFleets(s).map((f) => [f.fleetId, f.ownerId])).toEqual([[3, A], [2, C], [5, A]]);
  });
});

describe('Berichtsarchiv: Auswahl (Phase 66)', () => {
  it('archiviert Kampf- und Spionageberichte, keine Routine-Meldungen', () => {
    const base = { id: 1, tick: 1, empireId: 'empire-01' };
    expect(isArchivedReport({ ...base, type: 'SPY_INCIDENT', mission: 'recon', success: false, attackerId: 'empire-02' })).toBe(true);
    expect(isArchivedReport({ ...base, type: 'SHIPS_COMPLETED', shipType: 'fighter', count: 1 } as never)).toBe(false);
    expect(isArchivedReport({ ...base, type: 'PROTECTION_ENDED' })).toBe(false);
    expect(isArchivedReport({ ...base, type: 'FLEET_RETURNED', fleetId: 1, ships: {} })).toBe(false);
  });
});

describe('Berichtsarchiv: Gegner eines Berichts (Phase 67)', () => {
  const base = { id: 1, tick: 1, empireId: 'empire-01' };
  const report = { attackerId: 'empire-01', defenderId: 'empire-02', attackPower: 1, attackerWon: true, attackerLosses: {}, defenderLosses: {}, quadrantsConquered: 0 } as CombatReport;
  it('Ziel, andere Kampfseite oder bekannter Absender', () => {
    expect(getReportOpponent({ ...base, type: 'SPY_REPORT', report: { attackerId: 'empire-01', targetId: 'empire-03', mission: 'recon', success: true, spiesSent: 1, spiesLost: 0 } })).toBe('empire-03');
    expect(getReportOpponent({ ...base, type: 'COMBAT', role: 'attacker', report })).toBe('empire-02');
    expect(getReportOpponent({ ...base, empireId: 'empire-02', type: 'COMBAT', role: 'defender', report })).toBe('empire-01');
    expect(getReportOpponent({ ...base, type: 'SPY_INCIDENT', mission: 'theft', success: true, attackerId: null })).toBeNull();
    expect(getReportOpponent({ ...base, type: 'SPY_INCIDENT', mission: 'theft', success: false, attackerId: 'empire-04' })).toBe('empire-04');
    expect(getReportOpponent({ ...base, type: 'PROTECTION_ENDED' })).toBeNull();
  });
});
