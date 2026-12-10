import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiAttack, aiEstimatedDefense } from '../src/ai';
import { getAiDefenseFloor, getDefenseFloorFromReport, recordAiDefenseFloor } from '../src/aiDefenseFloor';
import { combatReportFor, getCombatForceTier, getCombatForceTierRange } from '../src/combat';
import {
  AI_DEFENSE_FLOOR_MAX_AGE_TICKS,
  AI_PROFILES,
  ATTACK_COOLDOWN_TICKS,
  COMBAT_FORCE_TIERS,
  COMBAT_RANDOM_VARIANCE,
  FLEET_TRAVEL_TICKS,
  NEWBIE_PROTECTION_TICKS,
  RACES,
} from '../src/constants';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { CombatReport, GameEvent, GameState } from '../src/types';
import { getPlayerView } from '../src/view';
import { makeEmpire, withKnownIntel } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const TRAVEL = FLEET_TRAVEL_TICKS + RACES.drakonid.modifiers.travelTicks;

const report = (over: Partial<CombatReport> = {}): CombatReport => ({
  attackerId: A,
  defenderId: B,
  attackPower: 1000,
  defensePower: 1100,
  attackerWon: false,
  attackerLosses: {},
  defenderLosses: {},
  quadrantsConquered: 0,
  ...over,
});

/** A (KI, Drakoniden) mit Flotte nach dem Anfängerschutz, B (KI, Terraner) ohne Schiffe. */
function game(): GameState {
  const s = createInitialState({
    seed: 3,
    players: [
      { name: 'A', race: 'drakonid', isAI: true },
      { name: 'B', race: 'terran', isAI: true },
    ],
  });
  return updateEmpire({ ...s, tick: NEWBIE_PROTECTION_TICKS }, A, (e) => ({ ...e, ships: { drakonidClawFighter: 100 } }));
}

describe('Stufe des Kräfteverhältnisses (Phase 65)', () => {
  it('ordnet das Verhältnis Angriff ÷ Verteidigung den Stufen zu, passend zum Ausgang', () => {
    expect(getCombatForceTier(300, 100)).toBe('farSuperior');
    expect(getCombatForceTier(150, 100)).toBe('superior');
    expect(getCombatForceTier(101, 100)).toBe('slightlySuperior');
    expect(getCombatForceTier(100, 100)).toBe('slightlyInferior'); // Gleichstand: Verteidiger gewinnt
    expect(getCombatForceTier(80, 100)).toBe('slightlyInferior');
    expect(getCombatForceTier(79, 100)).toBe('inferior');
    expect(getCombatForceTier(40, 100)).toBe('farInferior');
    expect(getCombatForceTier(10, 0)).toBe('farSuperior');
    // gerundete Kräfte gleich, aber gewonnen: schwächste Siegstufe
    expect(getCombatForceTier(100, 100, true)).toBe('slightlySuperior');
  });

  it('Spannen schließen lückenlos aneinander an', () => {
    expect(getCombatForceTierRange('farSuperior')).toEqual({ min: 2, max: Number.POSITIVE_INFINITY });
    expect(getCombatForceTierRange('slightlyInferior')).toEqual({ min: 0.8, max: 1 });
    for (let i = 1; i < COMBAT_FORCE_TIERS.length; i++) {
      expect(getCombatForceTierRange(COMBAT_FORCE_TIERS[i]!.tier).max).toBe(COMBAT_FORCE_TIERS[i - 1]!.minRatio);
    }
  });

  it('Angreifer sieht statt der Verteidigungskraft nur die Stufe, Verteidiger alles', () => {
    const r = report();
    const forAttacker = combatReportFor('attacker', r);
    expect(forAttacker).not.toHaveProperty('defensePower');
    expect(forAttacker.forceTier).toBe('slightlyInferior');
    expect(forAttacker.attackPower).toBe(1000);
    expect(combatReportFor('defender', r)).toBe(r);
  });

  it('die Spielersicht filtert auch ältere gespeicherte Berichte des Angreifers', () => {
    const s = game();
    const old: GameEvent = {
      id: 1,
      tick: s.tick,
      empireId: A,
      type: 'COMBAT',
      role: 'attacker',
      report: report(),
      breakdown: { attack: { ships: 1000, base: 0, bonus: 0, luck: 1 }, defense: { ships: 900, base: 200, bonus: 0, luck: 1 } },
    };
    const view = getPlayerView({ ...s, events: [old, { ...old, id: 2, empireId: B, role: 'defender' }] }, A);
    const seen = view.events[0]!;
    expect(seen.type === 'COMBAT' && seen.report).not.toHaveProperty('defensePower');
    expect(seen.type === 'COMBAT' && seen.report.forceTier).toBe('slightlyInferior');
    expect(seen.type === 'COMBAT' && seen.breakdown).not.toHaveProperty('defense');
    const defenderView = getPlayerView({ ...s, events: [old, { ...old, id: 2, empireId: B, role: 'defender' }] }, B);
    const def = defenderView.events[0]!;
    expect(def.type === 'COMBAT' && def.report.defensePower).toBe(1100);
  });
});

describe('KI merkt sich die Mindestverteidigung aus verlorenen Angriffen (Phase 65)', () => {
  const ai = makeEmpire('drakonid', { isAI: true });

  it('leitet sie aus Stufe und eigener Angriffskraft ab, ohne das Glück des Verteidigers', () => {
    const r = combatReportFor('attacker', report());
    expect(getDefenseFloorFromReport(r)).toBeCloseTo(1000 / 1 / (1 + COMBAT_RANDOM_VARIANCE));
    const far = combatReportFor('attacker', report({ defensePower: 5000 }));
    expect(far.forceTier).toBe('farInferior');
    expect(getDefenseFloorFromReport(far)).toBeCloseTo(1000 / 0.5 / (1 + COMBAT_RANDOM_VARIANCE));
  });

  it('merkt sie bei einer Niederlage, löscht sie bei einem Sieg, Spieler merken nichts', () => {
    const lost = combatReportFor('attacker', report());
    const remembered = recordAiDefenseFloor(ai, lost, 200);
    expect(getAiDefenseFloor(remembered, B, 200)).toBeCloseTo(1000 / 1.1);
    const won = combatReportFor('attacker', report({ defensePower: 400, attackerWon: true }));
    expect(recordAiDefenseFloor(remembered, won, 210)).not.toHaveProperty('aiDefenseFloors');
    expect(recordAiDefenseFloor(makeEmpire('drakonid'), lost, 200)).not.toHaveProperty('aiDefenseFloors');
  });

  it('veraltet nach AI_DEFENSE_FLOOR_MAX_AGE_TICKS und wird dann aufgeräumt', () => {
    const remembered = recordAiDefenseFloor(ai, combatReportFor('attacker', report()), 200);
    expect(getAiDefenseFloor(remembered, B, 200 + AI_DEFENSE_FLOOR_MAX_AGE_TICKS)).not.toBeNull();
    expect(getAiDefenseFloor(remembered, B, 201 + AI_DEFENSE_FLOOR_MAX_AGE_TICKS)).toBeNull();
    const other = combatReportFor('attacker', report({ defenderId: 'empire-03' }));
    const later = recordAiDefenseFloor(remembered, other, 201 + AI_DEFENSE_FLOOR_MAX_AGE_TICKS);
    expect(Object.keys(later.aiDefenseFloors ?? {})).toEqual(['empire-03']);
  });

  it('ein verlorener Angriff hebt die Schätzung über die eigene Angriffskraft; die KI greift dann nicht erneut an', () => {
    // A kennt B aus einem Bericht ohne Schiffe, B hat aber inzwischen eine starke Flotte
    let s = withKnownIntel(game(), A, [B]);
    s = updateEmpire(s, B, (e) => ({ ...e, ships: { terranLineCruiser: 200 } }));
    const fleet = { drakonidClawFighter: 100 };
    expect(aiEstimatedDefense(s, s.empires[A]!, B)).toBe(0);
    s = applyAction(s, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: fleet });
    for (let i = 0; i < TRAVEL; i++) s = advanceTick(s);
    const combat = s.events.find((e) => e.type === 'COMBAT' && e.role === 'attacker');
    expect(combat?.type === 'COMBAT' && combat.report.attackerWon).toBe(false);
    const floor = getAiDefenseFloor(s.empires[A]!, B, s.tick)!;
    expect(floor).toBeGreaterThan(0);
    expect(aiEstimatedDefense(s, s.empires[A]!, B)).toBe(floor);

    // Nach der Sperrzeit mit derselben Flotte und einem Bericht, der B ohne Schiffe zeigt: ohne Erinnerung würde sie
    // angreifen, mit Erinnerung nicht
    const always = { ...AI_PROFILES.drakonid, attackChancePerTick: 1 };
    let ready = updateEmpire({ ...s, tick: s.tick + ATTACK_COOLDOWN_TICKS }, A, (e) => ({ ...e, ships: fleet, fleets: [] }));
    ready = updateEmpire(withKnownIntel(ready, A, [B]), A, (e) => {
      const known = e.knownIntel[B]!;
      return { ...e, knownIntel: { [B]: { ...known, intel: { ...known.intel, ships: {} } } } };
    });
    const forgotten = updateEmpire(ready, A, ({ aiDefenseFloors: _f, ...e }) => e);
    expect(validateAction(forgotten, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: fleet })).toEqual({ ok: true });
    expect(aiAttack(forgotten, A, always).empires[A]!.fleets.length).toBe(1);
    expect(aiAttack(ready, A, always).empires[A]!.fleets.length).toBe(0);
  });
});
