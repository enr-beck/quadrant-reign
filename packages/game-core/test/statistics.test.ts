import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { getFleetTravelTicks } from '../src/modifiers';
import { MISSIONS, SPY_TRAVEL_TICKS } from '../src/constants';
import { getMissionProgress } from '../src/missions';
import { resolveSpyMission } from '../src/espionage';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, SpyMission } from '../src/types';

const A = 'empire-01';
const B = 'empire-02';

function game(): GameState {
  let s = createInitialState({
    seed: 3,
    players: [
      { name: 'A', race: 'terran', isAI: false },
      { name: 'B', race: 'drakonid', isAI: false },
    ],
  });
  s = updateEmpire(s, A, (e) => ({ ...e, protectedUntilTick: 0 }));
  return updateEmpire(s, B, (e) => ({ ...e, protectedUntilTick: 0 }));
}

function attack(s: GameState, fighters: number): GameState {
  let next = updateEmpire(s, A, (e) => ({ ...e, ships: { terranPatrolFighter: fighters } }));
  next = applyAction(next, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { terranPatrolFighter: fighters } });
  for (let i = 0; i < getFleetTravelTicks(next.empires[A]!); i++) next = advanceTick(next);
  return next;
}

/** Erste Spionagemission (über verschiedene Zufallsstände), die das gewünschte Ergebnis hat. */
function spyUntil(s: GameState, mission: SpyMission, spies: number, success: boolean): GameState {
  const base = updateEmpire(s, A, (e) => ({ ...e, ships: { terranNightjar: spies } }));
  for (let rng = 1; rng < 200; rng++) {
    const out = resolveSpyMission({ ...base, rng }, A, B, mission, { terranNightjar: spies });
    const report = out.events.find((ev) => ev.payload.type === 'SPY_REPORT')!.payload;
    if (report.type === 'SPY_REPORT' && report.report.success === success) return out.state;
  }
  throw new Error('kein passendes Ergebnis');
}

describe('Statistik der Angriffe (Phase 56)', () => {
  it('verlorener Angriff: Angreifer zählt eine Niederlage, Verteidiger eine Abwehr (erfüllt „Einen Angriff abwehren“)', () => {
    const s = attack(updateEmpire(game(), B, (e) => ({ ...e, ships: { terranEscortFrigate: 10 } })), 1);
    expect(s.empires[A]!.stats).toMatchObject({ attacks: 1, attacksWon: 0, attacksLost: 1 });
    expect(s.empires[B]!.stats).toMatchObject({ defensesWon: 1, defensesLost: 0 });
    const repel = MISSIONS.find((m) => m.id === 'repelAttack')!;
    expect(getMissionProgress(s.empires[B]!, repel.goal).done).toBe(true);
  });

  it('gewonnener Angriff: Angreifer zählt einen Sieg, Verteidiger eine verlorene Verteidigung', () => {
    const s = attack(game(), 60);
    expect(s.empires[A]!.stats).toMatchObject({ attacksWon: 1, attacksLost: 0 });
    expect(s.empires[B]!.stats).toMatchObject({ defensesWon: 0, defensesLost: 1 });
  });
});

describe('Statistik der Spionage (Phase 56)', () => {
  it('gescheiterte Mission: eigener Misserfolg, beim Ziel abgewehrt', () => {
    const s = spyUntil(game(), 'recon', 1, false);
    expect(s.empires[A]!.stats).toMatchObject({ spySucceeded: 0, spyFailed: 1 });
    expect(s.empires[B]!.stats).toMatchObject({ spyRepelled: 1, spySuffered: 0 });
  });

  it('erfolgreiche Aufklärung bleibt beim Ziel unbemerkt und wird dort nicht gezählt', () => {
    const s = spyUntil(game(), 'recon', 2_000, true);
    expect(s.empires[A]!.stats).toMatchObject({ spySucceeded: 1, spyFailed: 0 });
    expect(s.empires[B]!.stats).toMatchObject({ spyRepelled: 0, spySuffered: 0 });
  });

  it('erfolgreicher Raub wird bemerkt und beim Ziel gezählt', () => {
    const s = spyUntil(game(), 'theft', 2_000, true);
    expect(s.empires[A]!.stats.spySucceeded).toBe(1);
    expect(s.empires[B]!.stats).toMatchObject({ spyRepelled: 0, spySuffered: 1 });
  });

  it('der Zähler hängt am Ergebnis der Mission, nicht am Start (Flugzeit)', () => {
    let s = updateEmpire(game(), A, (e) => ({ ...e, ships: { terranNightjar: 1 } }));
    s = applyAction(s, { type: 'SPY', empireId: A, targetId: B, mission: 'recon', spies: { terranNightjar: 1 } });
    expect(s.empires[A]!.stats).toMatchObject({ spyMissions: 1, spySucceeded: 0, spyFailed: 0 });
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) s = advanceTick(s);
    expect(s.empires[A]!.stats.spySucceeded + s.empires[A]!.stats.spyFailed).toBe(1);
  });
});
