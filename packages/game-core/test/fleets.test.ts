import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { FLEET_TRAVEL_TICKS, RACES } from '../src/constants';
import { getUsedCapacity } from '../src/modifiers';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction, ShipCounts } from '../src/types';
import { reasonOf, runTicks, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
/** Flugzeit der Drakoniden (Rassenbonus). */
const TRAVEL = FLEET_TRAVEL_TICKS + RACES.drakonid.modifiers.travelTicks;

/** Zwei Imperien nach Ablauf des Anfängerschutzes; A hat eine starke Flotte. */
function game(): GameState {
  return testGame({
    seed: 3,
    players: ['drakonid', 'terran:ai'],
    protectionOver: true,
    empires: { [A]: { ships: { drakonidWyrmDreadnought: 20, drakonidClawFighter: 10, drakonidMistStalker: 4 } } },
  });
}

const attack = (ships: ShipCounts): PlayerAction => ({
  type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships,
});

describe('LAUNCH_ATTACK – Validierung', () => {
  it('lehnt leere Flotten, fremde Rassen, Spionageschiffe und zu viele Schiffe ab', () => {
    const s = game();
    expect(reasonOf(s, attack({}))).toBe(REASONS.EMPTY_FLEET);
    expect(reasonOf(s, attack({ terranEscortFrigate: 1 }))).toBe(REASONS.WRONG_RACE);
    expect(reasonOf(s, attack({ drakonidMistStalker: 1 }))).toBe(REASONS.NOT_A_COMBAT_SHIP);
    expect(reasonOf(s, attack({ drakonidClawFighter: 11 }))).toBe(REASONS.NOT_ENOUGH_SHIPS);
    expect(reasonOf(s, attack({ drakonidClawFighter: 0 }))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, attack({ drakonidClawFighter: 1.5 }))).toBe(REASONS.INVALID_COUNT);
  });

  it('prüft die Schutzregeln', () => {
    expect(reasonOf({ ...game(), tick: 0 }, attack({ drakonidClawFighter: 1 }))).toBe(REASONS.ATTACKER_PROTECTED);
    expect(reasonOf(game(), { type: 'LAUNCH_ATTACK', empireId: A, targetId: A, ships: { drakonidClawFighter: 1 } })).toBe(
      REASONS.SELF_TARGET,
    );
  });
});

describe('LAUNCH_ATTACK – Ablauf', () => {
  it('Schiffe verlassen den Heimatsektor, belegen aber weiter Kapazität', () => {
    const before = game();
    const s = applyAction(before, attack({ drakonidWyrmDreadnought: 20 }));
    const e = s.empires[A]!;
    expect(e.ships.drakonidWyrmDreadnought).toBeUndefined();
    expect(e.fleets).toEqual([
      { id: 1, targetId: B, ships: { drakonidWyrmDreadnought: 20 }, phase: 'outbound', ticksLeft: TRAVEL, travelTicks: TRAVEL, launch: { tick: before.tick } },
    ]);
    expect(getUsedCapacity(e)).toBe(getUsedCapacity(before.empires[A]!));
    expect(e.lastAttackTickByTarget[B]).toBe(before.tick);
    expect(s.nextFleetId).toBe(2);
    expect(s.events.at(-1)).toMatchObject({ type: 'FLEET_LAUNCHED', fleetId: 1, arrivalTick: before.tick + TRAVEL });
  });

  it('Cooldown verhindert einen zweiten Angriff auf dasselbe Ziel', () => {
    const s = applyAction(game(), attack({ drakonidWyrmDreadnought: 10 }));
    expect(reasonOf(s, attack({ drakonidWyrmDreadnought: 10 }))).toBe(REASONS.ATTACK_COOLDOWN);
  });

  it('Kampf bei Ankunft, Rückkehr nach weiteren Flugticks', () => {
    let s = applyAction(game(), attack({ drakonidWyrmDreadnought: 20 }));
    s = runTicks(s, TRAVEL - 1);
    expect(s.events.some((e) => e.type === 'COMBAT')).toBe(false);

    s = advanceTick(s);
    const combat = s.events.filter((e) => e.type === 'COMBAT');
    expect(combat.map((e) => [e.empireId, e.type === 'COMBAT' && e.role])).toEqual([
      [A, 'attacker'],
      [B, 'defender'],
    ]);
    const report = combat[0]!.type === 'COMBAT' ? combat[0]!.report : undefined;
    expect(report?.attackerWon).toBe(true);
    // Aufschlüsselung je Seite: eigene Boni sichtbar, die der Gegenseite nicht (Phase 49)
    const [own, other] = combat.map((e) => (e.type === 'COMBAT' ? e.breakdown : undefined));
    expect(own?.attack.parts).toBeDefined();
    expect(own?.defense).toBeUndefined();
    expect(other?.defense?.parts).toBeDefined();
    // Angreifer sieht statt der Verteidigungskraft nur die Stufe (Phase 65)
    expect(report).not.toHaveProperty('defensePower');
    expect(report?.forceTier).toMatch(/Superior$/);
    const defReport = combat[1]!.type === 'COMBAT' ? combat[1]!.report : undefined;
    expect(defReport?.defensePower).toBeTypeOf('number');
    expect(other?.attack.parts).toBeUndefined();
    expect(s.empires[A]!.quadrants).toBe(50 + report!.quadrantsConquered);
    expect(s.empires[A]!.fleets[0]).toMatchObject({ phase: 'returning', ticksLeft: TRAVEL });
    // Rückkehr im Bericht des Angreifers (Phase 61), nicht beim Verteidiger
    const [atk, def] = combat;
    const survivors = s.empires[A]!.fleets[0]!.ships;
    expect(atk!.type === 'COMBAT' && atk!.survivors).toEqual(survivors);
    expect(def).not.toHaveProperty('survivors');
    expect(def).not.toHaveProperty('returnTick');
    const returnTick = atk!.type === 'COMBAT' ? atk!.returnTick : undefined;

    s = runTicks(s, TRAVEL);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.drakonidWyrmDreadnought).toBe(20 - (report!.attackerLosses.drakonidWyrmDreadnought ?? 0));
    expect(s.events.at(-1)).toMatchObject({ type: 'FLEET_RETURNED', fleetId: 1, tick: returnTick });
  });

  it('vollständig vernichtete Flotten kehren nicht zurück', () => {
    // Seit Phase 74 geht ein einzelnes Schiff nur mit der Verlustrate als Wahrscheinlichkeit verloren:
    // den ersten PRNG-Stand nehmen, bei dem der Jäger fällt
    const run = (rng: number) => {
      let s = updateEmpire({ ...game(), rng }, B, (e) => ({ ...e, ships: { terranBattlecruiser: 200 } }));
      // Korridor nach Quadranten (Phase 81): A und B gleich groß, die Flotte von B zählt nicht
      s = applyAction(s, attack({ drakonidClawFighter: 1 }));
      return runTicks(s, TRAVEL);
    };
    const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
    const seed = seeds.find((rng) => run(rng).empires[A]!.fleets.length === 0);
    expect(seed).toBeDefined();
    // ... und es gibt auch Stände, bei denen er den verlorenen Kampf überlebt (früher: Aufrunden, immer vernichtet)
    expect(seeds.some((rng) => run(rng).empires[A]!.fleets.length === 1)).toBe(true);
    const s = run(seed!);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.drakonidClawFighter).toBe(9);
    // Bericht: keine Überlebenden, kein Rückkehr-Tick (Phase 61)
    const atk = s.events.find((e) => e.type === 'COMBAT' && e.role === 'attacker');
    expect(atk).toMatchObject({ survivors: {} });
    expect(atk).not.toHaveProperty('returnTick');
  });
});
