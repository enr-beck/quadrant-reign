import type { AiProfile, AiProfileNumberKey, AiStrategyDef, AiStrategyId, RaceId, ResearchId, ResearchStep } from '../types';
import { SHIPS } from './ships';
import { RESEARCH, RESEARCH_NEXIUM_TIER, RESEARCH_NEXIUM_FROM_LEVEL } from './research';
import { RESEARCH_IDS, SHIP_TYPE_IDS, RACE_IDS } from './ids';
import { AI_NEXIUM_SYNTHESIS_LEVEL } from './ai';

/**
 * Forschungsplan der KI (Phase 50): erst die eigenen Schritte, danach alle Forschungen bis zur Höchststufe – zuerst
 * die in `finish` genannten in dieser Reihenfolge, der Rest in Baumreihenfolge. So bestimmt der Plan die Reihenfolge,
 * und in langen Partien forscht die KI trotzdem alles aus.
 */
function researchPlan(steps: readonly ResearchStep[], finish: readonly ResearchId[]): ResearchStep[] {
  const order = [...finish, ...RESEARCH_IDS.filter((r) => !finish.includes(r))];
  return withPrerequisites(withNexiumSupply([...steps, ...order.map((r): ResearchStep => [r, RESEARCH[r].maxLevel])]));
}

/**
 * Phase 89: Vor dem ersten Schritt, der Nexium kostet (Ebene RESEARCH_NEXIUM_TIER bis mindestens Stufe
 * RESEARCH_NEXIUM_FROM_LEVEL), kommt Nexium-Synthese bis AI_NEXIUM_SYNTHESIS_LEVEL – sonst hätte die KI keine Raffinerien.
 */
function withNexiumSupply(steps: readonly ResearchStep[]): ResearchStep[] {
  const first = steps.findIndex(([r, level]) => RESEARCH[r].tier === RESEARCH_NEXIUM_TIER && level >= RESEARCH_NEXIUM_FROM_LEVEL);
  if (first < 0 || steps.slice(0, first).some(([r]) => r === 'nexiumSynthesis')) return [...steps];
  return [...steps.slice(0, first), ['nexiumSynthesis', AI_NEXIUM_SYNTHESIS_LEVEL], ...steps.slice(first)];
}

/**
 * Stellt jedem Planschritt die Voraussetzungen voran, die weiter vorn noch fehlen (Phase 54). So bleibt der Plan
 * nicht an einem gesperrten Schritt hängen, wenn sich Voraussetzungen ändern.
 */
export function withPrerequisites(steps: readonly ResearchStep[]): ResearchStep[] {
  const planned = new Map<ResearchId, number>();
  const result: ResearchStep[] = [];
  const add = ([research, level]: ResearchStep): void => {
    for (const r of RESEARCH[research].requires) {
      if ((planned.get(r.research) ?? 0) < r.level) add([r.research, r.level]);
    }
    result.push([research, level]);
    planned.set(research, Math.max(planned.get(research) ?? 0, level));
  };
  steps.forEach(add);
  return result;
}

const BASE_AI_PROFILE: AiProfile = {
  buildingMix: { spaceport: 0.23, titaniumMine: 0.23, dock: 0.1, scoutStation: 0.1, constructionHall: 0.12, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.04 },
  researchPlan: researchPlan(
    [['economicDevelopment', 3], ['weaponTech', 2], ['defenseBelt', 2], ['deepDrilling', 2], ['colonialAdministration', 2], ['weaponTech', 4], ['defenseBelt', 4], ['extendedCapacity', 2], ['reinforcedShields', 2]],
    ['economicDevelopment', 'weaponTech', 'defenseBelt', 'deepDrilling', 'colonialAdministration', 'extendedCapacity', 'reinforcedShields', 'modularShipyards', 'defenseGrid', 'cloakingFields', 'hyperdrive'],
  ),
  researchPaybackTicks: 80,
  researchSavingTicks: 10,
  reserveCredits: 5_000,
  reserveTicks: 10,
  fleetPowerPerQuadrant: 100,
  spiesPerQuadrant: 0.2,
  shipBudgetShare: 0.5,
  annexBudgetShare: 0.8,
  spyChancePerTick: 0.15,
  attackChancePerTick: 0.15,
  attackMargin: 1.3,
  // Phase 139: Flotten-Rücklage (vorher fest 80 % je Angriff, beliebig viele Flotten gleichzeitig)
  attackFleetShare: 0.8,
  maxAttackFleets: 1,
  holdAttackOnThreat: 1,
  marketMargin: 0.05,
  // Phase 127: Grundwert; stärkere Rassen (Chitari, Terraner) seltener, schwache (Nyxari, Kollektiv, Umbrite) öfter
  allianceWillingness: 0.15,
};

const AI_PROFILES_WITHOUT_SPECIAL: Readonly<Record<RaceId, AiProfile>> = {
  terran: {
    ...BASE_AI_PROFILE,
    allianceWillingness: 0.05,
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 3], ['defenseBelt', 2], ['deepDrilling', 2], ['colonialAdministration', 2],
        ['defenseBelt', 4], ['extendedCapacity', 3], ['weaponTech', 3], ['reinforcedShields', 2],
        ['economicDevelopment', 6], ['colonialAdministration', 5], ['defenseBelt', 7],
        ['extendedCapacity', 6], ['weaponTech', 6],
      ],
      [
        'economicDevelopment', 'colonialAdministration', 'defenseBelt', 'extendedCapacity', 'weaponTech', 'deepDrilling',
        'reinforcedShields', 'defenseGrid', 'modularShipyards', 'cloakingFields', 'hyperdrive',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'planetaryBulwarks', 'carrierDocks',
      ],
    ),
  },
  drakonid: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.24, titaniumMine: 0.24, dock: 0.1, scoutStation: 0.15, constructionHall: 0.07, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.02 },
    researchPlan: researchPlan(
      [
        ['weaponTech', 3], ['economicDevelopment', 2], ['defenseBelt', 2], ['reinforcedShields', 2],
        ['weaponTech', 5], ['deepDrilling', 2], ['modularShipyards', 3], ['hyperdrive', 1],
        ['economicDevelopment', 4], ['reinforcedShields', 4], ['weaponTech', 7], ['hyperdrive', 2],
      ],
      [
        'weaponTech', 'reinforcedShields', 'economicDevelopment', 'deepDrilling', 'defenseBelt',
        'modularShipyards', 'colonialAdministration', 'extendedCapacity', 'defenseGrid', 'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'invasionDoctrine', 'salvageTeams',
      ],
    ),
    fleetPowerPerQuadrant: 160,
    spiesPerQuadrant: 0.15,
    shipBudgetShare: 0.5,
    attackChancePerTick: 0.3,
    attackMargin: 1.15,
  },
  nyxari: {
    ...BASE_AI_PROFILE,
    allianceWillingness: 0.3,
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 2], ['weaponTech', 2], ['cloakingFields', 2], ['economicDevelopment', 3],
        ['colonialAdministration', 2], ['cloakingFields', 4], ['defenseBelt', 2], ['defenseGrid', 2],
        ['deepDrilling', 2], ['economicDevelopment', 5], ['cloakingFields', 6],
        ['colonialAdministration', 4],
      ],
      [
        'cloakingFields', 'economicDevelopment', 'colonialAdministration', 'defenseGrid', 'deepDrilling',
        'defenseBelt', 'extendedCapacity', 'weaponTech', 'reinforcedShields', 'modularShipyards',
        'hyperdrive',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'rapidDeployment', 'operationsReserve',
      ],
    ),
    fleetPowerPerQuadrant: 60,
    spiesPerQuadrant: 0.6,
    spyChancePerTick: 0.4,
    attackChancePerTick: 0.08,
  },
  collective: {
    ...BASE_AI_PROFILE,
    allianceWillingness: 0.3,
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 2], ['deepDrilling', 2], ['extendedCapacity', 2], ['weaponTech', 2],
        ['extendedCapacity', 4], ['defenseBelt', 2], ['economicDevelopment', 4], ['weaponTech', 4],
        ['reinforcedShields', 2], ['extendedCapacity', 6], ['colonialAdministration', 2],
      ],
      [
        'extendedCapacity', 'dockExtension', 'economicDevelopment', 'weaponTech', 'defenseBelt', 'deepDrilling',
        'reinforcedShields', 'colonialAdministration', 'modularShipyards', 'defenseGrid', 'hyperdrive',
        'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'carrierDocks', 'planetaryBulwarks',
      ],
    ),
    buildingMix: { spaceport: 0.23, titaniumMine: 0.23, dock: 0.15, scoutStation: 0.05, constructionHall: 0.12, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.04 },
    fleetPowerPerQuadrant: 150,
  },
  // Starker Angriff, wenig Verluste, Schiffe nur aus Titanium: viele Minen, greifen oft an
  korund: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.17, titaniumMine: 0.32, dock: 0.1, scoutStation: 0.15, constructionHall: 0.02, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.06 },
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 2], ['deepDrilling', 3], ['weaponTech', 2], ['deepDrilling', 5],
        ['weaponTech', 4], ['defenseBelt', 2], ['reinforcedShields', 2], ['economicDevelopment', 4],
        ['modularShipyards', 2], ['weaponTech', 6], ['deepDrilling', 7],
      ],
      [
        'deepDrilling', 'weaponTech', 'reinforcedShields', 'economicDevelopment', 'defenseBelt',
        'modularShipyards', 'extendedCapacity', 'colonialAdministration', 'hyperdrive', 'defenseGrid',
        'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'salvageTeams', 'invasionDoctrine',
      ],
    ),
    // Wenig Credits (Schiffe nur aus Titanium) und schnelle Forschung: sparen kürzer, damit der Ausbau nicht stockt
    researchSavingTicks: 6,
    fleetPowerPerQuadrant: 180,
    shipBudgetShare: 0.6,
    attackChancePerTick: 0.25,
    attackMargin: 1.15,
    marketMargin: 0.03,
  },
  // Gelehrte: forschen zuerst die Wirtschaft und die Kapazität aus, bauen die Flotte langsamer auf
  lumen: {
    ...BASE_AI_PROFILE,
    // Phase 89: Raffinerie-Bonus +50 %, daher mehr Raffinerien
    buildingMix: { ...BASE_AI_PROFILE.buildingMix, spaceport: 0.21, titaniumMine: 0.21, refinery: 0.08 },
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 3], ['deepDrilling', 2], ['colonialAdministration', 2],
        ['extendedCapacity', 2], ['economicDevelopment', 5], ['deepDrilling', 4],
        ['colonialAdministration', 4], ['weaponTech', 2], ['defenseBelt', 2],
      ],
      [
        'economicDevelopment', 'deepDrilling', 'colonialAdministration', 'extendedCapacity', 'defenseBelt',
        'weaponTech', 'reinforcedShields', 'defenseGrid', 'modularShipyards', 'cloakingFields', 'hyperdrive',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'planetaryBulwarks', 'traceAnalysis',
      ],
    ),
    // Billige und schnelle Forschung: sparen länger darauf und ziehen Wirtschaftsforschung früher vor
    researchPaybackTicks: 120,
    researchSavingTicks: 20,
    fleetPowerPerQuadrant: 80,
    shipBudgetShare: 0.4,
    attackChancePerTick: 0.1,
    marketMargin: 0.08,
  },
  // Schnell im Bau und im Flug, Schiffe nur aus Titanium
  sylph: {
    ...BASE_AI_PROFILE,
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 3], ['deepDrilling', 2], ['weaponTech', 2], ['deepDrilling', 4],
        ['weaponTech', 4], ['cloakingFields', 2], ['defenseBelt', 2], ['economicDevelopment', 4],
        ['reinforcedShields', 2], ['weaponTech', 6],
      ],
      [
        'deepDrilling', 'weaponTech', 'economicDevelopment', 'cloakingFields', 'defenseBelt',
        'reinforcedShields', 'extendedCapacity', 'colonialAdministration', 'hyperdrive', 'defenseGrid',
        'modularShipyards',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'pioneerProgram', 'carrierDocks',
      ],
    ),
    // Bauen sehr schnell: sparen kürzer auf Forschung, damit der Ausbau nicht stockt
    researchSavingTicks: 6,
    buildingMix: { spaceport: 0.18, titaniumMine: 0.33, dock: 0.1, scoutStation: 0.1, constructionHall: 0.07, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.04 },
    spiesPerQuadrant: 0.3,
    spyChancePerTick: 0.25,
    attackChancePerTick: 0.2,
  },
  // Kaum Verluste, viel Eroberung: greifen oft und schon mit knappem Vorteil an
  chitari: {
    ...BASE_AI_PROFILE,
    allianceWillingness: 0.05,
    researchPlan: researchPlan(
      [
        ['weaponTech', 3], ['economicDevelopment', 2], ['defenseBelt', 2], ['weaponTech', 5],
        ['deepDrilling', 2], ['economicDevelopment', 4], ['extendedCapacity', 2], ['weaponTech', 7],
        ['modularShipyards', 3], ['hyperdrive', 1],
      ],
      [
        'weaponTech', 'economicDevelopment', 'defenseBelt', 'deepDrilling', 'extendedCapacity', 'hyperdrive',
        'modularShipyards', 'colonialAdministration', 'defenseGrid', 'reinforcedShields', 'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'invasionDoctrine', 'salvageTeams',
      ],
    ),
    buildingMix: { spaceport: 0.23, titaniumMine: 0.23, dock: 0.15, scoutStation: 0.1, constructionHall: 0.07, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.04 },
    fleetPowerPerQuadrant: 180,
    shipBudgetShare: 0.6,
    attackChancePerTick: 0.25,
    attackMargin: 1.15,
  },
  // Angriff und hohe gegnerische Verluste
  pyrarch: {
    ...BASE_AI_PROFILE,
    researchPlan: researchPlan(
      [
        ['weaponTech', 3], ['economicDevelopment', 2], ['deepDrilling', 2], ['defenseBelt', 2],
        ['weaponTech', 5], ['modularShipyards', 3], ['hyperdrive', 1], ['economicDevelopment', 4],
        ['reinforcedShields', 2], ['weaponTech', 7], ['hyperdrive', 2],
      ],
      [
        'weaponTech', 'economicDevelopment', 'defenseBelt', 'reinforcedShields', 'deepDrilling',
        'modularShipyards', 'extendedCapacity', 'colonialAdministration', 'defenseGrid', 'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'invasionDoctrine', 'salvageTeams',
      ],
    ),
    buildingMix: { spaceport: 0.24, titaniumMine: 0.24, dock: 0.1, scoutStation: 0.15, constructionHall: 0.07, naniteFactory: 0.08, resourceBunker: 0.03, undergroundHangar: 0.04, intelligenceCenter: 0.03, refinery: 0.02 },
    fleetPowerPerQuadrant: 150,
    attackChancePerTick: 0.2,
    attackMargin: 1.2,
  },
  // Starke Spionageabwehr, schnelle Flotten
  umbrite: {
    ...BASE_AI_PROFILE,
    allianceWillingness: 0.3,
    researchPlan: researchPlan(
      [
        ['economicDevelopment', 2], ['defenseBelt', 2], ['defenseGrid', 2], ['weaponTech', 3],
        ['defenseGrid', 4], ['economicDevelopment', 4], ['deepDrilling', 2], ['weaponTech', 5],
        ['reinforcedShields', 2], ['defenseGrid', 6],
      ],
      [
        'defenseGrid', 'traceAnalysis', 'weaponTech', 'economicDevelopment', 'defenseBelt', 'deepDrilling',
        'reinforcedShields', 'extendedCapacity', 'colonialAdministration', 'modularShipyards', 'hyperdrive',
        'cloakingFields',
        // Phase 59: weitere Ebene-3-Forschungen für die Plätze
        'rapidDeployment',
      ],
    ),
    spiesPerQuadrant: 0.4,
    spyChancePerTick: 0.25,
    attackChancePerTick: 0.15,
  },
};

/**
 * Phase 92: Rassen mit Spezialschiff erforschen Sonderprojekte vor ihrem ersten Ebene-3-Schritt (samt Nexium-Synthese 2
 * als Voraussetzung, damit sie Raffinerien bauen und Nexium für die Schiffe haben).
 */
function withSpecialProjects(steps: readonly ResearchStep[], race: RaceId): ResearchStep[] {
  if (!SHIP_TYPE_IDS.some((id) => SHIPS[id].race === race && SHIPS[id].ability)) return [...steps];
  const first = steps.findIndex(([r]) => RESEARCH[r].tier === 3);
  const at = first < 0 ? steps.length : first;
  return withPrerequisites([...steps.slice(0, at), ['specialProjects', 1], ...steps.slice(at)]);
}

export const AI_PROFILES: Readonly<Record<RaceId, AiProfile>> = Object.fromEntries(
  RACE_IDS.map((race) => {
    const profile = AI_PROFILES_WITHOUT_SPECIAL[race];
    return [race, { ...profile, researchPlan: withSpecialProjects(profile.researchPlan, race) }];
  }),
) as unknown as Record<RaceId, AiProfile>;

// ---------------------------------------------------------------------------
// KI-Strategien (Phase 133): Abweichungen vom Rassenprofil, Startwerte mit dem User abgestimmt (2026-12-14),
// Messwerte in planning/phase-133-ai-strategies.md
// ---------------------------------------------------------------------------

export const AI_STRATEGY_IDS: readonly AiStrategyId[] = ['standard', 'economy', 'defense', 'attack', 'espionage', 'rush'];

/** Diese Werte sind Anteile bzw. Wahrscheinlichkeiten und bleiben nach den Faktoren höchstens AI_STRATEGY_SHARE_MAX. */
export const AI_STRATEGY_CAPPED_KEYS: readonly AiProfileNumberKey[] = ['shipBudgetShare', 'annexBudgetShare', 'spyChancePerTick', 'attackChancePerTick', 'allianceWillingness', 'attackFleetShare'];
export const AI_STRATEGY_SHARE_MAX = 1;
/** Nexium-Synthese-Stufe, die die Rush-Strategie vor den Sonderprojekten erforscht (deren Voraussetzung) */
export const AI_RUSH_NEXIUM_SYNTHESIS_LEVEL = 2;

export const AI_STRATEGIES: Readonly<Record<AiStrategyId, AiStrategyDef>> = {
  standard: { factors: {}, mix: {}, specialAfterSteps: null },
  economy: {
    factors: { annexBudgetShare: 1.25, shipBudgetShare: 0.6, fleetPowerPerQuadrant: 0.6, researchPaybackTicks: 1.5, attackChancePerTick: 0.5, spyChancePerTick: 0.5 },
    mix: { spaceport: 1.3, titaniumMine: 1.3, scoutStation: 0.5, undergroundHangar: 0.5 },
    specialAfterSteps: null,
  },
  defense: {
    factors: { attackChancePerTick: 0.5, attackMargin: 1.3, allianceWillingness: 2, attackFleetShare: 0.75 },
    mix: { scoutStation: 2, resourceBunker: 2, undergroundHangar: 2 },
    specialAfterSteps: null,
  },
  attack: {
    factors: { attackChancePerTick: 2, attackMargin: 0.85, fleetPowerPerQuadrant: 1.5, shipBudgetShare: 1.3, annexBudgetShare: 0.8, maxAttackFleets: 2 },
    mix: { dock: 1.5, constructionHall: 1.5 },
    specialAfterSteps: null,
  },
  espionage: {
    factors: { spiesPerQuadrant: 2.5, spyChancePerTick: 2.5, attackChancePerTick: 0.7 },
    mix: { intelligenceCenter: 3 },
    specialAfterSteps: null,
  },
  rush: {
    factors: { shipBudgetShare: 1.2 },
    mix: { refinery: 2 },
    specialAfterSteps: 4,
  },
};
