import { describe, expect, it } from 'vitest';
import { LATE_JOIN_CREDITS_PER_QUADRANT, LATE_JOIN_DEFENSE_PER_QUADRANT, LATE_JOIN_TITANIUM_PER_QUADRANT, MISSIONS, RACE_IDS, SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import { isLateJoiner } from '../src/idle';
import { getAvailableMissions, getMissionProgress } from '../src/missions';
import { getShipCost } from '../src/modifiers';
import { addEmpire, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState } from '../src/types';
import { resourceValue } from './missionCosts';
import { makeEmpire, testGame } from './helpers';

const mission = MISSIONS.find((m) => m.id === 'lateJoinDefense')!;

/** Partie mit großen Imperien beim Tick `tick`, ein Mensch tritt bei. */
function joinAt(tick: number): { state: GameState; id: string } {
  let s = { ...testGame({ players: ['terran', 'drakonid:ai'] }), tick };
  for (const id of Object.keys(s.empires)) s = updateEmpire(s, id, (e) => ({ ...e, quadrants: 400 }));
  const joined = addEmpire(s, { name: 'Neu', race: 'terran', isAI: false });
  return { state: joined.state, id: joined.empireId };
}

describe('Späteinsteiger-Auftrag (Phase 160)', () => {
  it('erscheint für Späteinsteiger nach dem ersten Tick, nicht für Imperien vom Spielstart', () => {
    const late = joinAt(1_000);
    expect(isLateJoiner(late.state.empires[late.id]!)).toBe(true);
    expect(advanceTick(late.state).empires[late.id]!.missionsActive).toContain('lateJoinDefense');
    const start = advanceTick(testGame());
    expect(isLateJoiner(start.empires['empire-01']!)).toBe(false);
    expect(start.empires['empire-01']!.missionsActive).not.toContain('lateJoinDefense');
  });

  it('zählt nur für Späteinsteiger zu den verfügbaren Aufträgen', () => {
    const late = joinAt(1_000);
    expect(getAvailableMissions(late.state.empires[late.id]!)).toHaveLength(MISSIONS.length);
    expect(getAvailableMissions(makeEmpire()).map((m) => m.id)).not.toContain('lateJoinDefense');
    expect(getAvailableMissions(makeEmpire())).toHaveLength(MISSIONS.length - 1);
  });

  it('beim Beitritt beginnt die Zeit bis zum Ruhen', () => {
    const late = joinAt(1_000);
    expect(late.state.empires[late.id]!.lastActionTick).toBe(1_000);
  });

  it('Ziel: Verteidigungskraft je Quadrant, aufgerundet; wächst mit den Quadranten', () => {
    const e = makeEmpire('terran', { quadrants: 201 });
    expect(getMissionProgress(e, mission.goal).target).toBe(201 * LATE_JOIN_DEFENSE_PER_QUADRANT);
    const strong = { ...e, ships: { terranEscortFrigate: Math.ceil((201 * LATE_JOIN_DEFENSE_PER_QUADRANT) / SHIPS.terranEscortFrigate.defense) * 2 } };
    expect(getMissionProgress(strong, mission.goal).done).toBe(true);
  });

  it.each(RACE_IDS)('%s: das Zusatzkapital je Quadrant bezahlt die Verteidigung je Quadrant mit dem günstigsten Abwehrschiff', (race) => {
    const e = makeEmpire(race);
    const perPoint = Math.min(
      ...SHIP_TYPE_IDS.filter((s) => SHIPS[s].race === race && SHIPS[s].kind === 'combat' && SHIPS[s].defense > 0).map(
        (s) => resourceValue(getShipCost(e, s, 1)) / SHIPS[s].defense,
      ),
    );
    const capital = resourceValue({ credits: LATE_JOIN_CREDITS_PER_QUADRANT, titanium: LATE_JOIN_TITANIUM_PER_QUADRANT, nexium: 0 });
    expect(perPoint * LATE_JOIN_DEFENSE_PER_QUADRANT).toBeLessThan(capital);
  });
});
