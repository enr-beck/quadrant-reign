import {
  emptyCombatProfile,
  getCalculatorShipTypes,
  RACE_IDS,
  RESEARCH,
  type BuildingId,
  type CombatProfile,
  type EmpireId,
  type IntelResources,
  type PlayerView,
  type RaceId,
  type ResearchId,
  type ShipTypeId,
  type SiegeStatus,
} from '@quadrant-reign/game-core';

/** Kampfrelevante Forschung und Einrichtungen des Verteidigers (Auswahl der Eingabefelder). */
export const DEFENDER_RESEARCH: readonly ResearchId[] = ['defenseBelt', 'reinforcedShields'];

/** Forschungsstufen auf die Höchststufe aus game-core begrenzen (eingefügte Codes oder Texte können mehr enthalten). */
export function clampResearch(profile: CombatProfile): CombatProfile {
  const research = { ...profile.research };
  for (const id of Object.keys(research) as ResearchId[]) research[id] = Math.min(RESEARCH[id].maxLevel, research[id]);
  return { ...profile, research };
}
export const DEFENDER_BUILDINGS: readonly BuildingId[] = ['scoutStation', 'undergroundHangar'];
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

export function initialState(view: PlayerView): CalcState {
  if (saved && saved.playerId === view.playerId) return saved;
  const otherRace = RACE_IDS.find((r) => r !== view.self.race) ?? view.self.race;
  return { enemy: emptyCombatProfile(otherRace), enemyResources: null, siege: 'white', fleet: {}, sourceEventId: null, targetId: null, playerId: view.playerId, unknown: NOTHING_UNKNOWN };
}
