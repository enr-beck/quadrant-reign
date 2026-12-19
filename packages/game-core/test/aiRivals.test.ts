// Phase 149: KI reagiert auf Rivalen, die ihr bei den Quadranten enteilen.
import { afterEach, describe, expect, it } from 'vitest';
import { aiAnnex, aiAttack, aiPlannedReconTarget, chooseSpyTarget } from '../src/ai';
import { getQuadrantGrowth, getRunawayRivals } from '../src/aiRivals';
import { AI_PROFILES, AI_PURSUIT, SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import { getSpyShipType } from '../src/espionage';
import { getEmpireScore } from '../src/protection';
import { getFreeQuadrants } from '../src/modifiers';
import { updateEmpire } from '../src/state';
import type { EmpireId, EmpireSample, GameState } from '../src/types';
import { testGame, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const profile = AI_PROFILES.drakonid;
const OWN_QUADRANTS = 200;
const RIVAL_QUADRANTS = 400;
const RIVAL_BEFORE = 300;
/** Füllschiff für die Punkte des Rivalen: bringt Punkte, aber möglichst wenig Verteidigung */
const FILLER = SHIP_TYPE_IDS.filter((t) => SHIPS[t].race === 'nyxari' && SHIPS[t].kind === 'combat').sort((a, b) => SHIPS[a].defense - SHIPS[b].defense)[0]!;

/** Setzt den Verlauf: vor growthTicks hatte das Imperium `before` Quadranten. */
function withGrowth(s: GameState, id: EmpireId, before: number): GameState {
  const sample: EmpireSample = { points: 0, rank: 1, quadrants: before, credits: 0, titanium: 0 };
  return updateEmpire(s, id, (e) => ({
    ...e,
    history: [...Array.from({ length: AI_PURSUIT.growthTicks }, () => sample), { ...sample, quadrants: e.quadrants }],
  }));
}

/** Gibt C so viele Schiffe, dass es etwa `ratio` × die Punkte von A hat. */
function withScoreRatio(s: GameState, ratio: number): GameState {
  const target = getEmpireScore(s.empires[A]!) * ratio;
  const scoreWith = (n: number) => getEmpireScore({ ...s.empires[C]!, ships: { [FILLER]: n } });
  const perShip = (scoreWith(1_000) - scoreWith(0)) / 1_000;
  const count = Math.max(0, Math.ceil((target - scoreWith(0)) / perShip));
  return updateEmpire(s, C, (e) => ({ ...e, ships: { [FILLER]: count } }));
}

/** A ist eine KI mit Flotte; C hat doppelt so viele Quadranten bei wenig mehr Punkten und ist von 300 auf 400 gewachsen. */
function chase(): GameState {
  const spy = getSpyShipType('drakonid');
  let s = testGame({ seed: 7, players: ['drakonid', 'terran', 'nyxari'], protectionOver: true });
  s = updateEmpire(s, A, (e) => ({
    ...e,
    isAI: true,
    quadrants: OWN_QUADRANTS,
    ships: { drakonidWyrmDreadnought: 300, [spy]: 10 },
    resources: { credits: 50_000_000, titanium: 5_000_000, nexium: 100_000 },
  }));
  s = updateEmpire(s, B, (e) => ({ ...e, quadrants: OWN_QUADRANTS, ships: {} }));
  s = updateEmpire(s, C, (e) => ({ ...e, quadrants: RIVAL_QUADRANTS, ships: {} }));
  s = withScoreRatio(s, 1.2);
  return withGrowth(withGrowth(withGrowth(s, A, OWN_QUADRANTS), B, OWN_QUADRANTS), C, RIVAL_BEFORE);
}

const saved = { ...AI_PURSUIT };
afterEach(() => {
  Object.assign(AI_PURSUIT, saved);
});

describe('Enteilte Rivalen (getRunawayRivals)', () => {
  it('erkennt viel mehr Quadranten, starkes Wachstum und kleinen Punkteabstand', () => {
    const s = chase();
    expect(getEmpireScore(s.empires[C]!)).toBeGreaterThan(getEmpireScore(s.empires[A]!));
    expect([...getRunawayRivals(s, A)]).toEqual([C]);
    expect(getRunawayRivals(s, C).size).toBe(0);
  });

  it('nicht ohne starkes Wachstum, ohne Verlauf oder wenn die KI selbst schneller wächst', () => {
    const s = chase();
    expect(getRunawayRivals(withGrowth(s, C, RIVAL_QUADRANTS), A).size).toBe(0);
    expect(getRunawayRivals(updateEmpire(s, C, (e) => ({ ...e, history: e.history.slice(-5) })), A).size).toBe(0);
    expect(getRunawayRivals(withGrowth(s, A, OWN_QUADRANTS / 2), A).size).toBe(0);
  });

  it('nicht bei zu großem Punkteabstand, weniger Punkten oder kleinem Quadrantenabstand', () => {
    const s = chase();
    expect(getRunawayRivals(withScoreRatio(s, AI_PURSUIT.maxScoreRatio * 1.1), A).size).toBe(0);
    const strong = updateEmpire(s, A, (e) => ({ ...e, ships: { drakonidWyrmDreadnought: 100_000 } }));
    expect(getEmpireScore(strong.empires[A]!)).toBeGreaterThan(getEmpireScore(strong.empires[C]!));
    expect(getRunawayRivals(strong, A).size).toBe(0);
    const close = withGrowth(updateEmpire(s, A, (e) => ({ ...e, quadrants: 390 })), A, 390);
    expect(getRunawayRivals(withScoreRatio(close, 1.2), A).size).toBe(0);
  });

  it('nicht, wenn abgeschaltet', () => {
    AI_PURSUIT.enabled = false;
    expect(getRunawayRivals(chase(), A).size).toBe(0);
  });

  it('nicht bei Verbündeten', () => {
    const s = chase();
    const alliances = [{ id: 'alliance-1', members: [A, C] }] as unknown as GameState['alliances'];
    expect(getRunawayRivals({ ...s, alliances }, A).size).toBe(0);
  });

  it('Wachstum: Faktor über die letzten Ticks, 1 bei zu kurzem Verlauf', () => {
    const c = chase().empires[C]!;
    expect(getQuadrantGrowth(c, AI_PURSUIT.growthTicks)).toBeCloseTo(RIVAL_QUADRANTS / RIVAL_BEFORE);
    expect(getQuadrantGrowth(c, AI_PURSUIT.growthTicks + 1)).toBe(1);
  });
});

describe('Reaktion der KI', () => {
  it('annektiert mit den Werten des Expansionsschubs, auch wenn Gegner je Quadrant stark sind', () => {
    // B hat viele Punkte je Quadrant und hebt damit den normalen Expansionsschub (Phase 82) auf
    // A hat 30 % freie Quadranten: zu viel für normales Annektieren, wenig genug für den Schub
    let s = updateEmpire(chase(), B, (e) => ({ ...e, ships: { terranLineCruiser: 100_000 } }));
    s = updateEmpire(s, A, (e) => ({ ...e, buildings: { ...e.buildings, spaceport: e.buildings.spaceport + getFreeQuadrants(e) - OWN_QUADRANTS * 0.3 }, ships: { drakonidWyrmDreadnought: 5_000 } }));
    s = withScoreRatio(s, 1.2);
    const withRush = aiAnnex(s, A, profile, true);
    const without = aiAnnex(s, A, profile, false);
    expect(withRush).not.toEqual(without);
    expect(aiAnnex(s, A, profile)).toEqual(withRush);
    AI_PURSUIT.enabled = false;
    expect(aiAnnex(s, A, profile)).toEqual(without);
  });

  it('klärt den Rivalen auf, auch wenn ein anderes Ziel schon lohnt', () => {
    const s = withKnownIntel(chase(), A, [B]);
    expect(aiPlannedReconTarget(s, A, profile)).toBe(C);
    AI_PURSUIT.enabled = false;
    expect(aiPlannedReconTarget(s, A, profile)).toBeNull();
  });

  it('klärt den Rivalen zuerst auf, Racherecht geht vor', () => {
    const s = chase();
    expect(aiPlannedReconTarget(s, A, profile)).toBe(C);
    expect(chooseSpyTarget(s, A, profile, 'recon')).toBe(C);
    const revenge = updateEmpire(s, A, (e) => ({ ...e, revengeUntilByTarget: { [B]: 1_000_000 } }));
    expect(aiPlannedReconTarget(revenge, A, profile)).toBe(B);
  });

  it('sabotiert den Rivalen, auch wenn er keine Gefahr ist', () => {
    // A hat weit mehr Verteidigung, als die Schiffe des Rivalen angreifen können
    const s = withKnownIntel(updateEmpire(chase(), C, (e) => ({ ...e, ships: {}, buildings: { ...e.buildings, spaceport: 390 } })), A);
    expect([...getRunawayRivals(s, A)]).toEqual([C]);
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBe(C);
    AI_PURSUIT.enabled = false;
    expect(chooseSpyTarget(s, A, profile, 'sabotage')).toBeNull();
  });

  it('greift den Rivalen vor einem schwächeren Ziel an, Racherecht bleibt davor', () => {
    const eager = { ...profile, attackChancePerTick: 1, attackMargin: 0 };
    const target = (g: GameState) => aiAttack(g, A, eager).empires[A]!.fleets[0]?.targetId;
    const s = withKnownIntel(chase(), A);
    expect(target(s)).toBe(C);
    expect(target(updateEmpire(s, A, (e) => ({ ...e, revengeUntilByTarget: { [B]: 1_000_000 } })))).toBe(B);
    AI_PURSUIT.enabled = false;
    expect(target(s)).toBe(B);
  });
});
