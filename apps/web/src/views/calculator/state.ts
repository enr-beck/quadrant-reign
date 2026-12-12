import {
  emptyCombatProfile,
  getRaceShipTypes,
  RACE_IDS,
  SHIPS,
  type BuildingId,
  type CombatProfile,
  type EmpireId,
  type PlayerView,
  type RaceId,
  type ResearchId,
  type ShipTypeId,
  type SiegeStatus,
} from '@quadrant-reign/game-core';

/** Kampfrelevante Forschung und Einrichtungen des Verteidigers (Auswahl der Eingabefelder). */
export const DEFENDER_RESEARCH: readonly ResearchId[] = ['defenseBelt', 'reinforcedShields'];
export const DEFENDER_BUILDINGS: readonly BuildingId[] = ['scoutStation', 'undergroundHangar'];
export const SIEGE_LEVELS: readonly SiegeStatus[] = ['white', 'yellow', 'red'];

export type Fleet = Partial<Record<ShipTypeId, number>>;
export type Message = { tone: 'good' | 'warn'; lines: string[] };

export interface CalcState {
  enemy: CombatProfile;
  siege: SiegeStatus;
  fleet: Fleet;
  /** Bericht, aus dem der Gegner stammt (für die Auswahlliste) */
  sourceEventId: number | null;
  /** Ziel-Imperium, falls bekannt (für die Übernahme ins Angriffsformular) */
  targetId: EmpireId | null;
  /** Spieler, zu dem der Stand gehört (anderes Imperium → neu beginnen) */
  playerId: EmpireId;
}

/** Stand über Reiterwechsel hinweg (nur im Speicher, nicht im Spielstand). */
let saved: CalcState | null = null;

export function rememberState(state: CalcState): void {
  saved = state;
}

/** Eigene Kampfschiffe, die angreifen können (Schiffe ohne Angriff tragen zum Sieg nichts bei). */
export const attackTypes = (race: RaceId): ShipTypeId[] => getRaceShipTypes(race).filter((id) => SHIPS[id].kind === 'combat' && SHIPS[id].attack > 0);

export const homeFleet = (view: PlayerView): Fleet => {
  const fleet: Fleet = {};
  for (const id of attackTypes(view.self.race)) fleet[id] = view.self.ships[id] ?? 0;
  return fleet;
};

export function initialState(view: PlayerView): CalcState {
  if (saved && saved.playerId === view.playerId) return saved;
  const otherRace = RACE_IDS.find((r) => r !== view.self.race) ?? view.self.race;
  return { enemy: emptyCombatProfile(otherRace), siege: 'white', fleet: {}, sourceEventId: null, targetId: null, playerId: view.playerId };
}
