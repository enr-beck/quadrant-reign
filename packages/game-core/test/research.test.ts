import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import {
  FLEET_TRAVEL_TICKS,
  MIN_FLEET_TRAVEL_TICKS,
  RESEARCH,
  RESEARCH_IDS,
  RESEARCH_TIERS,
  STATE_VERSION,
} from '../src/constants';
import { getSpyAttackPower, getSpyDefensePower } from '../src/espionage';
import { getAnnexCost, getFleetTravelTicks } from '../src/modifiers';
import { REASONS } from '../src/reasons';
import {
  checkCanResearch,
  getMissingRequirements,
  getResearchCost,
  getResearchDuration,
  isResearchAvailable,
} from '../src/research';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, ResearchId } from '../src/types';
import { makeEmpire } from './helpers';

const P = 'empire-01';

function rich(research: Partial<Record<ResearchId, number>> = {}): GameState {
  const s = createInitialState({
    seed: 1,
    players: [
      { name: 'A', race: 'terran', isAI: false },
      { name: 'B', race: 'drakonid', isAI: false },
    ],
  });
  return updateEmpire(s, P, (e) => ({
    ...e,
    resources: { credits: 10_000_000, titanium: 0 },
    research: { ...e.research, ...research },
  }));
}

describe('Forschungsbaum – Aufbau', () => {
  it('Ebene 1 hat keine Voraussetzungen, höhere Ebenen haben welche', () => {
    for (const id of RESEARCH_IDS) {
      const def = RESEARCH[id];
      if (def.tier === 1) expect(def.requires).toEqual([]);
      else expect(def.requires.length).toBeGreaterThan(0);
    }
  });

  it('Voraussetzungen liegen auf einer niedrigeren Ebene und sind erreichbar', () => {
    for (const id of RESEARCH_IDS) {
      for (const r of RESEARCH[id].requires) {
        expect(RESEARCH[r.research].tier).toBeLessThan(RESEARCH[id].tier);
        expect(r.level).toBeLessThanOrEqual(RESEARCH[r.research].maxLevel);
      }
    }
  });

  it('höhere Ebenen kosten mehr und dauern länger', () => {
    expect(RESEARCH_TIERS[2].baseCost).toBeGreaterThan(RESEARCH_TIERS[1].baseCost);
    expect(RESEARCH_TIERS[3].baseCost).toBeGreaterThan(RESEARCH_TIERS[2].baseCost);
    expect(RESEARCH_TIERS[2].durationTicks).toBeGreaterThan(RESEARCH_TIERS[1].durationTicks);
    expect(RESEARCH_TIERS[3].durationTicks).toBeGreaterThan(RESEARCH_TIERS[2].durationTicks);
  });
});

describe('Kosten und Dauer', () => {
  it('Grundkosten der Ebene, +25 % je eigener Stufe', () => {
    const e = makeEmpire('terran');
    expect(getResearchCost(e, 'weaponTech')).toBe(60_000);
    expect(getResearchCost(e, 'reinforcedShields')).toBe(150_000);
    expect(getResearchCost(e, 'hyperdrive')).toBe(300_000);
    e.research = { ...e.research, weaponTech: 2 };
    expect(getResearchCost(e, 'weaponTech')).toBe(90_000);
    // andere Forschungen werden nicht teurer
    expect(getResearchCost(e, 'defenseBelt')).toBe(60_000);
  });

  it('Dauer hängt von der Ebene ab', () => {
    const e = makeEmpire('terran');
    expect(getResearchDuration(e, 'deepDrilling')).toBe(RESEARCH_TIERS[1].durationTicks);
    expect(getResearchDuration(e, 'defenseGrid')).toBe(RESEARCH_TIERS[2].durationTicks);
    expect(getResearchDuration(e, 'colonialAdministration')).toBe(RESEARCH_TIERS[3].durationTicks);
  });

  it('Lumen-Orden: −25 % Kosten und −20 % Dauer (aufgerundet)', () => {
    const e = makeEmpire('lumen');
    expect(getResearchCost(e, 'weaponTech')).toBe(45_000);
    e.research = { ...e.research, weaponTech: 2 };
    expect(getResearchCost(e, 'weaponTech')).toBe(67_500);
    // 16 / 24 / 36 Ticks × 0,8 → 12,8 / 19,2 / 28,8 → aufgerundet
    expect(getResearchDuration(e, 'deepDrilling')).toBe(13);
    expect(getResearchDuration(e, 'defenseGrid')).toBe(20);
    expect(getResearchDuration(e, 'colonialAdministration')).toBe(29);
  });

  it('Lumen-Orden: eine gestartete Forschung läuft entsprechend kürzer', () => {
    let s = createInitialState({ seed: 1, players: [{ name: 'Orden', race: 'lumen', isAI: false }] });
    s = updateEmpire(s, P, (e) => ({ ...e, resources: { credits: 1_000_000, titanium: 0 } }));
    s = applyAction(s, { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' });
    expect(s.empires[P]!.resources.credits).toBe(1_000_000 - 45_000);
    for (let i = 0; i < 12; i++) s = advanceTick(s);
    expect(s.empires[P]!.research.weaponTech).toBe(0);
    s = advanceTick(s);
    expect(s.empires[P]!.research.weaponTech).toBe(1);
  });

  it('Forschung der Ebene 3 läuft entsprechend lange', () => {
    let s = rich({ economicDevelopment: 3 });
    s = applyAction(s, { type: 'START_RESEARCH', empireId: P, research: 'colonialAdministration' });
    for (let i = 0; i < RESEARCH_TIERS[3].durationTicks - 1; i++) s = advanceTick(s);
    expect(s.empires[P]!.research.colonialAdministration).toBe(0);
    s = advanceTick(s);
    expect(s.empires[P]!.research.colonialAdministration).toBe(1);
  });
});

describe('Voraussetzungen und Höchststufe', () => {
  it('gesperrt, bis die Vorstufe erreicht ist', () => {
    const action = { type: 'START_RESEARCH', empireId: P, research: 'reinforcedShields' } as const;
    expect(validateAction(rich({ defenseBelt: 1 }), action)).toEqual({ ok: false, reason: REASONS.RESEARCH_LOCKED });
    expect(validateAction(rich({ defenseBelt: 2 }), action)).toEqual({ ok: true });
  });

  it('meldet fehlende Voraussetzungen einzeln', () => {
    const e = makeEmpire('terran');
    expect(getMissingRequirements(e, 'hyperdrive')).toEqual([{ research: 'modularShipyards', level: 3 }]);
    expect(getMissingRequirements(e, 'weaponTech')).toEqual([]);
    e.research = { ...e.research, modularShipyards: 3 };
    expect(getMissingRequirements(e, 'hyperdrive')).toEqual([]);
  });

  it('keine Stufe über die Höchststufe hinaus', () => {
    const action = { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' } as const;
    const max = RESEARCH.weaponTech.maxLevel;
    expect(validateAction(rich({ weaponTech: max - 1 }), action)).toEqual({ ok: true });
    expect(validateAction(rich({ weaponTech: max }), action)).toEqual({ ok: false, reason: REASONS.RESEARCH_MAX_LEVEL });
    expect(isResearchAvailable(rich({ weaponTech: max }).empires[P]!, 'weaponTech')).toBe(false);
  });

  it('prüft in fester Reihenfolge: laufende Forschung, Höchststufe, Voraussetzung, Credits', () => {
    const e = makeEmpire('terran', { resources: { credits: 0, titanium: 0 } });
    expect(checkCanResearch(e, 'hyperdrive')).toEqual({ ok: false, reason: REASONS.RESEARCH_LOCKED });
    expect(checkCanResearch(e, 'weaponTech')).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_CREDITS });
    const busy = { ...e, activeResearch: { research: 'weaponTech' as const, ticksLeft: 3 } };
    expect(checkCanResearch(busy, 'hyperdrive')).toEqual({ ok: false, reason: REASONS.RESEARCH_IN_PROGRESS });
  });
});

describe('Wirkung der neuen Forschungen', () => {
  it('Tarnfelder erhöhen den Spionageangriff', () => {
    const e = makeEmpire('terran');
    const base = getSpyAttackPower(e, 10, 'recon');
    e.research = { ...e.research, cloakingFields: 2 };
    expect(getSpyAttackPower(e, 10, 'recon')).toBeCloseTo(base * (1 + 2 * RESEARCH.cloakingFields.effectPerLevel));
  });

  it('Abwehrnetz erhöht die Spionageabwehr', () => {
    const e = makeEmpire('terran', { ships: { terranShadowRunner: 10 } });
    const base = getSpyDefensePower(e);
    e.research = { ...e.research, defenseGrid: 3 };
    expect(getSpyDefensePower(e)).toBeCloseTo(base * (1 + 3 * RESEARCH.defenseGrid.effectPerLevel));
  });

  it('Kolonialverwaltung verbilligt Quadranten', () => {
    const e = makeEmpire('terran');
    const base = getAnnexCost(e, 10);
    e.research = { ...e.research, colonialAdministration: 4 };
    expect(getAnnexCost(e, 10)).toBe(Math.ceil(base * (1 - 4 * RESEARCH.colonialAdministration.effectPerLevel)));
  });

  it('Hyperraumantrieb verkürzt die Flugzeit bis zum Minimum', () => {
    const e = makeEmpire('terran');
    expect(getFleetTravelTicks(e)).toBe(FLEET_TRAVEL_TICKS);
    e.research = { ...e.research, hyperdrive: 1 };
    expect(getFleetTravelTicks(e)).toBe(FLEET_TRAVEL_TICKS - 1);
    e.research = { ...e.research, hyperdrive: RESEARCH.hyperdrive.maxLevel + 5 };
    expect(getFleetTravelTicks(e)).toBe(MIN_FLEET_TRAVEL_TICKS);
  });

  it('Flotten mit Hyperraumantrieb kommen früher an', () => {
    let s = rich({ hyperdrive: 1 });
    s = updateEmpire(s, P, (e) => ({ ...e, ships: { terranPatrolFighter: 10 }, protectedUntilTick: 0 }));
    s = updateEmpire(s, 'empire-02', (e) => ({ ...e, protectedUntilTick: 0 }));
    s = applyAction(s, { type: 'LAUNCH_ATTACK', empireId: P, targetId: 'empire-02', ships: { terranPatrolFighter: 10 } });
    expect(s.empires[P]!.fleets[0]!.ticksLeft).toBe(FLEET_TRAVEL_TICKS - 1);
  });
});

describe('migrateState', () => {
  it('ergänzt neue Forschungen in Spielständen der Version 2', () => {
    const current = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    const { cloakingFields: _c, defenseGrid: _d, hyperdrive: _h, colonialAdministration: _a, ...oldResearch } =
      current.empires[P]!.research;
    const old = {
      ...current,
      version: 2,
      empires: { [P]: { ...current.empires[P]!, research: { ...oldResearch, weaponTech: 3 } } },
    };
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[P]!.research).toMatchObject({ weaponTech: 3, cloakingFields: 0, hyperdrive: 0 });
    for (const r of RESEARCH_IDS) expect(migrated.empires[P]!.research[r]).toBeTypeOf('number');
  });

  it('lässt aktuelle Stände unverändert und lehnt unbekannte Versionen ab', () => {
    const current = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    expect(migrateState(current)).toBe(current);
    expect(migrateState({ ...current, version: 1 })).toBeNull();
    expect(migrateState({ ...current, version: 99 })).toBeNull();
  });
});
