import {
  emptyCombatProfile,
  getCalculatorShipTypes,
  RACE_IDS,
  getResearchLevelLimit,
  RESEARCH,
  type BuildingId,
  type CombatProfile,
  getSpyAgentTypes,
  type EmpireId,
  type IntelFleet,
  type IntelResources,
  type PlayerView,
  type RaceId,
  type ResearchId,
  type ShipTypeId,
  type SiegeStatus,
  type SpyMission,
} from '@quadrant-reign/game-core';

/** Kampfrelevante Forschung und Einrichtungen des Verteidigers (Auswahl der Eingabefelder). */
export const DEFENDER_RESEARCH: readonly ResearchId[] = ['defenseBelt', 'reinforcedShields'];

/**
 * Forschungsstufen auf die Höchststufe aus game-core begrenzen (eingefügte Codes oder Texte können mehr enthalten);
 * Forschungen mit Meisterstufen (Phase 145) sind nach oben offen.
 */
export function clampResearch(profile: CombatProfile): CombatProfile {
  const research = { ...profile.research };
  for (const id of Object.keys(research) as ResearchId[]) research[id] = Math.min(getResearchLevelLimit(id), research[id]);
  return { ...profile, research };
}
export const DEFENDER_BUILDINGS: readonly BuildingId[] = ['scoutStation', 'undergroundHangar'];
/** Phase 135: Eingabefelder der Spionageabwehr des Gegners */
export const SPY_DEFENDER_RESEARCH: readonly ResearchId[] = ['defenseGrid', 'operationsReserve'];
export const SPY_DEFENDER_BUILDINGS: readonly BuildingId[] = ['intelligenceCenter'];
export const SPY_MISSIONS: readonly SpyMission[] = ['recon', 'theft', 'sabotage'];

/** Phase 135: Kampf- oder Spionagerechner */
export type CalcMode = 'combat' | 'spy';
export const CALC_MODES: readonly CalcMode[] = ['combat', 'spy'];
export const SIEGE_LEVELS: readonly SiegeStatus[] = ['white', 'yellow', 'red'];

export type Fleet = Partial<Record<ShipTypeId, number>>;
export type Message = { tone: 'good' | 'warn'; lines: string[] };

export interface CalcState {
  enemy: CombatProfile;
  /** Ungeschützte Vorräte des Gegners aus dem Bericht (für die Plünderung); null = unbekannt */
  enemyResources: IntelResources | null;
  siege: SiegeStatus;
  fleet: Fleet;
  /** Bericht, aus dem der Gegner stammt (für die Auswahlliste) */
  sourceEventId: number | null;
  /** Ziel-Imperium, falls bekannt (für die Übernahme ins Angriffsformular) */
  targetId: EmpireId | null;
  /** Spieler, zu dem der Stand gehört (anderes Imperium → neu beginnen) */
  playerId: EmpireId;
  /** Im Bericht nicht aufgeklärt (Phase 105): die Eingaben stehen auf 0, die echten Werte sind unbekannt */
  unknown: Unknown;
  /** Phase 135: Flotten des Gegners aus einem vollständigen Bericht; null = unbekannt */
  enemyFleets: IntelFleet[] | null;
  /** Tick des übernommenen Berichts, falls bekannt */
  reportTick: number | null;
  /** Heimkehrende Flotten zur Verteidigung zählen */
  withReturning: boolean;
  mode: CalcMode;
  /** Spionagerechner: geschickte Spione und Mission */
  spies: Fleet;
  mission: SpyMission;
}

export type Unknown = { ships: boolean; research: boolean };
export const NOTHING_UNKNOWN: Unknown = { ships: false, research: false };

/** Stand über Reiterwechsel hinweg (nur im Speicher, nicht im Spielstand). */
let saved: CalcState | null = null;

export function rememberState(state: CalcState): void {
  saved = state;
}

/** Eigene Kampfschiffe, die angreifen können, und Spezialschiffe mit Wirkung nach dem Kampf (Phase 103). */
export const attackTypes = (race: RaceId): ShipTypeId[] => getCalculatorShipTypes(race);

export const homeFleet = (view: PlayerView): Fleet => {
  const fleet: Fleet = {};
  for (const id of attackTypes(view.self.race)) fleet[id] = view.self.ships[id] ?? 0;
  return fleet;
};

/** Phase 135: alle Spione daheim (Schiffe, die auf Missionen gehen können) */
export const homeSpies = (view: PlayerView): Fleet => {
  const spies: Fleet = {};
  for (const id of getSpyAgentTypes(view.self.race)) spies[id] = view.self.ships[id] ?? 0;
  return spies;
};

export function initialState(view: PlayerView): CalcState {
  if (saved && saved.playerId === view.playerId) return saved;
  const otherRace = RACE_IDS.find((r) => r !== view.self.race) ?? view.self.race;
  return {
    enemy: emptyCombatProfile(otherRace),
    enemyResources: null,
    siege: 'white',
    fleet: {},
    sourceEventId: null,
    targetId: null,
    playerId: view.playerId,
    unknown: NOTHING_UNKNOWN,
    enemyFleets: null,
    reportTick: null,
    withReturning: true,
    mode: 'combat',
    spies: homeSpies(view),
    mission: 'recon',
  };
}
