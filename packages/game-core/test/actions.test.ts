import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { REASONS } from '../src/reasons';
import { BUILDING_IDS, RACES, SHIP_DISMISS_REFUND_SHARE, STANDARD_BUILD_TICKS, RESEARCH_TIERS, SHIPS, STARTING_CREDITS, STARTING_TITANIUM } from '../src/constants';
import { getAnnexCost, getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction } from '../src/types';
import { reasonOf, testGame } from './helpers';

const P = 'empire-01';
/** Bauzeit von Einrichtungen und Quadrantenkäufen für Terraner (Rassenbonus −5 Ticks). */
const TERRAN_BUILD_TICKS = STANDARD_BUILD_TICKS + RACES.terran.modifiers.buildingTicks;

function newGame(race: 'terran' | 'collective' = 'terran'): GameState {
  return testGame({ players: [race] });
}

function withCredits(state: GameState, credits: number, titanium = STARTING_TITANIUM): GameState {
  return updateEmpire(state, P, (e) => ({ ...e, resources: { credits, titanium, nexium: 0 } }));
}

describe('validateAction – allgemein', () => {
  it('lehnt unbekannte Imperien ab', () => {
    expect(reasonOf(newGame(), { type: 'ANNEX_QUADRANTS', empireId: 'nope', count: 1 })).toBe(REASONS.UNKNOWN_EMPIRE);
  });

  it('lehnt Prototyp-Schlüssel als Imperium ab', () => {
    expect(reasonOf(newGame(), { type: 'ANNEX_QUADRANTS', empireId: 'toString', count: 1 })).toBe(REASONS.UNKNOWN_EMPIRE);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('lehnt count=%s ab', (count) => {
    expect(reasonOf(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count })).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(newGame(), { type: 'BUILD', empireId: P, building: 'dock', count })).toBe(REASONS.INVALID_COUNT);
  });

  it('applyAction wirft bei ungültiger Aktion', () => {
    expect(() => applyAction(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 0 })).toThrow(/INVALID_COUNT/);
  });
});

describe('ANNEX_QUADRANTS', () => {
  it('zieht Credits ab, startet einen Kauf (Terraner: 15 Ticks) und loggt ein Ereignis', () => {
    const s = applyAction(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 2 });
    const e = s.empires[P]!;
    // Terraner (−15 %): (2000 + 2020) × 0,85 = 3417; Dauer 20 − 5 Ticks
    expect(e.quadrants).toBe(50);
    expect(e.annexQueue).toEqual([{ count: 2, ticksLeft: TERRAN_BUILD_TICKS }]);
    expect(e.resources.credits).toBe(STARTING_CREDITS - 3417);
    expect(s.events).toHaveLength(1);
    expect(s.events[0]).toMatchObject({ type: 'QUADRANTS_ANNEXED', count: 2, cost: 3417, empireId: P, id: 1, tick: 0 });
    expect(s.nextEventId).toBe(2);
  });

  it('laufende Käufe zählen beim Preis mit (wie schon besessene Quadranten)', () => {
    const once = applyAction(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 2 });
    const twice = applyAction(once, { type: 'ANNEX_QUADRANTS', empireId: P, count: 3 });
    const together = applyAction(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 5 });
    expect(twice.empires[P]!.resources.credits).toBe(together.empires[P]!.resources.credits);
    expect(getAnnexCost(once.empires[P]!, 1)).toBe(
      getAnnexCost({ ...newGame().empires[P]!, quadrants: 52 }, 1),
    );
  });

  it('Käufe im selben Tick werden zu einem Auftrag zusammengefasst', () => {
    let s = applyAction(newGame(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 2 });
    s = applyAction(s, { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 });
    expect(s.empires[P]!.annexQueue).toEqual([{ count: 3, ticksLeft: TERRAN_BUILD_TICKS }]);
    s = advanceTick(s);
    s = applyAction(s, { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 });
    expect(s.empires[P]!.annexQueue).toEqual([
      { count: 3, ticksLeft: TERRAN_BUILD_TICKS - 1 },
      { count: 1, ticksLeft: TERRAN_BUILD_TICKS },
    ]);
  });

  it('lehnt ab bei zu wenig Credits', () => {
    expect(reasonOf(withCredits(newGame(), 100), { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 })).toBe(
      REASONS.INSUFFICIENT_CREDITS,
    );
  });
});

describe('BUILD', () => {
  it('reiht Auftrag ein und zieht Kosten sofort ab', () => {
    const s = applyAction(newGame(), { type: 'BUILD', empireId: P, building: 'dock', count: 3 });
    const e = s.empires[P]!;
    expect(e.buildQueue).toEqual([{ building: 'dock', count: 3, ticksLeft: TERRAN_BUILD_TICKS }]);
    // seit Phase 73 nur Credits (Dock 2.700)
    expect(e.resources).toEqual({ credits: STARTING_CREDITS - 8100, titanium: STARTING_TITANIUM, nexium: 0 });
    expect(e.buildings.dock).toBe(0);
  });

  it('lehnt ab, wenn nicht genug freie Quadranten (inkl. laufender Aufträge)', () => {
    // 50 Quadranten − 15 Startgebäude = 35 frei
    const rich = withCredits(newGame(), 10_000_000, 10_000_000);
    expect(reasonOf(rich, { type: 'BUILD', empireId: P, building: 'dock', count: 36 })).toBe(REASONS.NO_FREE_QUADRANTS);
    const s = applyAction(rich, { type: 'BUILD', empireId: P, building: 'dock', count: 30 });
    expect(reasonOf(s, { type: 'BUILD', empireId: P, building: 'dock', count: 6 })).toBe(REASONS.NO_FREE_QUADRANTS);
    expect(validateAction(s, { type: 'BUILD', empireId: P, building: 'dock', count: 5 }).ok).toBe(true);
  });

  it('lehnt ab bei zu wenig Credits; Titanium braucht keine Einrichtung (Phase 73)', () => {
    expect(reasonOf(withCredits(newGame(), 1000), { type: 'BUILD', empireId: P, building: 'dock', count: 1 })).toBe(
      REASONS.INSUFFICIENT_CREDITS,
    );
    // Die Raffinerie braucht zusätzlich Nexium-Synthese (Phase 89)
    const unlocked = updateEmpire(withCredits(newGame(), 100_000, 0), P, (e) => ({ ...e, research: { ...e.research, nexiumSynthesis: 1 } }));
    for (const building of BUILDING_IDS) {
      expect(validateAction(unlocked, { type: 'BUILD', empireId: P, building, count: 1 }).ok).toBe(true);
    }
  });

  it('lehnt unbekannte Gebäude ab', () => {
    const action = { type: 'BUILD', empireId: P, building: 'castle', count: 1 } as unknown as PlayerAction;
    expect(reasonOf(newGame(), action)).toBe(REASONS.UNKNOWN_BUILDING);
  });
});

describe('DEMOLISH', () => {
  it('entfernt Gebäude sofort und loggt ein Ereignis', () => {
    const s = applyAction(newGame(), { type: 'DEMOLISH', empireId: P, building: 'spaceport', count: 4 });
    expect(s.empires[P]!.buildings.spaceport).toBe(6);
    expect(s.empires[P]!.resources.credits).toBe(STARTING_CREDITS);
    expect(s.events[0]).toMatchObject({ type: 'BUILDINGS_DEMOLISHED', building: 'spaceport', count: 4 });
  });

  it('lehnt ab, wenn nicht genug fertige Gebäude existieren', () => {
    expect(reasonOf(newGame(), { type: 'DEMOLISH', empireId: P, building: 'spaceport', count: 11 })).toBe(
      REASONS.NOT_ENOUGH_BUILDINGS,
    );
    expect(reasonOf(newGame(), { type: 'DEMOLISH', empireId: P, building: 'dock', count: 1 })).toBe(
      REASONS.NOT_ENOUGH_BUILDINGS,
    );
  });
});

describe('DISMISS_SHIPS', () => {
  function withShips(ships: Partial<Record<'terranEscortFrigate' | 'terranNightjar', number>>): GameState {
    return updateEmpire(newGame(), P, (e) => ({ ...e, ships }));
  }

  it('entfernt Schiffe im Heimatsektor sofort, erstattet SHIP_DISMISS_REFUND_SHARE des Grundpreises und loggt ein Ereignis', () => {
    const s = applyAction(withShips({ terranEscortFrigate: 10, terranNightjar: 3 }), {
      type: 'DISMISS_SHIPS',
      empireId: P,
      shipType: 'terranEscortFrigate',
      count: 4,
    });
    expect(s.empires[P]!.ships).toEqual({ terranEscortFrigate: 6, terranNightjar: 3 });
    // Eskortfregatte 40 Cr + 140 Ti, Terraner ohne Schiffskostenbonus: 4 × 40 % = 64 Cr + 224 Ti
    const refund = { credits: 64, titanium: 224, nexium: 0 };
    expect(SHIP_DISMISS_REFUND_SHARE).toBe(0.4);
    expect(s.empires[P]!.resources).toEqual({ credits: STARTING_CREDITS + refund.credits, titanium: STARTING_TITANIUM + refund.titanium, nexium: 0 });
    expect(s.events[0]).toMatchObject({ type: 'SHIPS_DISMISSED', shipType: 'terranEscortFrigate', count: 4, refund });
  });

  it('entfernt den Eintrag, wenn alle Schiffe eines Typs entlassen werden', () => {
    const s = applyAction(withShips({ terranNightjar: 3 }), {
      type: 'DISMISS_SHIPS',
      empireId: P,
      shipType: 'terranNightjar',
      count: 3,
    });
    expect(s.empires[P]!.ships).toEqual({});
  });

  it('gibt Kapazität frei', () => {
    const before = withShips({ terranEscortFrigate: 10 });
    const after = applyAction(before, { type: 'DISMISS_SHIPS', empireId: P, shipType: 'terranEscortFrigate', count: 10 });
    expect(getUsedCapacity(after.empires[P]!)).toBe(getUsedCapacity(before.empires[P]!) - 10);
  });

  it('zählt Schiffe in Flotten nicht mit', () => {
    const s = updateEmpire(withShips({ terranEscortFrigate: 2 }), P, (e) => ({
      ...e,
      fleets: [{ id: 1, targetId: 'empire-02', ships: { terranEscortFrigate: 5 }, phase: 'outbound', ticksLeft: 3 }],
    }));
    expect(reasonOf(s, { type: 'DISMISS_SHIPS', empireId: P, shipType: 'terranEscortFrigate', count: 3 })).toBe(
      REASONS.NOT_ENOUGH_SHIPS,
    );
    expect(validateAction(s, { type: 'DISMISS_SHIPS', empireId: P, shipType: 'terranEscortFrigate', count: 2 }).ok).toBe(true);
  });

  it('lehnt zu viele, fehlende, unbekannte Typen und ungültige Anzahlen ab', () => {
    const s = withShips({ terranEscortFrigate: 2 });
    const dismiss = (shipType: string, count: number) =>
      reasonOf(s, { type: 'DISMISS_SHIPS', empireId: P, shipType, count } as PlayerAction);
    expect(dismiss('terranEscortFrigate', 3)).toBe(REASONS.NOT_ENOUGH_SHIPS);
    expect(dismiss('terranNightjar', 1)).toBe(REASONS.NOT_ENOUGH_SHIPS);
    expect(dismiss('deathStar', 1)).toBe(REASONS.UNKNOWN_SHIP_TYPE);
    expect(dismiss('terranEscortFrigate', 0)).toBe(REASONS.INVALID_COUNT);
    expect(dismiss('terranEscortFrigate', 1.5)).toBe(REASONS.INVALID_COUNT);
  });
});

describe('BUILD_SHIPS', () => {
  it('reiht Schiffe ein und zieht rabattierte Kosten ab', () => {
    const s = applyAction(newGame('collective'), {
      type: 'BUILD_SHIPS', empireId: P, shipType: 'collectiveGuardDrone', count: 2,
    });
    const e = s.empires[P]!;
    expect(e.shipQueue).toEqual([{ shipType: 'collectiveGuardDrone', count: 2, ticksLeft: SHIPS.collectiveGuardDrone.buildTicks }]);
    // Schutzdrohne: 0 Credits, 30 Titanium × 0,85 → 26 je Stück
    expect(e.resources).toEqual({ credits: STARTING_CREDITS, titanium: STARTING_TITANIUM - 52, nexium: 0 });
  });

  it('nutzt die verkürzte Bauzeit durch Modulare Werften', () => {
    const base = updateEmpire(newGame(), P, (e) => ({ ...e, research: { ...e.research, modularShipyards: 2 } }));
    const s = applyAction(base, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranLineCruiser', count: 1 });
    expect(s.empires[P]!.shipQueue[0]!.ticksLeft).toBe(SHIPS.terranLineCruiser.buildTicks - 2);
  });

  it('lehnt Schiffe einer fremden Rasse ab', () => {
    expect(reasonOf(newGame(), { type: 'BUILD_SHIPS', empireId: P, shipType: 'drakonidClawFighter', count: 1 })).toBe(
      REASONS.WRONG_RACE,
    );
  });

  it('lehnt ab, wenn die Kapazität überschritten wird (inkl. Bauschleife)', () => {
    const rich = withCredits(newGame(), 1e12, 1e12);
    const cap = getShipCapacity(rich.empires[P]!);
    expect(reasonOf(rich, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranPatrolFighter', count: cap + 1 })).toBe(
      REASONS.INSUFFICIENT_CAPACITY,
    );
    const s = applyAction(rich, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranPatrolFighter', count: cap });
    expect(reasonOf(s, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranNightjar', count: 1 })).toBe(
      REASONS.INSUFFICIENT_CAPACITY,
    );
  });

  it('lehnt ab bei zu wenig Ressourcen', () => {
    expect(reasonOf(withCredits(newGame(), 100), { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranBattlecruiser', count: 1 })).toBe(
      REASONS.INSUFFICIENT_CREDITS,
    );
  });

  it('lehnt unbekannte Schiffstypen ab', () => {
    const action = { type: 'BUILD_SHIPS', empireId: P, shipType: 'ufo', count: 1 } as unknown as PlayerAction;
    expect(reasonOf(newGame(), action)).toBe(REASONS.UNKNOWN_SHIP_TYPE);
  });
});

describe('START_RESEARCH', () => {
  it('startet Forschung und zieht Kosten ab', () => {
    const s = applyAction(withCredits(newGame(), 200_000), { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' });
    const e = s.empires[P]!;
    expect(e.activeResearch).toEqual({ research: 'weaponTech', ticksLeft: RESEARCH_TIERS[1].durationTicks });
    expect(e.resources.credits).toBe(200_000 - RESEARCH_TIERS[1].baseCost);
  });

  it('erlaubt nur eine aktive Forschung', () => {
    const s = applyAction(withCredits(newGame(), 1_000_000), { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' });
    expect(reasonOf(s, { type: 'START_RESEARCH', empireId: P, research: 'deepDrilling' })).toBe(REASONS.RESEARCH_IN_PROGRESS);
  });

  it('lehnt ab bei zu wenig Credits', () => {
    expect(reasonOf(withCredits(newGame(), 1_000), { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' })).toBe(
      REASONS.INSUFFICIENT_CREDITS,
    );
  });

  it('lehnt unbekannte Forschung ab', () => {
    const action = { type: 'START_RESEARCH', empireId: P, research: 'warp' } as unknown as PlayerAction;
    expect(reasonOf(withCredits(newGame(), 1_000_000), action)).toBe(REASONS.UNKNOWN_RESEARCH);
  });
});

describe('Bauschleifen – Zusammenfassen', () => {
  it('Gebäudeaufträge desselben Typs im selben Tick werden zusammengefasst', () => {
    let s = newGame();
    for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'BUILD', empireId: P, building: 'spaceport', count: 1 });
    s = applyAction(s, { type: 'BUILD', empireId: P, building: 'dock', count: 2 });
    expect(s.empires[P]!.buildQueue).toEqual([
      { building: 'spaceport', count: 3, ticksLeft: TERRAN_BUILD_TICKS },
      { building: 'dock', count: 2, ticksLeft: TERRAN_BUILD_TICKS },
    ]);
  });

  it('Aufträge mit unterschiedlicher Restlaufzeit bleiben getrennt', () => {
    let s = applyAction(newGame(), { type: 'BUILD', empireId: P, building: 'spaceport', count: 1 });
    s = advanceTick(s);
    s = applyAction(s, { type: 'BUILD', empireId: P, building: 'spaceport', count: 1 });
    expect(s.empires[P]!.buildQueue).toEqual([
      { building: 'spaceport', count: 1, ticksLeft: TERRAN_BUILD_TICKS - 1 },
      { building: 'spaceport', count: 1, ticksLeft: TERRAN_BUILD_TICKS },
    ]);
  });

  it('Schiffsaufträge mit gleicher Restlaufzeit werden zusammengefasst – auch über Ticks hinweg', () => {
    // Nach 2 Ticks verkürzen Modulare Werften (Stufe 2) neue Aufträge um 2 Ticks: gleiche Restlaufzeit.
    const full = SHIPS.terranLineCruiser.buildTicks;
    let s = withCredits(newGame(), 1_000_000, 1_000_000);
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranLineCruiser', count: 1 });
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranLineCruiser', count: 2 });
    expect(s.empires[P]!.shipQueue).toEqual([{ shipType: 'terranLineCruiser', count: 3, ticksLeft: full }]);
    s = advanceTick(advanceTick(s));
    s = updateEmpire(s, P, (e) => ({ ...e, research: { ...e.research, modularShipyards: 2 } }));
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranLineCruiser', count: 1 });
    expect(s.empires[P]!.shipQueue).toEqual([{ shipType: 'terranLineCruiser', count: 4, ticksLeft: full - 2 }]);
  });
});
