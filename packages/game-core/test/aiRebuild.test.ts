// Phase 144: Wiederaufbau-Plan nach einem Angriff und Aufklärung passend zum Angriff.
import { afterEach, describe, expect, it } from 'vitest';
import {
  aiAnnex,
  aiAttack,
  aiAttackReadyIn,
  aiBuildShips,
  aiEstimatedDefense,
  aiFreshIntel,
  aiPlannedReconTarget,
  aiRebuildDefense,
  aiRebuildPlan,
  aiResearch,
  aiSpy,
} from '../src/ai';
import { getAiRebuild, recordAiRebuild } from '../src/aiRebuild';
import { getDefensePower } from '../src/combat';
import { AI_PROFILES, AI_REBUILD, AI_RECON, SHIPS } from '../src/constants';
import { getSpyShipType } from '../src/espionage';
import { getShipCost } from '../src/modifiers';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, Fleet, GameState } from '../src/types';
import { testGame, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const profile = AI_PROFILES.drakonid;
const RICH = { credits: 50_000_000, titanium: 5_000_000, nexium: 100_000 };

/** A ist eine reiche Drakoniden-KI ohne Schiffe; B (Terraner) und C (Nyxari) sind Spieler. */
function aiGame(): GameState {
  let s = testGame({ seed: 7, players: ['drakonid', 'terran', 'nyxari'], protectionOver: true });
  s = updateEmpire(s, A, (e) => ({ ...e, isAI: true, ships: {}, resources: { ...RICH } }));
  s = updateEmpire(s, B, (e) => ({ ...e, ships: {} }));
  return updateEmpire(s, C, (e) => ({ ...e, ships: {} }));
}

/** A hat sich vor `age` Ticks einen Angriff der Kraft `attackPower` gemerkt. */
function attacked(s: GameState, attackPower: number, age = 0): GameState {
  return updateEmpire(s, A, (e) => ({ ...e, aiRebuild: { tick: s.tick - age, attackPower } }));
}

function withFleet(s: GameState, fleet: Partial<Fleet>): GameState {
  return updateEmpire(s, A, (e) => ({
    ...e,
    fleets: [...e.fleets, { id: 900 + e.fleets.length, targetId: B, ships: { drakonidClawFighter: 1 }, phase: 'outbound', ticksLeft: 5, ...fleet }],
  }));
}

const saved = { rebuild: { ...AI_REBUILD }, recon: { ...AI_RECON } };
afterEach(() => {
  Object.assign(AI_REBUILD, saved.rebuild);
  Object.assign(AI_RECON, saved.recon);
});

describe('Angriff merken (recordAiRebuild)', () => {
  const ai = (): Empire => aiGame().empires[A]!;

  it('merkt sich die stärkere Angriffskraft, ein gleich starker oder stärkerer Angriff erneuert die Frist', () => {
    let e = recordAiRebuild(ai(), 5_000, 10);
    expect(e.aiRebuild).toEqual({ tick: 10, attackPower: 5_000 });
    e = recordAiRebuild(e, 3_000, 20);
    expect(e.aiRebuild).toEqual({ tick: 10, attackPower: 5_000 });
    e = recordAiRebuild(e, 5_000, 30);
    expect(e.aiRebuild).toEqual({ tick: 30, attackPower: 5_000 });
  });

  it('ein abgelaufener Angriff zählt nicht mehr, auch ein schwächerer ersetzt ihn', () => {
    const e = recordAiRebuild(ai(), 5_000, 10);
    const late = 10 + AI_REBUILD.memoryTicks + 1;
    expect(getAiRebuild(e, late)).toBeNull();
    expect(recordAiRebuild(e, 1_000, late).aiRebuild).toEqual({ tick: late, attackPower: 1_000 });
  });

  it('abgewehrte Angriffe nur mit onRepelled', () => {
    AI_REBUILD.onRepelled = true;
    expect(recordAiRebuild(ai(), 5_000, 10, false).aiRebuild).toEqual({ tick: 10, attackPower: 5_000 });
    AI_REBUILD.onRepelled = false;
    expect(recordAiRebuild(ai(), 5_000, 10, false).aiRebuild).toBeUndefined();
    expect(recordAiRebuild(ai(), 5_000, 10, true).aiRebuild).toEqual({ tick: 10, attackPower: 5_000 });
  });

  it('nur für KI-Imperien und nur, wenn der Plan eingeschaltet ist', () => {
    expect(recordAiRebuild({ ...ai(), isAI: false }, 5_000, 10).aiRebuild).toBeUndefined();
    AI_REBUILD.enabled = false;
    expect(recordAiRebuild(ai(), 5_000, 10).aiRebuild).toBeUndefined();
  });

  it('der Kampf im Tick trägt die Angriffskraft aus dem Bericht beim KI-Verteidiger ein', () => {
    let s = aiGame();
    s = updateEmpire(s, B, (e) => ({
      ...e,
      fleets: [{ id: 1, targetId: A, ships: { terranBattlecruiser: 200 }, phase: 'outbound', ticksLeft: 1 }],
    }));
    s = advanceTick(s);
    const report = s.events.find((e) => e.type === 'COMBAT' && e.empireId === A);
    expect(report?.type === 'COMBAT' ? report.report.attackPower : 0).toBeGreaterThan(0);
    expect(s.empires[A]!.aiRebuild?.attackPower).toBeCloseTo(report?.type === 'COMBAT' ? report.report.attackPower : 0, -1);
  });
});

describe('Wiederaufbau-Plan (aiRebuildPlan)', () => {
  it('ohne gemerkten Angriff oder bei genug Abwehr kein Plan', () => {
    const s = aiGame();
    expect(aiRebuildPlan(s, s.empires[A]!, profile)).toBeNull();
    const armed = updateEmpire(s, A, (e) => ({ ...e, ships: { drakonidScaleFrigate: 10 } }));
    const weak = attacked(armed, 1);
    expect(aiRebuildPlan(weak, weak.empires[A]!, profile)).toBeNull();
  });

  it('deckt margin × Angriffskraft mit dem günstigsten Verteidigungsschiff', () => {
    const attack = getDefensePower(aiGame().empires[A]!) + 3_000;
    const s = attacked(aiGame(), attack);
    const plan = aiRebuildPlan(s, s.empires[A]!, profile)!;
    expect(plan).not.toBeNull();
    expect(plan.missingDefense).toBeCloseTo(attack * AI_REBUILD.margin - aiRebuildDefense(s.empires[A]!));
    expect(SHIPS[plan.shipType].defense).toBeGreaterThan(0);
    const power = (aiRebuildDefense({ ...s.empires[A]!, ships: { [plan.shipType]: plan.count } }) - aiRebuildDefense(s.empires[A]!));
    expect(power).toBeGreaterThanOrEqual(plan.missingDefense);
  });

  it('Ziel ist gedeckelt: Grundverteidigung + maxTargetFactor × Flottenziel', () => {
    const s = attacked(aiGame(), 1e12);
    const e = s.empires[A]!;
    const plan = aiRebuildPlan(s, e, profile)!;
    const cap = getDefensePower({ ...e, ships: {} }) + AI_REBUILD.maxTargetFactor * e.quadrants * profile.fleetPowerPerQuadrant;
    expect(plan.missingDefense).toBeCloseTo(cap - aiRebuildDefense(e));
  });

  it('Schiffe im Bau und heimkehrende Flotten zählen mit, ausfliegende nicht', () => {
    const s = aiGame();
    const base = aiRebuildDefense(s.empires[A]!);
    const queued = updateEmpire(s, A, (e) => ({ ...e, shipQueue: [{ shipType: 'drakonidScaleFrigate', count: 10, ticksLeft: 5 } as Empire['shipQueue'][number]] }));
    expect(aiRebuildDefense(queued.empires[A]!)).toBeGreaterThan(base);
    const returning = withFleet(s, { ships: { drakonidScaleFrigate: 10 }, phase: 'returning' });
    expect(aiRebuildDefense(returning.empires[A]!)).toBeCloseTo(aiRebuildDefense(queued.empires[A]!));
    const outbound = withFleet(s, { ships: { drakonidScaleFrigate: 10 }, phase: 'outbound' });
    expect(aiRebuildDefense(outbound.empires[A]!)).toBeCloseTo(base);
  });

  it('abgelaufen oder abgeschaltet: kein Plan', () => {
    const attack = getDefensePower(aiGame().empires[A]!) * 10;
    const old = attacked(aiGame(), attack, AI_REBUILD.memoryTicks + 1);
    expect(aiRebuildPlan(old, old.empires[A]!, profile)).toBeNull();
    AI_REBUILD.enabled = false;
    const s = attacked(aiGame(), attack);
    expect(aiRebuildPlan(s, s.empires[A]!, profile)).toBeNull();
  });
});

describe('Wiederaufbau im KI-Zug', () => {
  const attack = () => getDefensePower(aiGame().empires[A]!) + 3_000;

  it('bestellt die geplanten Verteidigungsschiffe', () => {
    const s = attacked(aiGame(), attack());
    const plan = aiRebuildPlan(s, s.empires[A]!, profile)!;
    const after = aiBuildShips(s, A, profile);
    const ordered = after.empires[A]!.shipQueue.filter((o) => o.shipType === plan.shipType).reduce((n, o) => n + o.count, 0);
    expect(ordered).toBe(plan.count);
    expect(aiRebuildPlan(after, after.empires[A]!, profile)).toBeNull();
  });

  it('kauft fehlendes Titanium zu, statt am Titanium zu scheitern', () => {
    let s = attacked(aiGame(), attack());
    s = updateEmpire(s, A, (e) => ({ ...e, resources: { ...e.resources, titanium: 0 } }));
    const plan = aiRebuildPlan(s, s.empires[A]!, profile)!;
    expect(getShipCost(s.empires[A]!, plan.shipType, 1).titanium).toBeGreaterThan(0);
    const after = aiBuildShips(s, A, profile);
    expect(after.empires[A]!.shipQueue.some((o) => o.shipType === plan.shipType)).toBe(true);
  });

  it('solange etwas fehlt: keine Annexion, keine neue Forschung, kein Angriff', () => {
    let s = attacked(aiGame(), attack());
    s = updateEmpire(s, A, (e) => ({ ...e, ships: { drakonidWyrmDreadnought: 5 } }));
    s = withKnownIntel(s, A);
    const greedy = { ...profile, attackChancePerTick: 1, annexBudgetShare: 1 };
    expect(aiAnnex(s, A, greedy, true).empires[A]!.annexQueue ?? []).toEqual(s.empires[A]!.annexQueue ?? []);
    expect(aiResearch(s, A, greedy).empires[A]!.activeResearch).toBe(s.empires[A]!.activeResearch);
    expect(aiAttack(s, A, greedy).empires[A]!.fleets).toHaveLength(0);
    // ohne Plan greift dieselbe KI an
    const calm = updateEmpire(s, A, (e) => ({ ...e, aiRebuild: undefined }));
    expect(aiAttack(calm, A, greedy).empires[A]!.fleets.length).toBeGreaterThan(0);
  });
});

describe('Aufklärung passend zum Angriff', () => {
  /** A hat Angriffsschiffe und Spione, keine Berichte. */
  function readyGame(): GameState {
    const spy = getSpyShipType('drakonid');
    return updateEmpire(aiGame(), A, (e) => ({ ...e, ships: { drakonidWyrmDreadnought: 40, [spy]: 10 } }));
  }

  it('Bereitschaft: sofort mit freiem Platz, sonst bis die erste Flotte zurück ist', () => {
    const s = readyGame();
    const one = { ...profile, maxAttackFleets: 1 };
    expect(aiAttackReadyIn(s.empires[A]!, one)).toBe(0);
    const out = withFleet(withFleet(s, { phase: 'returning', ticksLeft: 7 }), { phase: 'returning', ticksLeft: 3 });
    expect(aiAttackReadyIn(out.empires[A]!, { ...profile, maxAttackFleets: 2 })).toBe(3);
    const spies = withFleet(s, { phase: 'returning', ticksLeft: 3, mission: 'recon' });
    expect(aiAttackReadyIn(spies.empires[A]!, one)).toBe(0);
  });

  it('ohne Bericht klärt die KI ein Ziel auf, ohne zu würfeln', () => {
    const s = readyGame();
    const target = aiPlannedReconTarget(s, A, profile);
    expect([B, C]).toContain(target);
    const after = aiSpy(s, A, { ...profile, spyChancePerTick: 0 });
    expect(after.empires[A]!.fleets.some((f) => f.mission === 'recon' && f.targetId === target)).toBe(true);
  });

  it('Ziele mit Racherecht zuerst', () => {
    const s = updateEmpire(readyGame(), A, (e) => ({ ...e, revengeUntilByTarget: { [C]: 1_000_000 } }));
    expect(aiPlannedReconTarget(s, A, profile)).toBe(C);
  });

  it('kein Plan, wenn ein frischer Bericht für einen lohnenden Angriff reicht', () => {
    const s = withKnownIntel(readyGame(), A);
    expect(aiPlannedReconTarget(s, A, profile)).toBeNull();
  });

  it('ein Bericht, der bis zur Bereitschaft veraltet, zählt nicht', () => {
    const s = readyGame();
    const old = withKnownIntel(s, A, undefined, s.tick - 59);
    expect(aiPlannedReconTarget(old, A, profile)).not.toBeNull();
  });

  it('ein Bericht gilt nicht mehr, wenn das Ziel seitdem eine Verteidigung verloren hat', () => {
    const s = withKnownIntel(readyGame(), A, [B], 100);
    const at = { ...s, tick: 110 };
    expect(aiFreshIntel(at, at.empires[A]!, B)).toBeDefined();
    const lost = updateEmpire(at, B, (e) => ({ ...e, lostDefenseTicks: [105] }));
    expect(aiFreshIntel(lost, lost.empires[A]!, B)).toBeUndefined();
    const before = updateEmpire(at, B, (e) => ({ ...e, lostDefenseTicks: [95] }));
    expect(aiFreshIntel(before, before.empires[A]!, B)).toBeDefined();
    AI_RECON.enabled = false;
    expect(aiFreshIntel(lost, lost.empires[A]!, B)).toBeDefined();
  });

  it('kein Plan, wenn die Flotte erst später bereit ist, ohne Angriffsschiffe, abgeschaltet oder im Wiederaufbau', () => {
    const s = readyGame();
    const busy = withFleet(s, { phase: 'returning', ticksLeft: AI_RECON.leadTicks + 1 });
    expect(aiPlannedReconTarget(busy, A, { ...profile, maxAttackFleets: 1 })).toBeNull();
    const unarmed = updateEmpire(s, A, (e) => ({ ...e, ships: { [getSpyShipType('drakonid')]: 10 } }));
    expect(aiPlannedReconTarget(unarmed, A, profile)).toBeNull();
    const rebuilding = attacked(s, getDefensePower(s.empires[A]!) * 10);
    expect(aiPlannedReconTarget(rebuilding, A, profile)).toBeNull();
    AI_RECON.enabled = false;
    expect(aiPlannedReconTarget(s, A, profile)).toBeNull();
  });
});

describe('Schätzung eines Ziels im Wiederaufbau', () => {
  /** A kennt B aus einem Bericht von Tick 100 (jetzt 105): daheim Fregatten, eine Angriffsflotte unterwegs. */
  function known(withShips: boolean, lostAt?: number): GameState {
    let s = { ...aiGame(), tick: 105 };
    s = updateEmpire(s, B, (e) => ({ ...e, ships: { terranLineCruiser: 50 }, lostDefenseTicks: lostAt === undefined ? [] : [lostAt] }));
    const b = s.empires[B]!;
    const intel = {
      resources: { ...b.resources },
      quadrants: b.quadrants,
      buildings: { ...b.buildings },
      research: { ...b.research },
      ...(withShips
        ? { ships: { terranLineCruiser: 50 }, fleets: [{ targetId: C, ships: { terranLineCruiser: 30 }, phase: 'returning' as const, arrivalTick: 110 }] }
        : {}),
    };
    return updateEmpire(s, A, (e) => ({ ...e, knownIntel: { [B]: { tick: 100, intel } } }));
  }

  it('Angriffsflotten aus dem Bericht zählen daheim, wenn das Ziel kürzlich eine Verteidigung verloren hat', () => {
    const calm = known(true);
    const rebuilding = known(true, 95);
    const before = aiEstimatedDefense(calm, calm.empires[A]!, B)!;
    const after = aiEstimatedDefense(rebuilding, rebuilding.empires[A]!, B)!;
    expect(after).toBeGreaterThan(before);
    AI_REBUILD.enabled = false;
    expect(aiEstimatedDefense(rebuilding, rebuilding.empires[A]!, B)).toBeCloseTo(before);
  });

  it('ohne Schiffe im Bericht schätzt die KI bei einem Ziel im Wiederaufbau die ganze Flotte daheim', () => {
    const calm = known(false);
    const rebuilding = known(false, 95);
    expect(aiEstimatedDefense(rebuilding, rebuilding.empires[A]!, B)!).toBeGreaterThan(aiEstimatedDefense(calm, calm.empires[A]!, B)!);
  });
});
