import { describe, expect, it } from 'vitest';
import { formatIntel, intelToProfile, parseIntel } from '../src/calculator';
import {
  INTELLIGENCE_CENTER_BONUS_MAX,
  INTELLIGENCE_CENTER_BONUS_PER_PERCENT,
  NEWBIE_PROTECTION_TICKS,
  RECON_EXTENDED_RATIO,
  RECON_FULL_RATIO,
  STATE_VERSION,
} from '../src/constants';
import {
  getIntelLevel,
  getReconLevel,
  getSpyAttackPower,
  getSpyDefensePower,
  getSpyShipType,
  resolveSpyMission,
} from '../src/espionage';
import { empireFromIntel, estimateDefenseFromIntel, guessShipsFromScore } from '../src/intel';
import { getBuildingEffectCap, getIntelligenceCenterBonus } from '../src/modifiers';
import { getEmpireScore } from '../src/protection';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import type { GameState, SpyIntel } from '../src/types';
import { getPlayerView } from '../src/view';
import { makeEmpire } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

function game(): GameState {
  const s = createInitialState({
    seed: 1,
    players: [
      { name: 'A', race: 'nyxari', isAI: false },
      { name: 'B', race: 'terran', isAI: true },
    ],
  });
  return updateEmpire({ ...s, tick: NEWBIE_PROTECTION_TICKS }, B, (e) => ({
    ...e,
    ships: { terranLineCruiser: 7, terranSignalWarden: 20 },
  }));
}

/** Erfolgreiche Aufklärung von A gegen B mit n Spionageschiffen (Seed so lange erhöhen, bis sie gelingt). */
function successfulRecon(s: GameState, spies: number) {
  const sent = { [getSpyShipType('nyxari')]: spies };
  for (let rng = 1; rng < 200; rng++) {
    const out = resolveSpyMission({ ...s, rng }, A, B, 'recon', sent);
    if (out.state.empires[A]!.knownIntel[B]) return { out, sent };
  }
  throw new Error('keine erfolgreiche Aufklärung');
}

describe('Geheimdienstzentrale', () => {
  it('Bonus je Prozent Anteil an den Quadranten, mit Obergrenze', () => {
    const e = makeEmpire('terran', { quadrants: 100 });
    expect(getIntelligenceCenterBonus(e)).toBe(0);
    expect(getIntelligenceCenterBonus({ ...e, buildings: { ...e.buildings, intelligenceCenter: 5 } })).toBeCloseTo(5 * INTELLIGENCE_CENTER_BONUS_PER_PERCENT);
    expect(getIntelligenceCenterBonus({ ...e, buildings: { ...e.buildings, intelligenceCenter: 60 } })).toBe(INTELLIGENCE_CENTER_BONUS_MAX);
    // Wirkungsgrenze: 20 % der Quadranten
    expect(getBuildingEffectCap(e, 'intelligenceCenter')).toBe(20);
  });

  it('erhöht Spionageangriff und -abwehr', () => {
    const s = game();
    const sent = { nyxariWhisperScout: 10 };
    const attack = getSpyAttackPower(s.empires[A]!, sent, 'recon');
    const defense = getSpyDefensePower(s.empires[B]!);
    const withCenters = updateEmpire(updateEmpire(s, A, (e) => ({ ...e, buildings: { ...e.buildings, intelligenceCenter: 10 } })), B, (e) => ({
      ...e,
      buildings: { ...e.buildings, intelligenceCenter: 10 },
    }));
    const factor = 1 + getIntelligenceCenterBonus(withCenters.empires[A]!);
    expect(factor).toBeGreaterThan(1);
    expect(getSpyAttackPower(withCenters.empires[A]!, sent, 'recon')).toBeCloseTo(attack * factor);
    expect(getSpyDefensePower(withCenters.empires[B]!)).toBeCloseTo(defense * factor);
  });
});

describe('Stufen des Aufklärungsberichts', () => {
  it('nach Verhältnis Spionageangriff ÷ Spionageabwehr', () => {
    expect(getReconLevel(100, 100)).toBe('basic');
    expect(getReconLevel(RECON_EXTENDED_RATIO * 100 - 0.001, 100)).toBe('basic');
    expect(getReconLevel(RECON_EXTENDED_RATIO * 100, 100)).toBe('extended');
    expect(getReconLevel(RECON_FULL_RATIO * 100 - 0.001, 100)).toBe('extended');
    expect(getReconLevel(RECON_FULL_RATIO * 100, 100)).toBe('full');
    // ohne Abwehr vollständig
    expect(getReconLevel(1, 0)).toBe('full');
  });

  it('Basis: Quadranten, Gebäude, Ressourcen; erweitert: Schiffe; vollständig: Forschung', () => {
    const s = game();
    const defense = getSpyDefensePower(s.empires[B]!);
    const perSpy = getSpyAttackPower(s.empires[A]!, { nyxariWhisperScout: 1 }, 'recon');
    const spiesFor = (ratio: number) => Math.ceil((ratio * defense) / perSpy);

    const basic = successfulRecon(s, Math.max(1, spiesFor(1) - 1)).out.state.empires[A]!.knownIntel[B]!.intel;
    expect(getIntelLevel(basic)).toBe('basic');
    expect(basic.ships).toBeUndefined();
    expect(basic.research).toBeUndefined();
    expect(basic.quadrants).toBe(s.empires[B]!.quadrants);
    expect(basic.buildings).toEqual(s.empires[B]!.buildings);

    const extended = successfulRecon(s, spiesFor(RECON_EXTENDED_RATIO)).out.state.empires[A]!.knownIntel[B]!.intel;
    expect(getIntelLevel(extended)).toBe('extended');
    expect(extended.ships).toEqual(s.empires[B]!.ships);
    expect(extended.research).toBeUndefined();

    const full = successfulRecon(s, spiesFor(RECON_FULL_RATIO)).out.state.empires[A]!.knownIntel[B]!.intel;
    expect(getIntelLevel(full)).toBe('full');
    expect(full.research).toEqual(s.empires[B]!.research);
  });

  it('der Bericht im Ereignis und der Wissensstand stimmen überein; Tick des Berichts', () => {
    const s = game();
    const { out } = successfulRecon(s, 50);
    const event = out.events.find((e) => e.payload.type === 'SPY_REPORT')!;
    if (event.payload.type !== 'SPY_REPORT') throw new Error('kein Bericht');
    expect(out.state.empires[A]!.knownIntel[B]).toEqual({ tick: s.tick, intel: event.payload.report.intel });
  });

  it('der eigene Wissensstand ist für andere nicht sichtbar', () => {
    const { out } = successfulRecon(game(), 50);
    const viewB = getPlayerView(out.state, B);
    expect(JSON.stringify(viewB.empires[A])).not.toContain('knownIntel');
    expect(getPlayerView(out.state, A).self.knownIntel[B]).toBeDefined();
  });

  it('ältere Berichte ohne Stufe gelten als vollständig', () => {
    const e = makeEmpire('terran');
    const old: SpyIntel = { resources: e.resources, quadrants: 50, buildings: e.buildings, ships: {}, research: e.research };
    expect(getIntelLevel(old)).toBe('full');
  });
});

describe('Schätzung aus einem Bericht', () => {
  it('nicht aufgeklärte Schiffe zählen als keine, nicht aufgeklärte Forschung wie angenommen', () => {
    const s = game();
    const target = s.empires[B]!;
    const intel: SpyIntel = { resources: target.resources, quadrants: target.quadrants, buildings: target.buildings };
    const seen = empireFromIntel(target, { tick: s.tick, intel });
    expect(seen.ships).toEqual({});
    const assumed = { ...target.research, reinforcedShields: 3 };
    expect(empireFromIntel(target, { tick: s.tick, intel }, assumed).research.reinforcedShields).toBe(3);
    const full = { tick: s.tick, intel: { ...intel, ships: target.ships, research: target.research } };
    expect(estimateDefenseFromIntel(target, full)).toBeGreaterThan(estimateDefenseFromIntel(target, { tick: s.tick, intel }));
  });

  it('Schiffe aus der öffentlichen Punktzahl: Punkte nach Quadranten und Gebäuden, gleichmäßig auf Kampfschiffe', () => {
    const s = game();
    const target = s.empires[B]!;
    const intel: SpyIntel = { resources: target.resources, quadrants: target.quadrants, buildings: target.buildings };
    const guess = guessShipsFromScore(target.race, getEmpireScore(target), intel);
    expect(Object.keys(guess).length).toBeGreaterThan(1);
    // ohne Schiffspunkte keine Schiffe
    const empty = { ...target, ships: {} };
    expect(guessShipsFromScore(target.race, getEmpireScore(empty), intel)).toEqual({});
    // Anteil 0,5 halbiert die Schätzung ungefähr
    const half = guessShipsFromScore(target.race, getEmpireScore(target), intel, 0.5);
    for (const id of Object.keys(guess) as (keyof typeof guess)[]) expect(half[id]!).toBeLessThanOrEqual(Math.ceil(guess[id]! / 2));
  });
});

describe('Austauschcode mit nicht aufgeklärten Teilen', () => {
  it('Basisbericht: ohne Schiffe und Forschung, liest sich ebenso zurück', () => {
    const e = makeEmpire('terran');
    const code = formatIntel({ race: 'terran', resources: e.resources, quadrants: 60, buildings: e.buildings });
    expect(code).not.toContain(' s=');
    expect(code).not.toContain(' r=');
    const parsed = parseIntel(code);
    if (!parsed.ok) throw new Error('nicht lesbar');
    expect(parsed.intel.ships).toBeUndefined();
    expect(parsed.intel.research).toBeUndefined();
    expect(intelToProfile(parsed.intel).ships).toEqual({});
  });

  it('leere Schiffsliste heißt „keine Schiffe“, nicht „nicht aufgeklärt“', () => {
    const e = makeEmpire('terran');
    const parsed = parseIntel(formatIntel({ race: 'terran', resources: e.resources, quadrants: 60, buildings: e.buildings, ships: {}, research: e.research }));
    if (!parsed.ok) throw new Error('nicht lesbar');
    expect(parsed.intel.ships).toEqual({});
    expect(parsed.intel.research).toBeDefined();
  });
});

describe('Spielstand-Migration 21 → 22', () => {
  it('ergänzt die Geheimdienstzentrale mit Bestand 0 und einen leeren Wissensstand', () => {
    const s = game();
    const old = JSON.parse(JSON.stringify(s)) as { version: number; empires: Record<string, { buildings: Record<string, number>; knownIntel?: unknown }> };
    old.version = 21;
    for (const e of Object.values(old.empires)) {
      delete e.buildings.intelligenceCenter;
      delete e.knownIntel;
    }
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.buildings.intelligenceCenter).toBe(0);
    expect(migrated.empires[A]!.knownIntel).toEqual({});
  });
});
