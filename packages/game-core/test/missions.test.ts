import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { FIRST_STEPS, MISSIONS, STARTING_BUILDINGS, STARTING_QUADRANTS, TUTORIAL_MISSION_COUNT } from '../src/constants';
import { getActiveMissions, getFirstSteps, getMissionProgress, isMissionUnlocked } from '../src/missions';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState, MissionId } from '../src/types';
import { makeEmpire, testGame } from './helpers';

const P = 'empire-01';
const AI = 'empire-02';

const game = (): GameState => testGame({ seed: 4, players: ['terran', 'drakonid:ai'] });

const indexOf = (id: MissionId) => MISSIONS.findIndex((m) => m.id === id);

describe('Auftragskette', () => {
  it('IDs sind eindeutig, Ziele und Belohnungen positiv, das Tutorial liegt vorn', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    expect(TUTORIAL_MISSION_COUNT).toBeLessThanOrEqual(MISSIONS.length);
    for (const m of MISSIONS) {
      expect(m.reward.credits + m.reward.titanium).toBeGreaterThan(0);
      if ('count' in m.goal) expect(m.goal.count).toBeGreaterThan(0);
    }
  });

  it('beginnt mit genau dem ersten Auftrag, der am Start noch nicht erfüllt ist', () => {
    const e = game().empires[P]!;
    expect(getActiveMissions(e)).toEqual([MISSIONS[0]]);
    expect(e.missionsDone).toEqual([]);
    expect(getMissionProgress(e, MISSIONS[0]!.goal).done).toBe(false);
  });

  it('Voraussetzungen stehen in MISSIONS immer davor und verweisen auf vorhandene Aufträge', () => {
    for (const [i, m] of MISSIONS.entries()) {
      for (const req of m.requires?.missions ?? []) {
        expect(indexOf(req), `${m.id} braucht ${req}`).toBeGreaterThanOrEqual(0);
        expect(indexOf(req), `${m.id} braucht ${req}`).toBeLessThan(i);
      }
    }
  });

  it('das Tutorial ist eine Kette, alle späteren Aufträge setzen sein Ende voraus (außer denen nur für Späteinsteiger)', () => {
    const tutorial = MISSIONS.slice(0, TUTORIAL_MISSION_COUNT);
    expect(tutorial[0]!.requires).toBeUndefined();
    for (let i = 1; i < tutorial.length; i++) expect(tutorial[i]!.requires).toEqual({ missions: [tutorial[i - 1]!.id] });
    const last = tutorial.at(-1)!.id;
    const needsTutorial = (id: MissionId): boolean => {
      const m = MISSIONS[indexOf(id)]!;
      return (m.requires?.missions ?? []).some((r) => r === last || needsTutorial(r));
    };
    for (const m of MISSIONS.slice(TUTORIAL_MISSION_COUNT)) expect(needsTutorial(m.id) || m.requires?.lateJoin === true, m.id).toBe(true);
  });

  it('Voraussetzungen: erledigte Aufträge und Bedingungen im Spiel', () => {
    const logistics = MISSIONS[indexOf('researchSettlementLogistics')]!;
    const base = makeEmpire('terran', { missionsDone: ['firstAttack'] });
    expect(isMissionUnlocked(base, logistics)).toBe(false);
    const developed = { ...base, research: { ...base.research, economicDevelopment: 2 } };
    expect(isMissionUnlocked(developed, logistics)).toBe(true);
    expect(isMissionUnlocked({ ...developed, missionsDone: [] }, logistics)).toBe(false);
  });
});

describe('Fortschritt', () => {
  const e = (overrides: Partial<Empire>) => makeEmpire('terran', overrides);

  it('Einrichtungen, Quadranten und Forschungsstufen', () => {
    const base = makeEmpire('terran');
    expect(getMissionProgress(e({ buildings: { ...base.buildings, spaceport: 12 } }), { type: 'buildings', building: 'spaceport', count: 15 }))
      .toEqual({ current: 12, target: 15, done: false });
    expect(getMissionProgress(e({ quadrants: 130 }), { type: 'quadrants', count: 100 })).toEqual({ current: 100, target: 100, done: true });
    expect(getMissionProgress(e({ research: { ...base.research, weaponTech: 1, deepDrilling: 2 } }), { type: 'researchLevels', count: 3 }).done).toBe(true);
  });

  it('beyondStart: nur Einrichtungen und Quadranten über den Startbestand hinaus zählen', () => {
    const base = makeEmpire('terran');
    const ports = { type: 'buildings', building: 'spaceport', count: 5, beyondStart: true } as const;
    const quads = { type: 'quadrants', count: 10, beyondStart: true } as const;
    // Startbestand: noch nichts geschafft
    expect(getMissionProgress(e({ buildings: { ...STARTING_BUILDINGS } }), ports)).toEqual({ current: 0, target: 5, done: false });
    expect(getMissionProgress(e({ quadrants: STARTING_QUADRANTS }), quads)).toEqual({ current: 0, target: 10, done: false });
    // zwei weitere Häfen, alle zehn Quadranten
    expect(getMissionProgress(e({ buildings: { ...base.buildings, spaceport: STARTING_BUILDINGS.spaceport + 2 } }), ports))
      .toEqual({ current: 2, target: 5, done: false });
    expect(getMissionProgress(e({ quadrants: STARTING_QUADRANTS + 10 }), quads)).toEqual({ current: 10, target: 10, done: true });
    // weniger als zum Start (z. B. nach Sabotage): nicht negativ
    expect(getMissionProgress(e({ buildings: { ...base.buildings, spaceport: 3 } }), ports).current).toBe(0);
  });

  it('die Bau- und Quadrantenziele des Tutorials zählen ab dem Startbestand', () => {
    const start = testGame().empires[P]!;
    for (const mission of [MISSIONS[indexOf('buildSpaceports')]!, MISSIONS[indexOf('buildMines')]!, MISSIONS[indexOf('annexQuadrants')]!]) {
      expect(mission.goal).toMatchObject({ beyondStart: true });
      expect(getMissionProgress(start, mission.goal).current).toBe(0);
    }
  });

  it('Schiffe zählen im Heimatsektor und in Flotten, getrennt nach Art', () => {
    const ships = e({
      ships: { terranPatrolFighter: 4, terranNightjar: 2 },
      fleets: [{ id: 1, targetId: AI, ships: { terranEscortFrigate: 3 }, phase: 'outbound', ticksLeft: 2 }],
    });
    expect(getMissionProgress(ships, { type: 'ships', kind: 'combat', count: 10 }).current).toBe(7);
    expect(getMissionProgress(ships, { type: 'ships', kind: 'spy', count: 5 }).current).toBe(2);
  });

  it('Forschungsebene: erst mit einer erforschten Forschung dieser Ebene', () => {
    const base = makeEmpire('terran');
    expect(getMissionProgress(e({ research: { ...base.research, weaponTech: 5 } }), { type: 'researchTier', tier: 2 }).done).toBe(false);
    expect(getMissionProgress(e({ research: { ...base.research, defenseGrid: 1 } }), { type: 'researchTier', tier: 2 }).done).toBe(true);
  });
});

describe('Gutschrift im Tick', () => {
  it('schreibt die Belohnung gut, rückt weiter und meldet das Ereignis', () => {
    let s = updateEmpire(game(), P, (e) => ({ ...e, buildings: { ...e.buildings, spaceport: 15 } }));
    const before = s.empires[P]!.resources;
    s = advanceTick(s);
    const e = s.empires[P]!;
    expect(e.missionsDone).toEqual(['buildSpaceports']);
    expect(e.missionsActive).toEqual(['buildMines']);
    const reward = MISSIONS[0]!.reward;
    // Produktion dieses Ticks + Belohnung
    expect(e.resources.credits).toBeGreaterThanOrEqual(before.credits + reward.credits);
    const own = s.events.filter((ev) => ev.empireId === P);
    expect(own).toContainEqual(expect.objectContaining({ type: 'MISSION_COMPLETED', mission: 'buildSpaceports', reward }));
    expect(own.at(-1)).toMatchObject({ type: 'MISSION_UNLOCKED', mission: 'buildMines' });
  });

  it('mehrere bereits erfüllte Aufträge werden im selben Tick nacheinander gutgeschrieben', () => {
    let s = updateEmpire(game(), P, (e) => ({
      ...e,
      buildings: { ...e.buildings, spaceport: 15, titaniumMine: 8 },
      quadrants: 60,
      stats: { ...e.stats, queued: 1, trades: 1 },
    }));
    s = advanceTick(s);
    expect(s.empires[P]!.missionsActive).toEqual(['buildFleet']);
    expect(s.events.filter((ev) => ev.type === 'MISSION_COMPLETED')).toHaveLength(5);
    // Nur der noch offene Auftrag wird als neu gemeldet
    expect(s.events.filter((ev) => ev.type === 'MISSION_UNLOCKED')).toEqual([expect.objectContaining({ mission: 'buildFleet' })]);
  });

  it('ein nicht erfüllter Tutorial-Auftrag hält das Tutorial an, auch wenn spätere erfüllt wären', () => {
    let s = updateEmpire(game(), P, (e) => ({ ...e, quadrants: 500 }));
    s = advanceTick(s);
    expect(s.empires[P]!.missionsActive).toEqual(['buildSpaceports']);
    expect(s.empires[P]!.missionsDone).toEqual([]);
  });

  it('nach dem Tutorial sind mehrere Aufträge gleichzeitig aktiv', () => {
    const tutorial = MISSIONS.slice(0, TUTORIAL_MISSION_COUNT).map((m) => m.id);
    let s = updateEmpire(game(), P, (e) => ({ ...e, missionsDone: tutorial.slice(0, -1), missionsActive: ['firstAttack'], stats: { ...e.stats, attacks: 1 } }));
    s = advanceTick(s);
    const active = s.empires[P]!.missionsActive;
    expect(active).toEqual(['reach100Quadrants', 'buildNaniteFactories', 'researchTier2', 'buildScoutStations', 'repelAttack']);
    expect(s.events.filter((ev) => ev.type === 'MISSION_UNLOCKED').map((ev) => ev.type === 'MISSION_UNLOCKED' && ev.mission)).toEqual(active);
  });

  it('ein aktiver Auftrag bleibt aktiv, auch wenn seine Bedingung später wegfällt; erfüllte werden einzeln gutgeschrieben', () => {
    const base = game();
    let s = updateEmpire(base, P, (e) => ({
      ...e,
      missionsDone: ['firstAttack'],
      missionsActive: [],
      research: { ...e.research, economicDevelopment: 2 },
    }));
    s = advanceTick(s);
    expect(s.empires[P]!.missionsActive).toContain('researchSettlementLogistics');
    // Bedingung fällt weg (z. B. nach einem Spielstand-Eingriff): bleibt trotzdem
    s = updateEmpire(s, P, (e) => ({ ...e, research: { ...e.research, economicDevelopment: 0 }, buildings: { ...e.buildings, naniteFactory: 3 } }));
    s = advanceTick(s);
    const e = s.empires[P]!;
    expect(e.missionsActive).toContain('researchSettlementLogistics');
    expect(e.missionsDone).toContain('buildNaniteFactories');
    expect(e.missionsActive).not.toContain('buildNaniteFactories');
  });

  it('KI-Imperien bekommen keine Aufträge', () => {
    let s = updateEmpire(game(), AI, (e) => ({ ...e, buildings: { ...e.buildings, spaceport: 50 } }));
    s = advanceTick(s);
    expect(s.empires[AI]!.missionsDone).toEqual([]);
  });

  it('Spionage und Angriffe werden gezählt', () => {
    let s = updateEmpire(game(), P, (e) => ({ ...e, protectedUntilTick: 0, ships: { terranPatrolFighter: 5, terranNightjar: 3 } }));
    s = updateEmpire(s, AI, (e) => ({ ...e, protectedUntilTick: 0 }));
    s = applyAction(s, { type: 'SPY', empireId: P, targetId: AI, mission: 'recon', spies: { terranNightjar: 1 } });
    s = applyAction(s, { type: 'LAUNCH_ATTACK', empireId: P, targetId: AI, ships: { terranPatrolFighter: 5 } });
    expect(s.empires[P]!.stats).toMatchObject({ spyMissions: 1, attacks: 1, queued: 0, trades: 0 });
  });
});

describe('Erste Schritte (0.90.0)', () => {
  const steps = (e: Empire) => Object.fromEntries(getFirstSteps(e).map((s) => [s.id, s.done]));

  it('verweisen nur auf Tutorial-Aufträge, in ihrer Reihenfolge, und haben eindeutige IDs', () => {
    expect(new Set(FIRST_STEPS.map((s) => s.id)).size).toBe(FIRST_STEPS.length);
    const order = FIRST_STEPS.flatMap((s) => s.missions).map(indexOf);
    for (const i of order) expect(i >= 0 && i < TUTORIAL_MISSION_COUNT).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('am Start ist nur das Imperium erledigt', () => {
    expect(steps(game().empires[P]!)).toEqual({ empire: true, economy: false, quadrants: false, fleet: false, research: false, protection: false });
  });

  it('ein gutgeschriebener Auftrag hakt seinen Schritt ab, bei mehreren erst alle', () => {
    const e = game().empires[P]!;
    expect(steps({ ...e, missionsDone: ['buildSpaceports'] }).economy).toBe(false);
    expect(steps({ ...e, missionsDone: ['buildSpaceports', 'buildMines', 'annexQuadrants'] })).toMatchObject({ economy: true, quadrants: true, fleet: false });
  });

  it('ein schon erfülltes Ziel zählt auch ohne Gutschrift', () => {
    const e = game().empires[P]!;
    expect(steps({ ...e, quadrants: STARTING_QUADRANTS + 10 }).quadrants).toBe(true);
    expect(steps({ ...e, quadrants: STARTING_QUADRANTS + 9 }).quadrants).toBe(false);
  });
});
