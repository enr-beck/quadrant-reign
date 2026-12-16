import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiNexiumTarget, aiResearch, chooseMasterResearch } from '../src/ai';
import { getConquestRate, getQuadrantBaseDefense } from '../src/combat';
import {
  AI_PROFILES,
  CONQUEST_RATE,
  QUADRANT_BASE_DEFENSE,
  RESEARCH,
  RESEARCH_IDS,
  RESEARCH_MASTER,
  RESEARCH_MASTER_DURATION_TICKS,
  RESEARCH_MASTER_NEXIUM_BASE,
} from '../src/constants';
import { getAnnexCost, getCarrierDocksBonus } from '../src/modifiers';
import { getResearchScore } from '../src/protection';
import { REASONS } from '../src/reasons';
import {
  getMasterLevel,
  getResearchCost,
  getResearchDuration,
  getResearchEffect,
  getResearchNexiumCost,
  isResearchMaxed,
} from '../src/research';
import { getSpyActionCapacity, getSpyActionsPerTick } from '../src/spyActions';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState, RaceId, ResearchId } from '../src/types';
import { makeEmpire, testGame } from './helpers';

const P = 'empire-01';

const withResearch = (research: Partial<Empire['research']>, race: RaceId = 'terran', overrides: Partial<Empire> = {}): Empire => {
  const e = makeEmpire(race, overrides);
  return { ...e, research: { ...e.research, ...research } };
};

/** Spielstand nach der Schutzzeit mit Ebene-3-Voraussetzungen und viel Nexium. */
function game(research: Partial<Record<ResearchId, number>>, nexium = 1_000_000): GameState {
  return updateEmpire(testGame({ protectionOver: true }), P, (e) => ({
    ...e,
    research: { ...e.research, weaponTech: 3, reinforcedShields: 3, dockExtension: 3, extendedCapacity: 3, deepDrilling: 3, ...research },
    resources: { ...e.resources, credits: 0, nexium },
  }));
}

describe('Meisterstufen (Phase 145)', () => {
  it('gibt es nur für die vorgesehenen Ebene-3-Forschungen, nicht für Spurenanalyse, Hyperraumantrieb und Sonderprojekte', () => {
    for (const id of Object.keys(RESEARCH_MASTER) as ResearchId[]) expect(RESEARCH[id].tier, id).toBe(3);
    for (const id of ['traceAnalysis', 'hyperdrive', 'specialProjects'] as const) expect(RESEARCH_MASTER[id]).toBeUndefined();
    expect(isResearchMaxed(withResearch({ hyperdrive: 10 }), 'hyperdrive')).toBe(true);
    expect(isResearchMaxed(withResearch({ traceAnalysis: 10 }), 'traceAnalysis')).toBe(true);
    expect(isResearchMaxed(withResearch({ carrierDocks: 10 }), 'carrierDocks')).toBe(false);
    expect(isResearchMaxed(withResearch({ carrierDocks: 25 }), 'carrierDocks')).toBe(false);
  });

  it('kosten nur Nexium, exponentiell steigend, mit dem Rassenfaktor der Forschungskosten', () => {
    const m1 = withResearch({ carrierDocks: 10 });
    expect(getResearchCost(m1, 'carrierDocks')).toBe(0);
    expect(getResearchNexiumCost(m1, 'carrierDocks')).toBe(RESEARCH_MASTER_NEXIUM_BASE);
    expect(getResearchNexiumCost(withResearch({ carrierDocks: 11 }), 'carrierDocks')).toBe(14_000);
    expect(getResearchNexiumCost(withResearch({ carrierDocks: 14 }), 'carrierDocks')).toBe(38_416);
    // Lumen: Forschungskosten −25 %
    expect(getResearchNexiumCost(withResearch({ carrierDocks: 10 }, 'lumen'), 'carrierDocks')).toBe(7_500);
    // Stufe 9 → 10 bleibt wie bisher
    expect(getResearchCost(withResearch({ carrierDocks: 9 }), 'carrierDocks')).toBeGreaterThan(0);
    expect(getResearchNexiumCost(withResearch({ carrierDocks: 9 }), 'carrierDocks')).toBe(2_500);
  });

  it('dauern RESEARCH_MASTER_DURATION_TICKS (mit Rassenfaktor)', () => {
    expect(getResearchDuration(withResearch({ carrierDocks: 10 }), 'carrierDocks')).toBe(RESEARCH_MASTER_DURATION_TICKS);
    expect(getResearchDuration(withResearch({ carrierDocks: 10 }, 'lumen'), 'carrierDocks')).toBe(RESEARCH_MASTER_DURATION_TICKS * 0.75);
    expect(getResearchDuration(withResearch({ carrierDocks: 9 }), 'carrierDocks')).toBe(36);
  });

  it('lassen sich nur auf Stufe 10 starten und laufen über die Höchststufe hinaus', () => {
    const at9 = game({ carrierDocks: 9 }, 1_000_000);
    expect(getMasterLevel(at9.empires[P]!, 'carrierDocks')).toBe(0);
    let s = game({ carrierDocks: 10 });
    const action = { type: 'START_RESEARCH', empireId: P, research: 'carrierDocks' } as const;
    expect(validateAction(s, action)).toEqual({ ok: true });
    s = applyAction(s, action);
    expect(s.empires[P]!.resources.nexium).toBe(1_000_000 - RESEARCH_MASTER_NEXIUM_BASE);
    for (let i = 0; i < RESEARCH_MASTER_DURATION_TICKS; i++) s = advanceTick(s);
    expect(s.empires[P]!.research.carrierDocks).toBe(11);
    expect(getMasterLevel(s.empires[P]!, 'carrierDocks')).toBe(1);
  });

  it('scheitern ohne genug Nexium; Hyperraumantrieb bleibt bei 10', () => {
    expect(validateAction(game({ carrierDocks: 10 }, 9_999), { type: 'START_RESEARCH', empireId: P, research: 'carrierDocks' })).toEqual({
      ok: false,
      reason: REASONS.INSUFFICIENT_NEXIUM,
    });
    const hyper = game({ modularShipyards: 3, hyperdrive: 10 });
    expect(validateAction(hyper, { type: 'START_RESEARCH', empireId: P, research: 'hyperdrive' })).toEqual({
      ok: false,
      reason: REASONS.RESEARCH_MAX_LEVEL,
    });
  });

  it('lassen sich auch in die Warteschlange stellen', () => {
    const s = game({ carrierDocks: 10 });
    expect(validateAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'research', research: 'carrierDocks' } })).toEqual({ ok: true });
    expect(validateAction(game({ traceAnalysis: 10, defenseGrid: 2 }), { type: 'QUEUE_ADD', empireId: P, order: { kind: 'research', research: 'traceAnalysis' } })).toEqual({
      ok: false,
      reason: REASONS.RESEARCH_MAX_LEVEL,
    });
  });

  it('wirken mit dem Meisterwert je Stufe', () => {
    expect(getCarrierDocksBonus(withResearch({ carrierDocks: 13 }))).toBeCloseTo(0.3 + 3 * 0.01);
    expect(getQuadrantBaseDefense(withResearch({ planetaryBulwarks: 12 }))).toBeCloseTo(QUADRANT_BASE_DEFENSE + 10 + 0.7);
    const spy = withResearch({ rapidDeployment: 10, operationsReserve: 12 });
    expect(getSpyActionsPerTick({ ...spy, research: { ...spy.research, rapidDeployment: 11 } }) - getSpyActionsPerTick(spy)).toBeCloseTo(0.03);
    expect(getSpyActionCapacity(spy) - getSpyActionCapacity(withResearch({ rapidDeployment: 10, operationsReserve: 10 }))).toBe(2);
  });

  it('halten die Deckel von Bergungstrupps, Invasionsdoktrin und Kolonialverwaltung ein', () => {
    expect(getResearchEffect(withResearch({ salvageTeams: 100 }), 'salvageTeams')).toBeCloseTo(0.3);
    expect(getResearchEffect(withResearch({ salvageTeams: 12 }), 'salvageTeams')).toBeCloseTo(0.16);
    expect(getConquestRate(withResearch({ invasionDoctrine: 100 }))).toBeCloseTo(CONQUEST_RATE + 0.05 + 0.03);
    const annex10 = withResearch({ colonialAdministration: 10 }, 'terran', { quadrants: 100 });
    const annexMax = withResearch({ colonialAdministration: 100 }, 'terran', { quadrants: 100 });
    expect(getAnnexCost(annexMax, 1) / getAnnexCost(annex10, 1)).toBeCloseTo(0.65 / 0.75, 3);
  });

  it('ändern nichts an Stufen bis 10', () => {
    for (const id of RESEARCH_IDS) {
      const e = withResearch({ [id]: RESEARCH[id].maxLevel });
      expect(getResearchEffect(e, id), id).toBeCloseTo(RESEARCH[id].effectPerLevel * RESEARCH[id].maxLevel);
    }
  });

  it('zählen für die Punkte wie die letzte normale Stufe', () => {
    const at10 = getResearchScore({ carrierDocks: 10 });
    const at9 = getResearchScore({ carrierDocks: 9 });
    expect(getResearchScore({ carrierDocks: 12 }) - at10).toBeCloseTo(2 * (at10 - at9));
  });
});

describe('KI und Meisterstufen (Phase 145)', () => {
  const profile = AI_PROFILES.terran;
  /** KI mit erfülltem Forschungsplan: alle Planschritte erreicht. */
  function done(nexium: number): GameState {
    const base = testGame({ players: ['terran:ai'], protectionOver: true });
    return updateEmpire(base, P, (e) => {
      const research = { ...e.research };
      for (const [r, level] of profile.researchPlan) research[r] = Math.max(research[r], level);
      return { ...e, research, resources: { ...e.resources, nexium } };
    });
  }

  it('wählt erst nach erfülltem Plan eine Meisterstufe, die mit den wenigsten Meisterstufen', () => {
    const s = done(0);
    const e = s.empires[P]!;
    const first = chooseMasterResearch(e, profile);
    expect(first).not.toBeNull();
    expect(RESEARCH_MASTER[first!]).toBeDefined();
    const bumped = { ...e, research: { ...e.research, [first!]: e.research[first!] + 1 } };
    expect(chooseMasterResearch(bumped, profile)).not.toBe(first);
    expect(chooseMasterResearch(testGame({ players: ['terran:ai'] }).empires[P]!, profile)).toBeNull();
  });

  it('startet sie nur mit Nexium über dem eigenen Ziel', () => {
    const probe = done(0);
    const target = aiNexiumTarget(probe.empires[P]!, profile, probe.markets.titanium.referencePrice);
    const poor = done(target + RESEARCH_MASTER_NEXIUM_BASE - 1);
    expect(aiResearch(poor, P, profile).empires[P]!.activeResearch).toBeNull();
    const rich = done(target + RESEARCH_MASTER_NEXIUM_BASE);
    const after = aiResearch(rich, P, profile).empires[P]!;
    expect(after.activeResearch).not.toBeNull();
    expect(after.resources.nexium).toBe(target);
  });
});
