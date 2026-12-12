import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiAttack } from '../src/ai';
import { AI_PROFILES, REVENGE_TICKS, REVENGE_WARNING_TICKS } from '../src/constants';
import {
  checkCanAttack,
  checkCanAttackInView,
  checkCanSpy,
  getExpiringRevenge,
  getRevengeTicksLeft,
  hasRevengeRight,
} from '../src/protection';
import { getFleetTravelTicks } from '../src/modifiers';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction } from '../src/types';
import { getPlayerView } from '../src/view';
import { failReason, runTicks, testGame, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';

/** A (Drakoniden, starke Flotte) und B (Terraner, mit eigener Flotte) nach dem Anfängerschutz. */
function game(): GameState {
  return testGame({
    seed: 3,
    players: ['drakonid', 'terran', 'nyxari'],
    protectionOver: true,
    empires: {
      [A]: { ships: { drakonidWyrmDreadnought: 40, drakonidClawFighter: 10 } },
      [B]: { ships: { terranEscortFrigate: 10, terranNightjar: 5 } },
    },
  });
}

/** A greift B an; Rückgabe nach der Ankunft (Kampf im letzten Tick). */
function afterAttack(state = game()): GameState {
  const s = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidClawFighter: 5 } });
  return runTicks(s, getFleetTravelTicks(state.empires[A]!));
}

/**
 * B wächst so stark, dass A für ihn normalerweise zu klein ist. Seit Phase 47 ist der Korridor nach oben offen; das
 * Racherecht hebt nur noch die Untergrenze auf.
 */
function growB(state: GameState): GameState {
  return updateEmpire(state, B, (e) => ({ ...e, quadrants: e.quadrants * 100 }));
}

describe('Racherecht', () => {
  it('entsteht beim Kampf für den Verteidiger, nicht für den Angreifer', () => {
    const s = afterAttack();
    expect(s.empires[B]!.revengeUntilByTarget[A]).toBe(s.tick + REVENGE_TICKS);
    expect(getRevengeTicksLeft(s, s.empires[B]!, A)).toBe(REVENGE_TICKS);
    expect(hasRevengeRight(s, s.empires[A]!, B)).toBe(false);
    expect(hasRevengeRight(s, s.empires[B]!, C)).toBe(false);
  });

  it('der Kampfbericht des Verteidigers nennt das Ende des Racherechts', () => {
    const s = afterAttack();
    const defender = s.events.find((e) => e.empireId === B && e.type === 'COMBAT')!;
    const attacker = s.events.find((e) => e.empireId === A && e.type === 'COMBAT')!;
    expect(defender).toMatchObject({ role: 'defender', revengeUntil: s.tick + REVENGE_TICKS });
    expect(attacker).not.toHaveProperty('revengeUntil');
  });

  it('hebt den Punktekorridor für Angriff und Spionage auf', () => {
    const without = growB(game());
    expect(failReason(checkCanAttack(without, B, A))).toBe(REASONS.TARGET_TOO_SMALL);
    expect(failReason(checkCanSpy(without, B, A))).toBe(REASONS.TARGET_TOO_SMALL);

    const s = growB(afterAttack());
    expect(checkCanAttack(s, B, A).ok).toBe(true);
    expect(checkCanSpy(s, B, A).ok).toBe(true);
    // Nur gegen den Angreifer
    expect(failReason(checkCanAttack(s, B, C))).toBe(REASONS.TARGET_TOO_SMALL);
  });

  it('gilt auch in der Spielersicht (Client prüft wie der Server)', () => {
    const s = growB(afterAttack());
    expect(checkCanAttackInView(getPlayerView(s, B), A).ok).toBe(true);
  });

  it('läuft nach REVENGE_TICKS Ticks ab', () => {
    let s = growB(afterAttack());
    s = runTicks(s, REVENGE_TICKS - 1);
    expect(checkCanAttack(s, B, A).ok).toBe(true);
    s = advanceTick(s);
    expect(getRevengeTicksLeft(s, s.empires[B]!, A)).toBe(0);
    expect(failReason(checkCanAttack(s, B, A))).toBe(REASONS.TARGET_TOO_SMALL);
  });

  it('Anfängerschutz des Ziels und der Cooldown gelten weiter', () => {
    const s = growB(afterAttack());
    const protectedA = updateEmpire(s, A, (e) => ({ ...e, protectedUntilTick: s.tick + 5 }));
    expect(failReason(checkCanAttack(protectedA, B, A))).toBe(REASONS.TARGET_PROTECTED);

    const cooled = updateEmpire(s, B, (e) => ({ ...e, lastAttackTickByTarget: { [A]: s.tick } }));
    expect(failReason(checkCanAttack(cooled, B, A))).toBe(REASONS.ATTACK_COOLDOWN);
  });

  it('ein Gegenangriff verbraucht das Recht, Spionage nicht', () => {
    let s = growB(afterAttack());
    s = applyAction(s, { type: 'SPY', empireId: B, targetId: A, mission: 'recon', spies: { terranNightjar: 1 } });
    expect(hasRevengeRight(s, s.empires[B]!, A)).toBe(true);

    const counter: PlayerAction = { type: 'LAUNCH_ATTACK', empireId: B, targetId: A, ships: { terranEscortFrigate: 5 } };
    expect(validateAction(s, counter).ok).toBe(true);
    s = applyAction(s, counter);
    expect(s.empires[B]!.revengeUntilByTarget).not.toHaveProperty(A);
    // Nach dem Cooldown ist A wieder außer Reichweite (zu klein)
    s = runTicks(s, 20);
    expect(failReason(checkCanAttack(s, B, A))).toBe(REASONS.TARGET_TOO_SMALL);
  });

  it('ein weiterer Angriff verlängert das Racherecht', () => {
    let s = afterAttack();
    const first = s.empires[B]!.revengeUntilByTarget[A]!;
    s = runTicks(s, 20); // Cooldown des Angreifers abgelaufen, Flotte zurück
    s = afterAttack(s);
    expect(s.empires[B]!.revengeUntilByTarget[A]).toBeGreaterThan(first);
  });

});

describe('KI und Racherecht', () => {
  const profile = { ...AI_PROFILES.drakonid, attackChancePerTick: 1 };

  /** A (KI) kann B und C angreifen; C ist schwächer verteidigt, also das bessere Ziel. */
  function aiGame(): GameState {
    let s = game();
    s = updateEmpire(s, A, (e) => ({ ...e, isAI: true }));
    s = updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 30 } }));
    s = updateEmpire(s, C, (e) => ({ ...e, ships: {} }));
    // Die KI kennt ihre Ziele aus Aufklärungsberichten (Phase 63)
    return withKnownIntel(s, A);
  }

  it('greift ohne Racherecht das Ziel mit dem besten Kräfteverhältnis an', () => {
    const fleet = aiAttack(aiGame(), A, profile).empires[A]!.fleets;
    expect(fleet.at(-1)!.targetId).toBe(C);
  });

  it('zieht ein Ziel mit Racherecht vor, wenn das Kräfteverhältnis reicht', () => {
    const s = updateEmpire(aiGame(), A, (e) => ({ ...e, revengeUntilByTarget: { [B]: aiGame().tick + 10 } }));
    const fleet = aiAttack(s, A, profile).empires[A]!.fleets;
    expect(fleet.at(-1)!.targetId).toBe(B);
  });
});

describe('Racherecht läuft bald ab (Phase 105)', () => {
  it('nennt nur Racherechte mit höchstens REVENGE_WARNING_TICKS Restticks, das kürzeste zuerst', () => {
    const state = game();
    const t = state.tick;
    const s = updateEmpire(state, B, (e) => ({
      ...e,
      revengeUntilByTarget: { [A]: t + REVENGE_WARNING_TICKS, [C]: t + 1, 'empire-04': t + REVENGE_WARNING_TICKS + 1, 'empire-05': t },
    }));
    expect(getExpiringRevenge(s, s.empires[B]!)).toEqual([
      { targetId: C, until: t + 1, ticksLeft: 1 },
      { targetId: A, until: t + REVENGE_WARNING_TICKS, ticksLeft: REVENGE_WARNING_TICKS },
    ]);
  });

  it('ein frisches Racherecht nach dem Kampf gilt noch nicht als ablaufend, kurz vor Ende schon', () => {
    const s = afterAttack();
    expect(getExpiringRevenge(s, s.empires[B]!)).toEqual([]);
    const late = runTicks(s, REVENGE_TICKS - REVENGE_WARNING_TICKS);
    expect(getExpiringRevenge(late, late.empires[B]!).map((r) => r.targetId)).toEqual([A]);
    const over = runTicks(late, REVENGE_WARNING_TICKS);
    expect(getExpiringRevenge(over, over.empires[B]!)).toEqual([]);
  });
});
