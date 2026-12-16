// Phase 143: KI im Anfängerschutz – Aufbau (nur Raumhäfen und Minen, keine Schiffe, Annexion ohne Flottenbedingung),
// Vorbereitung (Docks, Konstruktionshallen, fehlende Minen vor Raumhäfen; noch keine Schiffe), Aufrüsten (Schiffe mit
// vollem Budget) bis Schutzende.
import { describe, expect, it } from 'vitest';
import {
  aiAnnex,
  aiArmamentTicks,
  aiBuild,
  aiBuildingTargets,
  aiBuildShips,
  aiBuildupAnnex,
  aiInBuildup,
  aiPrepareExtraMines,
  aiPrepareTicks,
  aiProtectionStage,
  runAiTurns,
} from '../src/ai';
import { applyAction } from '../src/actions';
import {
  AI_BUILDUP_ANNEX_MAX_GROWTH_PER_TURN,
  AI_BUILDUP_ARMAMENT_EXTRA_TICKS,
  AI_BUILDUP_MAX_MINE_SHARE,
  AI_PROFILES,
  ANNEX_TICKS,
  BUILDING_IDS,
  NEWBIE_PROTECTION_TICKS,
  STANDARD_BUILD_TICKS,
} from '../src/constants';
import { getBuildingTicks, getFreeQuadrants, getPendingQuadrants } from '../src/modifiers';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { BuildingId, Empire, GameState } from '../src/types';
import { testGame } from './helpers';

const P = 'empire-01';
const profile = AI_PROFILES.terran;
const RICH = { credits: 10_000_000, titanium: 1_000_000, nexium: 0 };

/** KI (Terraner) bei `tick`, reich, ohne Schiffe. */
function game(tick: number, patch: Partial<Empire> = {}): GameState {
  return testGame({ players: ['terran:ai'], tick, empires: { [P]: { resources: RICH, ships: {}, ...patch } } });
}

// Terraner: Standard-Bauzeiten
const armamentLeft = aiArmamentTicks(game(0).empires[P]!);
const prepareLeft = aiPrepareTicks(game(0).empires[P]!);
const prepareTick = NEWBIE_PROTECTION_TICKS - prepareLeft;
const armamentTick = NEWBIE_PROTECTION_TICKS - armamentLeft;
const queued = (e: Empire, b: BuildingId) => e.buildQueue.filter((o) => o.building === b).reduce((sum, o) => sum + o.count, 0);
const shipCount = (e: Empire) => Object.values(e.ships).reduce((a, b) => a + (b ?? 0), 0);

describe('KI im Anfängerschutz (Phase 143)', () => {
  it('Stufen nach verbleibendem Schutz; vorzeitiges Schutzende heißt normal', () => {
    const e = game(0).empires[P]!;
    const stage = (tick: number) => aiProtectionStage(game(tick), e);
    expect([0, prepareTick - 1].map(stage)).toEqual(['buildup', 'buildup']);
    expect([prepareTick, armamentTick - 1].map(stage)).toEqual(['prepare', 'prepare']);
    expect([armamentTick, NEWBIE_PROTECTION_TICKS - 1].map(stage)).toEqual(['armament', 'armament']);
    expect(stage(NEWBIE_PROTECTION_TICKS)).toBe('normal');
    expect([0, armamentTick - 1, armamentTick].map((t) => aiInBuildup(game(t), e))).toEqual([true, true, false]);
    const ended = applyAction(game(0), { type: 'END_PROTECTION', empireId: P });
    expect(aiProtectionStage(ended, ended.empires[P]!)).toBe('normal');
  });

  it('Zeitpunkte aus den Bauzeiten: Schiffe bis Schutzende fertig, Hallen vor dem Aufrüsten; schnellere Rassen später', () => {
    // Terraner: stärkste Kampfschiffe brauchen höchstens die Standard-Bauzeit
    expect(armamentLeft - AI_BUILDUP_ARMAMENT_EXTRA_TICKS).toBeGreaterThan(0);
    expect(armamentLeft - AI_BUILDUP_ARMAMENT_EXTRA_TICKS).toBeLessThanOrEqual(STANDARD_BUILD_TICKS);
    expect(prepareLeft - armamentLeft).toBe(getBuildingTicks(game(0).empires[P]!, 'constructionHall'));
    // Sylph bauen Schiffe und Gebäude schneller und bleiben länger im Aufbau
    const sylph = testGame({ players: ['sylph:ai'] }).empires[P]!;
    expect(aiArmamentTicks(sylph)).toBeLessThan(armamentLeft);
    expect(aiPrepareTicks(sylph) - aiArmamentTicks(sylph)).toBe(getBuildingTicks(sylph, 'constructionHall'));
    // Forschung für schnelleren Schiffsbau verschiebt das Aufrüsten nach hinten
    const faster = { ...game(0).empires[P]!, research: { ...game(0).empires[P]!.research, modularShipyards: 1 } };
    expect(aiArmamentTicks(faster)).toBeLessThan(armamentLeft);
  });

  it('Aufbau: andere Einrichtungen bleiben, der Rest geht an Raumhäfen und höchstens 20 % Minen', () => {
    const s = game(0, { quadrants: 200 });
    const withDocks = updateEmpire(s, P, (e) => ({ ...e, buildings: { ...e.buildings, dock: 3 } }));
    const e = withDocks.empires[P]!;
    const targets = aiBuildingTargets(e, profile, s.markets.titanium.referencePrice, 'buildup');
    for (const b of BUILDING_IDS) if (b !== 'spaceport' && b !== 'titaniumMine') expect(targets[b]).toBe(e.buildings[b]);
    expect(targets.spaceport + targets.titaniumMine).toBeCloseTo(200 - 3);
    expect(targets.titaniumMine / (targets.spaceport + targets.titaniumMine)).toBeLessThanOrEqual(AI_BUILDUP_MAX_MINE_SHARE + 1e-9);
    const kinds = new Set(aiBuild(game(0, { quadrants: 300 }), P, profile).empires[P]!.buildQueue.map((o) => o.building));
    expect([...kinds].every((b) => b === 'spaceport' || b === 'titaniumMine')).toBe(true);
  });

  it('Vorbereitung: Konstruktionshallen und fehlende Minen vor Raumhäfen, keine anderen Einrichtungen', () => {
    // wenig Titanium, viele Credits: Minen fehlen für die Flotte
    const s = game(prepareTick, { quadrants: 300, resources: { credits: 5_000_000, titanium: 0, nexium: 0 } });
    const e = s.empires[P]!;
    const extra = aiPrepareExtraMines(e, profile, prepareLeft);
    expect(extra).toBeGreaterThan(0);
    const targets = aiBuildingTargets(e, profile, s.markets.titanium.referencePrice, 'prepare', prepareLeft);
    expect(targets.titaniumMine).toBeGreaterThan(e.buildings.titaniumMine);
    for (const b of ['scoutStation', 'naniteFactory', 'undergroundHangar', 'intelligenceCenter', 'resourceBunker'] as const) expect(targets[b]).toBe(e.buildings[b]);
    const after = aiBuild(s, P, profile).empires[P]!;
    const order = after.buildQueue.map((o) => o.building);
    const hallsMissing = targets.constructionHall > e.buildings.constructionHall;
    expect(order[0]).toBe(hallsMissing ? 'constructionHall' : 'titaniumMine');
    expect(order.indexOf('titaniumMine')).toBeLessThan(order.includes('spaceport') ? order.indexOf('spaceport') : Infinity);
    expect(queued(after, 'scoutStation') + queued(after, 'naniteFactory')).toBe(0);
    // reichlich Titanium: keine zusätzlichen Minen
    expect(aiPrepareExtraMines(game(prepareTick, { quadrants: 300 }).empires[P]!, profile, prepareLeft)).toBe(0);
  });

  it('Minen-Bedarf nur für den Teil der Flotte, den die Credits bis Schutzende bezahlen', () => {
    const poor = game(prepareTick, { quadrants: 300, resources: { credits: 0, titanium: 0, nexium: 0 } }).empires[P]!;
    const rich = game(prepareTick, { quadrants: 300, resources: { credits: 50_000_000, titanium: 0, nexium: 0 } }).empires[P]!;
    expect(aiPrepareExtraMines(poor, profile, prepareLeft)).toBeLessThan(aiPrepareExtraMines(rich, profile, prepareLeft));
  });

  it('aiBuildShips: im Aufbau und in der Vorbereitung keine Schiffe, beim Aufrüsten mit vollem Budget', () => {
    expect(aiBuildShips(game(0), P, profile).empires[P]!.shipQueue).toHaveLength(0);
    expect(aiBuildShips(game(prepareTick), P, profile).empires[P]!.shipQueue).toHaveLength(0);
    // gleich reich: beim Aufrüsten mehr Schiffe als nach Schutzende (shipBudgetShare < 1)
    const capped = (tick: number) => game(tick, { quadrants: 2_000, resources: { credits: 400_000, titanium: 1_000_000, nexium: 0 } });
    const count = (s: GameState) => aiBuildShips(s, P, profile).empires[P]!.shipQueue.reduce((sum, o) => sum + o.count, 0);
    expect(count(capped(armamentTick))).toBeGreaterThan(count(capped(NEWBIE_PROTECTION_TICKS)));
    expect(count(capped(NEWBIE_PROTECTION_TICKS))).toBeGreaterThan(0);
  });

  it('aiAnnex: ohne Flotte, früher und bis zum Aufbau-Deckel, solange neue Quadranten vor dem Aufrüsten ankommen', () => {
    const lastBuildupAnnex = NEWBIE_PROTECTION_TICKS - armamentLeft - ANNEX_TICKS - 1;
    expect(aiBuildupAnnex(game(lastBuildupAnnex), game(0).empires[P]!)).toBe(true);
    expect(aiBuildupAnnex(game(lastBuildupAnnex + 1), game(0).empires[P]!)).toBe(false);
    // 30 % der Quadranten frei: normal (20 %) noch kein Kauf, im Aufbau (40 %) schon
    const withFree = (tick: number) =>
      updateEmpire(game(tick), P, (e) => {
        const built = e.quadrants - Math.round(e.quadrants * 0.3);
        return { ...e, buildings: { ...e.buildings, spaceport: built - e.buildings.titaniumMine } };
      });
    const s = withFree(0);
    expect(getFreeQuadrants(s.empires[P]!)).toBe(15);
    expect(getPendingQuadrants(aiAnnex(s, P, profile, false).empires[P]!)).toBe(Math.floor(s.empires[P]!.quadrants * AI_BUILDUP_ANNEX_MAX_GROWTH_PER_TURN));
    const later = withFree(lastBuildupAnnex + 1);
    expect(aiAnnex(later, P, profile, false)).toBe(later);
  });

  it('ganze Schutzzeit: wächst ohne Schiffe, Hallen vor dem Aufrüsten fertig, Schiffe zum Schutzende', () => {
    let s = testGame({ players: ['terran:ai'] });
    const start = s.empires[P]!;
    for (let t = 0; t < prepareTick; t++) s = advanceTick(runAiTurns(s));
    const built = s.empires[P]!;
    expect(built.quadrants + getPendingQuadrants(built)).toBeGreaterThan(start.quadrants);
    expect(built.buildings.spaceport).toBeGreaterThan(start.buildings.spaceport * 2);
    for (const b of BUILDING_IDS) if (b !== 'spaceport' && b !== 'titaniumMine') expect(built.buildings[b] + queued(built, b)).toBe(start.buildings[b]);
    for (let t = prepareTick; t < armamentTick; t++) s = advanceTick(runAiTurns(s));
    const prepared = s.empires[P]!;
    expect(prepared.shipQueue).toHaveLength(0);
    expect(shipCount(prepared)).toBe(0);
    expect(prepared.buildings.constructionHall).toBeGreaterThan(0);
    for (let t = armamentTick; t < NEWBIE_PROTECTION_TICKS; t++) s = advanceTick(runAiTurns(s));
    expect(shipCount(s.empires[P]!)).toBeGreaterThan(0);
  });
});
