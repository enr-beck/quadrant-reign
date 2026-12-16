import { describe, expect, it } from 'vitest';
import {
  aiAnnex,
  aiBuild,
  aiBuildingTargets,
  aiHallsWorthIt,
  aiBuildShips,
  aiDocksNeeded,
  aiFleetReadyForAnnex,
  aiExpansionRush,
  aiSpy,
  chooseSpyTarget,
  aiEstimatedDefense,
  isSpiedRecentlyByAi,
  chooseAttackFleet,
  aiResearch,
  aiResearchPaybackTicks,
  aiResearchTarget,
  aiReserve,
  chooseResearch,
  isSavingForResearch,
  runAiTurn,
  runAiTurns,
} from '../src/ai';
import {
  AI_ANNEX_FREE_SHARE,
  AI_DOCK_FREE_CAPACITY_SHARE,
  AI_HALL_WORTH_FACTOR,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  AI_ANNEX_MAX_GROWTH_PER_TURN,
  AI_ANNEX_MIN_FLEET_SHARE,
  AI_RUSH_ANNEX_FREE_SHARE,
  AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN,
  AI_RUSH_ANNEX_MIN_FLEET_SHARE,
  AI_RUSH_MAX_RIVAL_SCORE_RATIO,
  AI_PROFILES,
  AI_INTEL_MAX_AGE_TICKS,
  AI_SPY_TARGET_COOLDOWN_TICKS,
  AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT,
  BUILDING_IDS,
  RACE_IDS,
  RESEARCH,
  RESEARCH_IDS,
  RESEARCH_TIER_SLOTS,
  STARTING_QUADRANTS,
} from '../src/constants';
import {
  getAnnexCost,
  getBuildingEffectCap,
  getCreditsPerTick,
  getFreeQuadrants,
  getPendingQuadrants,
  getShipCapacity,
  getTitaniumPerTick,
} from '../src/modifiers';
import { applyAction } from '../src/actions';
import { getFleetAttackPower } from '../src/combat';
import { getResearchCost, getResearchDuration, isResearchAvailable } from '../src/research';
import { updateEmpire } from '../src/state';
import { getEmpireScore } from '../src/protection';
import { advanceTick } from '../src/tick';
import type { AiProfile, BuildingId, Empire, GameState, ResearchId } from '../src/types';
import { makeEmpire, testGame, withKnownIntel } from './helpers';

const P = 'empire-01';

function aiGame(seed: number): GameState {
  return testGame({ seed, players: ['terran:ai', 'drakonid:ai', 'nyxari:ai', 'collective:ai'] });
}

function simulate(seed: number, ticks: number): GameState {
  let s = aiGame(seed);
  for (let t = 0; t < ticks; t++) s = advanceTick(runAiTurns(s));
  return s;
}

describe('KI-Profile', () => {
  it('Gebäude-Mix summiert sich je Rasse auf 1', () => {
    for (const race of RACE_IDS) {
      const sum = BUILDING_IDS.reduce((acc, b) => acc + AI_PROFILES[race].buildingMix[b], 0);
      expect(sum).toBeCloseTo(1);
    }
  });
});

describe('KI-Einzelentscheidungen', () => {
  const profile = AI_PROFILES.terran;

  it('aiBuild baut zuerst den Gebäudetyp mit dem größten Defizit', () => {
    const s = testGame({ players: ['terran:ai'], protectionOver: true });
    const next = aiBuild(s, P, profile);
    const queue = next.empires[P]!.buildQueue;
    expect(queue.length).toBeGreaterThan(0);
    // Start: 5 Minen von 0,3 × 50 = 15 Soll (Defizit 10) ist das größte Defizit → Minen zuerst
    expect(startDeficits(s)[0]!.building).toBe('titaniumMine');
    expect(queue[0]!.building).toBe(startDeficits(s)[0]!.building);
  });

  it('aiBuild füllt das Defizit in einem Auftrag statt Stück für Stück', () => {
    const s = testGame({ players: ['terran:ai'], protectionOver: true });
    const queue = aiBuild(s, P, profile).empires[P]!.buildQueue;
    // ein Auftrag über das ganze Defizit des ersten Typs
    expect(queue[0]).toMatchObject(startDeficits(s)[0]!);
  });

  /** Defizite je Gebäudetyp gegenüber den Zielen der KI, größtes zuerst. */
  function startDeficits(s: GameState): { building: BuildingId; count: number }[] {
    const e = s.empires[P]!;
    const targets = aiBuildingTargets(e, profile);
    return BUILDING_IDS.map((building) => ({ building, count: Math.ceil(targets[building] - e.buildings[building]) })).sort(
      (a, b) => b.count - a.count,
    );
  }

  /** Imperium mit `ships` Klauenjägern daheim (drakonid, damit die Schiffe zur Rasse passen). */
  function withShips(count: number): GameState {
    const s = testGame({ players: ['drakonid:ai'], protectionOver: true });
    return updateEmpire(s, P, (e) => ({
      ...e,
      ships: { drakonidClawFighter: count },
      resources: { credits: 10_000_000, titanium: 10_000_000, nexium: 0 },
    }));
  }

  it('aiBuild baut keine Docks, solange genug Schiffskapazität frei ist', () => {
    const s = withShips(0);
    const e = s.empires[P]!;
    expect(aiDocksNeeded(e)).toBe(0);
    expect(aiBuildingTargets(e, AI_PROFILES.drakonid).dock).toBe(e.buildings.dock);
    const queue = aiBuild(s, P, AI_PROFILES.drakonid).empires[P]!.buildQueue;
    expect(queue.some((o) => o.building === 'dock')).toBe(false);
  });

  it('aiBuild verteilt den ungenutzten Dock-Anteil auf die übrigen Einrichtungen', () => {
    const e = withShips(0).empires[P]!;
    const targets = aiBuildingTargets(e, AI_PROFILES.drakonid);
    const sum = BUILDING_IDS.reduce((acc, b) => acc + targets[b], 0);
    expect(sum).toBeCloseTo(e.quadrants);
  });

  it('aiBuild plant Prozent-Einrichtungen höchstens bis zur Wirkungsgrenze, den Rest für die anderen', () => {
    // Terraner mit 45 % Späher-Stationen im Mix: ohne Docks würden es mehr als 40 % → gedeckelt auf die Grenze
    const s = testGame({ players: ['terran:ai'] });
    const e = s.empires[P]!;
    expect(aiDocksNeeded(e)).toBe(0);
    const targets = aiBuildingTargets(e, { ...profile, buildingMix: { ...profile.buildingMix, spaceport: 0.15, titaniumMine: 0.15, scoutStation: 0.45 } });
    expect(targets.scoutStation).toBe(getBuildingEffectCap(e, 'scoutStation'));
    expect(BUILDING_IDS.reduce((acc, b) => acc + targets[b], 0)).toBeCloseTo(e.quadrants);
    // Raumhafen und Mine teilen sich den Überschuss im Verhältnis ihres Mix
    expect(targets.spaceport / targets.titaniumMine).toBeCloseTo(profile.buildingMix.spaceport / profile.buildingMix.titaniumMine);
    // Mix fast nur aus Stationen: Stationen bis zur Grenze, der Rest an die anderen
    const scoutHeavy = { ...profile, buildingMix: { spaceport: 0.05, titaniumMine: 0.05, dock: 0, scoutStation: 0.9, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0, refinery: 0 } };
    const heavy = aiBuildingTargets(e, scoutHeavy);
    expect(heavy.scoutStation).toBe(getBuildingEffectCap(e, 'scoutStation'));
    expect(heavy.spaceport + heavy.titaniumMine + heavy.constructionHall).toBeCloseTo(e.quadrants - heavy.scoutStation);
    // jedes Profil: keine Prozent-Einrichtung über der Grenze, auch nach Wachstum
    for (const race of RACE_IDS) {
      for (const quadrants of [50, 120, 500]) {
        const big = { ...e, quadrants };
        const t = aiBuildingTargets(big, AI_PROFILES[race]);
        expect(t.constructionHall).toBeLessThanOrEqual(getBuildingEffectCap(big, 'constructionHall')!);
        expect(t.scoutStation).toBeLessThanOrEqual(getBuildingEffectCap(big, 'scoutStation')!);
        expect(t.naniteFactory).toBeLessThanOrEqual(getBuildingEffectCap(big, 'naniteFactory')!);
      }
    }
  });

  it('Konstruktionshallen nach Rechnung: bis zur Wirkungsgrenze, wenn sie mehr sparen als ein Raumhafen bringt, sonst keine weiteren', () => {
    const s = testGame({ players: ['terran:ai'] });
    const e = { ...s.empires[P]!, buildings: { ...s.empires[P]!.buildings, constructionHall: 2 } };
    const cap = getBuildingEffectCap(e, 'constructionHall')!;
    // Ohne Schiffsausgaben spart eine Halle nichts: keine weiteren, die vorhandenen bleiben im Ziel
    const peaceful = { ...profile, shipBudgetShare: 0 };
    expect(aiHallsWorthIt(e, peaceful, 4)).toBe(false);
    expect(aiBuildingTargets(e, peaceful, 4).constructionHall).toBe(2);
    // Alles in Schiffe und teures Titanium: eine Halle spart mehr, als ein Raumhafen einbringt → bis zur Grenze
    const warlike = { ...profile, shipBudgetShare: 1 };
    expect(aiHallsWorthIt(e, warlike, 50)).toBe(true);
    expect(aiBuildingTargets(e, warlike, 50).constructionHall).toBe(cap);
    // Rechnung: Ersparnis = Rabatt je Prozent × 100 / Quadranten × Schiffsausgaben gegen die Credits je Raumhafen
    const spending = (credits: number, titanium: number, price: number, share: number) => share * (credits + titanium * price);
    const credits = getCreditsPerTick(e);
    const perPort = credits / e.buildings.spaceport;
    const saving = (price: number) => CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT * (100 / e.quadrants) * spending(credits, getTitaniumPerTick(e), price, warlike.shipBudgetShare);
    for (const price of [1, 4, 10, 50]) expect(aiHallsWorthIt(e, warlike, price)).toBe(saving(price) >= perPort * AI_HALL_WORTH_FACTOR);
    // Mehr Hallen als die Grenze (z. B. nach Senkung des Maximums): das Ziel reißt nichts ab
    const over = { ...e, buildings: { ...e.buildings, constructionHall: cap + 3 } };
    expect(aiBuildingTargets(over, warlike, 50).constructionHall).toBe(cap + 3);
  });

  it('aiBuild baut Docks, sobald die Schiffskapazität knapp wird – nur so viele wie nötig', () => {
    const capacity = getShipCapacity(withShips(0).empires[P]!);
    const s = withShips(capacity); // voll belegt
    const e = s.empires[P]!;
    const needed = aiDocksNeeded(e);
    expect(needed).toBeGreaterThan(0);
    const withNeeded = getShipCapacity({ ...e, buildings: { ...e.buildings, dock: e.buildings.dock + needed } });
    expect(withNeeded - capacity).toBeGreaterThanOrEqual(withNeeded * AI_DOCK_FREE_CAPACITY_SHARE);
    // ein Dock weniger hätte nicht gereicht
    const oneLess = getShipCapacity({ ...e, buildings: { ...e.buildings, dock: e.buildings.dock + needed - 1 } });
    expect(oneLess - capacity).toBeLessThan(oneLess * AI_DOCK_FREE_CAPACITY_SHARE);

    // voll belegt bräuchte es mehr Docks, als der Mix erlaubt: gebaut wird nur bis zum Mix-Anteil
    expect(aiBuildingTargets(e, AI_PROFILES.drakonid).dock).toBe(AI_PROFILES.drakonid.buildingMix.dock * e.quadrants);
  });

  it('aiBuild baut genau die fehlenden Docks; laufende Docks zählen mit', () => {
    const capacity = getShipCapacity(withShips(0).empires[P]!);
    // knapp unter der Grenze: ein Dock reicht
    const s = withShips(Math.floor(capacity * (1 - AI_DOCK_FREE_CAPACITY_SHARE)) + 1);
    expect(aiDocksNeeded(s.empires[P]!)).toBe(1);
    const next = aiBuild(s, P, AI_PROFILES.drakonid).empires[P]!;
    const docks = next.buildQueue.filter((o) => o.building === 'dock').reduce((sum, o) => sum + o.count, 0);
    expect(docks).toBe(1);
    expect(aiDocksNeeded(next)).toBe(0);
  });

  /**
   * Imperium mit `free` freien Quadranten, viel Geld und `battlecruisers` Schlachtkreuzern (Angriff und Abwehr je 10;
   * die Vorgabe deckt das Flottenziel für die Annexion), ohne laufende Forschung.
   */
  function withFree(free: number, credits = 10_000_000, battlecruisers = 1_000): GameState {
    const s = testGame({ players: ['terran:ai'], protectionOver: true });
    return updateEmpire(s, P, (e) => ({
      ...e,
      resources: { ...e.resources, credits },
      buildings: { ...e.buildings, spaceport: e.quadrants - free - e.buildings.titaniumMine },
      ships: { ...e.ships, terranBattlecruiser: battlecruisers },
    }));
  }

  it('aiAnnex wartet ohne ausreichende Flotte, auch wenn kaum Quadranten frei sind (Phase 72)', () => {
    const s = withFree(1, 10_000_000, 0);
    expect(aiFleetReadyForAnnex(s.empires[P]!, profile)).toBe(false);
    expect(aiAnnex(s, P, profile)).toBe(s);
  });

  it('aiFleetReadyForAnnex verlangt AI_ANNEX_MIN_FLEET_SHARE des Flottenziels bei Angriff und Abwehr; Schiffe im Bau zählen', () => {
    const e = withFree(1, 10_000_000, 0).empires[P]!;
    const required = e.quadrants * profile.fleetPowerPerQuadrant * AI_ANNEX_MIN_FLEET_SHARE;
    const power = (ships: Empire['ships']) => getFleetAttackPower(e, ships);
    // kleinste Zahl Schlachtkreuzer, deren Angriffskraft das Ziel erreicht (Abwehr ist je Schiff gleich hoch)
    let n = 1;
    while (power({ terranBattlecruiser: n }) < required) n++;
    expect(aiFleetReadyForAnnex({ ...e, ships: { terranBattlecruiser: n } }, profile)).toBe(true);
    expect(aiFleetReadyForAnnex({ ...e, ships: { terranBattlecruiser: n - 1 } }, profile)).toBe(false);
    // nur Abwehr (Eskortfregatten haben Angriff 0) reicht nicht
    expect(aiFleetReadyForAnnex({ ...e, ships: { terranEscortFrigate: 100_000 } }, profile)).toBe(false);
    // Schiffe im Bau zählen mit
    const queued = { ...e, shipQueue: [{ shipType: 'terranBattlecruiser' as const, count: n, ticksLeft: 3 }] };
    expect(aiFleetReadyForAnnex(queued, profile)).toBe(true);
  });

  it('aiAnnex wartet, solange genug Quadranten frei sind', () => {
    const free = Math.ceil(STARTING_QUADRANTS * AI_ANNEX_FREE_SHARE);
    const s = withFree(free);
    expect(getFreeQuadrants(s.empires[P]!)).toBe(free);
    expect(aiAnnex(s, P, profile, false)).toBe(s);
  });

  it('aiAnnex annektiert schon vor dem letzten freien Quadranten, höchstens um den Wachstumsdeckel', () => {
    const s = withFree(1);
    const after = getPendingQuadrants(aiAnnex(s, P, profile, false).empires[P]!);
    expect(after).toBe(Math.floor(STARTING_QUADRANTS * AI_ANNEX_MAX_GROWTH_PER_TURN));
  });

  it('aiAnnex im Expansionsschub: kauft früher, wächst schneller und braucht weniger Flotte (Phase 82)', () => {
    // genug frei für den Normalfall, aber nicht für den Schub
    const free = Math.ceil(STARTING_QUADRANTS * AI_ANNEX_FREE_SHARE);
    expect(free).toBeLessThan(STARTING_QUADRANTS * AI_RUSH_ANNEX_FREE_SHARE);
    const s = withFree(free);
    expect(aiAnnex(s, P, profile, false)).toBe(s);
    const pending = getPendingQuadrants(aiAnnex(s, P, profile, true).empires[P]!);
    expect(pending).toBe(Math.floor(STARTING_QUADRANTS * AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN));

    // Flotte zwischen Schub- und Normalanteil des Flottenziels
    const e = withFree(1, 10_000_000, 0).empires[P]!;
    const target = e.quadrants * profile.fleetPowerPerQuadrant;
    let n = 1;
    while (getFleetAttackPower(e, { terranBattlecruiser: n }) < target * AI_RUSH_ANNEX_MIN_FLEET_SHARE) n++;
    const mid = { ...e, ships: { terranBattlecruiser: n } };
    expect(aiFleetReadyForAnnex(mid, profile, AI_RUSH_ANNEX_MIN_FLEET_SHARE)).toBe(true);
    expect(aiFleetReadyForAnnex(mid, profile, AI_ANNEX_MIN_FLEET_SHARE)).toBe(false);
  });

  it('aiExpansionRush: nur solange angriffsberechtigte Gegner bei Punkten je Quadrant schwach wirken (Phase 82)', () => {
    const O = 'empire-02';
    const base = testGame({ players: ['terran:ai', 'terran'], protectionOver: true });
    expect(aiExpansionRush(base, P)).toBe(true); // gleich stark
    const armed = (ships: number) => updateEmpire(base, O, (e) => ({ ...e, ships: { ...e.ships, terranBattlecruiser: ships } }));
    const ratio = (s: GameState) => getEmpireScore(s.empires[O]!) / s.empires[O]!.quadrants / (getEmpireScore(s.empires[P]!) / s.empires[P]!.quadrants);
    let ships = 1;
    while (ratio(armed(ships)) <= AI_RUSH_MAX_RIVAL_SCORE_RATIO) ships *= 2;
    const strong = armed(ships);
    expect(aiExpansionRush(strong, P)).toBe(false);
    // im Anfängerschutz darf der Gegner nicht angreifen: dann zählt er nicht
    const protectedRival = { ...strong, tick: 0 };
    expect(aiExpansionRush(protectedRival, P)).toBe(true);
  });

  it('aiAnnex kauft nicht weiter, solange ein laufender Kauf genug Platz bringt', () => {
    let s = withFree(1, 10_000_000);
    for (let turn = 0; turn < 20; turn++) {
      const next = aiAnnex(s, P, profile, false);
      if (next === s) break;
      s = next;
    }
    const e = s.empires[P]!;
    const pending = getPendingQuadrants(e);
    expect(pending).toBeGreaterThan(0);
    expect(e.quadrants).toBe(STARTING_QUADRANTS);
    expect(getFreeQuadrants(e) + pending).toBeGreaterThanOrEqual((e.quadrants + pending) * AI_ANNEX_FREE_SHARE);
    expect(aiAnnex(s, P, profile, false)).toBe(s);
  });

  it('aiAnnex gibt höchstens annexBudgetShare der verfügbaren Credits aus', () => {
    // Forschung läuft, damit nicht gespart wird
    const base = withFree(0, aiReserve(withFree(0).empires[P]!, profile).credits + 10_000);
    const s = updateEmpire(base, P, (e) => ({ ...e, activeResearch: { research: 'weaponTech', ticksLeft: 5 } }));
    const before = s.empires[P]!;
    const after = aiAnnex(s, P, profile).empires[P]!;
    const bought = getPendingQuadrants(after);
    expect(bought).toBeGreaterThan(0);
    expect(getAnnexCost(before, bought)).toBeLessThanOrEqual(10_000 * profile.annexBudgetShare);
    expect(getAnnexCost(before, bought + 1)).toBeGreaterThan(10_000 * profile.annexBudgetShare);
  });

  it('spart auf Forschung erst, wenn sie im Verhältnis zu den Einnahmen bezahlbar ist', () => {
    const start = testGame({ players: ['terran:ai'] }).empires[P]!;
    const next = chooseResearch(start, profile)!;
    expect(getResearchCost(start, next)).toBeGreaterThan(getCreditsPerTick(start) * profile.researchSavingTicks);
    expect(isSavingForResearch(start, profile)).toBe(false);
    const rich = { ...start, buildings: { ...start.buildings, spaceport: 200 }, quadrants: 300 };
    expect(isSavingForResearch(rich, profile)).toBe(true);
    expect(isSavingForResearch({ ...rich, activeResearch: { research: 'weaponTech', ticksLeft: 1 } }, profile)).toBe(false);
  });

  it('aiAnnex lässt beim Sparen die Forschungskosten unangetastet', () => {
    const base = withFree(0, 0);
    const s = updateEmpire(base, P, (e) => ({ ...e, quadrants: 300, buildings: { ...e.buildings, spaceport: 300 - e.buildings.titaniumMine } }));
    const e = s.empires[P]!;
    expect(isSavingForResearch(e, profile)).toBe(true);
    const cost = getResearchCost(e, chooseResearch(e, profile)!);
    const justResearch = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, credits: aiReserve(x, profile).credits + cost } }));
    expect(aiAnnex(justResearch, P, profile)).toBe(justResearch);
  });

  it('die Sparschwelle gilt je Profil', () => {
    const start = testGame({ players: ['terran:ai'] }).empires[P]!;
    const e = { ...start, buildings: { ...start.buildings, spaceport: 40 } };
    const ticks = getResearchCost(e, chooseResearch(e, profile)!) / getCreditsPerTick(e);
    expect(isSavingForResearch(e, { ...profile, researchSavingTicks: Math.floor(ticks) })).toBe(false);
    expect(isSavingForResearch(e, { ...profile, researchSavingTicks: Math.ceil(ticks) })).toBe(true);
  });

  it('aiBuild lässt beim Sparen die Forschungskosten unangetastet', () => {
    const base = withFree(5, 0);
    const s = updateEmpire(base, P, (e) => ({ ...e, quadrants: 300, buildings: { ...e.buildings, spaceport: 295 - e.buildings.titaniumMine } }));
    const e = s.empires[P]!;
    expect(isSavingForResearch(e, profile, s.markets.titanium.referencePrice)).toBe(true);
    const cost = getResearchCost(e, chooseResearch(e, profile, s.markets.titanium.referencePrice)!);
    const justResearch = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, credits: aiReserve(x, profile).credits + cost } }));
    expect(aiBuild(justResearch, P, profile)).toBe(justResearch);
  });

  describe('Rücklage (Phase 68)', () => {
    const rich = (spaceport: number, titaniumMine: number, credits: number, titanium: number): GameState =>
      updateEmpire(testGame({ players: ['terran:ai'], protectionOver: true }), P, (e) => ({
        ...e,
        quadrants: Math.max(e.quadrants, spaceport + titaniumMine + 20),
        resources: { credits, titanium, nexium: 0 },
        buildings: { ...e.buildings, spaceport, titaniumMine },
      }));

    it('wächst mit dem Einkommen, bei Credits mindestens reserveCredits', () => {
      const small = rich(1, 1, 0, 0).empires[P]!;
      expect(aiReserve(small, profile).credits).toBe(profile.reserveCredits);
      const big = rich(400, 200, 0, 0).empires[P]!;
      expect(getCreditsPerTick(big) * profile.reserveTicks).toBeGreaterThan(profile.reserveCredits);
      expect(aiReserve(big, profile)).toEqual({
        credits: Math.ceil(getCreditsPerTick(big) * profile.reserveTicks),
        titanium: Math.ceil(getTitaniumPerTick(big) * profile.reserveTicks),
        nexium: 0,
      });
      expect(aiReserve({ ...small, buildings: { ...small.buildings, titaniumMine: 0 } }, profile).titanium).toBe(0);
    });

    it('aiBuild und aiBuildShips geben Titanium nicht unter die Rücklage aus', () => {
      const probe = rich(400, 200, 0, 0).empires[P]!;
      const reserve = aiReserve(probe, profile);
      const s = rich(400, 200, 100_000_000, reserve.titanium + 20_000);
      const built = aiBuild(s, P, profile).empires[P]!;
      expect(built.buildQueue.length).toBeGreaterThan(0);
      expect(built.resources.titanium).toBeGreaterThanOrEqual(reserve.titanium);
      const shipped = aiBuildShips(s, P, profile).empires[P]!;
      expect(shipped.resources.titanium).toBeGreaterThanOrEqual(reserve.titanium);
      // genau auf der Rücklage: nichts, was Titanium kostet
      const atReserve = rich(400, 200, 100_000_000, reserve.titanium);
      expect(aiBuildShips(atReserve, P, profile).empires[P]!.resources.titanium).toBe(reserve.titanium);
      expect(aiBuild(atReserve, P, profile).empires[P]!.resources.titanium).toBe(reserve.titanium);
    });

    it('aiResearch startet erst, wenn die Forschung über der Rücklage bezahlbar ist', () => {
      const probe = rich(400, 200, 0, 0);
      const e = probe.empires[P]!;
      const cost = getResearchCost(e, chooseResearch(e, profile, probe.markets.titanium.referencePrice)!);
      const withCredits = (credits: number) => updateEmpire(probe, P, (x) => ({ ...x, resources: { ...x.resources, credits } }));
      expect(aiResearch(withCredits(aiReserve(e, profile).credits + cost - 1), P, profile).empires[P]!.activeResearch).toBeNull();
      expect(aiResearch(withCredits(aiReserve(e, profile).credits + cost), P, profile).empires[P]!.activeResearch).not.toBeNull();
    });

    it('ein KI-Zug gibt nie unter die Rücklage aus', () => {
      let s = aiGame(7);
      for (let t = 0; t < 120; t++) {
        for (const id of Object.keys(s.empires)) {
          const before = s.empires[id]!;
          const reserve = aiReserve(before, AI_PROFILES[before.race]);
          const after = runAiTurn(s, id).empires[id]!;
          expect(after.resources.credits).toBeGreaterThanOrEqual(Math.min(before.resources.credits, reserve.credits));
          expect(after.resources.titanium).toBeGreaterThanOrEqual(Math.min(before.resources.titanium, reserve.titanium));
        }
        s = advanceTick(runAiTurns(s));
      }
    });
  });

  it('ein KI-Zug startet die Forschung vor dem Ausbau', () => {
    const s = withFree(5, 0);
    const e = s.empires[P]!;
    const cost = getResearchCost(e, chooseResearch(e, profile, s.markets.titanium.referencePrice)!);
    const justResearch = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, credits: aiReserve(x, profile).credits + cost } }));
    const after = runAiTurn(justResearch, P).empires[P]!;
    expect(after.activeResearch).not.toBeNull();
    expect(after.buildQueue).toEqual(e.buildQueue);
  });

  describe('Forschungsplan (Phase 50)', () => {
    /** Imperium ohne Raumhäfen und Minen: Wirtschaftsforschung amortisiert sich nie, es gilt nur der Plan. */
    const noEconomy = (research: Partial<Empire['research']> = {}): Empire => {
      const e = makeEmpire('terran');
      return { ...e, buildings: { ...e.buildings, spaceport: 0, titaniumMine: 0 }, research: { ...e.research, ...research } };
    };
    const withPlan = (plan: AiProfile['researchPlan'], researchPaybackTicks = profile.researchPaybackTicks): AiProfile => ({
      ...profile,
      researchPlan: plan,
      researchPaybackTicks,
    });

    it('folgt den Schritten des Plans der Reihe nach', () => {
      const p = withPlan([['weaponTech', 2], ['defenseBelt', 1], ['weaponTech', 3]]);
      expect(chooseResearch(noEconomy(), p)).toBe('weaponTech');
      expect(chooseResearch(noEconomy({ weaponTech: 1 }), p)).toBe('weaponTech');
      expect(chooseResearch(noEconomy({ weaponTech: 2 }), p)).toBe('defenseBelt');
      expect(chooseResearch(noEconomy({ weaponTech: 2, defenseBelt: 1 }), p)).toBe('weaponTech');
    });

    it('überspringt gesperrte Schritte und erforscht nichts außerhalb des Plans', () => {
      const p = withPlan([['colonialAdministration', 1], ['weaponTech', 1]]);
      expect(chooseResearch(noEconomy(), p)).toBe('weaponTech');
      expect(chooseResearch(noEconomy({ economicDevelopment: 3, settlementLogistics: 2 }), p)).toBe('colonialAdministration');
      expect(chooseResearch(noEconomy({ economicDevelopment: 3, settlementLogistics: 2, colonialAdministration: 1, weaponTech: 1 }), p)).toBeNull();
    });

    it('Amortisation: Raumhäfen × Grundertrag × Bonus je Stufe, dazu die Forschungsdauer', () => {
      const e = { ...noEconomy(), buildings: { ...noEconomy().buildings, spaceport: 100 } };
      const gain = 100 * 200 * RESEARCH.economicDevelopment.effectPerLevel;
      const expected = getResearchDuration(e, 'economicDevelopment') + getResearchCost(e, 'economicDevelopment') / gain;
      expect(aiResearchPaybackTicks(e, 'economicDevelopment', 1)).toBeCloseTo(expected);
      expect(aiResearchPaybackTicks(noEconomy(), 'economicDevelopment', 1)).toBe(Infinity);
      expect(aiResearchPaybackTicks(e, 'weaponTech', 1)).toBe(Infinity);
    });

    it('Amortisation der Tiefenbohrung hängt am Titaniumpreis', () => {
      const e = { ...noEconomy(), buildings: { ...noEconomy().buildings, titaniumMine: 100 } };
      expect(aiResearchPaybackTicks(e, 'deepDrilling', 4)).toBeLessThan(aiResearchPaybackTicks(e, 'deepDrilling', 2));
      const p = withPlan([['weaponTech', 1], ['deepDrilling', 10]]);
      const payback = aiResearchPaybackTicks(e, 'deepDrilling', 4);
      expect(chooseResearch(e, { ...p, researchPaybackTicks: payback + 0.5 }, 4)).toBe('deepDrilling');
      expect(chooseResearch(e, { ...p, researchPaybackTicks: payback - 0.5 }, 4)).toBe('weaponTech');
    });

    it('zieht lohnende Wirtschaftsforschung vor, höchstens bis zur Stufe im Plan', () => {
      const rich = (level: number) => ({ ...noEconomy({ economicDevelopment: level }), buildings: { ...noEconomy().buildings, spaceport: 1_000 } });
      const p = withPlan([['weaponTech', 3], ['economicDevelopment', 2]]);
      expect(chooseResearch(rich(0), p)).toBe('economicDevelopment');
      expect(chooseResearch(rich(2), p)).toBe('weaponTech');
      expect(chooseResearch(rich(0), withPlan(p.researchPlan, 0))).toBe('weaponTech');
      expect(chooseResearch(rich(0), withPlan([['weaponTech', 3]]))).toBe('weaponTech');
      expect(aiResearchTarget(p, 'economicDevelopment')).toBe(2);
      expect(aiResearchTarget(p, 'deepDrilling')).toBe(0);
    });

    it('aiResearch bewertet Titanium zum Referenzpreis des Marktes', () => {
      const s0 = withFree(0, 10_000_000);
      const s = updateEmpire(s0, P, (e) => ({ ...e, buildings: { ...e.buildings, spaceport: 0, titaniumMine: 100 } }));
      const p = withPlan([['weaponTech', 1], ['deepDrilling', 10]]);
      const e = s.empires[P]!;
      const payback = aiResearchPaybackTicks(e, 'deepDrilling', s.markets.titanium.referencePrice);
      const started = (ticks: number) => aiResearch(s, P, { ...p, researchPaybackTicks: ticks }).empires[P]!.activeResearch?.research;
      expect(started(payback + 0.5)).toBe('deepDrilling');
      expect(started(payback - 0.5)).toBe('weaponTech');
    });

    it.each(RACE_IDS)('Plan von %s ist gültig und füllt am Ende alle Ebenen bis zu ihren Plätzen (Phase 59)', (race) => {
      const p = { ...AI_PROFILES[race], researchPaybackTicks: 0 };
      for (const [r, level] of p.researchPlan) {
        expect(level).toBeGreaterThan(0);
        expect(level).toBeLessThanOrEqual(RESEARCH[r].maxLevel);
      }
      // Jeder Schritt wird erreicht: seine Voraussetzungen stehen weiter vorn im Plan
      let e = noEconomy();
      const order: ResearchId[] = [];
      for (let next = chooseResearch(e, p); next; next = chooseResearch(e, p)) {
        expect(isResearchAvailable(e, next)).toBe(true);
        order.push(next);
        e = { ...e, research: { ...e.research, [next]: e.research[next] + 1 } };
      }
      for (const r of RESEARCH_IDS) {
        const level = e.research[r];
        if (RESEARCH_TIER_SLOTS[RESEARCH[r].tier] === undefined) expect(level).toBe(RESEARCH[r].maxLevel);
        else expect([0, RESEARCH[r].maxLevel]).toContain(level);
      }
      for (const tier of [1, 2, 3] as const) {
        const slots = RESEARCH_TIER_SLOTS[tier];
        if (slots !== undefined) expect(RESEARCH_IDS.filter((r) => RESEARCH[r].tier === tier && e.research[r] > 0)).toHaveLength(slots);
      }
      // Die eigenen Schritte (vor dem Auffüllen) kommen in der geplanten Reihenfolge
      expect(order[0]).toBe(p.researchPlan[0]![0]);
    });

    it.each(RACE_IDS)('Plan von %s enthält Voraussetzungen vor jedem Schritt (Phase 54)', (race) => {
      const planned = new Map<ResearchId, number>();
      for (const [r, level] of AI_PROFILES[race].researchPlan) {
        for (const req of RESEARCH[r].requires) expect(planned.get(req.research) ?? 0, `${r} braucht ${req.research} ${req.level}`).toBeGreaterThanOrEqual(req.level);
        planned.set(r, Math.max(planned.get(r) ?? 0, level));
      }
    });
  });

  it('chooseAttackFleet schickt einen Anteil der Kampfschiffe, keine Spione', () => {
    const e = makeEmpire('drakonid', { ships: { drakonidClawFighter: 10, drakonidFlameCruiser: 1, drakonidMistStalker: 5 } });
    expect(chooseAttackFleet(e)).toEqual({ drakonidClawFighter: 8 });
  });

  /** Ein KI-Imperium der Rasse mit viel Geld und Titanium und den angegebenen Schiffen. */
  function shipGame(race: 'drakonid' | 'korund', ships: GameState['empires'][string]['ships']): GameState {
    const s = testGame({ players: [`${race}:ai`], protectionOver: true });
    return updateEmpire(s, P, (e) => ({ ...e, ships, resources: { credits: 1_000_000, titanium: 1_000_000, nexium: 0 } }));
  }

  it('aiBuildShips baut Verteidiger, sobald die Angriffskraft das Ziel erreicht', () => {
    // Ziel 50 × 2 = 100; 20 Klauenjäger × 4 × 1,35 = 108 Angriff, aber keine Verteidigung
    const drakonid = { ...AI_PROFILES.drakonid, fleetPowerPerQuadrant: 2 };
    const s = shipGame('drakonid', { drakonidClawFighter: 20, drakonidMistStalker: 10 });
    const order = aiBuildShips(s, P, drakonid).empires[P]!.shipQueue[0];
    expect(order?.shipType).toBe('drakonidWyrmDreadnought'); // stärkste Verteidigung (8)
  });

  it('aiBuildShips baut zuerst Angriffsschiffe, auch wenn sie nur Titanium kosten', () => {
    const s = shipGame('korund', { korundTremorProbe: 50 });
    const order = aiBuildShips(s, P, AI_PROFILES.korund).empires[P]!.shipQueue[0];
    expect(order?.shipType).toBe('korundMountainFortress'); // stärkster Angriff (8), 0 Credits
    expect(order?.count).toBeGreaterThan(0);
  });

  it('runAiTurns lässt menschliche Spieler unangetastet', () => {
    const s = testGame();
    expect(runAiTurns(s)).toBe(s);
  });
});

describe('Gezielte KI-Spionage', () => {
  const [A, B, C, D] = ['empire-01', 'empire-02', 'empire-03', 'empire-04'];
  const profile = AI_PROFILES.drakonid;

  /** A (KI) mit Flotte und Spionen nach dem Anfängerschutz, B–D gleich groß. */
  function spyGame(): GameState {
    let s = testGame({ seed: 3, players: ['drakonid:ai', 'terran:ai', 'terran', 'terran:ai'], tick: 100 });
    // Punkte bleiben im Korridor: A und alle Ziele zwischen etwa 575 und 1.000
    return updateEmpire(s, A, (e) => ({ ...e, ships: { drakonidClawFighter: 200, drakonidMistStalker: 10 } }));
  }
  const withShips = (s: GameState, id: string, ships: GameState['empires'][string]['ships']) => updateEmpire(s, id, (e) => ({ ...e, ships }));
  const withStock = (s: GameState, id: string, credits: number) =>
    updateEmpire(s, id, (e) => ({ ...e, resources: { credits, titanium: 0, nexium: 0 } }));

  it('Aufklärung: Ziele ohne brauchbaren Bericht, nie aufgeklärte zuerst, dann der älteste Bericht (Phase 80)', () => {
    // B ist mit Abstand am stärksten (höchste Punktzahl) und wird trotzdem nicht übergangen
    let s = withShips(spyGame(), B, { terranEscortFrigate: 400 });
    s = withShips(s, C, { terranEscortFrigate: 5 });
    s = withShips(s, D, { terranEscortFrigate: 1 });
    // nie aufgeklärt: bei Gleichstand die kleinere ID, unabhängig von der Punktzahl
    expect(chooseSpyTarget(s, A, profile, 'recon')).toBe(B);
    // B frisch, C und D veraltet: der ältere Bericht zuerst
    s = withKnownIntel(s, A, [B]);
    s = withKnownIntel(s, A, [C], s.tick - AI_INTEL_MAX_AGE_TICKS - 5);
    s = withKnownIntel(s, A, [D], s.tick - AI_INTEL_MAX_AGE_TICKS - 20);
    expect(chooseSpyTarget(s, A, profile, 'recon')).toBe(D);
    // D frisch: C ist dran
    s = withKnownIntel(s, A, [D]);
    expect(chooseSpyTarget(s, A, profile, 'recon')).toBe(C);
    // alle frisch aufgeklärt: keine Aufklärung
    expect(chooseSpyTarget(withKnownIntel(s, A), A, profile, 'recon')).toBeNull();
    // ohne Angriffsflotte keine Aufklärung
    expect(chooseSpyTarget(withShips(s, A, { drakonidMistStalker: 10 }), A, profile, 'recon')).toBeNull();
  });

  it('Raub: nur nach Bericht, Ziele mit großem Vorrat je Quadrant, das reichste zuerst', () => {
    let s = spyGame();
    for (const id of [B, C, D]) s = withStock(s, id, 0);
    s = withKnownIntel(s, A);
    expect(chooseSpyTarget(s, A, profile, 'theft')).toBeNull();
    const quadrants = s.empires[B]!.quadrants;
    s = withStock(s, B, AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT * quadrants);
    s = withStock(s, C, AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT * quadrants * 3);
    // der Vorrat ist gewachsen, der Bericht kennt ihn aber nicht
    expect(chooseSpyTarget(s, A, profile, 'theft')).toBeNull();
    expect(chooseSpyTarget(withKnownIntel(s, A), A, profile, 'theft')).toBe(C);
  });

  it('Sabotage: nur nach Bericht, Ziele mit stärkerer Flotte als die eigene Verteidigung', () => {
    let s = withKnownIntel(spyGame(), A);
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBeNull();
    s = withShips(s, B, { terranLineCruiser: 100 });
    s = withShips(s, D, { terranLineCruiser: 150 });
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBeNull();
    expect(chooseSpyTarget(withKnownIntel(s, A), A, profile, 'sabotage')).toBe(D);
  });

  it('Basisbericht ohne Schiffe: die KI schätzt die Flotte aus der öffentlichen Punktzahl', () => {
    let s = withShips(spyGame(), D, { terranLineCruiser: 150 });
    s = withKnownIntel(s, A, [D]);
    const exact = aiEstimatedDefense(s, s.empires[A]!, D)!;
    const known = s.empires[A]!.knownIntel[D]!;
    s = updateEmpire(s, A, (e) => ({ ...e, knownIntel: { [D]: { ...known, intel: { ...known.intel, ships: undefined, research: undefined } } } }));
    const guessed = aiEstimatedDefense(s, s.empires[A]!, D)!;
    // grobe Schätzung, aber in derselben Größenordnung wie die echte Verteidigung
    expect(guessed / exact).toBeGreaterThan(0.25);
    expect(guessed / exact).toBeLessThan(4);
    // ohne Bericht keine Schätzung
    expect(aiEstimatedDefense(s, s.empires[A]!, B)).toBeNull();
  });

  it('Sperre: Spieler sperrt die Mission irgendeiner KI für alle KI, KI-Ziele nur die eigene', () => {
    let s = withKnownIntel(withShips(withShips(spyGame(), D, { terranLineCruiser: 150 }), C, { terranLineCruiser: 150 }), A);
    // B (KI) hat D (KI) und C (Spieler) gerade ausspioniert
    s = updateEmpire(s, B, (e) => ({ ...e, lastSpyTickByTarget: { [C]: s.tick - 1, [D]: s.tick - 1 } }));
    expect(isSpiedRecentlyByAi(s, D)).toBe(true);
    expect(isSpiedRecentlyByAi(s, D, A)).toBe(false);
    expect(isSpiedRecentlyByAi(s, C, A)).toBe(true);
    // eigene Mission sperrt auch KI-Ziele
    s = updateEmpire(s, A, (e) => ({ ...e, lastSpyTickByTarget: { [D]: s.tick - 1 } }));
    expect(isSpiedRecentlyByAi(s, D, A)).toBe(true);
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBeNull();
    // nach der Sperre wieder frei
    s = withKnownIntel({ ...s, tick: s.tick + AI_SPY_TARGET_COOLDOWN_TICKS }, A);
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBe(C);
    // Spionage eines Spielers (C) sperrt nicht
    s = updateEmpire(s, C, (e) => ({ ...e, lastSpyTickByTarget: { [D]: s.tick } }));
    expect(isSpiedRecentlyByAi(s, D)).toBe(false);
  });

  it('jede Spionagemission merkt sich Ziel und Tick', () => {
    const s = withShips(spyGame(), C, { terranEscortFrigate: 1 });
    const next = applyAction(s, { type: 'SPY', empireId: A, targetId: C, mission: 'recon', spies: { drakonidMistStalker: 2 } });
    expect(next.empires[A]!.lastSpyTickByTarget[C]).toBe(s.tick);
  });

  it('aiSpy: ohne passendes Ziel keine Mission', () => {
    let s = spyGame();
    for (const id of [B, C, D]) s = withShips(withStock(s, id, 0), id, { terranLineCruiser: 150 });
    s = withKnownIntel(s, A);
    // Sabotage-Ziele gibt es (starke Flotten); alle drei sind aber gesperrt: der Spieler C durch eine andere KI,
    // die KI-Ziele B und D durch A selbst
    s = updateEmpire(s, B, (e) => ({ ...e, lastSpyTickByTarget: { [C]: s.tick } }));
    s = updateEmpire(s, A, (e) => ({ ...e, lastSpyTickByTarget: { [B]: s.tick, [D]: s.tick } }));
    const always = { ...profile, spyChancePerTick: 1 };
    for (let seed = 0; seed < 20; seed++) {
      const next = aiSpy({ ...s, rng: seed }, A, always);
      expect(next.empires[A]!.stats.spyMissions).toBe(0);
    }
  });
});

describe('KI-Simulation (4 KI-Imperien, 300 Ticks)', () => {
  const final = simulate(11, 300);
  const types = new Set<string>();
  // Ereignis-Log ist gekappt; für die Typenzählung erneut mit vollständiger Beobachtung simulieren
  let s = aiGame(11);
  let seen = 0;
  for (let t = 0; t < 300; t++) {
    s = advanceTick(runAiTurns(s));
    for (const e of s.events) if (e.id > seen) { types.add(e.type); seen = e.id; }
  }

  it('alle Imperien wachsen über die Startgröße hinaus, im Schnitt auf mindestens das 2,5-Fache', () => {
    const empires = Object.values(final.empires);
    for (const e of empires) expect(e.quadrants).toBeGreaterThan(STARTING_QUADRANTS);
    const average = empires.reduce((sum, e) => sum + e.quadrants, 0) / empires.length;
    // Seit Phase 37 (kein Titanium vom System, mehr Minen) wächst die KI langsamer als vorher (4-fach), seit Phase 72
    // (Annexion an die Flotte gekoppelt) und 73 (Einrichtungen nur gegen Credits, die KI hat anfangs viel Titanium) weiter
    // bewusst langsamer: Seed 11 erreicht das 2,6-Fache (Phase 72: über 3,5)
    expect(average).toBeGreaterThanOrEqual(2.5 * STARTING_QUADRANTS);
  });

  it('KI forscht, spioniert und kämpft', () => {
    for (const t of ['RESEARCH_COMPLETED', 'SPY_REPORT', 'FLEET_LAUNCHED', 'COMBAT', 'QUADRANTS_ANNEXED']) {
      expect(types).toContain(t);
    }
  });

  it('ist deterministisch', () => {
    expect(simulate(11, 300)).toEqual(final);
  });

  it('keine negativen Ressourcen oder Schiffsbestände', () => {
    for (const e of Object.values(final.empires)) {
      expect(e.resources.credits).toBeGreaterThanOrEqual(0);
      expect(e.resources.titanium).toBeGreaterThanOrEqual(0);
      for (const n of Object.values(e.ships)) expect(n).toBeGreaterThan(0);
    }
  });
});
