import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_IDS,
  achievementTiers,
  ACHIEVEMENTS,
  appendEvents,
  applyAdminAction,
  applyAction,
  getAchievementTier,
  getAchievementValues,
  getDefensePower,
  getFleetAttackPower,
  getLootValue,
  newAchievementTiers,
  RESEARCH_IDS,
  seasonMedal,
  updateEmpire,
  type CombatReport,
  type GameState,
  type SpyReport,
} from '../src';
import { deepFreeze, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const values = (state: GameState, from = 0, id = A) => getAchievementValues(state, [id], from).get(id)!;

const combat = (quadrantsConquered: number): CombatReport => ({
  attackerId: A, defenderId: B, attackPower: 1, attackerWon: quadrantsConquered > 0, attackerLosses: {}, defenderLosses: {}, quadrantsConquered,
});
const spy = (patch: Partial<SpyReport>): SpyReport => ({ attackerId: A, targetId: B, mission: 'theft', success: true, spiesSent: 1, spiesLost: 0, ...patch });

describe('Achievements: Katalog', () => {
  it('15 Achievements mit 53 Abzeichen, Schwellen aufsteigend', () => {
    expect(ACHIEVEMENT_IDS).toHaveLength(15);
    expect(ACHIEVEMENT_IDS.reduce((sum, id) => sum + achievementTiers(ACHIEVEMENTS[id]).length, 0)).toBe(53);
    for (const id of ACHIEVEMENT_IDS) {
      const { thresholds, id: own } = ACHIEVEMENTS[id];
      expect(own).toBe(id);
      expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    }
  });

  it('Stufe eines Werts und neu erreichte Stufen', () => {
    expect([0, 9_999, 10_000, 500_000, 5_000_000].map((v) => getAchievementTier('points', v))).toEqual([0, 0, 1, 3, 4]);
    expect(newAchievementTiers('points', 0, 600_000)).toEqual([1, 2, 3]);
    expect(newAchievementTiers('points', 100_000, 600_000)).toEqual([3]);
    expect(newAchievementTiers('points', 600_000, 20_000)).toEqual([]);
  });

  it('Medaillen nur für die ersten drei Plätze einer Season mit genug Ticks', () => {
    expect([1, 2, 3, 4].map((rank) => seasonMedal(rank, 480))).toEqual([3, 2, 1, null]);
    expect(seasonMedal(1, 479)).toBeNull();
  });
});

describe('Achievements: Werte aus dem Spielstand', () => {
  it('Quadranten, Forschung, Gebäudestufen und Statistik', () => {
    const base = testGame({ players: ['terran', 'terran'] });
    const zero = Object.fromEntries(RESEARCH_IDS.map((id) => [id, 0])) as (typeof base.empires)[string]['research'];
    const state = updateEmpire(base, A, (e) => ({
      ...e,
      quadrants: 1_234,
      research: { ...zero, weaponTech: 14, hyperdrive: 10, salvageTeams: 10, carrierDocks: 9, specialProjects: 1 },
      buildingLevels: { dock: 3, scoutStation: 3, constructionHall: 3 },
      stats: { ...e.stats, attacksWon: 7, defensesWon: 3 },
    }));
    expect(values(deepFreeze(state))).toMatchObject({ quadrants: 1_234, researchLevel: 14, topResearch: 2, buildingLevels: 3, attacksWon: 7, defensesWon: 3, allianceJoined: 0 });
  });

  it('Angriffskraft zählt Flotten unterwegs mit, Verteidigungskraft den Heimatsektor', () => {
    const base = testGame({ players: ['terran', 'terran'], protectionOver: true });
    const state = updateEmpire(base, A, (e) => ({ ...e, quadrants: 500, ships: { terranPatrolFighter: 1000 } }));
    const before = values(state);
    expect(before.attackPower).toBe(Math.floor(getFleetAttackPower(state.empires[A]!, state.empires[A]!.ships)));
    expect(before.defensePower).toBe(Math.floor(getDefensePower(state.empires[A]!)));
    const away = updateEmpire(state, A, (e) => ({
      ...e,
      ships: { terranPatrolFighter: 400 },
      fleets: [{ id: 1, targetId: B, ships: { terranPatrolFighter: 600 }, phase: 'outbound', ticksLeft: 3 } as unknown as (typeof e.fleets)[number]],
    }));
    expect(values(away).attackPower).toBe(before.attackPower);
    expect(values(away).defensePower!).toBeLessThan(before.defensePower!);
  });

  it('je Kampf, Raub und Sabotage zählt der beste Einzelwert, nur aus eigenen und neuen Ereignissen', () => {
    const base = testGame({ players: ['terran', 'terran'] });
    const state = appendEvents(base, [
      { empireId: A, payload: { type: 'COMBAT', role: 'attacker', report: combat(120) } },
      { empireId: A, payload: { type: 'COMBAT', role: 'attacker', report: combat(40) } },
      { empireId: A, payload: { type: 'COMBAT', role: 'defender', report: combat(900) } },
      { empireId: A, payload: { type: 'SPY_REPORT', report: spy({ stolen: { credits: 1_000, titanium: 100, nexium: 5 } }) } },
      { empireId: A, payload: { type: 'SPY_REPORT', report: spy({ mission: 'sabotage', destroyed: { terranPatrolFighter: 8, terranLineCruiser: 4 } }) } },
    ]);
    expect(getLootValue({ credits: 1_000, titanium: 100, nexium: 5 })).toBe(1_900);
    expect(values(state)).toMatchObject({ conquest: 120, theft: 1_900, sabotage: 12 });
    expect(values(state, state.nextEventId - 4).conquest).toBe(40);
    expect(values(state, state.nextEventId).theft).toBeUndefined();
    expect(values(state, 0, B).conquest).toBeUndefined();
  });

  it('Allianz: Gründen zählt nur für den, der gegründet hat, Mitglied sein für alle', () => {
    let state = testGame({ players: ['terran', 'terran'] });
    state = applyAction(state, { type: 'ALLIANCE_FOUND', empireId: A, name: 'Nordlicht', tag: 'NL' });
    expect(values(state)).toMatchObject({ allianceJoined: 1, allianceFounded: 1 });
    expect(values(state, 0, B)).toMatchObject({ allianceJoined: 0 });
    // Übergabe der Führung ist keine Gründung
    const handedOver = { ...state, events: [], alliances: state.alliances!.map((a) => ({ ...a, founderId: B, members: [A, B] })) };
    expect(values(handedOver, 0, B).allianceJoined).toBe(1);
    expect(values(handedOver, 0, B).allianceFounded).toBeUndefined();
  });

  it('nach einem Eingriff der Spielleitung sammelt das Imperium nichts mehr', () => {
    const state = applyAdminAction(testGame({ players: ['terran', 'terran'] }), { type: 'ADMIN_SET_EMPIRE', targetId: A, changes: { credits: 5 } });
    expect(state.empires[A]!.adminAdjusted).toBe(true);
    expect(getAchievementValues(state, [A, B]).has(A)).toBe(false);
    expect(getAchievementValues(state, [A, B]).has(B)).toBe(true);
  });
});
