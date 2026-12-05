import { describe, expect, it } from 'vitest';
import { aiAnnex, aiBuild, chooseAttackFleet, chooseResearch, runAiTurns } from '../src/ai';
import { AI_ANNEX_BATCH, AI_PROFILES, BUILDING_IDS, RACE_IDS, STARTING_QUADRANTS } from '../src/constants';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState } from '../src/types';
import { makeEmpire } from './helpers';

const P = 'empire-01';

function aiGame(seed: number): GameState {
  return createInitialState({
    seed,
    players: [
      { name: 'Terraner-KI', race: 'terran', isAI: true },
      { name: 'Drakoniden-KI', race: 'drakonid', isAI: true },
      { name: 'Eloniden-KI', race: 'elonid', isAI: true },
      { name: 'Kollektiv-KI', race: 'collective', isAI: true },
    ],
  });
}

function simulate(seed: number, ticks: number): GameState {
  let s = aiGame(seed);
  for (let t = 0; t < ticks; t++) s = advanceTick(runAiTurns(s));
  return s;
}

describe('KI-Profile', () => {
  it('Gebäude-Mix summiert sich je Rasse auf 1', () => {
    for (const race of RACE_IDS) {
      const sum = BUILDING_IDS.reduce((acc, b) => acc + AI_PROFILES[race].buildingMix[b], 0);
      expect(sum).toBeCloseTo(1);
    }
  });
});

describe('KI-Einzelentscheidungen', () => {
  const profile = AI_PROFILES.terran;

  it('aiBuild baut zuerst den Gebäudetyp mit dem größten Defizit', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'KI', race: 'terran', isAI: true }] });
    const next = aiBuild(s, P, profile);
    const queue = next.empires[P]!.buildQueue;
    expect(queue.length).toBeGreaterThan(0);
    // Start: 10 Häfen von 20 Soll (Defizit 10) vs. 0 Konstruktionshallen von 10 Soll → Häfen zuerst
    expect(queue[0]!.building).toBe('spaceport');
  });

  it('aiAnnex annektiert nur bei vollständig bebauten Quadranten', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'KI', race: 'terran', isAI: true }] });
    expect(aiAnnex(s, P, profile)).toBe(s);
    const full = updateEmpire(s, P, (e) => ({
      ...e,
      buildings: { ...e.buildings, spaceport: 20, titaniumMine: 10, dock: 5, scoutStation: 5, constructionHall: 10 },
    }));
    expect(aiAnnex(full, P, profile).empires[P]!.quadrants).toBe(STARTING_QUADRANTS + AI_ANNEX_BATCH);
  });

  it('chooseResearch wählt das niedrigste Level, bei Gleichstand nach Priorität', () => {
    const e = makeEmpire('terran');
    expect(chooseResearch(e, profile)).toBe(profile.researchPriority[0]);
    e.research = { ...e.research, [profile.researchPriority[0]!]: 1 };
    expect(chooseResearch(e, profile)).toBe(profile.researchPriority[1]);
  });

  it('chooseAttackFleet schickt einen Anteil der Kampfschiffe, keine Spione', () => {
    const e = makeEmpire('drakonid', { ships: { drakonidClawFighter: 10, drakonidFlameCruiser: 1, drakonidMistStalker: 5 } });
    expect(chooseAttackFleet(e)).toEqual({ drakonidClawFighter: 8 });
  });

  it('runAiTurns lässt menschliche Spieler unangetastet', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'Mensch', race: 'terran', isAI: false }] });
    expect(runAiTurns(s)).toBe(s);
  });
});

describe('KI-Simulation (4 KI-Imperien, 300 Ticks)', () => {
  const final = simulate(11, 300);
  const types = new Set<string>();
  // Ereignis-Log ist gekappt; für die Typenzählung erneut mit vollständiger Beobachtung simulieren
  let s = aiGame(11);
  let seen = 0;
  for (let t = 0; t < 300; t++) {
    s = advanceTick(runAiTurns(s));
    for (const e of s.events) if (e.id > seen) { types.add(e.type); seen = e.id; }
  }

  it('alle Imperien wachsen über die Startgröße hinaus', () => {
    for (const e of Object.values(final.empires)) expect(e.quadrants).toBeGreaterThan(STARTING_QUADRANTS);
  });

  it('KI forscht, spioniert und kämpft', () => {
    for (const t of ['RESEARCH_COMPLETED', 'SPY_REPORT', 'FLEET_LAUNCHED', 'COMBAT', 'QUADRANTS_ANNEXED']) {
      expect(types).toContain(t);
    }
  });

  it('ist deterministisch', () => {
    expect(simulate(11, 300)).toEqual(final);
  });

  it('keine negativen Ressourcen oder Schiffsbestände', () => {
    for (const e of Object.values(final.empires)) {
      expect(e.resources.credits).toBeGreaterThanOrEqual(0);
      expect(e.resources.titanium).toBeGreaterThanOrEqual(0);
      for (const n of Object.values(e.ships)) expect(n).toBeGreaterThan(0);
    }
  });
});
