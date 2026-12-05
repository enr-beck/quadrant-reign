import type { RngState } from './rng';

// ---------------------------------------------------------------------------
// IDs
// ---------------------------------------------------------------------------

export type RaceId = 'terran' | 'drakonid' | 'elonid' | 'collective';

export type BuildingId =
  | 'spaceport'
  | 'titaniumMine'
  | 'dock'
  | 'scoutStation'
  | 'constructionHall';

export type ResearchId =
  | 'weaponTech'
  | 'defenseBelt'
  | 'reinforcedShields'
  | 'economicDevelopment'
  | 'deepDrilling'
  | 'modularShipyards'
  | 'extendedCapacity';

export type ShipTypeId =
  // Terraner
  | 'terranPatrolFighter'
  | 'terranFrigate'
  | 'terranDestroyer'
  | 'terranBattlecruiser'
  | 'terranShadowRunner'
  // Drakoniden
  | 'drakonidClawFighter'
  | 'drakonidScaleFrigate'
  | 'drakonidFlameCruiser'
  | 'drakonidWyrmDreadnought'
  | 'drakonidMistStalker'
  // Eloniden
  | 'elonidLightGlider'
  | 'elonidPrismFrigate'
  | 'elonidSpectralCruiser'
  | 'elonidStarArk'
  | 'elonidWhisperScout'
  // Tech-Kollektiv
  | 'collectiveDrone'
  | 'collectiveSwarmFighter'
  | 'collectiveMonolith'
  | 'collectiveConstructColossus'
  | 'collectiveProbeNode';

export type EmpireId = string;

export type ShipKind = 'combat' | 'spy';

// ---------------------------------------------------------------------------
// Definitionen (statische Spieldaten in constants.ts)
// ---------------------------------------------------------------------------

/**
 * Rassen-Modifikatoren als relative Anteile (0.2 = +20 %, -0.25 = −25 %).
 * Ein Wert wirkt immer als Faktor (1 + wert) auf die jeweilige Größe.
 */
export interface RaceModifiers {
  /** Angriff aller Kampfschiffe (Phase 2) */
  attack: number;
  /** Verteidigung aller Kampfschiffe (Phase 2) */
  defense: number;
  /** Eigene Kampfverluste (Phase 2) */
  combatLosses: number;
  /** Menge eroberter Quadranten bei Sieg (Phase 2) */
  conqueredQuadrants: number;
  /** Credits-Produktion der Weltraumhäfen */
  creditsProduction: number;
  /** Kosten für das Annektieren von Quadranten */
  annexCost: number;
  /** Schiffskapazität */
  shipCapacity: number;
  /** Baukosten von Kampfschiffen */
  combatShipCost: number;
  /** Baukosten von Spionageschiffen */
  spyShipCost: number;
  /** Spionageangriff (Phase 2) */
  spyAttack: number;
  /** Spionageabwehr (Phase 2) */
  spyDefense: number;
  /** Eigene Spionageverluste (Phase 2) */
  spyLosses: number;
  /** Zusätzliche Spionageaktionen pro Tick, absolut (Phase 2) */
  extraSpyActionsPerTick: number;
}

export interface RaceDef {
  id: RaceId;
  name: string;
  description: string;
  modifiers: RaceModifiers;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  costCredits: number;
  costTitanium: number;
  buildTicks: number;
}

export interface ShipDef {
  id: ShipTypeId;
  race: RaceId;
  kind: ShipKind;
  name: string;
  attack: number;
  defense: number;
  spyAttack: number;
  spyDefense: number;
  costCredits: number;
  costTitanium: number;
  buildTicks: number;
}

export interface ResearchDef {
  id: ResearchId;
  name: string;
  description: string;
  /** Wirkung pro Level (Bedeutung je Forschung, siehe description) */
  effectPerLevel: number;
}

// ---------------------------------------------------------------------------
// Spielzustand
// ---------------------------------------------------------------------------

export interface Resources {
  credits: number;
  titanium: number;
}

export interface BuildOrder {
  building: BuildingId;
  count: number;
  ticksLeft: number;
}

export interface ShipOrder {
  shipType: ShipTypeId;
  count: number;
  ticksLeft: number;
}

export interface ResearchOrder {
  research: ResearchId;
  ticksLeft: number;
}

export interface Empire {
  id: EmpireId;
  name: string;
  race: RaceId;
  isAI: boolean;
  resources: Resources;
  /** Gesamtzahl der Raumquadranten */
  quadrants: number;
  /** Fertig gebaute Einrichtungen */
  buildings: Record<BuildingId, number>;
  /** Fertige Schiffe; fehlende Einträge = 0 */
  ships: Partial<Record<ShipTypeId, number>>;
  /** Forschungslevel */
  research: Record<ResearchId, number>;
  buildQueue: BuildOrder[];
  shipQueue: ShipOrder[];
  activeResearch: ResearchOrder | null;
}

export interface GameState {
  version: 1;
  tick: number;
  rng: RngState;
  empires: Record<EmpireId, Empire>;
  events: GameEvent[];
  nextEventId: number;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export type PlayerAction =
  | { type: 'ANNEX_QUADRANTS'; empireId: EmpireId; count: number }
  | { type: 'BUILD'; empireId: EmpireId; building: BuildingId; count: number }
  | { type: 'DEMOLISH'; empireId: EmpireId; building: BuildingId; count: number }
  | { type: 'BUILD_SHIPS'; empireId: EmpireId; shipType: ShipTypeId; count: number }
  | { type: 'START_RESEARCH'; empireId: EmpireId; research: ResearchId };

export type ValidationResult = { ok: true } | { ok: false; reason: string };

// ---------------------------------------------------------------------------
// Ereignisse
// ---------------------------------------------------------------------------

interface EventBase {
  id: number;
  tick: number;
  empireId: EmpireId;
}

export type GameEventPayload =
  | { type: 'QUADRANTS_ANNEXED'; count: number; cost: number }
  | { type: 'BUILDINGS_DEMOLISHED'; building: BuildingId; count: number }
  | { type: 'BUILDING_COMPLETED'; building: BuildingId; count: number }
  | { type: 'SHIPS_COMPLETED'; shipType: ShipTypeId; count: number }
  | { type: 'RESEARCH_COMPLETED'; research: ResearchId; level: number };

export type GameEvent = EventBase & GameEventPayload;
