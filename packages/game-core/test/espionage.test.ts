import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { NEWBIE_PROTECTION_TICKS, SPY_MAX_SUCCESS_CHANCE, SPY_MIN_SUCCESS_CHANCE } from '../src/constants';
import {
  getSabotageDamage,
  getSpyActionsPerTick,
  getSpyAttackPower,
  getSpyDefensePower,
  getSpyLosses,
  getSpyShipType,
  getSpySuccessChance,
  getTheftAmount,
} from '../src/espionage';
import { REASONS } from '../src/reasons';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction, RaceId, SpyMission } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

function game(attackerRace: RaceId = 'elonid', spies = 100, seed = 1): GameState {
  let s = createInitialState({
    seed,
    players: [
      { name: 'A', race: attackerRace, isAI: false },
      { name: 'B', race: 'terran', isAI: true },
    ],
  });
  s = { ...s, tick: NEWBIE_PROTECTION_TICKS };
  return updateEmpire(s, A, (e) => ({ ...e, ships: { [getSpyShipType(attackerRace)]: spies } }));
}

const spy = (mission: SpyMission, spies: number): PlayerAction => ({ type: 'SPY', empireId: A, targetId: B, mission, spies });

function reasonOf(state: GameState, action: PlayerAction): string | undefined {
  const r = validateAction(state, action);
  return r.ok ? undefined : r.reason;
}

describe('Spionage – Formeln', () => {
  it('Spionageangriff: Eloniden +25 %, Missionsfaktor', () => {
    const e = makeEmpire('elonid');
    expect(getSpyAttackPower(e, 10, 'recon')).toBeCloseTo(10 * 7 * 1.25);
    expect(getSpyAttackPower(e, 10, 'sabotage')).toBeCloseTo(10 * 7 * 1.25 * 0.4);
  });

  it('Spionageabwehr: Grundabwehr je Quadrant + Spionageschiffe, Eloniden +15 %', () => {
    const e = makeEmpire('elonid', { quadrants: 50, ships: { elonidWhisperScout: 10 } });
    expect(getSpyDefensePower(e)).toBeCloseTo((25 + 60) * 1.15);
  });

  it('Erfolgschance A/(A+D), begrenzt auf 5–95 %', () => {
    expect(getSpySuccessChance(50, 50)).toBe(0.5);
    expect(getSpySuccessChance(1000, 1)).toBe(SPY_MAX_SUCCESS_CHANCE);
    expect(getSpySuccessChance(0, 100)).toBe(SPY_MIN_SUCCESS_CHANCE);
  });

  it('Verluste: Eloniden −50 %', () => {
    expect(getSpyLosses(makeEmpire('terran'), 10, false)).toBe(3);
    expect(getSpyLosses(makeEmpire('elonid'), 10, false)).toBe(2); // 1,5 → aufgerundet
    expect(getSpyLosses(makeEmpire('elonid'), 1, false)).toBe(1);
    expect(getSpyLosses(makeEmpire('terran'), 10, true)).toBe(1); // 0,5 → kaufmännisch
    expect(getSpyLosses(makeEmpire('terran'), 4, true)).toBe(0);
  });

  it('Eloniden haben eine Spionageaktion mehr pro Tick', () => {
    expect(getSpyActionsPerTick(makeEmpire('terran'))).toBe(1);
    expect(getSpyActionsPerTick(makeEmpire('elonid'))).toBe(2);
  });

  it('Raub: Anteil der Ressourcen, gedeckelt pro Spion', () => {
    const t = makeEmpire('terran', { resources: { credits: 100_000, titanium: 10_000 } });
    expect(getTheftAmount(t, 100)).toEqual({ credits: 5_000, titanium: 500 });
    expect(getTheftAmount(t, 1)).toEqual({ credits: 1_000, titanium: 250 });
  });

  it('Sabotage: nur Kampfschiffe, gedeckelt pro Spion', () => {
    const t = makeEmpire('terran', { ships: { terranFrigate: 100, terranDestroyer: 40, terranShadowRunner: 50 } });
    expect(getSabotageDamage(t, 100)).toEqual({ terranFrigate: 5, terranDestroyer: 2 });
    expect(getSabotageDamage(t, 4)).toEqual({ terranFrigate: 2 });
  });
});

describe('SPY – Validierung', () => {
  it('lehnt ungültige Missionen, Anzahlen und zu wenige Spione ab', () => {
    const s = game('terran', 5);
    expect(reasonOf(s, { ...spy('recon', 1), mission: 'kidnap' } as unknown as PlayerAction)).toBe(REASONS.UNKNOWN_SPY_MISSION);
    expect(reasonOf(s, spy('recon', 0))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, spy('recon', 6))).toBe(REASONS.NOT_ENOUGH_SPIES);
  });

  it('prüft Schutzregeln', () => {
    expect(reasonOf({ ...game(), tick: 0 }, spy('recon', 1))).toBe(REASONS.ATTACKER_PROTECTED);
  });

  it('begrenzt Aktionen pro Tick und setzt sie im nächsten Tick zurück', () => {
    let s = game('terran');
    s = applyAction(s, spy('recon', 1));
    expect(reasonOf(s, spy('recon', 1))).toBe(REASONS.NO_SPY_ACTIONS_LEFT);
    s = advanceTick(s);
    expect(validateAction(s, spy('recon', 1)).ok).toBe(true);
  });

  it('Eloniden dürfen zweimal pro Tick spionieren', () => {
    let s = game('elonid');
    s = applyAction(s, spy('recon', 1));
    expect(validateAction(s, spy('recon', 1)).ok).toBe(true);
    s = applyAction(s, spy('recon', 1));
    expect(reasonOf(s, spy('recon', 1))).toBe(REASONS.NO_SPY_ACTIONS_LEFT);
  });
});

describe('SPY – Ausführung', () => {
  /** Sucht einen Seed, der zum gewünschten Ergebnis führt. */
  function run(mission: SpyMission, spies: number, wantSuccess: boolean, prepare?: (s: GameState) => GameState) {
    for (let seed = 0; seed < 200; seed++) {
      let s = { ...game('elonid', 100), rng: seed };
      if (prepare) s = prepare(s);
      const next = applyAction(s, spy(mission, spies));
      const report = next.events.find((e) => e.type === 'SPY_REPORT');
      if (report?.type === 'SPY_REPORT' && report.report.success === wantSuccess) return { before: s, after: next };
    }
    throw new Error('kein passender Seed gefunden');
  }

  it('erfolgreiche Aufklärung liefert Intel und bleibt unbemerkt', () => {
    const { before, after } = run('recon', 50, true);
    const report = after.events.find((e) => e.type === 'SPY_REPORT');
    expect(report?.type === 'SPY_REPORT' && report.report.intel?.quadrants).toBe(before.empires[B]!.quadrants);
    expect(after.events.some((e) => e.type === 'SPY_INCIDENT')).toBe(false);
  });

  it('erfolgreicher Raub überträgt Ressourcen und wird bemerkt (anonym)', () => {
    const { before, after } = run('theft', 50, true);
    const stolen = { credits: 2_500, titanium: 500 };
    expect(after.empires[A]!.resources.credits).toBe(before.empires[A]!.resources.credits + stolen.credits);
    expect(after.empires[B]!.resources.titanium).toBe(before.empires[B]!.resources.titanium - stolen.titanium);
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({ empireId: B, success: true, attackerId: null, stolen });
  });

  it('erfolgreiche Sabotage zerstört Kampfschiffe des Ziels', () => {
    const { after } = run('sabotage', 100, true, (s) => updateEmpire(s, B, (e) => ({ ...e, ships: { terranFrigate: 100 } })));
    expect(after.empires[B]!.ships.terranFrigate).toBe(95);
  });

  it('Misserfolg kostet Spione und enttarnt den Angreifer', () => {
    const { after } = run('sabotage', 2, false);
    const report = after.events.find((e) => e.type === 'SPY_REPORT');
    expect(report?.type === 'SPY_REPORT' && report.report.spiesLost).toBe(1); // 2 × 0,3 × 0,5 = 0,3 → aufgerundet
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({ success: false, attackerId: A });
  });
});
