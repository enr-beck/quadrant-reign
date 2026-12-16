// Phase 143: KI im Anfängerschutz – keine Forschung, Raumhäfen auf jeden freien Quadranten, ohne Platz Quadranten
// kaufen; Schutzflotte planen (günstigste Schiffe), Kosten zurücklegen, Minen/Hallen/Docks rechtzeitig bauen,
// fehlendes Titanium zukaufen und die Flotte eine Schiffsbauzeit vor Schutzende bestellen.
import { describe, expect, it } from 'vitest';
import {
  aiAnnex,
  aiBuild,
  aiBuildShips,
  aiProtectionGrowthCredits,
  aiProtectionMinesNeeded,
  aiProtectionPlan,
  aiProtectionTitaniumShortfall,
  aiResearch,
  aiReserve,
  aiTicksToShipOrder,
  runAiTurns,
} from '../src/ai';
import { getAiProfile } from '../src/aiStrategy';
import { getFleetAttackPower } from '../src/combat';
import { AI_PROFILES, AI_PROTECTION_FLEET_SHARE, NEWBIE_PROTECTION_TICKS, SHIPS } from '../src/constants';
import { getBuildingTicks, getCreditsPerTick, getFreeQuadrants, getPendingQuadrants, getShipBuildTicks, getShipCost } from '../src/modifiers';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { BuildingId, Empire, GameState, RaceId, ShipTypeId } from '../src/types';
import { testGame } from './helpers';

const P = 'empire-01';
const profile = AI_PROFILES.terran;

function game(tick: number, patch: Partial<Empire> = {}, race: RaceId = 'terran'): GameState {
  return testGame({ players: [`${race}:ai`], tick, empires: { [P]: { ships: {}, ...patch } } });
}

const price = (s: GameState) => s.markets.titanium.referencePrice;
const planOf = (s: GameState, p = profile) => aiProtectionPlan(s.empires[P]!, p, price(s));
const toOrderOf = (s: GameState, p = profile) => aiTicksToShipOrder(s, s.empires[P]!, planOf(s, p));
const queued = (e: Empire, b: BuildingId) => e.buildQueue.filter((o) => o.building === b).reduce((sum, o) => sum + o.count, 0);
const shipCount = (e: Empire) => Object.values(e.ships).reduce((a, b) => a + (b ?? 0), 0);

describe('KI im Anfängerschutz (Phase 143)', () => {
  it('startet im Schutz keine Forschung, danach schon', () => {
    const rich = { resources: { credits: 10_000_000, titanium: 1_000_000, nexium: 1_000 } };
    expect(aiResearch(game(0, rich), P, profile).empires[P]!.activeResearch).toBeNull();
    expect(aiResearch(game(NEWBIE_PROTECTION_TICKS, rich), P, profile).empires[P]!.activeResearch).not.toBeNull();
  });

  it('Flottenplan: günstigste Schiffe je Kraft, Angriff und Verteidigung bis zum Anteil des Flottenziels, Spionage nach Profil', () => {
    const s = game(0);
    const e = s.empires[P]!;
    const plan = planOf(s);
    const target = e.quadrants * profile.fleetPowerPerQuadrant * AI_PROTECTION_FLEET_SHARE;
    const types = Object.keys(plan.ships) as ShipTypeId[];
    const combat = types.filter((t) => SHIPS[t].kind === 'combat');
    expect(getFleetAttackPower(e, Object.fromEntries(combat.map((t) => [t, plan.ships[t]])))).toBeGreaterThanOrEqual(target);
    expect(combat.reduce((sum, t) => sum + SHIPS[t].defense * plan.ships[t]!, 0)).toBeGreaterThanOrEqual(target);
    expect(types.some((t) => SHIPS[t].kind === 'spy')).toBe(true);
    // jedes Schiff des Plans: beste Kraft je Kosten (Titanium zum Kurs) für seinen Zweck unter den Kampfschiffen der Rasse
    const value = (t: ShipTypeId) => getShipCost(e, t, 1).credits + getShipCost(e, t, 1).titanium * price(s);
    const raceCombat = (Object.keys(SHIPS) as ShipTypeId[]).filter((t) => SHIPS[t].race === 'terran' && SHIPS[t].kind === 'combat' && !SHIPS[t].ability);
    const bestAttack = Math.max(...raceCombat.map((t) => getFleetAttackPower(e, { [t]: 1 }) / value(t)));
    expect(combat.some((t) => getFleetAttackPower(e, { [t]: 1 }) / value(t) >= bestAttack - 1e-12)).toBe(true);
    expect(plan.orderTicks).toBe(Math.max(...types.map((t) => getShipBuildTicks(e, t))));
    expect(toOrderOf(s)).toBe(NEWBIE_PROTECTION_TICKS - plan.orderTicks);
    expect(toOrderOf(game(NEWBIE_PROTECTION_TICKS))).toBeNull();
  });

  it('Konstruktionshallen nur, wenn ihr Rabatt die Baukosten aufwiegt; der Plan rechnet mit ihrem Rabatt', () => {
    const bigFleet = { ...profile, fleetPowerPerQuadrant: 2_000 };
    const s = game(0, { quadrants: 400 });
    const plan = aiProtectionPlan(s.empires[P]!, bigFleet, 4);
    expect(plan.halls).toBeGreaterThan(0);
    const withHalls = updateEmpire(s, P, (e) => ({ ...e, buildings: { ...e.buildings, constructionHall: plan.halls } }));
    expect(aiProtectionPlan(withHalls.empires[P]!, bigFleet, 4).cost.credits).toBe(plan.cost.credits);
    // winzige Flotte: Hallen lohnen nicht
    expect(aiProtectionPlan(s.empires[P]!, { ...profile, fleetPowerPerQuadrant: 1, spiesPerQuadrant: 0 }, 4).halls).toBe(0);
  });

  it('vor dem Bestellen: Raumhäfen auf alle freien Quadranten, keine anderen Einrichtungen, keine Schiffe', () => {
    const s = game(0, { resources: { credits: 5_000_000, titanium: 1_000_000, nexium: 0 } });
    const e = aiBuild(s, P, profile).empires[P]!;
    expect(queued(e, 'spaceport')).toBe(getFreeQuadrants(s.empires[P]!));
    expect(e.buildQueue.every((o) => o.building === 'spaceport')).toBe(true);
    expect(aiBuildShips(s, P, profile).empires[P]!.shipQueue).toHaveLength(0);
  });

  it('Credits für Wachstum: so viel, dass mit den Einnahmen bis zum Bestellen die Flotte bezahlt ist', () => {
    const s = game(20, { resources: { credits: 150_000, titanium: 1_000_000, nexium: 0 } });
    const e = s.empires[P]!;
    const plan = planOf(s);
    const toOrder = toOrderOf(s)!;
    const spendable = e.resources.credits - aiReserve(e, profile).credits;
    expect(aiProtectionGrowthCredits(e, profile, plan, toOrder)).toBe(Math.max(0, Math.min(spendable, spendable + getCreditsPerTick(e) * toOrder - plan.cost.credits)));
    // kurz vor dem Bestellen mit wenig Geld bleibt nichts für Wachstum
    const poor = game(20, { resources: { credits: 30_000, titanium: 1_000_000, nexium: 0 } }).empires[P]!;
    expect(aiProtectionGrowthCredits(poor, profile, plan, 1)).toBe(0);
  });

  it('Minen nur bei Titanium-Mangel und nur, solange sie bis zum Bestellen noch fördern; vor Raumhäfen gebaut', () => {
    const sylph = getAiProfile({ race: 'sylph' });
    const s = game(0, { quadrants: 300, resources: { credits: 5_000_000, titanium: 0, nexium: 0 } }, 'sylph');
    const e = s.empires[P]!;
    const plan = planOf(s, sylph);
    const toOrder = toOrderOf(s, sylph)!;
    expect(aiProtectionTitaniumShortfall(e, sylph, plan, toOrder)).toBeGreaterThan(0);
    expect(aiProtectionMinesNeeded(e, sylph, plan, toOrder)).toBeGreaterThan(0);
    expect(aiProtectionMinesNeeded(e, sylph, plan, getBuildingTicks(e, 'titaniumMine'))).toBe(0);
    expect(aiBuild(s, P, sylph).empires[P]!.buildQueue[0]!.building).toBe('titaniumMine');
    // reichlich Titanium: keine Minen
    const rich = game(0, { quadrants: 300, resources: { credits: 5_000_000, titanium: 10_000_000, nexium: 0 } }, 'sylph');
    expect(aiProtectionMinesNeeded(rich.empires[P]!, sylph, planOf(rich, sylph), toOrder)).toBe(0);
  });

  it('Quadranten: nur ohne freien Platz und ohne Flottenbedingung', () => {
    const rich = { resources: { credits: 5_000_000, titanium: 1_000_000, nexium: 0 } };
    const withFree = game(0, rich);
    expect(getFreeQuadrants(withFree.empires[P]!)).toBeGreaterThan(0);
    expect(aiAnnex(withFree, P, profile, false)).toBe(withFree);
    const full = updateEmpire(game(0, rich), P, (e) => ({ ...e, buildings: { ...e.buildings, spaceport: e.quadrants - e.buildings.titaniumMine } }));
    expect(getPendingQuadrants(aiAnnex(full, P, profile, false).empires[P]!)).toBeGreaterThan(0);
  });

  it('beim Bestellen: ganze Flotte bestellt, fehlendes Titanium zugekauft', () => {
    const orderTick = NEWBIE_PROTECTION_TICKS - planOf(game(0)).orderTicks;
    const s = game(orderTick, { resources: { credits: 5_000_000, titanium: 0, nexium: 0 } });
    expect(toOrderOf(s)).toBeLessThanOrEqual(0);
    const after = aiBuildShips(s, P, profile);
    expect(after.empires[P]!.shipQueue.length).toBeGreaterThan(0);
    expect(Object.keys(planOf(after).ships)).toHaveLength(0);
  });

  it('ganze Schutzzeit: wächst ohne Forschung und Schiffe, bestellt eine Schiffsbauzeit vor Schutzende, Flotte zum Schutzende fertig', () => {
    let s = testGame({ players: ['terran:ai'] });
    const start = s.empires[P]!;
    let orderedAt: number | null = null;
    let orderTicks = 0;
    for (let t = 0; t < NEWBIE_PROTECTION_TICKS; t++) {
      if (orderedAt === null) orderTicks = planOf(s).orderTicks;
      s = runAiTurns(s);
      const e = s.empires[P]!;
      expect(e.activeResearch).toBeNull();
      if (orderedAt === null && e.shipQueue.length > 0) orderedAt = s.tick;
      s = advanceTick(s);
    }
    const end = s.empires[P]!;
    expect(end.quadrants).toBeGreaterThan(start.quadrants * 1.5);
    expect(end.buildings.spaceport).toBeGreaterThan(start.buildings.spaceport * 4);
    expect(orderedAt).toBe(NEWBIE_PROTECTION_TICKS - orderTicks);
    expect(shipCount(end)).toBeGreaterThan(0);
  });
});
