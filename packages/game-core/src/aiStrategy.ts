/**
 * KI-Strategien (Phase 133): Eine Strategie weicht vom Rassenprofil ab (Faktoren, Einrichtungsmix, früher Rush auf
 * Sonderprojekte). Ohne Strategie bzw. mit `standard` spielt die KI ihr Rassenprofil wie bisher.
 */
import { AI_PROFILES, AI_RUSH_NEXIUM_SYNTHESIS_LEVEL, AI_STRATEGIES, AI_STRATEGY_CAPPED_KEYS, AI_STRATEGY_SHARE_MAX, withPrerequisites } from './constants';
import type { AiProfile, AiProfileNumberKey, AiStrategyDef, AiStrategyId, BuildingId, Empire } from './types';

/** Profil mit den Abweichungen einer Strategie (Original unverändert). */
export function applyAiStrategy(profile: AiProfile, strategy: AiStrategyId): AiProfile {
  const def = AI_STRATEGIES[strategy];
  const out: AiProfile = { ...profile };
  for (const [key, factor] of Object.entries(def.factors) as [AiProfileNumberKey, number][]) {
    const value = profile[key] * factor;
    out[key] = AI_STRATEGY_CAPPED_KEYS.includes(key) ? Math.min(AI_STRATEGY_SHARE_MAX, value) : value;
  }
  const mixFactors = Object.entries(def.mix) as [BuildingId, number][];
  if (mixFactors.length > 0) {
    // Mix gewichten und auf die alte Summe normieren, damit die Strategie nur die Verteilung ändert
    const entries = Object.entries(profile.buildingMix) as [BuildingId, number][];
    const before = entries.reduce((sum, [, v]) => sum + v, 0);
    const scaled = entries.map(([id, v]): [BuildingId, number] => [id, v * (def.mix[id] ?? 1)]);
    const after = scaled.reduce((sum, [, v]) => sum + v, 0);
    out.buildingMix = Object.fromEntries(scaled.map(([id, v]) => [id, after > 0 ? (v * before) / after : v])) as AiProfile['buildingMix'];
  }
  if (def.specialAfterSteps !== null) {
    const rest = profile.researchPlan.filter(([r]) => r !== 'specialProjects');
    const at = def.specialAfterSteps;
    out.researchPlan = withPrerequisites([...rest.slice(0, at), ['nexiumSynthesis', AI_RUSH_NEXIUM_SYNTHESIS_LEVEL], ['specialProjects', 1], ...rest.slice(at)]);
  }
  return out;
}

/**
 * Zwischenspeicher je Rassenprofil- und Strategie-Objekt (Laufzeit): `simulate --set` ersetzt diese Objekte durch Kopien,
 * dann wird neu gerechnet.
 */
const cache = new WeakMap<AiProfile, WeakMap<AiStrategyDef, AiProfile>>();

/** KI-Profil eines Imperiums: Rassenprofil, ggf. mit seiner Strategie. */
export function getAiProfile(empire: Pick<Empire, 'race' | 'aiStrategy'>): AiProfile {
  const base = AI_PROFILES[empire.race];
  const strategy = empire.aiStrategy;
  if (!strategy || strategy === 'standard') return base;
  const def = AI_STRATEGIES[strategy];
  let byDef = cache.get(base);
  if (!byDef) cache.set(base, (byDef = new WeakMap()));
  let profile = byDef.get(def);
  if (!profile) byDef.set(def, (profile = applyAiStrategy(base, strategy)));
  return profile;
}
