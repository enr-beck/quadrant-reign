// Phase 139: Flotten-Rücklage der KI – Flottenanteil aus dem Profil, Höchstzahl gleichzeitiger Angriffsflotten,
// kein Angriff bei bemerkter feindlicher Flotte im Anflug.
import { describe, expect, it } from 'vitest';
import { aiAttack, aiAttackFleetsOut, aiThreatSpotted, chooseAttackFleet } from '../src/ai';
import { getAiProfile } from '../src/aiStrategy';
import { AI_PROFILES, AI_STRATEGIES } from '../src/constants';
import { updateEmpire } from '../src/state';
import type { Fleet, GameEvent, GameState } from '../src/types';
import { testGame, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';

/** A (KI, Drakoniden) kann B und C angreifen; beide ohne Flotte. */
function aiGame(): GameState {
  let s = testGame({
    seed: 3,
    players: ['drakonid', 'terran', 'nyxari'],
    protectionOver: true,
    empires: { [A]: { ships: { drakonidWyrmDreadnought: 40, drakonidClawFighter: 10 } } },
  });
  s = updateEmpire(s, A, (e) => ({ ...e, isAI: true }));
  s = updateEmpire(s, B, (e) => ({ ...e, ships: {} }));
  s = updateEmpire(s, C, (e) => ({ ...e, ships: {} }));
  return withKnownIntel(s, A);
}

const always = { ...AI_PROFILES.drakonid, attackChancePerTick: 1 };

function withFleet(s: GameState, fleet: Partial<Fleet>): GameState {
  return updateEmpire(s, A, (e) => ({
    ...e,
    fleets: [...e.fleets, { id: 900 + e.fleets.length, targetId: B, ships: { drakonidClawFighter: 1 }, phase: 'outbound', ticksLeft: 5, ...fleet }],
  }));
}

function withThreat(s: GameState, threat: { arrivalTick: number; mission?: 'recon' }): GameState {
  const event = {
    id: s.nextEventId,
    tick: s.tick,
    empireId: A,
    type: 'THREAT_SPOTTED',
    attackerId: B,
    targetId: A,
    fleetId: 1,
    ships: { terranEscortFrigate: 50 },
    spotterId: A,
    ...threat,
  } as GameEvent;
  return { ...s, events: [...s.events, event], nextEventId: s.nextEventId + 1 };
}

describe('Flottenanteil aus dem Profil', () => {
  it('Standard schickt 80 %, Verteidigungsstrategie weniger, ein Anteil als Argument geht vor', () => {
    const s = aiGame();
    const e = s.empires[A]!;
    expect(getAiProfile(e).attackFleetShare).toBe(0.8);
    expect(chooseAttackFleet(e).drakonidClawFighter).toBe(8);
    const defense = { ...e, aiStrategy: 'defense' as const };
    expect(getAiProfile(defense).attackFleetShare).toBeCloseTo(0.8 * AI_STRATEGIES.defense.factors.attackFleetShare!);
    expect(chooseAttackFleet(defense).drakonidClawFighter).toBe(6);
    expect(chooseAttackFleet(e, 0.5).drakonidClawFighter).toBe(5);
  });

  it('Angriffsstrategie darf mehr Flotten gleichzeitig schicken, der Anteil bleibt höchstens 1', () => {
    const e = { ...aiGame().empires[A]!, aiStrategy: 'attack' as const };
    expect(getAiProfile(e).maxAttackFleets).toBeGreaterThan(AI_PROFILES.drakonid.maxAttackFleets);
    expect(getAiProfile(e).attackFleetShare).toBeLessThanOrEqual(1);
  });
});

describe('Höchstzahl gleichzeitiger Angriffsflotten', () => {
  it('kein zweiter Angriff, solange die erste Flotte unterwegs ist', () => {
    const first = aiAttack(aiGame(), A, always);
    expect(aiAttackFleetsOut(first.empires[A]!)).toBe(1);
    const second = aiAttack(first, A, always);
    expect(second.empires[A]!.fleets).toHaveLength(1);
  });

  it('auch eine heimkehrende Flotte zählt, Spione nicht', () => {
    const returning = withFleet(aiGame(), { phase: 'returning' });
    expect(aiAttack(returning, A, always).empires[A]!.fleets).toHaveLength(1);
    const spies = withFleet(aiGame(), { mission: 'recon', ships: { drakonidMistStalker: 1 } });
    expect(aiAttackFleetsOut(spies.empires[A]!)).toBe(0);
    expect(aiAttack(spies, A, always).empires[A]!.fleets).toHaveLength(2);
  });

  it('mit höherer Höchstzahl startet ein weiterer Angriff', () => {
    const out = withFleet(aiGame(), {});
    expect(aiAttack(out, A, { ...always, maxAttackFleets: 2 }).empires[A]!.fleets).toHaveLength(2);
  });
});

describe('Kein Angriff bei bemerkter Bedrohung', () => {
  it('eine gemeldete Angriffsflotte im Anflug hält die KI daheim', () => {
    const s = withThreat(aiGame(), { arrivalTick: aiGame().tick + 5 });
    expect(aiThreatSpotted(s, A)).toBe(true);
    expect(aiAttack(s, A, always).empires[A]!.fleets).toHaveLength(0);
  });

  it('nach der Ankunft, bei Spionen im Anflug oder abgeschaltet greift sie wieder an', () => {
    const arrived = withThreat(aiGame(), { arrivalTick: aiGame().tick });
    expect(aiAttack(arrived, A, always).empires[A]!.fleets).toHaveLength(1);
    const spies = withThreat(aiGame(), { arrivalTick: aiGame().tick + 5, mission: 'recon' });
    expect(aiAttack(spies, A, always).empires[A]!.fleets).toHaveLength(1);
    const off = withThreat(aiGame(), { arrivalTick: aiGame().tick + 5 });
    expect(aiAttack(off, A, { ...always, holdAttackOnThreat: 0 }).empires[A]!.fleets).toHaveLength(1);
  });
});
