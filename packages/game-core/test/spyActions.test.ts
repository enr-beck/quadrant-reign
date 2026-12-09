import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { NEWBIE_PROTECTION_TICKS, OPERATIONS_RESERVE_ENEMY_SPY_LOSSES, RESEARCH, STATE_VERSION } from '../src/constants';
import { getSpyLosses, getSpyShipType } from '../src/espionage';
import { REASONS } from '../src/reasons';
import {
  getAvailableSpyActions,
  getSpyActionCapacity,
  getSpyActionsPerTick,
  refillSpyActions,
  spendSpyAction,
} from '../src/spyActions';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState, PlayerAction, RaceId } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

const withResearch = (race: RaceId, research: Partial<Empire['research']>, spyActions = 0): Empire => {
  const e = makeEmpire(race);
  return { ...e, research: { ...e.research, ...research }, spyActions };
};

describe('Spionage-Aktionspool (Phase 52)', () => {
  it('ohne Forschung: Rate und Obergrenze wie die bisherigen Aktionen je Tick', () => {
    expect(getSpyActionsPerTick(makeEmpire('terran'))).toBe(1);
    expect(getSpyActionCapacity(makeEmpire('terran'))).toBe(1);
    expect(getSpyActionsPerTick(makeEmpire('nyxari'))).toBe(2);
    expect(getSpyActionCapacity(makeEmpire('nyxari'))).toBe(2);
    // Neue Imperien starten mit vollem Vorrat; nicht genutzte Aktionen verfallen
    expect(makeEmpire('nyxari').spyActions).toBe(2);
    expect(refillSpyActions(makeEmpire('nyxari'))).toBe(2);
  });

  it('Schnelle Einsatzplanung: Bruchteile sammeln sich zu ganzen Aktionen', () => {
    const e = withResearch('terran', { rapidDeployment: 2 });
    expect(getSpyActionsPerTick(e)).toBe(1.2);
    expect(getSpyActionCapacity(e)).toBe(2);
    // Jeden Tick eine Mission, sobald möglich: in 10 Ticks 12 statt 10 Missionen
    let pool = 0;
    let missions = 0;
    for (let tick = 0; tick < 10; tick++) {
      pool = refillSpyActions({ ...e, spyActions: pool });
      while (getAvailableSpyActions({ spyActions: pool }) >= 1) {
        pool = spendSpyAction({ spyActions: pool });
        missions++;
      }
    }
    expect(missions).toBe(12);
    // Keine Gleitkomma-Reste
    expect(pool).toBe(0);
  });

  it('Einsatzreserve: gespeicherte Aktionen bis zur Obergrenze', () => {
    const e = withResearch('terran', { operationsReserve: 1 });
    expect(getSpyActionCapacity(e)).toBe(1 + RESEARCH.operationsReserve.effectPerLevel);
    let pool = 0;
    for (let tick = 0; tick < 20; tick++) pool = refillSpyActions({ ...e, spyActions: pool });
    expect(pool).toBe(6);
  });

  it('Einsatzreserve erhöht die Verluste fehlgeschlagener feindlicher Spione', () => {
    const target = withResearch('terran', { operationsReserve: 10 });
    const factor = 1 + 10 * OPERATIONS_RESERVE_ENEMY_SPY_LOSSES;
    // Terraner verlieren bei Misserfolg 30 %: 100 Spione → 30, mit Reserve 10 → 36
    expect(getSpyLosses(makeEmpire('terran'), 100, false)).toBe(30);
    expect(getSpyLosses(makeEmpire('terran'), 100, false, target)).toBe(Math.ceil(30 * factor));
    // Erfolgreiche Missionen sind nicht betroffen
    expect(getSpyLosses(makeEmpire('terran'), 100, true, target)).toBe(getSpyLosses(makeEmpire('terran'), 100, true));
  });

  describe('im Spiel', () => {
    function game(spyActions: number, research: Partial<Empire['research']> = {}): GameState {
      let s = createInitialState({
        seed: 1,
        players: [
          { name: 'A', race: 'terran', isAI: false },
          { name: 'B', race: 'terran', isAI: true },
        ],
      });
      s = { ...s, tick: NEWBIE_PROTECTION_TICKS };
      return updateEmpire(s, A, (e) => ({
        ...e,
        spyActions,
        research: { ...e.research, ...research },
        ships: { [getSpyShipType('terran')]: 100 },
      }));
    }
    const spy: PlayerAction = { type: 'SPY', empireId: A, targetId: B, mission: 'recon', spies: { terranNightjar: 1 } };

    it('mehrere gespeicherte Aktionen erlauben mehrere Missionen im selben Tick', () => {
      let s = game(3, { operationsReserve: 1 });
      for (let i = 0; i < 3; i++) {
        expect(validateAction(s, spy).ok).toBe(true);
        s = applyAction(s, spy);
      }
      expect(validateAction(s, spy)).toEqual({ ok: false, reason: REASONS.NO_SPY_ACTIONS_LEFT });
      expect(s.empires[A]!.spyActions).toBe(0);
    });

    it('der Tick füllt den Vorrat auf, mit Forschung, die in diesem Tick fertig wird', () => {
      let s = game(0, { rapidDeployment: 4 });
      s = updateEmpire(s, A, (e) => ({ ...e, activeResearch: { research: 'rapidDeployment', ticksLeft: 1 } }));
      s = advanceTick(s);
      expect(s.empires[A]!.research.rapidDeployment).toBe(5);
      expect(s.empires[A]!.spyActions).toBe(1.5);
    });
  });

  it('Spielstand-Migration 15 → 16: Vorrat = Obergrenze − verbrauchte Aktionen, neue Forschungen mit Stufe 0', () => {
    const s = createInitialState({
      seed: 1,
      players: [
        { name: 'A', race: 'nyxari', isAI: false },
        { name: 'B', race: 'terran', isAI: true },
      ],
    });
    const old = JSON.parse(JSON.stringify(s)) as {
      version: number;
      empires: Record<string, { spyActions?: number; spyActionsUsed?: number; research: Record<string, number> }>;
    };
    old.version = 15;
    for (const e of Object.values(old.empires)) {
      delete e.spyActions;
      delete e.research.rapidDeployment;
      delete e.research.operationsReserve;
      e.spyActionsUsed = 1;
    }
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.spyActions).toBe(1);
    expect(migrated.empires[B]!.spyActions).toBe(0);
    expect(migrated.empires[A]).not.toHaveProperty('spyActionsUsed');
    expect(migrated.empires[A]!.research).toEqual(s.empires[A]!.research);
  });
});
