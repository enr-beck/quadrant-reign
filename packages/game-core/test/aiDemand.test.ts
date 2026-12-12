import { describe, expect, it } from 'vitest';
import {
  aiBuildingTargets,
  aiDemandMineShare,
  aiPlannedDemand,
  aiPlannedGrowth,
  aiPriceAdjustedMix,
  aiUpdateDemand,
  chooseResearch,
  runAiTurn,
  runAiTurns,
} from '../src/ai';
import {
  AI_DEMAND_SMOOTHING_TICKS,
  AI_MINE_SHARE_MAX,
  AI_MINE_SHARE_MIN,
  AI_PROFILES,
  BUILDING_IDS,
  RACE_IDS,
  SHIP_TYPE_IDS,
  SHIPS,
} from '../src/constants';
import { getAnnexCost, getBuildingCost, getTitaniumBreakEvenPrice } from '../src/modifiers';
import { getResearchCost } from '../src/research';
import { advanceTick } from '../src/tick';
import type { AiProfile, Empire, RaceId, Resources } from '../src/types';
import { deepFreeze, makeEmpire, testGame } from './helpers';

const P = 'empire-01';

/** Stärkstes Angriffsschiff der Rasse (das plant aiBuildShips für den Angriff). */
function strongestAttacker(race: RaceId) {
  return SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat' && SHIPS[id].attack > 0).sort(
    (a, b) => SHIPS[b].attack - SHIPS[a].attack,
  )[0]!;
}

/** Titanium-Anteil (zum Grundkurs 4) am Preis des stärksten Angriffsschiffs. */
function titaniumShare(race: RaceId): number {
  const ship = SHIPS[strongestAttacker(race)];
  return (ship.costTitanium * 4) / (ship.costTitanium * 4 + ship.costCredits);
}

const byTitanium = [...RACE_IDS].sort((a, b) => titaniumShare(a) - titaniumShare(b));
/** Rasse, deren stärkstes Angriffsschiff anteilig am wenigsten bzw. am meisten Titanium kostet. */
const creditsRace = byTitanium[0]!;
const titaniumRace = byTitanium[byTitanium.length - 1]!;

/** Profil ohne Forschungsplan: Forschung fällt aus dem Bedarf, andere Teile bleiben vergleichbar. */
function noResearch(profile: AiProfile): AiProfile {
  return { ...profile, researchPlan: [] };
}

/** Minenanteil am Paar Minen + Raumhäfen im Mix. */
function mineShareOfPair(e: Empire, profile: AiProfile, price = getTitaniumBreakEvenPrice(e)): number {
  const mix = aiPriceAdjustedMix(e, profile, price);
  return mix.titaniumMine / (mix.titaniumMine + mix.spaceport);
}

describe('KI: Minen und Raumhäfen nach Bedarf (Phase 79)', () => {
  it('Testdaten: die Hauptschiffe unterscheiden sich deutlich im Titanium-Anteil', () => {
    expect(titaniumShare(titaniumRace)).toBeGreaterThan(titaniumShare(creditsRace) + 0.2);
  });

  it('Credits-Schiff → wenig Titanium-Bedarf, Titanium-Schiff → viel', () => {
    const shareOf = (race: RaceId) => {
      const e = makeEmpire(race);
      return aiDemandMineShare(e, aiPlannedDemand(e, AI_PROFILES[race]))!;
    };
    expect(shareOf(titaniumRace)).toBeGreaterThan(shareOf(creditsRace) + 0.1);
  });

  it('Credits-Schiff → mehr Raumhäfen, Titanium-Schiff → mehr Minen', () => {
    const shareAfterPlanning = (race: RaceId) => {
      const s = aiUpdateDemand(testGame({ players: [`${race}:ai`] }), P, AI_PROFILES[race]);
      return mineShareOfPair(s.empires[P]!, AI_PROFILES[race]);
    };
    expect(shareAfterPlanning(titaniumRace)).toBeGreaterThan(shareAfterPlanning(creditsRace));
    // mit gleicher Rasse: nur der Schiffsbedarf ändert den Anteil
    const profile = AI_PROFILES[titaniumRace];
    const e = makeEmpire(titaniumRace);
    const share = (p: AiProfile) => aiDemandMineShare(e, aiPlannedDemand(e, p))!;
    expect(share(profile)).toBeGreaterThan(share({ ...profile, fleetPowerPerQuadrant: 0, spiesPerQuadrant: 0 }));
  });

  it('Schiffsbedarf: die Angriffslücke wird mit dem stärksten Angriffsschiff bewertet', () => {
    // Verteidigung schon übererfüllt, keine Spionageschiffe, keine Forschung: nur Angriffsschiffe
    const isGuard = (id: (typeof SHIP_TYPE_IDS)[number]) => SHIPS[id].kind === 'combat' && SHIPS[id].attack === 0 && SHIPS[id].defense > 0;
    const guard = SHIP_TYPE_IDS.find(isGuard)!;
    const race = SHIPS[guard].race;
    const profile = { ...noResearch(AI_PROFILES[race]), spiesPerQuadrant: 0 };
    const e = makeEmpire(race, { ships: { [guard]: 100_000 } });
    const withShips = aiPlannedDemand(e, profile);
    const withoutShips = aiPlannedDemand(e, { ...profile, fleetPowerPerQuadrant: 0 });
    const attacker = SHIPS[strongestAttacker(race)];
    const ships = { credits: withShips.credits - withoutShips.credits, titanium: withShips.titanium - withoutShips.titanium, nexium: 0 };
    expect(ships.credits).toBeGreaterThan(0);
    expect(ships.titanium / ships.credits).toBeCloseTo(attacker.costTitanium / attacker.costCredits, 2);
  });

  it('Forschung zählt mit: die nächste Stufe laut Plan', () => {
    const profile = AI_PROFILES.terran;
    const e = makeEmpire('terran');
    const next = chooseResearch(e, profile, getTitaniumBreakEvenPrice(e))!;
    expect(next).not.toBeNull();
    const diff = aiPlannedDemand(e, profile).credits - aiPlannedDemand(e, noResearch(profile)).credits;
    expect(diff).toBeCloseTo(getResearchCost(e, next), 6);
  });

  it('Forschung zählt mit: läuft eine, die danach', () => {
    const profile = AI_PROFILES.terran;
    const e = makeEmpire('terran');
    const next = chooseResearch(e, profile, getTitaniumBreakEvenPrice(e))!;
    const running: Empire = { ...e, activeResearch: { research: next, ticksLeft: 5 } };
    const done: Empire = { ...e, research: { ...e.research, [next]: e.research[next] + 1 } };
    const after = chooseResearch(done, profile, getTitaniumBreakEvenPrice(done));
    const diff = aiPlannedDemand(running, profile).credits - aiPlannedDemand(running, noResearch(profile)).credits;
    expect(diff).toBeCloseTo(after ? getResearchCost(done, after) : 0, 6);
  });

  it('Gebäude zählen mit: je freiem Quadranten ein Gebäude zum Durchschnittspreis des Mixes', () => {
    const profile = noResearch(AI_PROFILES.terran);
    const e = makeEmpire('terran');
    const fuller: Empire = { ...e, buildings: { ...e.buildings, resourceBunker: e.buildings.resourceBunker + 4 } };
    const mix = profile.buildingMix;
    const total = BUILDING_IDS.reduce((sum, b) => sum + mix[b], 0);
    const average = (r: keyof Resources) => BUILDING_IDS.reduce((sum, b) => sum + getBuildingCost(e, b, 1)[r] * mix[b], 0) / total;
    const before = aiPlannedDemand(e, profile);
    const after = aiPlannedDemand(fuller, profile);
    expect(before.credits - after.credits).toBeCloseTo(4 * average('credits'), 6);
    expect(before.titanium - after.titanium).toBeCloseTo(4 * average('titanium'), 6);
  });

  it('Quadranten zählen mit: Annexion des nächsten Wachstumsschritts', () => {
    const profile = noResearch(AI_PROFILES.terran);
    const e = makeEmpire('terran');
    const cheaper: Empire = { ...e, research: { ...e.research, colonialAdministration: 2 } };
    const growth = aiPlannedGrowth(e);
    const diff = aiPlannedDemand(e, profile).credits - aiPlannedDemand(cheaper, profile).credits;
    expect(diff).toBeGreaterThan(0);
    expect(diff).toBeCloseTo(getAnnexCost(e, growth) - getAnnexCost(cheaper, growth), 6);
  });

  it('Titanium wird zum eigenen Gleichgewichtspreis bewertet (Rassenboni auf die Produktion)', () => {
    for (const race of RACE_IDS) {
      const e = makeEmpire(race);
      const price = getTitaniumBreakEvenPrice(e);
      // Bedarf, den eine Mine und ein Raumhafen dieser Rasse gleich gut decken → halbe-halbe
      expect(aiDemandMineShare(e, { credits: price * 100, titanium: 100, nexium: 0 })).toBeCloseTo(0.5, 9);
    }
    expect(aiDemandMineShare(makeEmpire(), { credits: 0, titanium: 0, nexium: 0 })).toBeNull();
  });

  it('Grenzen: Minenanteil bleibt zwischen AI_MINE_SHARE_MIN und AI_MINE_SHARE_MAX', () => {
    const profile = AI_PROFILES.terran;
    const base = makeEmpire('terran');
    const onlyCredits = { ...base, aiDemand: { credits: 1_000_000, titanium: 0, nexium: 0 } };
    const onlyTitanium = { ...base, aiDemand: { credits: 0, titanium: 1_000_000, nexium: 0 } };
    expect(mineShareOfPair(onlyCredits, profile)).toBeCloseTo(AI_MINE_SHARE_MIN, 9);
    expect(mineShareOfPair(onlyTitanium, profile)).toBeCloseTo(AI_MINE_SHARE_MAX, 9);
    // auch ein hoher Titaniumpreis hebt den Anteil nicht über die Grenze
    expect(mineShareOfPair(onlyTitanium, profile, getTitaniumBreakEvenPrice(base) * 3)).toBeCloseTo(AI_MINE_SHARE_MAX, 9);
    // die Summe aus Minen und Raumhäfen bleibt wie im Profil
    const mix = aiPriceAdjustedMix(onlyCredits, profile, 4);
    expect(mix.titaniumMine + mix.spaceport).toBeCloseTo(profile.buildingMix.titaniumMine + profile.buildingMix.spaceport, 9);
  });

  it('der Preisfaktor aus Phase 41 wirkt weiter innerhalb der Grenzen', () => {
    const profile = AI_PROFILES.terran;
    const e = { ...makeEmpire('terran'), aiDemand: { credits: 1_000, titanium: 100, nexium: 0 } };
    const breakEven = getTitaniumBreakEvenPrice(e);
    expect(mineShareOfPair(e, profile, breakEven * 1.2)).toBeGreaterThan(mineShareOfPair(e, profile, breakEven));
  });

  it('ohne geplanten Bedarf (Spieler, alte Spielstände) gilt der feste Mix des Profils', () => {
    const profile = AI_PROFILES.terran;
    const e = makeEmpire('terran');
    const mix = aiPriceAdjustedMix(e, profile, getTitaniumBreakEvenPrice(e));
    expect(mix.titaniumMine).toBeCloseTo(profile.buildingMix.titaniumMine, 9);
    expect(mix.spaceport).toBeCloseTo(profile.buildingMix.spaceport, 9);
  });

  it('Glättung: erster Zug übernimmt den Bedarf, danach 1/AI_DEMAND_SMOOTHING_TICKS je Zug', () => {
    const profile = AI_PROFILES[titaniumRace];
    const s = testGame({ players: [`${titaniumRace}:ai`] });
    const now = aiPlannedDemand(s.empires[P]!, profile, s.markets.titanium.referencePrice);
    expect(aiUpdateDemand(s, P, profile).empires[P]!.aiDemand).toEqual(now);

    const zero = testGame({ players: [`${titaniumRace}:ai`], empires: { [P]: { aiDemand: { credits: 0, titanium: 0, nexium: 0 } } } });
    const smoothed = aiUpdateDemand(zero, P, profile).empires[P]!.aiDemand!;
    expect(smoothed.credits).toBeCloseTo(now.credits / AI_DEMAND_SMOOTHING_TICKS, 6);
    expect(smoothed.titanium).toBeCloseTo(now.titanium / AI_DEMAND_SMOOTHING_TICKS, 6);
  });

  it('Glättung: ein kurzer Ausschlag verschiebt den Minenanteil nur wenig', () => {
    const profile = AI_PROFILES.terran;
    const steady = { credits: 10_000, titanium: 0, nexium: 0 };
    const s = testGame({ players: ['terran:ai'], empires: { [P]: { aiDemand: steady } } });
    const e = s.empires[P]!;
    // Ein Zug mit reinem Titanium-Bedarf: neuer Mittelwert statt Sprung auf die Obergrenze
    const spike = { ...e, aiDemand: { credits: steady.credits * (1 - 1 / AI_DEMAND_SMOOTHING_TICKS), titanium: 10_000 / AI_DEMAND_SMOOTHING_TICKS, nexium: 0 } };
    expect(mineShareOfPair(spike, profile)).toBeLessThan(0.5 * AI_MINE_SHARE_MAX);
  });

  it('runAiTurn plant den Bedarf; aiBuildingTargets nutzt ihn', () => {
    const race = titaniumRace;
    const s = testGame({ players: [`${race}:ai`] });
    const next = runAiTurn(s, P);
    const e = next.empires[P]!;
    expect(e.aiDemand).toBeDefined();
    const price = next.markets.titanium.referencePrice;
    const targets = aiBuildingTargets({ ...e, aiDemand: { credits: 0, titanium: 1, nexium: 0 } }, AI_PROFILES[race], price);
    const fixed = aiBuildingTargets({ ...e, aiDemand: undefined }, AI_PROFILES[race], price);
    expect(targets.titaniumMine).toBeGreaterThan(fixed.titaniumMine);
    expect(targets.titaniumMine + targets.spaceport).toBeCloseTo(fixed.titaniumMine + fixed.spaceport, 9);
  });

  it('Spieler bekommen keinen Bedarf (nur KI-Zug)', () => {
    const s = testGame({ players: ['terran', 'drakonid:ai'] });
    const next = runAiTurns(s);
    expect(next.empires[P]!.aiDemand).toBeUndefined();
    expect(next.empires['empire-02']!.aiDemand).toBeDefined();
  });

  it('deterministisch und ohne Mutation des States', () => {
    const run = () => {
      let s = testGame({ seed: 7, players: [`${creditsRace}:ai`, `${titaniumRace}:ai`] });
      for (let t = 0; t < 60; t++) s = advanceTick(runAiTurns(s));
      return s;
    };
    expect(run()).toEqual(run());
    const frozen = deepFreeze(testGame({ players: [`${titaniumRace}:ai`] }));
    expect(() => aiUpdateDemand(frozen, P, AI_PROFILES[titaniumRace])).not.toThrow();
    expect(frozen.empires[P]!.aiDemand).toBeUndefined();
  });

  it('über eine Partie baut die KI mit Credits-Schiffen anteilig weniger Minen als die mit Titanium-Schiffen', () => {
    let s = testGame({ seed: 3, players: [`${creditsRace}:ai`, `${titaniumRace}:ai`] });
    for (let t = 0; t < 200; t++) s = advanceTick(runAiTurns(s));
    const share = (id: string) => {
      const b = s.empires[id]!.buildings;
      return b.titaniumMine / (b.titaniumMine + b.spaceport);
    };
    expect(share('empire-01')).toBeLessThan(share('empire-02'));
  });
});
