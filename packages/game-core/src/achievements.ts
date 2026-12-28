/**
 * Achievements (Phase 170): Welche Werte ein Imperium gerade erreicht und welche Stufen das sind. Der Kern merkt sich
 * nichts; gesammelt wird außerhalb (am Konto auf dem Server, im Browser im Einzelspiel).
 */
import { findAllianceOf } from './alliances';
import { getDefensePower, getFleetAttackPower } from './combat';
import {
  ACHIEVEMENT_TOP_RESEARCH_LEVEL,
  ACHIEVEMENT_UPGRADE_STEPS,
  ACHIEVEMENTS,
  MARKET_START_PRICE,
  RESEARCH,
  RESEARCH_IDS,
  SEASON_MEDAL_MIN_TICKS,
  SEASON_MEDAL_RANKS,
  UPGRADABLE_BUILDING_IDS,
} from './constants';
import { floorSafe } from './math';
import { getBuildingLevel } from './modifiers';
import { getEmpireScore } from './protection';
import { getRankingPoints } from './ranking';
import type { AchievementDef, AchievementId, AchievementTier, Empire, EmpireId, GameEvent, GameState, ResearchId, Resources, ShipCounts } from './types';

export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[];

/** Erreichte Werte je Achievement; ein fehlender Eintrag heißt „nichts erreicht“. */
export type AchievementValues = Partial<Record<AchievementId, number>>;

export const isAchievementId = (id: unknown): id is AchievementId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ACHIEVEMENTS, id);

/** Stufen eines Achievements in aufsteigender Reihenfolge. */
export function achievementTiers(def: AchievementDef): AchievementTier[] {
  const count = def.kind === 'medals' ? SEASON_MEDAL_RANKS : def.thresholds.length;
  return Array.from({ length: count }, (_, i) => (i + 1) as AchievementTier);
}

/** Höchste Stufe, die ein Wert erreicht; 0 = keine. Medaillen haben keine Schwellen (siehe seasonMedal). */
export function getAchievementTier(id: AchievementId, value: number): AchievementTier | 0 {
  return ACHIEVEMENTS[id].thresholds.filter((t) => value >= t).length as AchievementTier | 0;
}

/** Stufen, die ein Wert über den bisher besten hinaus erreicht, aufsteigend. */
export function newAchievementTiers(id: AchievementId, best: number, value: number): AchievementTier[] {
  const reached = getAchievementTier(id, value);
  return achievementTiers(ACHIEVEMENTS[id]).filter((tier) => tier > getAchievementTier(id, best) && tier <= reached);
}

/** Medaille für einen Platz am Ende einer Season (3 = Gold, 2 = Silber, 1 = Bronze) oder null. */
export function seasonMedal(rank: number, ticks: number): AchievementTier | null {
  if (ticks < SEASON_MEDAL_MIN_TICKS || rank < 1 || rank > SEASON_MEDAL_RANKS) return null;
  return (SEASON_MEDAL_RANKS + 1 - rank) as AchievementTier;
}

/** Wert einer Beute in Credits zum Startkurs. */
export function getLootValue(loot: Resources): number {
  return loot.credits + loot.titanium * MARKET_START_PRICE.titanium + loot.nexium * MARKET_START_PRICE.nexium;
}

const sumCounts = (ships: ShipCounts): number => Object.values(ships).reduce((sum: number, n) => sum + (n ?? 0), 0);

/** Alle Schiffe des Imperiums, daheim und unterwegs. */
function allShips(empire: Empire): ShipCounts {
  const total: ShipCounts = { ...empire.ships };
  for (const fleet of empire.fleets) {
    for (const [id, count] of Object.entries(fleet.ships) as [keyof ShipCounts, number | undefined][]) total[id] = (total[id] ?? 0) + (count ?? 0);
  }
  return total;
}

/** Werte aus den Forschungsstufen; auch für archivierte Seasons, von denen nur die Rangliste bleibt. */
export function getResearchAchievementValues(research: Readonly<Partial<Record<string, number>>>): AchievementValues {
  const level = (id: ResearchId): number => research[id] ?? 0;
  const top = RESEARCH_IDS.filter((id) => RESEARCH[id].tier === 3 && RESEARCH[id].maxLevel >= ACHIEVEMENT_TOP_RESEARCH_LEVEL);
  return {
    researchLevel: Math.max(0, ...RESEARCH_IDS.map(level)),
    topResearch: top.filter((id) => level(id) >= ACHIEVEMENT_TOP_RESEARCH_LEVEL).length,
  };
}

function empireValues(state: GameState, empire: Empire): AchievementValues {
  const upgraded = ACHIEVEMENT_UPGRADE_STEPS.filter(
    (step) => UPGRADABLE_BUILDING_IDS.filter((id) => getBuildingLevel(empire, id) >= step.level).length >= step.types,
  ).length;
  return {
    points: getRankingPoints(getEmpireScore(empire)),
    quadrants: empire.quadrants,
    ...getResearchAchievementValues(empire.research),
    buildingLevels: upgraded,
    attackPower: floorSafe(getFleetAttackPower(empire, allShips(empire))),
    defensePower: floorSafe(getDefensePower(empire)),
    attacksWon: empire.stats.attacksWon,
    defensesWon: empire.stats.defensesWon,
    allianceJoined: findAllianceOf(state.alliances ?? [], empire.id) ? 1 : 0,
  };
}

function eventValue(event: GameEvent): [AchievementId, number] | null {
  if (event.type === 'COMBAT') return event.role === 'attacker' ? ['conquest', event.report.quadrantsConquered] : null;
  if (event.type === 'SPY_REPORT') {
    if (event.report.stolen) return ['theft', getLootValue(event.report.stolen)];
    return event.report.destroyed ? ['sabotage', sumCounts(event.report.destroyed)] : null;
  }
  // Nur wer gegründet hat, nicht wem eine Allianz übergeben wurde
  if (event.type === 'ALLIANCE') return event.change === 'founded' && event.subjectId === event.empireId ? ['allianceFounded', 1] : null;
  return null;
}

/**
 * Was die Imperien im jetzigen Stand erreichen, dazu das Beste aus ihren Ereignissen ab `fromEventId` (je Kampf, Raub und
 * Sabotage). Imperien nach einem Eingriff der Spielleitung bekommen keinen Eintrag.
 */
export function getAchievementValues(state: GameState, empireIds: Iterable<EmpireId>, fromEventId = 0): Map<EmpireId, AchievementValues> {
  const result = new Map<EmpireId, AchievementValues>();
  for (const id of empireIds) {
    const empire = state.empires[id];
    if (empire && !empire.adminAdjusted) result.set(id, empireValues(state, empire));
  }
  // Ereignisse sind nach ID sortiert: nur die neuen am Ende ansehen
  for (let i = state.events.length - 1; i >= 0 && state.events[i]!.id >= fromEventId; i--) {
    const event = state.events[i]!;
    const values = result.get(event.empireId);
    const found = values && eventValue(event);
    if (found) values[found[0]] = Math.max(values[found[0]] ?? 0, found[1]);
  }
  return result;
}
