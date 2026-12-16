import { describe, expect, it } from 'vitest';
import { aiBuildingTargets, aiDemolish, aiSwapShips, runAiTurns } from '../src/ai';
import { getFleetAttackPower, getDefenseMultiplier } from '../src/combat';
import {
  AI_DEMOLISH_AFTER_TICKS,
  AI_PROFILES,
  AI_SWAP_MIN_GAIN,
  RACE_IDS,
  SHIP_TYPE_IDS,
  SHIPS,
} from '../src/constants';
import { getShipCapacity, getUsedCapacity } from '../src/modifiers';
import type { AiProfile, BuildingId, Empire, GameState, RaceId, ShipCounts, ShipTypeId } from '../src/types';
import { deepFreeze, testGame } from './helpers';

const P = 'empire-01';
const RICH = { credits: 50_000_000, titanium: 5_000_000, nexium: 0 };

/** 100 Quadranten, alle bebaut: Minen und Raumhäfen wie angegeben, der Rest verteilt. */
function fullBuildings(titaniumMine: number, spaceport: number): Record<BuildingId, number> {
  const rest = 100 - titaniumMine - spaceport;
  return {
    titaniumMine,
    spaceport,
    dock: 10,
    scoutStation: 10,
    constructionHall: 10,
    naniteFactory: 8,
    resourceBunker: 4,
    undergroundHangar: 4,
    intelligenceCenter: rest - 46,
    refinery: 0,
  };
}

/** Terraner-KI mit 100 bebauten Quadranten; ohne Schiffe, damit nur der Gebäudemix zählt. */
function economyGame(patch: Partial<Empire>): GameState {
  return testGame({
    players: ['terran:ai'],
    protectionOver: true,
    empires: { [P]: { quadrants: 100, buildings: fullBuildings(40, 10), resources: RICH, buildQueue: [], ...patch } },
  });
}

const creditsOnly = { credits: 1_000_000, titanium: 0, nexium: 0 };
const titaniumOnly = { credits: 0, titanium: 1_000_000, nexium: 0 };

describe('KI: Abriss bei Schieflage (Phase 79)', () => {
  it('Testaufbau: zu viele Minen gegenüber dem Ziel bei reinem Credits-Bedarf', () => {
    const e = economyGame({ aiDemand: creditsOnly }).empires[P]!;
    const t = aiBuildingTargets(e, AI_PROFILES.terran, 4);
    expect(e.buildings.titaniumMine).toBeGreaterThan(t.titaniumMine);
    expect(Object.values(e.buildings).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('zählt die Züge mit Schieflage, reißt vorher nichts ab', () => {
    const s = economyGame({ aiDemand: creditsOnly });
    const next = aiDemolish(s, P, AI_PROFILES.terran);
    expect(next.empires[P]!.aiImbalanceTicks).toBe(1);
    expect(next.empires[P]!.buildings).toEqual(s.empires[P]!.buildings);
  });

  it('nach AI_DEMOLISH_AFTER_TICKS Zügen: Minen ab, Raumhäfen in Bau, höchstens der Anteil je Zug', () => {
    const s = economyGame({ aiDemand: creditsOnly, aiImbalanceTicks: AI_DEMOLISH_AFTER_TICKS - 1 });
    const e = aiDemolish(s, P, AI_PROFILES.terran).empires[P]!;
    expect(e.buildings.titaniumMine).toBe(39);
    expect(e.buildQueue).toEqual([expect.objectContaining({ building: 'spaceport', count: 1 })]);
    // andere Einrichtungen (auch Docks) bleiben
    for (const b of ['dock', 'scoutStation', 'constructionHall', 'spaceport'] as const) expect(e.buildings[b]).toBe(s.empires[P]!.buildings[b]);
  });

  it('Titanium-Bedarf und zu viele Raumhäfen: Raumhäfen ab, Minen in Bau', () => {
    const s = economyGame({ buildings: fullBuildings(5, 45), aiDemand: titaniumOnly, aiImbalanceTicks: -AI_DEMOLISH_AFTER_TICKS });
    const e = aiDemolish(s, P, AI_PROFILES.terran).empires[P]!;
    expect(e.buildings.spaceport).toBe(44);
    expect(e.buildQueue).toEqual([expect.objectContaining({ building: 'titaniumMine', count: 1 })]);
    expect(e.aiImbalanceTicks).toBe(-AI_DEMOLISH_AFTER_TICKS - 1);
  });

  it('kein Abriss bei freien Quadranten (dort baut aiBuild einfach den fehlenden Typ)', () => {
    const s = economyGame({ quadrants: 110, aiDemand: creditsOnly, aiImbalanceTicks: AI_DEMOLISH_AFTER_TICKS });
    expect(aiDemolish(s, P, AI_PROFILES.terran).empires[P]!.buildings).toEqual(s.empires[P]!.buildings);
  });

  it('kein Abriss, wenn der Ersatz nicht sofort bezahlbar ist', () => {
    const s = economyGame({ resources: { credits: 0, titanium: 0, nexium: 0 }, aiDemand: creditsOnly, aiImbalanceTicks: AI_DEMOLISH_AFTER_TICKS });
    const e = aiDemolish(s, P, AI_PROFILES.terran).empires[P]!;
    expect(e.buildings).toEqual(s.empires[P]!.buildings);
    expect(e.buildQueue).toEqual([]);
  });

  it('kleine Abweichung setzt den Zähler zurück; Richtungswechsel beginnt neu', () => {
    // Mix nah am Ziel: Bedarf so, dass die Minen etwa 40/50 des Paars ausmachen dürfen
    const balanced = economyGame({ aiDemand: titaniumOnly, buildings: fullBuildings(28, 22), aiImbalanceTicks: 30 });
    expect(aiDemolish(balanced, P, AI_PROFILES.terran).empires[P]!.aiImbalanceTicks).toBe(0);
    const flipped = economyGame({ aiDemand: creditsOnly, aiImbalanceTicks: -30 });
    expect(aiDemolish(flipped, P, AI_PROFILES.terran).empires[P]!.aiImbalanceTicks).toBe(1);
  });

  it('ohne geplanten Bedarf (Spieler) nie', () => {
    const s = economyGame({ aiImbalanceTicks: AI_DEMOLISH_AFTER_TICKS });
    expect(aiDemolish(s, P, AI_PROFILES.terran)).toBe(s);
  });
});

/** Kampfkraft eines Schiffs (wie die KI rechnet). */
function power(e: Empire, ship: ShipTypeId, stat: 'attack' | 'defense'): number {
  return stat === 'attack' ? getFleetAttackPower(e, { [ship]: 1 }) : SHIPS[ship].defense * getDefenseMultiplier(e);
}

function combatShips(race: RaceId): ShipTypeId[] {
  return SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat');
}

/** KI mit voller Kapazität aus `fill` (Rest der Plätze) und weiteren Schiffen. */
function fleetGame(race: RaceId, fill: ShipTypeId, extra: ShipCounts = {}, patch: Partial<Empire> = {}): GameState {
  const base = testGame({ players: [`${race}:ai`], empires: { [P]: { quadrants: 100, resources: RICH, ...patch } } });
  const e = base.empires[P]!;
  const capacity = getShipCapacity(e);
  const extraCount = Object.values(extra).reduce((a, b) => a + (b ?? 0), 0);
  const ships = { ...extra, [fill]: (extra[fill] ?? 0) + capacity - extraCount - getUsedCapacity({ ...e, ships: {} }) };
  return testGame({ players: [`${race}:ai`], empires: { [P]: { quadrants: 100, resources: RICH, ...patch, ships } } });
}

const terranWeak = combatShips('terran').filter((t) => SHIPS[t].attack > 0).sort((a, b) => SHIPS[a].attack - SHIPS[b].attack)[0]!;
const terranBest = combatShips('terran').sort((a, b) => SHIPS[b].attack - SHIPS[a].attack)[0]!;

/** Profil mit doppelt so hohem Flottenziel, wie die volle Kapazität an Angriff hergibt. */
function ambitious(e: Empire): AiProfile {
  return { ...AI_PROFILES.terran, fleetPowerPerQuadrant: (2 * getFleetAttackPower(e, e.ships)) / e.quadrants };
}

describe('KI: Schiffstausch (Phase 79)', () => {
  it('Testaufbau: volle Kapazität, Angriff unter dem Ziel, deutlich stärkeres Schiff vorhanden', () => {
    const e = fleetGame('terran', terranWeak).empires[P]!;
    expect(getUsedCapacity(e)).toBe(getShipCapacity(e));
    expect(power(e, terranBest, 'attack')).toBeGreaterThanOrEqual(power(e, terranWeak, 'attack') * AI_SWAP_MIN_GAIN);
  });

  it('entlässt schwache Schiffe und baut genauso viele starke (Kapazität bleibt)', () => {
    const s = fleetGame('terran', terranWeak);
    const before = s.empires[P]!;
    const e = aiSwapShips(s, P, ambitious(before)).empires[P]!;
    const dismissed = (before.ships[terranWeak] ?? 0) - (e.ships[terranWeak] ?? 0);
    expect(dismissed).toBeGreaterThan(0);
    expect(e.shipQueue).toEqual([expect.objectContaining({ shipType: terranBest, count: dismissed })]);
    expect(getUsedCapacity(e)).toBe(getUsedCapacity(before));
  });

  it('nur so viele, wie bis zum Flottenziel nötig', () => {
    const s = fleetGame('terran', terranWeak);
    const e = s.empires[P]!;
    const attack = getFleetAttackPower(e, e.ships);
    const gain = power(e, terranBest, 'attack') - power(e, terranWeak, 'attack');
    // Ziel liegt 1,5 Tausche über der Angriffskraft → 2 Tausche
    const profile: AiProfile = { ...AI_PROFILES.terran, fleetPowerPerQuadrant: (attack + gain * 1.5) / e.quadrants };
    const next = aiSwapShips(s, P, profile).empires[P]!;
    expect((e.ships[terranWeak] ?? 0) - (next.ships[terranWeak] ?? 0)).toBe(2);
  });

  it('kein Tausch bei freier Kapazität (dann baut aiBuildShips einfach dazu)', () => {
    const s = fleetGame('terran', terranWeak);
    const fewer = { ...s.empires[P]!.ships, [terranWeak]: Math.floor((s.empires[P]!.ships[terranWeak] ?? 0) * 0.75) };
    const roomy = testGame({ players: ['terran:ai'], empires: { [P]: { quadrants: 100, resources: RICH, ships: fewer } } });
    expect(aiSwapShips(roomy, P, ambitious(s.empires[P]!))).toBe(roomy);
  });

  it('kein Tausch, wenn der Ersatz nicht sofort bezahlbar ist (Erstattung zählt nicht)', () => {
    const s = fleetGame('terran', terranWeak, {}, { resources: { credits: 0, titanium: 0, nexium: 0 } });
    expect(aiSwapShips(s, P, ambitious(s.empires[P]!))).toBe(s);
  });

  it('kein Tausch ohne deutlich stärkeres Schiff', () => {
    const s = fleetGame('terran', terranBest);
    expect(aiSwapShips(s, P, ambitious(s.empires[P]!))).toBe(s);
  });

  it('kein Tausch, wenn das Flottenziel erreicht ist', () => {
    const s = fleetGame('terran', terranWeak);
    expect(aiSwapShips(s, P, { ...AI_PROFILES.terran, fleetPowerPerQuadrant: 0 })).toBe(s);
  });

  it('der andere Wert fällt nicht unter das Flottenziel', () => {
    // Rasse, deren stärkstes Verteidigungsschiff weniger Angriff hat als ein schwaches Schiff (Tausch kostet Angriff)
    const found = RACE_IDS.flatMap((race) => {
      const best = combatShips(race).sort((a, b) => SHIPS[b].defense - SHIPS[a].defense)[0]!;
      return combatShips(race)
        .filter((w) => SHIPS[w].defense * AI_SWAP_MIN_GAIN <= SHIPS[best].defense && SHIPS[w].attack > SHIPS[best].attack)
        .sort((a, b) => SHIPS[a].defense - SHIPS[b].defense)
        .slice(0, 1)
        .map((weak) => ({ race, weak }));
    })[0];
    expect(found).toBeDefined();
    const { race, weak } = found!;
    const s = fleetGame(race, weak);
    const e = s.empires[P]!;
    // Angriff genau auf dem Ziel, Verteidigung darunter: kein Tausch, der Angriff kosten würde
    const attack = getFleetAttackPower(e, e.ships);
    const atTarget: AiProfile = { ...AI_PROFILES[race], fleetPowerPerQuadrant: attack / e.quadrants };
    const defense = Object.entries(e.ships).reduce((sum, [t, n]) => sum + power(e, t as ShipTypeId, 'defense') * (n ?? 0), 0);
    expect(defense).toBeLessThan(attack);
    expect(aiSwapShips(s, P, atTarget)).toBe(s);
  });

  it('läuft im KI-Zug deterministisch und ohne Mutation', () => {
    const frozen = deepFreeze(fleetGame('terran', terranWeak, {}, { quadrants: 300 }));
    const a = runAiTurns(frozen);
    expect(runAiTurns(frozen)).toEqual(a);
  });
});
