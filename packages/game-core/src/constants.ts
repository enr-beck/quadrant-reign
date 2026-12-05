/**
 * Zentrales Balancing. Alle Kosten, Bauzeiten, Produktionsraten, Rassenboni
 * und Formelfaktoren stehen hier – keine Magic Numbers in anderen Dateien.
 * Die Werte sind vorläufig (Phase 1) und werden später justiert.
 */
import type {
  AiProfile,
  BuildingDef,
  BuildingId,
  RaceDef,
  RaceId,
  RaceModifiers,
  ResearchDef,
  ResearchId,
  ShipDef,
  ShipTypeId,
  SpyMission,
} from './types';

export const STATE_VERSION = 2;

// ---------------------------------------------------------------------------
// Start-Werte
// ---------------------------------------------------------------------------

export const STARTING_QUADRANTS = 50;
export const STARTING_CREDITS = 50_000;
export const STARTING_TITANIUM = 10_000;
export const STARTING_BUILDINGS: Readonly<Record<BuildingId, number>> = {
  spaceport: 10,
  titaniumMine: 5,
  dock: 0,
  scoutStation: 0,
  constructionHall: 0,
};

// ---------------------------------------------------------------------------
// Rassen
// ---------------------------------------------------------------------------

const NO_MODIFIERS: RaceModifiers = {
  attack: 0,
  defense: 0,
  combatLosses: 0,
  conqueredQuadrants: 0,
  creditsProduction: 0,
  annexCost: 0,
  shipCapacity: 0,
  combatShipCost: 0,
  spyShipCost: 0,
  spyAttack: 0,
  spyDefense: 0,
  spyLosses: 0,
  extraSpyActionsPerTick: 0,
};

export const RACES: Readonly<Record<RaceId, RaceDef>> = {
  terran: {
    id: 'terran',
    name: 'Terraner',
    description: 'Ausgewogen mit starker Wirtschaft.',
    modifiers: {
      ...NO_MODIFIERS,
      defense: 0.25,
      creditsProduction: 0.2,
      annexCost: -0.25,
      shipCapacity: 0.1,
    },
  },
  drakonid: {
    id: 'drakonid',
    name: 'Drakoniden',
    description: 'Offensive Kriegerrasse.',
    modifiers: {
      ...NO_MODIFIERS,
      attack: 0.4,
      defense: 0.2,
      combatLosses: -0.3,
      conqueredQuadrants: 0.2,
    },
  },
  elonid: {
    id: 'elonid',
    name: 'Eloniden',
    description: 'Meister der Spionage.',
    modifiers: {
      ...NO_MODIFIERS,
      spyAttack: 0.25,
      spyDefense: 0.15,
      spyLosses: -0.5,
      spyShipCost: -0.2,
      extraSpyActionsPerTick: 1,
    },
  },
  collective: {
    id: 'collective',
    name: 'Tech-Kollektiv',
    description: 'Masse und günstiger Bau.',
    modifiers: {
      ...NO_MODIFIERS,
      combatShipCost: -0.35,
      spyShipCost: -0.4,
      annexCost: -0.4,
    },
  },
};

// ---------------------------------------------------------------------------
// Einrichtungen
// ---------------------------------------------------------------------------

export const BUILDINGS: Readonly<Record<BuildingId, BuildingDef>> = {
  spaceport: {
    id: 'spaceport',
    name: 'Weltraumhafen',
    costCredits: 2_000,
    costTitanium: 100,
    buildTicks: 3,
  },
  titaniumMine: {
    id: 'titaniumMine',
    name: 'Titanium-Mine',
    costCredits: 2_500,
    costTitanium: 0,
    buildTicks: 3,
  },
  dock: {
    id: 'dock',
    name: 'Dock',
    costCredits: 1_500,
    costTitanium: 300,
    buildTicks: 2,
  },
  scoutStation: {
    id: 'scoutStation',
    name: 'Späher-Station',
    costCredits: 3_000,
    costTitanium: 400,
    buildTicks: 4,
  },
  constructionHall: {
    id: 'constructionHall',
    name: 'Konstruktionshalle',
    costCredits: 3_000,
    costTitanium: 500,
    buildTicks: 4,
  },
};

/** Maximal eine Einrichtung pro Quadrant. */
export const BUILDINGS_PER_QUADRANT = 1;

export const SPACEPORT_CREDITS_PER_TICK = 200;
export const MINE_TITANIUM_PER_TICK = 50;
export const DOCK_SHIP_CAPACITY = 20;

/** Späher-Station: +1 % Angriff/Verteidigung pro % bebauter Quadranten, max. +40 %. */
export const SCOUT_STATION_BONUS_PER_PERCENT = 0.01;
export const SCOUT_STATION_BONUS_MAX = 0.4;

/** Konstruktionshalle: −2,5 % Schiffskosten pro % bebauter Quadranten, max. −50 %. */
export const CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT = 0.025;
export const CONSTRUCTION_HALL_DISCOUNT_MAX = 0.5;

// ---------------------------------------------------------------------------
// Quadranten & Kapazität
// ---------------------------------------------------------------------------

/** Grundkapazität an Schiffen (Kampf + Spionage) pro Quadrant. */
export const BASE_SHIP_CAPACITY_PER_QUADRANT = 10;

/** Kosten des n-ten neuen Quadranten: (BASE + PER_QUADRANT × aktuelle Anzahl) × Rassenfaktor. */
export const ANNEX_BASE_COST = 1_000;
export const ANNEX_COST_PER_QUADRANT = 20;

// ---------------------------------------------------------------------------
// Schiffe (je Rasse 4 Kampfschiffe + 1 Spionageschiff)
// ---------------------------------------------------------------------------

type ShipStats = Omit<ShipDef, 'id' | 'race' | 'kind' | 'name'>;

function combat(id: ShipTypeId, race: RaceId, name: string, stats: ShipStats): ShipDef {
  return { id, race, kind: 'combat', name, ...stats };
}

function spy(id: ShipTypeId, race: RaceId, name: string, stats: ShipStats): ShipDef {
  return { id, race, kind: 'spy', name, ...stats };
}

const NO_SPY = { spyAttack: 0, spyDefense: 0 };
const NO_COMBAT = { attack: 0, defense: 0 };

export const SHIPS: Readonly<Record<ShipTypeId, ShipDef>> = {
  // Terraner – ausgewogen
  terranPatrolFighter: combat('terranPatrolFighter', 'terran', 'Patrouillenjäger', {
    attack: 4, defense: 4, ...NO_SPY, costCredits: 1_500, costTitanium: 100, buildTicks: 2,
  }),
  terranFrigate: combat('terranFrigate', 'terran', 'Geleitfregatte', {
    attack: 9, defense: 10, ...NO_SPY, costCredits: 4_000, costTitanium: 400, buildTicks: 4,
  }),
  terranDestroyer: combat('terranDestroyer', 'terran', 'Zerstörer', {
    attack: 20, defense: 20, ...NO_SPY, costCredits: 9_000, costTitanium: 1_000, buildTicks: 6,
  }),
  terranBattlecruiser: combat('terranBattlecruiser', 'terran', 'Schlachtkreuzer', {
    attack: 45, defense: 45, ...NO_SPY, costCredits: 20_000, costTitanium: 2_500, buildTicks: 8,
  }),
  terranShadowRunner: spy('terranShadowRunner', 'terran', 'Schattenläufer', {
    ...NO_COMBAT, spyAttack: 5, spyDefense: 5, costCredits: 2_500, costTitanium: 200, buildTicks: 3,
  }),

  // Drakoniden – angriffsstark
  drakonidClawFighter: combat('drakonidClawFighter', 'drakonid', 'Klauenjäger', {
    attack: 6, defense: 3, ...NO_SPY, costCredits: 1_600, costTitanium: 120, buildTicks: 2,
  }),
  drakonidScaleFrigate: combat('drakonidScaleFrigate', 'drakonid', 'Schuppenfregatte', {
    attack: 12, defense: 8, ...NO_SPY, costCredits: 4_200, costTitanium: 450, buildTicks: 4,
  }),
  drakonidFlameCruiser: combat('drakonidFlameCruiser', 'drakonid', 'Flammenkreuzer', {
    attack: 26, defense: 16, ...NO_SPY, costCredits: 9_500, costTitanium: 1_100, buildTicks: 6,
  }),
  drakonidWyrmDreadnought: combat('drakonidWyrmDreadnought', 'drakonid', 'Lindwurm-Schlachtschiff', {
    attack: 58, defense: 36, ...NO_SPY, costCredits: 21_000, costTitanium: 2_700, buildTicks: 8,
  }),
  drakonidMistStalker: spy('drakonidMistStalker', 'drakonid', 'Nebelpirscher', {
    ...NO_COMBAT, spyAttack: 4, spyDefense: 4, costCredits: 2_500, costTitanium: 200, buildTicks: 3,
  }),

  // Eloniden – leichte Kampfschiffe, starke Spionage
  elonidLightGlider: combat('elonidLightGlider', 'elonid', 'Lichtgleiter', {
    attack: 3, defense: 4, ...NO_SPY, costCredits: 1_400, costTitanium: 90, buildTicks: 2,
  }),
  elonidPrismFrigate: combat('elonidPrismFrigate', 'elonid', 'Prismafregatte', {
    attack: 8, defense: 9, ...NO_SPY, costCredits: 3_800, costTitanium: 380, buildTicks: 4,
  }),
  elonidSpectralCruiser: combat('elonidSpectralCruiser', 'elonid', 'Spektralkreuzer', {
    attack: 18, defense: 19, ...NO_SPY, costCredits: 8_600, costTitanium: 950, buildTicks: 6,
  }),
  elonidStarArk: combat('elonidStarArk', 'elonid', 'Sternenarche', {
    attack: 40, defense: 42, ...NO_SPY, costCredits: 19_000, costTitanium: 2_400, buildTicks: 8,
  }),
  elonidWhisperScout: spy('elonidWhisperScout', 'elonid', 'Flüsterkundschafter', {
    ...NO_COMBAT, spyAttack: 7, spyDefense: 6, costCredits: 2_500, costTitanium: 200, buildTicks: 3,
  }),

  // Tech-Kollektiv – schwächere Einzelschiffe, dafür billig (Rassenrabatt)
  collectiveDrone: combat('collectiveDrone', 'collective', 'Arbeitsdrohne', {
    attack: 3, defense: 3, ...NO_SPY, costCredits: 1_500, costTitanium: 100, buildTicks: 2,
  }),
  collectiveSwarmFighter: combat('collectiveSwarmFighter', 'collective', 'Schwarmjäger', {
    attack: 7, defense: 7, ...NO_SPY, costCredits: 4_000, costTitanium: 400, buildTicks: 4,
  }),
  collectiveMonolith: combat('collectiveMonolith', 'collective', 'Monolith', {
    attack: 15, defense: 17, ...NO_SPY, costCredits: 9_000, costTitanium: 1_000, buildTicks: 6,
  }),
  collectiveConstructColossus: combat('collectiveConstructColossus', 'collective', 'Konstrukt-Koloss', {
    attack: 34, defense: 38, ...NO_SPY, costCredits: 20_000, costTitanium: 2_500, buildTicks: 8,
  }),
  collectiveProbeNode: spy('collectiveProbeNode', 'collective', 'Sondenknoten', {
    ...NO_COMBAT, spyAttack: 4, spyDefense: 5, costCredits: 2_500, costTitanium: 200, buildTicks: 3,
  }),
};

// ---------------------------------------------------------------------------
// Forschung
// ---------------------------------------------------------------------------

export const RESEARCH_BASE_COST = 150_000;
/** Jede abgeschlossene Forschungsstufe erhöht die Kosten aller Forschungen um diesen Anteil der Basis. */
export const RESEARCH_COST_GROWTH_PER_LEVEL = 0.1;
export const RESEARCH_DURATION_TICKS = 12;

export const RESEARCH: Readonly<Record<ResearchId, ResearchDef>> = {
  weaponTech: {
    id: 'weaponTech',
    name: 'Waffentechnologie',
    description: '+4 % Angriff pro Level',
    effectPerLevel: 0.04,
  },
  defenseBelt: {
    id: 'defenseBelt',
    name: 'Verteidigungsgürtel',
    description: '+4 % Verteidigung pro Level',
    effectPerLevel: 0.04,
  },
  reinforcedShields: {
    id: 'reinforcedShields',
    name: 'Verstärkte Schilde',
    description: '−4 % Kampfverluste pro Level',
    effectPerLevel: 0.04,
  },
  economicDevelopment: {
    id: 'economicDevelopment',
    name: 'Wirtschaftsentwicklung',
    description: '+5 % Hafen-Einnahmen pro Level',
    effectPerLevel: 0.05,
  },
  deepDrilling: {
    id: 'deepDrilling',
    name: 'Tiefenbohrer',
    description: '+5 % Minen-Einnahmen pro Level',
    effectPerLevel: 0.05,
  },
  modularShipyards: {
    id: 'modularShipyards',
    name: 'Modulare Werften',
    description: '−1 Tick Schiffsbauzeit pro Level',
    effectPerLevel: 1,
  },
  extendedCapacity: {
    id: 'extendedCapacity',
    name: 'Erweiterte Planetenkapazität',
    description: '+1 Schiffskapazität pro Quadrant und Level',
    effectPerLevel: 1,
  },
};

/** Minimale Schiffsbauzeit, auch mit Modularen Werften. */
export const MIN_SHIP_BUILD_TICKS = 1;

// ---------------------------------------------------------------------------
// Sonstiges
// ---------------------------------------------------------------------------

/** Maximale Anzahl gespeicherter Ereignisse je Imperium (älteste fallen raus). */
export const MAX_EVENTS_PER_EMPIRE = 100;

export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];
export const SHIP_TYPE_IDS = Object.keys(SHIPS) as ShipTypeId[];
export const RACE_IDS = Object.keys(RACES) as RaceId[];

/** Toleranz beim Auf-/Abrunden von Kostenformeln (gleicht Gleitkomma-Fehler wie 1950.0000000000002 aus). */
export const ROUNDING_EPSILON = 1e-9;

// ---------------------------------------------------------------------------
// Kampf & Flotten (Phase 2)
// ---------------------------------------------------------------------------

/** Flugzeit einer Angriffsflotte zum Ziel und zurück (je Richtung). */
export const FLEET_TRAVEL_TICKS = 3;

/** Grundverteidigung pro Quadrant (Planetare Abwehr), unabhängig von Schiffen. */
export const QUADRANT_BASE_DEFENSE = 5;

/** Zufallsschwankung der Kampfkraft je Seite: Faktor in [1 − v, 1 + v]. */
export const COMBAT_RANDOM_VARIANCE = 0.1;

/** Verlustrate des Siegers bei gleich starken Seiten; sinkt mit Überlegenheit. */
export const WINNER_BASE_LOSS_RATE = 0.1;
/** Verlustrate des Verlierers bei gleich starken Seiten; steigt mit Unterlegenheit. */
export const LOSER_BASE_LOSS_RATE = 0.3;
/** Obergrenze des Kräfteverhältnisses für die Verlierer-Verlustrate. */
export const LOSER_LOSS_RATIO_CAP = 2;

/** Anteil der Verteidiger-Quadranten, die bei einem Sieg erobert werden. */
export const CONQUEST_RATE = 0.1;
/** Kein Imperium fällt durch Eroberung unter diese Quadrantenzahl. */
export const MIN_EMPIRE_QUADRANTS = 10;

// ---------------------------------------------------------------------------
// Spionage (Phase 2)
// ---------------------------------------------------------------------------

export const BASE_SPY_ACTIONS_PER_TICK = 1;
/** Spionageabwehr pro Quadrant, auch ohne eigene Spionageschiffe. */
export const SPY_BASE_DEFENSE_PER_QUADRANT = 0.5;
export const SPY_MIN_SUCCESS_CHANCE = 0.05;
export const SPY_MAX_SUCCESS_CHANCE = 0.95;
/** Schwierigkeit je Mission als Faktor auf den Spionageangriff. */
export const SPY_MISSION_FACTORS: Readonly<Record<SpyMission, number>> = {
  recon: 1,
  theft: 0.6,
  sabotage: 0.4,
};
export const SPY_LOSS_RATE_ON_FAILURE = 0.3;
export const SPY_LOSS_RATE_ON_SUCCESS = 0.05;

/** Ressourcenraub: Anteil der Ziel-Ressourcen, gedeckelt pro eingesetztem Spion. */
export const THEFT_RATE = 0.05;
export const THEFT_CREDITS_CAP_PER_SPY = 1_000;
export const THEFT_TITANIUM_CAP_PER_SPY = 250;

/** Sabotage: Anteil zerstörter Kampfschiffe je Typ, gedeckelt pro eingesetztem Spion. */
export const SABOTAGE_RATE = 0.05;
export const SABOTAGE_MAX_SHIPS_PER_SPY = 0.5;

// ---------------------------------------------------------------------------
// Schutzregeln (Phase 2)
// ---------------------------------------------------------------------------

/** Anfängerschutz ab Spielstart in Ticks. */
export const NEWBIE_PROTECTION_TICKS = 48;
/** Größenkorridor: Ziel-Punkte müssen zwischen MIN und MAX × eigene Punkte liegen. */
export const SIZE_CORRIDOR_MIN = 0.5;
export const SIZE_CORRIDOR_MAX = 2;
/** Mindestabstand zwischen zwei Angriffsstarts auf dasselbe Ziel. */
export const ATTACK_COOLDOWN_TICKS = 12;

/** Punkte-Gewichte für den Größenkorridor. */
export const SCORE_PER_QUADRANT = 10;
export const SCORE_PER_BUILDING = 5;
/**
 * Punkte je Kampf-/Spionagewert eines Schiffes (attack + defense + spyAttack + spyDefense).
 * Bewusst niedrig: Der Korridor soll vor allem die Imperiumsgröße begrenzen, nicht jede Aufrüstung bestrafen.
 */
export const SCORE_PER_SHIP_POINT = 0.25;

// ---------------------------------------------------------------------------
// KI (Phase 2)
// ---------------------------------------------------------------------------

/** Anzahl Quadranten, die die KI auf einmal annektiert. */
export const AI_ANNEX_BATCH = 5;
/** Maximale Anzahl Gebäude, die die KI pro Zug in Auftrag gibt. */
export const AI_MAX_BUILDINGS_PER_TURN = 10;
/** Anteil der eigenen Kampfschiffe, die die KI auf einen Angriff schickt. */
export const AI_ATTACK_FLEET_SHARE = 0.8;
/** Anteil der eigenen Spionageschiffe, die die KI auf eine Mission schickt. */
export const AI_SPY_SHARE_PER_MISSION = 0.5;
/** Wahrscheinlichkeitsgrenzen für die Missionswahl der KI: < recon → Aufklärung, < theft → Raub, sonst Sabotage. */
export const AI_SPY_MISSION_THRESHOLDS = { recon: 0.4, theft: 0.8 } as const;

const BASE_AI_PROFILE: AiProfile = {
  buildingMix: { spaceport: 0.4, titaniumMine: 0.2, dock: 0.1, scoutStation: 0.1, constructionHall: 0.2 },
  researchPriority: [
    'economicDevelopment',
    'weaponTech',
    'defenseBelt',
    'deepDrilling',
    'extendedCapacity',
    'reinforcedShields',
    'modularShipyards',
  ],
  reserveCredits: 5_000,
  fleetPowerPerQuadrant: 10,
  spiesPerQuadrant: 0.2,
  shipBudgetShare: 0.5,
  spyChancePerTick: 0.15,
  attackChancePerTick: 0.15,
  attackMargin: 1.3,
};

export const AI_PROFILES: Readonly<Record<RaceId, AiProfile>> = {
  terran: BASE_AI_PROFILE,
  drakonid: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.4, titaniumMine: 0.2, dock: 0.1, scoutStation: 0.2, constructionHall: 0.1 },
    researchPriority: ['weaponTech', 'economicDevelopment', 'reinforcedShields', 'defenseBelt', 'deepDrilling', 'extendedCapacity', 'modularShipyards'],
    fleetPowerPerQuadrant: 20,
    spiesPerQuadrant: 0.05,
    shipBudgetShare: 0.6,
    attackChancePerTick: 0.3,
    attackMargin: 1.15,
  },
  elonid: {
    ...BASE_AI_PROFILE,
    fleetPowerPerQuadrant: 6,
    spiesPerQuadrant: 0.6,
    spyChancePerTick: 0.4,
    attackChancePerTick: 0.08,
  },
  collective: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.4, titaniumMine: 0.2, dock: 0.15, scoutStation: 0.05, constructionHall: 0.2 },
    fleetPowerPerQuadrant: 15,
  },
};

// ---------------------------------------------------------------------------
// Multiplayer
// ---------------------------------------------------------------------------

/** Maximale Länge eines Imperiumsnamens (nach Bereinigung) */
export const MAX_EMPIRE_NAME_LENGTH = 40;
