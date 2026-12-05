import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiAttack } from '../src/ai';
import { AI_PROFILES, FLEET_TRAVEL_TICKS, NEWBIE_PROTECTION_TICKS, REVENGE_TICKS, STATE_VERSION } from '../src/constants';
import {
  checkCanAttack,
  checkCanAttackInView,
  checkCanSpy,
  getRevengeTicksLeft,
  hasRevengeRight,
} from '../src/protection';
import { REASONS } from '../src/reasons';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction } from '../src/types';
import { getPlayerView } from '../src/view';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';

/** A (Drakoniden, starke Flotte) und B (Terraner, mit eigener Flotte) nach dem Anfängerschutz. */
function game(): GameState {
  let s = createInitialState({
    seed: 3,
    players: [
      { name: 'A', race: 'drakonid', isAI: false },
      { name: 'B', race: 'terran', isAI: false },
      { name: 'C', race: 'elonid', isAI: false },
    ],
  });
  s = { ...s, tick: NEWBIE_PROTECTION_TICKS };
  s = updateEmpire(s, A, (e) => ({ ...e, ships: { drakonidWyrmDreadnought: 20, drakonidClawFighter: 10 } }));
  return updateEmpire(s, B, (e) => ({ ...e, ships: { terranFrigate: 10, terranShadowRunner: 5 } }));
}

function ticks(state: GameState, n: number): GameState {
  let s = state;
  for (let i = 0; i < n; i++) s = advanceTick(s);
  return s;
}

function reason(r: { ok: boolean; reason?: string }): string | undefined {
  return r.ok ? undefined : r.reason;
}

/** A greift B an; Rückgabe nach der Ankunft (Kampf im letzten Tick). */
function afterAttack(state = game()): GameState {
  const s = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidClawFighter: 5 } });
  return ticks(s, FLEET_TRAVEL_TICKS);
}

/** A wächst so stark, dass B ihn normalerweise nicht mehr erreicht. */
function growA(state: GameState): GameState {
  return updateEmpire(state, A, (e) => ({ ...e, quadrants: e.quadrants * 10 }));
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
    const without = growA(game());
    expect(reason(checkCanAttack(without, B, A))).toBe(REASONS.TARGET_TOO_LARGE);
    expect(reason(checkCanSpy(without, B, A))).toBe(REASONS.TARGET_TOO_LARGE);

    const s = growA(afterAttack());
    expect(checkCanAttack(s, B, A).ok).toBe(true);
    expect(checkCanSpy(s, B, A).ok).toBe(true);
    // Nur gegen den Angreifer
    expect(reason(checkCanAttack(updateEmpire(s, C, (e) => ({ ...e, quadrants: e.quadrants * 10 })), B, C))).toBe(REASONS.TARGET_TOO_LARGE);
  });

  it('gilt auch in der Spielersicht (Client prüft wie der Server)', () => {
    const s = growA(afterAttack());
    expect(checkCanAttackInView(getPlayerView(s, B), A).ok).toBe(true);
  });

  it('läuft nach REVENGE_TICKS Ticks ab', () => {
    let s = growA(afterAttack());
    s = ticks(s, REVENGE_TICKS - 1);
    expect(checkCanAttack(s, B, A).ok).toBe(true);
    s = advanceTick(s);
    expect(getRevengeTicksLeft(s, s.empires[B]!, A)).toBe(0);
    expect(reason(checkCanAttack(s, B, A))).toBe(REASONS.TARGET_TOO_LARGE);
  });

  it('Anfängerschutz des Ziels und der Cooldown gelten weiter', () => {
    const s = growA(afterAttack());
    const protectedA = updateEmpire(s, A, (e) => ({ ...e, protectedUntilTick: s.tick + 5 }));
    expect(reason(checkCanAttack(protectedA, B, A))).toBe(REASONS.TARGET_PROTECTED);

    const cooled = updateEmpire(s, B, (e) => ({ ...e, lastAttackTickByTarget: { [A]: s.tick } }));
    expect(reason(checkCanAttack(cooled, B, A))).toBe(REASONS.ATTACK_COOLDOWN);
  });

  it('ein Gegenangriff verbraucht das Recht, Spionage nicht', () => {
    let s = growA(afterAttack());
    s = applyAction(s, { type: 'SPY', empireId: B, targetId: A, mission: 'recon', spies: 1 });
    expect(hasRevengeRight(s, s.empires[B]!, A)).toBe(true);

    const counter: PlayerAction = { type: 'LAUNCH_ATTACK', empireId: B, targetId: A, ships: { terranFrigate: 5 } };
    expect(validateAction(s, counter).ok).toBe(true);
    s = applyAction(s, counter);
    expect(s.empires[B]!.revengeUntilByTarget).not.toHaveProperty(A);
    // Nach dem Cooldown ist A wieder außer Reichweite
    s = ticks(s, 20);
    expect(reason(checkCanAttack(s, B, A))).toBe(REASONS.TARGET_TOO_LARGE);
  });

  it('ein weiterer Angriff verlängert das Racherecht', () => {
    let s = afterAttack();
    const first = s.empires[B]!.revengeUntilByTarget[A]!;
    s = ticks(s, 20); // Cooldown des Angreifers abgelaufen, Flotte zurück
    s = afterAttack(s);
    expect(s.empires[B]!.revengeUntilByTarget[A]).toBeGreaterThan(first);
  });

  it('migrateState 7 → 8: kein Racherecht', () => {
    const current = game();
    const empires = Object.fromEntries(
      Object.entries(current.empires).map(([id, { revengeUntilByTarget: _r, ...rest }]) => [id, rest]),
    );
    const migrated = migrateState({ ...current, version: 7, empires } as never)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.revengeUntilByTarget).toEqual({});
  });
});

describe('KI und Racherecht', () => {
  const profile = { ...AI_PROFILES.drakonid, attackChancePerTick: 1 };

  /** A (KI) kann B und C angreifen; C ist schwächer verteidigt, also das bessere Ziel. */
  function aiGame(): GameState {
    let s = game();
    s = updateEmpire(s, A, (e) => ({ ...e, isAI: true }));
    s = updateEmpire(s, B, (e) => ({ ...e, ships: { terranFrigate: 30 } }));
    return updateEmpire(s, C, (e) => ({ ...e, ships: {} }));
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
