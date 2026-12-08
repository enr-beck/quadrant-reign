import { describe, expect, it } from 'vitest';
import { EMPIRE_HISTORY_TICKS, MAX_EVENTS_PER_EMPIRE } from '../src/constants';
import { appendEvents, type EventEntry } from '../src/events';
import { createInitialState, updateEmpire } from '../src/state';
import { countAlertsSince, hasAwayNews, isIncomingHostile, seenMarker, summarizeSince } from '../src/summary';
import { advanceTick } from '../src/tick';
import type { CombatReport, GameState } from '../src/types';
import { getPlayerView } from '../src/view';

const P = 'empire-01';
const E = 'empire-02';

function game(): GameState {
  return createInitialState({
    seed: 5,
    players: [
      { name: 'Ich', race: 'terran', isAI: false },
      { name: 'Feind', race: 'drakonid', isAI: true },
    ],
  });

  it('nennt fertige Einrichtungen und Schiffe je Art und je Forschung die Stufe vorher und nachher', () => {
    let s = game();
    const marker = seenMarker(getPlayerView(s, P));
    s = tickWith(s, [
      { type: 'BUILDING_COMPLETED', building: 'spaceport', count: 300 },
      { type: 'BUILDING_COMPLETED', building: 'titaniumMine', count: 9 },
      { type: 'RESEARCH_COMPLETED', research: 'weaponTech', level: 3 },
      { type: 'SHIPS_COMPLETED', shipType: 'terranEscortFrigate', count: 5 },
      { type: 'SHIPS_COMPLETED', shipType: 'terranPatrolFighter', count: 2 },
    ]);
    s = tickWith(s, [
      { type: 'RESEARCH_COMPLETED', research: 'defenseBelt', level: 1 },
      { type: 'RESEARCH_COMPLETED', research: 'weaponTech', level: 4 },
      { type: 'SHIPS_COMPLETED', shipType: 'terranEscortFrigate', count: 3 },
    ]);
    s = tickWith(s, [{ type: 'BUILDING_COMPLETED', building: 'titaniumMine', count: 100 }]);
    const sum = summarizeSince(getPlayerView(s, P), marker);
    expect(sum.completed.buildings).toBe(409);
    expect(sum.completed.buildingsByType).toEqual({ spaceport: 300, titaniumMine: 109 });
    expect(sum.completed.ships).toBe(10);
    expect(sum.completed.shipsByType).toEqual({ terranEscortFrigate: 8, terranPatrolFighter: 2 });
    expect(sum.completed.researchLevels).toBe(3);
    expect(sum.completed.research).toEqual([
      { research: 'weaponTech', from: 2, to: 4 },
      { research: 'defenseBelt', from: 0, to: 1 },
    ]);
  });
}

const report = (over: Partial<CombatReport>): CombatReport => ({
  attackerId: E,
  defenderId: P,
  attackPower: 100,
  defensePower: 50,
  attackerWon: true,
  attackerLosses: {},
  defenderLosses: {},
  quadrantsConquered: 0,
  ...over,
});

/** Ein Tick weiter, dann diese Ereignisse für das eigene Imperium. */
function tickWith(s: GameState, payloads: EventEntry['payload'][]): GameState {
  return appendEvents(advanceTick(s), payloads.map((payload) => ({ empireId: P, payload })));
}

describe('summarizeSince', () => {
  it('fasst Kämpfe, Spionage und fertige Aufträge seit der Lesemarke zusammen', () => {
    let s = game();
    // vor der Marke: zählt nicht
    s = tickWith(s, [{ type: 'BUILDING_COMPLETED', building: 'spaceport', count: 9 }]);
    const marker = seenMarker(getPlayerView(s, P));
    s = tickWith(s, [
      { type: 'COMBAT', role: 'defender', report: report({ defenderLosses: { terranEscortFrigate: 3 }, quadrantsConquered: 4 }), revengeUntil: 40 },
      { type: 'COMBAT', role: 'defender', report: report({ attackerWon: false, defenderLosses: { terranPatrolFighter: 2 } }) },
      { type: 'BUILDING_COMPLETED', building: 'titaniumMine', count: 2 },
    ]);
    s = tickWith(s, [
      { type: 'COMBAT', role: 'attacker', report: report({ attackerId: P, defenderId: E, attackerLosses: { terranEscortFrigate: 1 }, quadrantsConquered: 5 }) },
      { type: 'SPY_INCIDENT', mission: 'theft', success: true, attackerId: null, stolen: { credits: 1000, titanium: 20 } },
      { type: 'SPY_INCIDENT', mission: 'sabotage', success: true, attackerId: null, destroyed: { terranEscortFrigate: 2 } },
      { type: 'SPY_REPORT', report: { attackerId: P, targetId: E, mission: 'recon', success: true, spiesSent: 3, spiesLost: 0 } },
      { type: 'SHIPS_COMPLETED', shipType: 'terranEscortFrigate', count: 5 },
      { type: 'RESEARCH_COMPLETED', research: 'weaponTech', level: 1 },
      { type: 'MISSION_COMPLETED', mission: 'buildSpaceports', reward: { credits: 1, titanium: 0 } },
      { type: 'QUEUE_DROPPED', order: { kind: 'annex', count: 1 }, reason: 'X' },
    ]);
    const view = getPlayerView(s, P);
    const sum = summarizeSince(view, marker);

    expect(sum.fromTick).toBe(marker.tick);
    expect(sum.toTick).toBe(view.tick);
    expect(sum.complete).toBe(true);
    expect(sum.defense).toEqual({ battles: 2, repelled: 1, shipsLost: 5, quadrantsLost: 4 });
    expect(sum.offense).toEqual({ battles: 1, won: 1, shipsLost: 1, quadrantsConquered: 5 });
    expect(sum.spyIncidents).toEqual({ count: 2, stolen: { credits: 1000, titanium: 20 }, shipsDestroyed: 2 });
    expect(sum.spyReports).toEqual({ count: 1, successful: 1 });
    expect(sum.completed).toEqual({
      quadrants: 0,
      buildings: 2,
      ships: 5,
      researchLevels: 1,
      missions: 1,
      buildingsByType: { titaniumMine: 2 },
      shipsByType: { terranEscortFrigate: 5 },
      research: [{ research: 'weaponTech', from: 0, to: 1 }],
    });
    expect(sum.queueDropped).toBe(1);
    // Berichte: Kämpfe und Spionage, neueste zuerst
    expect(sum.reports.map((e) => e.type)).toEqual(['SPY_REPORT', 'SPY_INCIDENT', 'SPY_INCIDENT', 'COMBAT', 'COMBAT', 'COMBAT']);
    expect(hasAwayNews(sum)).toBe(true);
    expect(countAlertsSince(view, marker)).toBe(4);
    // Feindlich: Verteidigung und bemerkte Spionage, nicht eigene Angriffe oder Spionageberichte
    expect(view.events.filter(isIncomingHostile).map((e) => e.type).sort()).toEqual(['COMBAT', 'COMBAT', 'SPY_INCIDENT', 'SPY_INCIDENT']);
  });

  it('Platz und Punkte bei der Lesemarke und jetzt; unvollständig, wenn der Verlauf nicht reicht', () => {
    let s = game();
    const marker = seenMarker(getPlayerView(s, P));
    s = advanceTick(s);
    s = updateEmpire(s, P, (e) => ({ ...e, history: [...e.history.slice(0, -1), { ...e.history[e.history.length - 1]!, rank: 2, points: 999 }] }));
    const sum = summarizeSince(getPlayerView(s, P), marker);
    expect(sum.rank).toEqual({ before: getPlayerView(game(), P).self.history[0]!.rank, after: 2 });
    expect(sum.points?.after).toBe(999);
    expect(sum.complete).toBe(true);

    const old = summarizeSince(getPlayerView(s, P), { tick: s.tick - EMPIRE_HISTORY_TICKS - 5, eventId: -1 });
    expect(old.rank?.before).toBe(s.empires[P]!.history[0]!.rank);
    expect(old.complete).toBe(false);
  });

  it('unvollständig, wenn die gekappte Ereignisliste nach der Lesemarke beginnt', () => {
    let s = game();
    const marker = seenMarker(getPlayerView(s, P));
    for (let i = 0; i < 3; i++) {
      s = tickWith(s, Array.from({ length: MAX_EVENTS_PER_EMPIRE / 2 }, () => ({ type: 'BUILDING_COMPLETED' as const, building: 'dock' as const, count: 1 })));
    }
    const sum = summarizeSince(getPlayerView(s, P), marker);
    expect(sum.completed.buildings).toBe(MAX_EVENTS_PER_EMPIRE);
    expect(sum.complete).toBe(false);
  });

  it('meldet Stillstand, aktive Racherechte und nichts Neues', () => {
    let s = game();
    s = updateEmpire(s, P, (e) => ({ ...e, revengeUntilByTarget: { [E]: s.tick + 10, 'empire-09': s.tick } }));
    const view = getPlayerView(s, P);
    const sum = summarizeSince(view, seenMarker(view));
    expect(sum.idle).toEqual({ building: true, research: true });
    expect(sum.revenge).toEqual([{ attackerId: E, until: s.tick + 10 }]);
    expect(hasAwayNews(sum)).toBe(false);

    const busy = updateEmpire(s, P, (e) => ({ ...e, queues: { ...e.queues, research: [{ id: 1, kind: 'research', research: 'weaponTech' }] } }));
    expect(summarizeSince(getPlayerView(busy, P), seenMarker(view)).idle).toEqual({ building: true, research: false });
  });

  it('Lesemarke ohne Ereignisse', () => {
    const view = getPlayerView(game(), P);
    expect(seenMarker({ ...view, events: [] })).toEqual({ tick: view.tick, eventId: -1 });
  });
});

describe('angekommene Quadrantenkäufe', () => {
  it('zählen als fertige Aufträge und als Neuigkeit', () => {
    const s0 = game();
    const marker = seenMarker(getPlayerView(s0, P));
    const s = tickWith(s0, [{ type: 'QUADRANTS_ARRIVED', count: 7 }]);
    const sum = summarizeSince(getPlayerView(s, P), marker);
    expect(sum.completed.quadrants).toBe(7);
    expect(hasAwayNews({ ...sum, rank: null, points: null })).toBe(true);
  });
});
