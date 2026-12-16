import { describe, expect, it } from 'vitest';
import { runAiTurns } from '../src/ai';
import { applyAiStrategy, getAiProfile } from '../src/aiStrategy';
import { AI_PROFILES, AI_RUSH_NEXIUM_SYNTHESIS_LEVEL, AI_STRATEGIES, AI_STRATEGY_IDS, AI_STRATEGY_SHARE_MAX, RESEARCH } from '../src/constants';
import { getSortedEmpireIds, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { AiProfile, GameState, RaceId } from '../src/types';
import { getPlayerView } from '../src/view';
import { testGame } from './helpers';

const sum = (mix: Readonly<Record<string, number>>) => Object.values(mix).reduce((a, b) => a + b, 0);

describe('KI-Strategien (Phase 133)', () => {
  it('Standard bzw. keine Strategie ist das Rassenprofil selbst', () => {
    expect(getAiProfile({ race: 'collective' })).toBe(AI_PROFILES.collective);
    expect(getAiProfile({ race: 'collective', aiStrategy: 'standard' })).toBe(AI_PROFILES.collective);
    expect(AI_STRATEGY_IDS[0]).toBe('standard');
    expect(Object.keys(AI_STRATEGIES).sort()).toEqual([...AI_STRATEGY_IDS].sort());
  });

  it('wendet Faktoren an und begrenzt Anteile und Chancen', () => {
    const base = AI_PROFILES.terran;
    const attack = getAiProfile({ race: 'terran', aiStrategy: 'attack' });
    expect(attack.attackChancePerTick).toBeCloseTo(Math.min(AI_STRATEGY_SHARE_MAX, base.attackChancePerTick * 2));
    expect(attack.attackMargin).toBeCloseTo(base.attackMargin * 0.85);
    expect(attack.fleetPowerPerQuadrant).toBeCloseTo(base.fleetPowerPerQuadrant * 1.5);
    // nicht genannte Werte bleiben
    expect(attack.spiesPerQuadrant).toBe(base.spiesPerQuadrant);
    // Grenze: Anteil über 1 wird gekappt
    const high: AiProfile = { ...base, shipBudgetShare: 0.9, spyChancePerTick: 0.6 };
    expect(applyAiStrategy(high, 'attack').shipBudgetShare).toBe(AI_STRATEGY_SHARE_MAX);
    expect(applyAiStrategy(high, 'espionage').spyChancePerTick).toBe(AI_STRATEGY_SHARE_MAX);
    // Original unverändert
    expect(AI_PROFILES.terran).toBe(base);
    expect(high.shipBudgetShare).toBe(0.9);
  });

  it('gewichtet den Einrichtungsmix und normiert ihn auf die alte Summe', () => {
    for (const race of ['terran', 'nyxari', 'korund'] as RaceId[]) {
      const base = AI_PROFILES[race];
      const spy = getAiProfile({ race, aiStrategy: 'espionage' });
      expect(sum(spy.buildingMix)).toBeCloseTo(sum(base.buildingMix));
      if (base.buildingMix.intelligenceCenter > 0) {
        const share = (p: AiProfile) => p.buildingMix.intelligenceCenter / sum(p.buildingMix);
        expect(share(spy)).toBeGreaterThan(share(base));
      }
    }
  });

  it('Rush erforscht Sonderprojekte früh, mit allen Voraussetzungen davor', () => {
    for (const race of ['terran', 'collective', 'sylph'] as RaceId[]) {
      const plan = getAiProfile({ race, aiStrategy: 'rush' }).researchPlan;
      const at = plan.findIndex(([r]) => r === 'specialProjects');
      expect(plan.filter(([r]) => r === 'specialProjects')).toHaveLength(1);
      expect(at).toBeLessThan(AI_PROFILES[race].researchPlan.findIndex(([r]) => r === 'specialProjects') + 1);
      // jede Voraussetzung eines Schritts steht vorher mit ausreichender Stufe
      const reached = new Map<string, number>();
      for (const [research, level] of plan) {
        for (const req of RESEARCH[research].requires) expect(reached.get(req.research) ?? 0).toBeGreaterThanOrEqual(req.level);
        reached.set(research, Math.max(reached.get(research) ?? 0, level));
      }
      expect(plan.slice(0, at).some(([r, level]) => r === 'nexiumSynthesis' && level >= AI_RUSH_NEXIUM_SYNTHESIS_LEVEL)).toBe(true);
    }
  });

  it('merkt sich das Ergebnis und rechnet neu, wenn Profil oder Strategie ersetzt werden (simulate --set)', () => {
    const first = getAiProfile({ race: 'lumen', aiStrategy: 'economy' });
    expect(getAiProfile({ race: 'lumen', aiStrategy: 'economy' })).toBe(first);
    const profiles = AI_PROFILES as Record<RaceId, AiProfile>;
    const strategies = AI_STRATEGIES as Record<string, (typeof AI_STRATEGIES)['economy']>;
    const savedProfile = profiles.lumen;
    const savedStrategy = strategies.economy!;
    try {
      profiles.lumen = { ...savedProfile, annexBudgetShare: 0.4 };
      expect(getAiProfile({ race: 'lumen', aiStrategy: 'economy' }).annexBudgetShare).toBeCloseTo(0.4 * 1.25);
      strategies.economy = { ...savedStrategy, factors: { ...savedStrategy.factors, annexBudgetShare: 2 } };
      expect(getAiProfile({ race: 'lumen', aiStrategy: 'economy' }).annexBudgetShare).toBeCloseTo(0.8);
    } finally {
      profiles.lumen = savedProfile;
      strategies.economy = savedStrategy;
    }
    expect(getAiProfile({ race: 'lumen', aiStrategy: 'economy' })).toBe(first);
  });

  it('die KI spielt ihre Strategie; andere sehen sie nicht', () => {
    const play = (withStrategy: boolean) => {
      let s: GameState = testGame({ players: ['collective:ai', 'terran:ai', 'terran'], protectionOver: true });
      const [ai] = getSortedEmpireIds(s);
      if (withStrategy) s = updateEmpire(s, ai!, (e) => ({ ...e, aiStrategy: 'economy' }));
      for (let t = 0; t < 60; t++) s = advanceTick(runAiTurns(s));
      return { s, ai: ai! };
    };
    const plain = play(false);
    const economy = play(true);
    expect(economy.s.empires[economy.ai]!.aiStrategy).toBe('economy');
    expect(economy.s.empires[economy.ai]!.buildings).not.toEqual(plain.s.empires[plain.ai]!.buildings);
    const human = getSortedEmpireIds(economy.s)[2]!;
    expect(getPlayerView(economy.s, human).empires[economy.ai]).not.toHaveProperty('aiStrategy');
  });
});
