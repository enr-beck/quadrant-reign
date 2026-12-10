import { describe, expect, it } from 'vitest';
import {
  getConquestCount,
  getConquestRate,
  getDefenseMultiplier,
  getDefensePower,
  getQuadrantBaseDefense,
  getRecycledCredits,
  getSalvagedTitanium,
  getShipsValue,
  resolveBattle,
  settleBattle,
} from '../src/combat';
import { CONQUEST_RATE, MARKET_BASE_PRICE, QUADRANT_BASE_DEFENSE, RACE_IDS, RESEARCH, SHIPS, STATE_VERSION } from '../src/constants';
import { getCarrierDocksBonus, getShipCapacity, getShipCost } from '../src/modifiers';
import { getMissingRequirements } from '../src/research';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import type { Empire, RaceId, ResearchId } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const NEW: readonly ResearchId[] = ['planetaryBulwarks', 'salvageTeams', 'carrierDocks', 'invasionDoctrine'];

const withResearch = (race: RaceId, research: Partial<Empire['research']>, overrides: Partial<Empire> = {}): Empire => {
  const e = makeEmpire(race, overrides);
  return { ...e, research: { ...e.research, ...research } };
};

describe('Neue Ebene-3-Forschungen (Phase 58)', () => {
  it('liegen auf Ebene 3, haben Höchststufe 10 und verlangen nur Forschungen niedrigerer Ebenen', () => {
    for (const id of NEW) {
      expect(RESEARCH[id].tier).toBe(3);
      expect(RESEARCH[id].maxLevel).toBe(10);
      for (const r of RESEARCH[id].requires) expect(RESEARCH[r.research].tier).toBeLessThan(3);
    }
  });

  it('jede Ebene-2-Forschung führt jetzt zu mindestens einer Ebene-3-Forschung', () => {
    const tier2 = (Object.keys(RESEARCH) as ResearchId[]).filter((id) => RESEARCH[id].tier === 2);
    for (const id of tier2) {
      const leadsTo = (Object.keys(RESEARCH) as ResearchId[]).filter((t) => RESEARCH[t].requires.some((r) => r.research === id));
      expect(leadsTo.length, id).toBeGreaterThan(0);
    }
  });

  it('nennt fehlende Voraussetzungen', () => {
    const e = withResearch('terran', { reinforcedShields: 3, extendedCapacity: 1 });
    expect(getMissingRequirements(e, 'planetaryBulwarks')).toEqual([{ research: 'extendedCapacity', level: 2 }]);
    expect(getMissingRequirements({ ...e, research: { ...e.research, extendedCapacity: 2 } }, 'planetaryBulwarks')).toEqual([]);
  });
});

describe('Planetare Bollwerke', () => {
  it('erhöht die Grundverteidigung je Quadrant um 0,1 je Stufe (Phase 65, vorher 0,5)', () => {
    expect(getQuadrantBaseDefense(withResearch('drakonid', {}))).toBe(QUADRANT_BASE_DEFENSE);
    expect(getQuadrantBaseDefense(withResearch('drakonid', { planetaryBulwarks: 10 }))).toBeCloseTo(QUADRANT_BASE_DEFENSE + 1);
  });

  it('fließt in die Verteidigungskraft ein (vor den Multiplikatoren)', () => {
    const base = withResearch('drakonid', {}, { quadrants: 100, ships: {} });
    const strong = withResearch('drakonid', { planetaryBulwarks: 4 }, { quadrants: 100, ships: {} });
    expect(getDefensePower(strong) - getDefensePower(base)).toBeCloseTo(100 * 4 * RESEARCH.planetaryBulwarks.effectPerLevel * getDefenseMultiplier(strong));
  });
});

describe('Orbitale Trägerdocks', () => {
  it('erhöht die gesamte Schiffskapazität um 3 % je Stufe, nach dem Rassenbonus', () => {
    const base = withResearch('terran', {});
    const docks = withResearch('terran', { carrierDocks: 10 });
    expect(getCarrierDocksBonus(docks)).toBeCloseTo(0.3);
    expect(getShipCapacity(docks)).toBe(Math.floor(getShipCapacity(base) * 1.3 + 1e-6));
  });
});

describe('Invasionsdoktrin', () => {
  it('erhöht die Eroberungsrate um 0,5 Prozentpunkte je Stufe', () => {
    expect(getConquestRate(withResearch('terran', {}))).toBe(CONQUEST_RATE);
    expect(getConquestRate(withResearch('terran', { invasionDoctrine: 10 }))).toBeCloseTo(CONQUEST_RATE + 0.05);
  });

  it('erobert bei einem Sieg mehr Quadranten, die Obergrenze bleibt', () => {
    const defender = makeEmpire('terran', { quadrants: 1_000 });
    expect(getConquestCount(withResearch('terran', {}, { quadrants: 1_000 }), defender)).toBe(100);
    expect(getConquestCount(withResearch('terran', { invasionDoctrine: 10 }, { quadrants: 1_000 }), defender)).toBe(150);
    expect(getConquestCount(withResearch('terran', { invasionDoctrine: 10 }, { quadrants: 120 }), defender)).toBe(120);
  });
});

describe('Bergungsteams', () => {
  it('holen je Stufe 1,5 % des Titaniums eigener zerstörter Schiffe zurück (abgerundet)', () => {
    const losses = { terranBattlecruiser: 3 };
    const titanium = 3 * SHIPS.terranBattlecruiser.costTitanium;
    expect(getSalvagedTitanium(withResearch('terran', {}), losses)).toBe(0);
    expect(getSalvagedTitanium(withResearch('terran', { salvageTeams: 1 }), losses)).toBe(Math.floor(titanium * 0.015));
    expect(getSalvagedTitanium(withResearch('terran', { salvageTeams: 10 }), losses)).toBe(Math.floor(titanium * 0.15));
  });

  it('Verluste bringen nie mehr zurück, als die Schiffe gekostet haben (Phase 64)', () => {
    // Ungünstigster Fall: Hallen an der Wirkungsgrenze, Bergung auf Höchststufe; Wert = Credits + Titanium × Marktgrundkurs
    for (const race of RACE_IDS) {
      const empire = withResearch(race, { salvageTeams: RESEARCH.salvageTeams.maxLevel }, {
        quadrants: 100,
        buildings: { ...makeEmpire(race).buildings, constructionHall: 100 },
      });
      for (const ship of Object.values(SHIPS)) {
        if (ship.kind !== 'combat') continue;
        const paid = getShipCost(empire, ship.id, 1);
        const paidValue = paid.credits + paid.titanium * MARKET_BASE_PRICE;
        const back =
          getSalvagedTitanium(empire, { [ship.id]: 1_000 }) * MARKET_BASE_PRICE +
          getRecycledCredits(empire, getShipsValue({ [ship.id]: 1_000 }));
        expect(back, `${race}/${ship.id}`).toBeLessThan(paidValue * 1_000);
      }
    }
  });

  it('wirken im Kampf für beide Seiten und stehen im Bericht', () => {
    let s = createInitialState({
      seed: 1,
      players: [
        { name: 'A', race: 'drakonid', isAI: false },
        { name: 'B', race: 'terran', isAI: true },
      ],
    });
    s = updateEmpire(s, A, (e) => ({ ...e, research: { ...e.research, salvageTeams: 10 } }));
    s = updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 100 }, research: { ...e.research, salvageTeams: 4 } }));
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 500 });
    const attackerSalvage = getSalvagedTitanium(s.empires[A]!, out.report.attackerLosses);
    const defenderSalvage = getSalvagedTitanium(s.empires[B]!, out.report.defenderLosses);
    expect(attackerSalvage).toBeGreaterThan(0);
    expect(defenderSalvage).toBeGreaterThan(0);
    expect(out.report.attackerSalvaged).toBe(attackerSalvage);
    expect(out.report.defenderSalvaged).toBe(defenderSalvage);
    expect(out.state.empires[A]!.resources.titanium).toBe(s.empires[A]!.resources.titanium + attackerSalvage);
    expect(out.state.empires[B]!.resources.titanium).toBe(s.empires[B]!.resources.titanium + defenderSalvage);
  });

  it('ohne Forschung fehlt die Bergung im Bericht', () => {
    const attacker = withResearch('drakonid', {});
    const defender = withResearch('terran', {}, { ships: { terranEscortFrigate: 100 } });
    const r = settleBattle(attacker, defender, { drakonidWyrmDreadnought: 500 }, 5_000, 300, 1);
    expect(r.attackerSalvaged).toBe(0);
    expect(r.defenderSalvaged).toBe(0);
  });
});

describe('Spielstand-Migration 20 → 21', () => {
  it('ergänzt die neuen Forschungen mit Stufe 0', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    const old = JSON.parse(JSON.stringify(s)) as { version: number; empires: Record<string, { research: Record<string, number> }> };
    old.version = 20;
    for (const e of Object.values(old.empires)) for (const id of NEW) delete e.research[id];
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.research).toEqual(s.empires[A]!.research);
  });
});
