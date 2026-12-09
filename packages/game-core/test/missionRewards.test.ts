import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { getDefensePower } from '../src/combat';
import { MISSION_REWARD_COST_FACTOR, MISSIONS, RACE_IDS, STATE_VERSION, TUTORIAL_MISSION_COUNT } from '../src/constants';
import { getMissionProgress } from '../src/missions';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { MissionId } from '../src/types';
import { missionCosts, resourceValue } from './missionCosts';
import { makeEmpire } from './helpers';

const P = 'empire-01';
const indexOf = (id: MissionId) => MISSIONS.findIndex((m) => m.id === id);

describe('Belohnungen decken die Kosten (Phase 55)', () => {
  it.each(RACE_IDS)('%s: jeder Auftrag mit Kosten gibt mindestens MISSION_REWARD_COST_FACTOR × Kosten zurück', (race) => {
    const costs = missionCosts(race);
    MISSIONS.forEach((m, i) => {
      expect(resourceValue(m.reward), `${m.id}: Kosten ${costs[i]}`).toBeGreaterThanOrEqual(costs[i]! * MISSION_REWARD_COST_FACTOR);
    });
  });

  it('das Kostenmodell rechnet für teure Aufträge wirklich Kosten (kein stilles 0)', () => {
    const costs = missionCosts('terran');
    for (const id of ['firstResearch', 'defendEmpire', 'researchTier2', 'researchSettlementLogistics', 'reach200Quadrants', 'researchTier3'] as const) {
      expect(costs[indexOf(id)], id).toBeGreaterThan(0);
    }
  });
});

describe('Neue Aufträge (Phase 55)', () => {
  const game = () => createInitialState({ seed: 4, players: [{ name: 'Spieler', race: 'terran', isAI: false }] });

  it('Reihenfolge: Warteschlange nach den Minen, Markt vor den Kampfschiffen, Verteidigung vor dem Angriff, Siedlungslogistik vor 200 Quadranten', () => {
    expect(indexOf('queueOrder')).toBe(indexOf('buildMines') + 1);
    expect(indexOf('firstTrade')).toBe(indexOf('buildFleet') - 1);
    expect(indexOf('defendEmpire')).toBe(indexOf('firstAttack') - 1);
    expect(indexOf('researchSettlementLogistics')).toBe(indexOf('reach200Quadrants') - 1);
    expect(TUTORIAL_MISSION_COUNT).toBe(indexOf('firstAttack') + 1);
  });

  it('Einreihen zählt für den Warteschlangen-Auftrag', () => {
    let s = game();
    s = applyAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'building', building: 'dock', count: 1 } });
    expect(s.empires[P]!.stats.queued).toBe(1);
    expect(getMissionProgress(s.empires[P]!, MISSIONS[indexOf('queueOrder')]!.goal).done).toBe(true);
  });

  it('Angebot und System-Händler zählen für den Markt-Auftrag', () => {
    let s = game();
    s = applyAction(s, { type: 'SYSTEM_TRADE', empireId: P, side: 'buy', count: 100 });
    expect(s.empires[P]!.stats.trades).toBe(1);
    s = applyAction(s, { type: 'PLACE_ORDER', empireId: P, side: 'sell', count: 100, priceCents: 400, keepRest: true });
    expect(s.empires[P]!.stats.trades).toBe(2);
    expect(getMissionProgress(s.empires[P]!, MISSIONS[indexOf('firstTrade')]!.goal).done).toBe(true);
  });

  it('Verteidigungskraft: abgerundet, erfüllt ab dem Zielwert', () => {
    const goal = { type: 'defensePower', power: 500 } as const;
    const weak = makeEmpire('terran');
    expect(getMissionProgress(weak, goal)).toEqual({ current: Math.floor(getDefensePower(weak)), target: 500, done: false });
    const strong = makeEmpire('terran', { ships: { terranEscortFrigate: 200 } });
    expect(getMissionProgress(strong, goal).done).toBe(true);
  });

  it('Bestimmte Forschung auf Stufe', () => {
    const goal = { type: 'research', research: 'settlementLogistics', level: 1 } as const;
    expect(getMissionProgress(makeEmpire('terran'), goal).done).toBe(false);
    const e = makeEmpire('terran');
    expect(getMissionProgress({ ...e, research: { ...e.research, settlementLogistics: 1 } }, goal).done).toBe(true);
  });

  it('wird am Tickende mit Belohnung gutgeschrieben', () => {
    let s = updateEmpire(game(), P, (e) => ({ ...e, missionsDone: ['buildSpaceports', 'buildMines'], missionsActive: ['queueOrder'] }));
    s = applyAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'building', building: 'dock', count: 1 } });
    const credits = s.empires[P]!.resources.credits;
    s = advanceTick(s);
    expect(s.empires[P]!.missionsDone).toContain('queueOrder');
    expect(s.empires[P]!.resources.credits).toBeGreaterThanOrEqual(credits + MISSIONS[indexOf('queueOrder')]!.reward.credits);
  });
});

describe('Aufträge aus Phase 56', () => {
  it('Voraussetzungen: Spionageabwehr nach 100 Quadranten, Stufe 10 erst ab Stufe 5, 500 nach 200 Quadranten', () => {
    const req = (id: MissionId) => MISSIONS[indexOf(id)]!.requires;
    expect(req('buildNaniteFactories')).toEqual({ missions: ['firstAttack'] });
    expect(req('repelAttack')).toEqual({ missions: ['firstAttack'] });
    expect(req('spyDefense')).toEqual({ missions: ['reach100Quadrants'] });
    expect(req('researchLevel10')).toEqual({ missions: ['researchTier2'], conditions: [{ type: 'researchMaxLevel', level: 5 }] });
    expect(req('reach500Quadrants')).toEqual({ missions: ['reach200Quadrants'] });
  });

  it('Spionageabwehr abgerundet, irgendeine Forschung auf Stufe 10', () => {
    const e = makeEmpire('terran');
    expect(getMissionProgress(e, { type: 'spyDefensePower', power: 250 }).done).toBe(false);
    expect(getMissionProgress(makeEmpire('terran', { ships: { terranSignalWarden: 500 } }), { type: 'spyDefensePower', power: 250 }).done).toBe(true);
    const goal = { type: 'researchMaxLevel', level: 10 } as const;
    expect(getMissionProgress({ ...e, research: { ...e.research, weaponTech: 9, deepDrilling: 4 } }, goal)).toEqual({ current: 9, target: 10, done: false });
    expect(getMissionProgress({ ...e, research: { ...e.research, hyperdrive: 10 } }, goal).done).toBe(true);
  });
});

describe('Spielstand-Migration 18 → 19', () => {
  const old = (missionIndex: number) => {
    const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    const raw = JSON.parse(JSON.stringify(s)) as {
      version: number;
      empires: Record<string, { missionIndex: number; missionsDone?: unknown; missionsActive?: unknown; stats: Record<string, number> }>;
    };
    raw.version = 18;
    for (const e of Object.values(raw.empires)) {
      e.missionIndex = missionIndex;
      delete e.missionsDone;
      delete e.missionsActive;
      delete e.stats.queued;
      delete e.stats.trades;
    }
    return raw;
  };

  it.each([
    [0, 'buildSpaceports'],
    [2, 'annexQuadrants'], // alter Index 2 = 10 Quadranten, jetzt hinter dem Warteschlangen-Auftrag
    [3, 'buildFleet'],
    [7, 'firstAttack'],
    [11, 'reach200Quadrants'],
    [12, 'researchTier3'],
  ] as const)('alter Index %i bleibt beim Auftrag %s', (index, id) => {
    const migrated = migrateState(old(index))!;
    expect(migrated.version).toBe(STATE_VERSION);
    const e = migrated.empires[P]!;
    expect(e.missionsActive).toContain(id);
    expect(e.missionsDone).not.toContain(id);
    // alles davor (in der alten Kette) gilt als erledigt
    if (index > 0) expect(e.missionsDone.length).toBeGreaterThan(0);
    expect(e).not.toHaveProperty('missionIndex');
    expect(e.stats).toMatchObject({ queued: 0, trades: 0 });
  });

  it('im Tutorial bleibt genau ein Auftrag aktiv', () => {
    expect(migrateState(old(3))!.empires[P]!.missionsActive).toEqual(['buildFleet']);
  });

  it('alle alten Aufträge erledigt → die neuen Aufträge von Phase 56 sind aktiv, soweit ihre Voraussetzungen erfüllt sind', () => {
    const e = migrateState(old(13))!.empires[P]!;
    expect(e.missionsDone).toContain('researchTier3');
    // Stufe 10 braucht eine Forschung auf Stufe 5 – der Test-Spielstand hat keine
    expect(e.missionsActive).toEqual(['buildNaniteFactories', 'repelAttack', 'spyDefense', 'reach500Quadrants']);
  });
});
