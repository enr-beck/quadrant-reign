/**
 * Zentrales Balancing. Alle Kosten, Bauzeiten, Produktionsraten, Rassenboni
 * und Formelfaktoren stehen hier – keine Magic Numbers in anderen Dateien.
 * Die Werte sind vorläufig (Phase 1) und werden später justiert.
 */
import type {
  AiProfile,
  BuildingDef,
  BuildingId,
  MissionDef,
  RaceDef,
  RaceId,
  RaceModifiers,
  ResearchDef,
  ResearchId,
  ResearchRequirement,
  ResearchTier,
  ResearchTierDef,
  ShipDef,
  ShipTypeId,
  SpyMission,
} from './types';

export const STATE_VERSION = 9;

/** Höchstzahl an Einträgen je Warteschlange (Einrichtungen, Schiffe, Quadranten, Forschung) */
export const QUEUE_MAX_ENTRIES = 10;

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
  titaniumProduction: 0,
  buildingCost: 0,
  researchCost: 0,
  researchDuration: 0,
};

export const RACES: Readonly<Record<RaceId, RaceDef>> = {
  terran: {
    id: 'terran',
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
    modifiers: {
      ...NO_MODIFIERS,
      combatShipCost: -0.35,
      spyShipCost: -0.4,
      annexCost: -0.4,
    },
  },
  // Erste Rassen mit einem Nachteil (Phase 27)
  korund: {
    id: 'korund',
    modifiers: {
      ...NO_MODIFIERS,
      titaniumProduction: 0.3,
      buildingCost: -0.2,
      defense: 0.15,
      attack: -0.15,
    },
  },
  lumen: {
    id: 'lumen',
    modifiers: {
      ...NO_MODIFIERS,
      researchCost: -0.25,
      researchDuration: -0.2,
      spyDefense: 0.1,
      shipCapacity: -0.1,
    },
  },
};

// ---------------------------------------------------------------------------
// Einrichtungen
// ---------------------------------------------------------------------------

export const BUILDINGS: Readonly<Record<BuildingId, BuildingDef>> = {
  spaceport: {
    id: 'spaceport',
    costCredits: 2_000,
    costTitanium: 100,
    buildTicks: 6,
  },
  titaniumMine: {
    id: 'titaniumMine',
    costCredits: 2_500,
    costTitanium: 0,
    buildTicks: 6,
  },
  dock: {
    id: 'dock',
    costCredits: 1_500,
    costTitanium: 300,
    buildTicks: 4,
  },
  scoutStation: {
    id: 'scoutStation',
    costCredits: 3_000,
    costTitanium: 400,
    buildTicks: 8,
  },
  constructionHall: {
    id: 'constructionHall',
    costCredits: 3_000,
    costTitanium: 500,
    buildTicks: 8,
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

type ShipStats = Omit<ShipDef, 'id' | 'race' | 'kind'>;

function combat(id: ShipTypeId, race: RaceId, stats: ShipStats): ShipDef {
  return { id, race, kind: 'combat', ...stats };
}

function spy(id: ShipTypeId, race: RaceId, stats: ShipStats): ShipDef {
  return { id, race, kind: 'spy', ...stats };
}

const NO_SPY = { spyAttack: 0, spyDefense: 0 };
const NO_COMBAT = { attack: 0, defense: 0 };

export const SHIPS: Readonly<Record<ShipTypeId, ShipDef>> = {
  // Terraner – ausgewogen
  terranPatrolFighter: combat('terranPatrolFighter', 'terran', {
    attack: 4, defense: 4, ...NO_SPY, costCredits: 1_500, costTitanium: 100, buildTicks: 4,
  }),
  terranFrigate: combat('terranFrigate', 'terran', {
    attack: 9, defense: 10, ...NO_SPY, costCredits: 4_000, costTitanium: 400, buildTicks: 8,
  }),
  terranDestroyer: combat('terranDestroyer', 'terran', {
    attack: 20, defense: 20, ...NO_SPY, costCredits: 9_000, costTitanium: 1_000, buildTicks: 12,
  }),
  terranBattlecruiser: combat('terranBattlecruiser', 'terran', {
    attack: 45, defense: 45, ...NO_SPY, costCredits: 20_000, costTitanium: 2_500, buildTicks: 16,
  }),
  terranShadowRunner: spy('terranShadowRunner', 'terran', {
    ...NO_COMBAT, spyAttack: 5, spyDefense: 5, costCredits: 2_500, costTitanium: 200, buildTicks: 6,
  }),

  // Drakoniden – angriffsstark
  drakonidClawFighter: combat('drakonidClawFighter', 'drakonid', {
    attack: 6, defense: 3, ...NO_SPY, costCredits: 1_600, costTitanium: 120, buildTicks: 4,
  }),
  drakonidScaleFrigate: combat('drakonidScaleFrigate', 'drakonid', {
    attack: 12, defense: 8, ...NO_SPY, costCredits: 4_200, costTitanium: 450, buildTicks: 8,
  }),
  drakonidFlameCruiser: combat('drakonidFlameCruiser', 'drakonid', {
    attack: 26, defense: 16, ...NO_SPY, costCredits: 9_500, costTitanium: 1_100, buildTicks: 12,
  }),
  drakonidWyrmDreadnought: combat('drakonidWyrmDreadnought', 'drakonid', {
    attack: 58, defense: 36, ...NO_SPY, costCredits: 21_000, costTitanium: 2_700, buildTicks: 16,
  }),
  drakonidMistStalker: spy('drakonidMistStalker', 'drakonid', {
    ...NO_COMBAT, spyAttack: 4, spyDefense: 4, costCredits: 2_500, costTitanium: 200, buildTicks: 6,
  }),

  // Eloniden – leichte Kampfschiffe, starke Spionage
  elonidLightGlider: combat('elonidLightGlider', 'elonid', {
    attack: 3, defense: 4, ...NO_SPY, costCredits: 1_400, costTitanium: 90, buildTicks: 4,
  }),
  elonidPrismFrigate: combat('elonidPrismFrigate', 'elonid', {
    attack: 8, defense: 9, ...NO_SPY, costCredits: 3_800, costTitanium: 380, buildTicks: 8,
  }),
  elonidSpectralCruiser: combat('elonidSpectralCruiser', 'elonid', {
    attack: 18, defense: 19, ...NO_SPY, costCredits: 8_600, costTitanium: 950, buildTicks: 12,
  }),
  elonidStarArk: combat('elonidStarArk', 'elonid', {
    attack: 40, defense: 42, ...NO_SPY, costCredits: 19_000, costTitanium: 2_400, buildTicks: 16,
  }),
  elonidWhisperScout: spy('elonidWhisperScout', 'elonid', {
    ...NO_COMBAT, spyAttack: 7, spyDefense: 6, costCredits: 2_500, costTitanium: 200, buildTicks: 6,
  }),

  // Tech-Kollektiv – schwächere Einzelschiffe, dafür billig (Rassenrabatt)
  collectiveDrone: combat('collectiveDrone', 'collective', {
    attack: 3, defense: 3, ...NO_SPY, costCredits: 1_500, costTitanium: 100, buildTicks: 4,
  }),
  collectiveSwarmFighter: combat('collectiveSwarmFighter', 'collective', {
    attack: 7, defense: 7, ...NO_SPY, costCredits: 4_000, costTitanium: 400, buildTicks: 8,
  }),
  collectiveMonolith: combat('collectiveMonolith', 'collective', {
    attack: 15, defense: 17, ...NO_SPY, costCredits: 9_000, costTitanium: 1_000, buildTicks: 12,
  }),
  collectiveConstructColossus: combat('collectiveConstructColossus', 'collective', {
    attack: 34, defense: 38, ...NO_SPY, costCredits: 20_000, costTitanium: 2_500, buildTicks: 16,
  }),
  collectiveProbeNode: spy('collectiveProbeNode', 'collective', {
    ...NO_COMBAT, spyAttack: 4, spyDefense: 5, costCredits: 2_500, costTitanium: 200, buildTicks: 6,
  }),

  // Korund-Clans – verteidigungsstark, titaniumlastig
  korundDrillCutter: combat('korundDrillCutter', 'korund', {
    attack: 3, defense: 5, ...NO_SPY, costCredits: 1_400, costTitanium: 160, buildTicks: 4,
  }),
  korundBastionFrigate: combat('korundBastionFrigate', 'korund', {
    attack: 7, defense: 12, ...NO_SPY, costCredits: 3_700, costTitanium: 550, buildTicks: 8,
  }),
  korundCrystalCruiser: combat('korundCrystalCruiser', 'korund', {
    attack: 16, defense: 26, ...NO_SPY, costCredits: 8_400, costTitanium: 1_400, buildTicks: 12,
  }),
  korundMountainFortress: combat('korundMountainFortress', 'korund', {
    attack: 36, defense: 56, ...NO_SPY, costCredits: 19_000, costTitanium: 3_400, buildTicks: 16,
  }),
  korundTremorProbe: spy('korundTremorProbe', 'korund', {
    ...NO_COMBAT, spyAttack: 3, spyDefense: 7, costCredits: 2_400, costTitanium: 260, buildTicks: 6,
  }),

  // Lumen-Orden – ausgewogen, etwas schwächer; die Forschung gleicht es aus
  lumenLightSeeker: combat('lumenLightSeeker', 'lumen', {
    attack: 4, defense: 3, ...NO_SPY, costCredits: 1_400, costTitanium: 100, buildTicks: 4,
  }),
  lumenArchivistFrigate: combat('lumenArchivistFrigate', 'lumen', {
    attack: 9, defense: 9, ...NO_SPY, costCredits: 3_900, costTitanium: 400, buildTicks: 8,
  }),
  lumenRefractorCruiser: combat('lumenRefractorCruiser', 'lumen', {
    attack: 21, defense: 18, ...NO_SPY, costCredits: 9_000, costTitanium: 1_000, buildTicks: 12,
  }),
  lumenLightCathedral: combat('lumenLightCathedral', 'lumen', {
    attack: 46, defense: 42, ...NO_SPY, costCredits: 20_000, costTitanium: 2_500, buildTicks: 16,
  }),
  lumenGlimmerProbe: spy('lumenGlimmerProbe', 'lumen', {
    ...NO_COMBAT, spyAttack: 5, spyDefense: 6, costCredits: 2_500, costTitanium: 200, buildTicks: 6,
  }),
};

// ---------------------------------------------------------------------------
// Forschung
// ---------------------------------------------------------------------------

/** Grundkosten und Dauer je Ebene des Forschungsbaums. */
export const RESEARCH_TIERS: Readonly<Record<ResearchTier, ResearchTierDef>> = {
  1: { baseCost: 60_000, durationTicks: 16 },
  2: { baseCost: 150_000, durationTicks: 24 },
  3: { baseCost: 300_000, durationTicks: 36 },
};
/** Jede erreichte Stufe einer Forschung verteuert die nächste Stufe dieser Forschung um diesen Anteil der Grundkosten. */
export const RESEARCH_COST_GROWTH_PER_LEVEL = 0.25;

const req = (research: ResearchId, level: number): ResearchRequirement => ({ research, level });

export const RESEARCH: Readonly<Record<ResearchId, ResearchDef>> = {
  // Ebene 1 – ohne Voraussetzungen
  economicDevelopment: { id: 'economicDevelopment', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  deepDrilling: { id: 'deepDrilling', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  weaponTech: { id: 'weaponTech', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },
  defenseBelt: { id: 'defenseBelt', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },

  // Ebene 2
  reinforcedShields: { id: 'reinforcedShields', tier: 2, effectPerLevel: 0.04, maxLevel: 8, requires: [req('defenseBelt', 2)] },
  modularShipyards: { id: 'modularShipyards', tier: 2, effectPerLevel: 1, maxLevel: 5, requires: [req('deepDrilling', 2)] },
  extendedCapacity: { id: 'extendedCapacity', tier: 2, effectPerLevel: 1, maxLevel: 8, requires: [req('deepDrilling', 2)] },
  cloakingFields: { id: 'cloakingFields', tier: 2, effectPerLevel: 0.05, maxLevel: 8, requires: [req('weaponTech', 2)] },
  defenseGrid: { id: 'defenseGrid', tier: 2, effectPerLevel: 0.05, maxLevel: 8, requires: [req('defenseBelt', 2)] },

  // Ebene 3
  hyperdrive: { id: 'hyperdrive', tier: 3, effectPerLevel: 1, maxLevel: 2, requires: [req('modularShipyards', 3)] },
  colonialAdministration: {
    id: 'colonialAdministration', tier: 3, effectPerLevel: 0.05, maxLevel: 5, requires: [req('economicDevelopment', 3)],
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

/** Flugzeit einer Angriffsflotte zum Ziel und zurück (je Richtung), ohne Hyperraumantrieb. */
export const FLEET_TRAVEL_TICKS = 3;
/** Kürzeste Flugzeit, auch mit Hyperraumantrieb. */
export const MIN_FLEET_TRAVEL_TICKS = 1;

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

// ---------------------------------------------------------------------------
// Aufträge – feste Kette; die ersten acht führen als Tutorial durch das Spiel
// ---------------------------------------------------------------------------

export const MISSIONS: readonly MissionDef[] = [
  { id: 'buildSpaceports', goal: { type: 'buildings', building: 'spaceport', count: 15 }, reward: { credits: 10_000, titanium: 0 } },
  { id: 'buildMines', goal: { type: 'buildings', building: 'titaniumMine', count: 8 }, reward: { credits: 5_000, titanium: 2_000 } },
  { id: 'annexQuadrants', goal: { type: 'quadrants', count: 60 }, reward: { credits: 15_000, titanium: 0 } },
  { id: 'buildFleet', goal: { type: 'ships', kind: 'combat', count: 10 }, reward: { credits: 10_000, titanium: 1_000 } },
  { id: 'firstResearch', goal: { type: 'researchLevels', count: 1 }, reward: { credits: 20_000, titanium: 0 } },
  { id: 'buildSpies', goal: { type: 'ships', kind: 'spy', count: 5 }, reward: { credits: 10_000, titanium: 1_000 } },
  { id: 'firstSpyMission', goal: { type: 'spyMissions', count: 1 }, reward: { credits: 15_000, titanium: 0 } },
  { id: 'firstAttack', goal: { type: 'attacks', count: 1 }, reward: { credits: 20_000, titanium: 2_000 } },
  { id: 'reach100Quadrants', goal: { type: 'quadrants', count: 100 }, reward: { credits: 40_000, titanium: 4_000 } },
  { id: 'researchTier2', goal: { type: 'researchTier', tier: 2 }, reward: { credits: 50_000, titanium: 5_000 } },
  { id: 'buildScoutStations', goal: { type: 'buildings', building: 'scoutStation', count: 10 }, reward: { credits: 30_000, titanium: 5_000 } },
  { id: 'reach200Quadrants', goal: { type: 'quadrants', count: 200 }, reward: { credits: 80_000, titanium: 8_000 } },
  { id: 'researchTier3', goal: { type: 'researchTier', tier: 3 }, reward: { credits: 100_000, titanium: 10_000 } },
];
/** Anzahl der Aufträge, die zum Tutorial gehören (die ersten in MISSIONS). */
export const TUTORIAL_MISSION_COUNT = 8;

// ---------------------------------------------------------------------------
// Markt (Credits ↔ Titanium)
// ---------------------------------------------------------------------------

/** Grundkurs: Credits je Titanium. Zu ihm kehrt der Kurs jeden Tick ein Stück zurück. */
export const MARKET_BASE_PRICE = 4;
/** Kursgrenzen; Handel, der den Kurs darüber hinaus schieben würde, ist nicht möglich. */
export const MARKET_MIN_PRICE = 1;
export const MARKET_MAX_PRICE = 16;
/** Kursänderung je gehandeltem Titanium (in Credits): Kaufen hebt, Verkaufen senkt den Kurs. */
export const MARKET_PRICE_IMPACT_PER_TITANIUM = 0.00002;
/** Handelsgebühr: Käufe kosten so viel mehr, Verkäufe bringen so viel weniger. */
export const MARKET_FEE = 0.05;
/** Anteil der Abweichung vom Grundkurs, der sich jeden Tick abbaut. */
export const MARKET_RECOVERY_PER_TICK = 0.02;
/** Anzahl Ticks, deren Schlusskurs für den Kursverlauf gespeichert wird. */
export const MARKET_HISTORY_TICKS = 1000;

// ---------------------------------------------------------------------------
// Späteinsteiger (Beitritt in eine laufende Partie)
// ---------------------------------------------------------------------------

/** Späteinsteiger starten mit diesem Anteil der durchschnittlichen Quadrantenzahl (mindestens STARTING_QUADRANTS). */
export const LATE_JOIN_QUADRANT_SHARE = 0.5;
/** Zusatzkapital je zusätzlichem Quadranten, damit er bebaut werden kann. */
export const LATE_JOIN_CREDITS_PER_QUADRANT = 2_500;
export const LATE_JOIN_TITANIUM_PER_QUADRANT = 300;
/** Zusätzlicher Anfängerschutz: dieser Anteil der seit Spielstart vergangenen Ticks … */
export const LATE_JOIN_PROTECTION_PER_TICK = 0.25;
/** … höchstens so viele Ticks zusätzlich. */
export const LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS = 96;
/** Größenkorridor: Ziel-Punkte müssen zwischen MIN und MAX × eigene Punkte liegen. */
export const SIZE_CORRIDOR_MIN = 0.5;
export const SIZE_CORRIDOR_MAX = 2;
/** Mindestabstand zwischen zwei Angriffsstarts auf dasselbe Ziel. */
export const ATTACK_COOLDOWN_TICKS = 12;
/**
 * Racherecht: So viele Ticks nach einem Kampf darf das angegriffene Imperium den Angreifer auch außerhalb
 * des Größenkorridors angreifen und ausspionieren. Ein Gegenangriff verbraucht das Recht.
 */
export const REVENGE_TICKS = 48;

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

/**
 * Die KI annektiert, sobald weniger freie Quadranten übrig sind als dieser Anteil ihrer Quadranten
 * (sie wartet nicht, bis alles bebaut ist).
 */
export const AI_ANNEX_FREE_SHARE = 0.05;
/** Höchstens so viele neue Quadranten pro Zug, als Anteil der eigenen Quadranten. */
export const AI_ANNEX_MAX_GROWTH_PER_TURN = 0.1;
/** Die KI spart auf Forschung, sobald sie höchstens so viele Ticks an Credits-Einnahmen kostet. */
export const AI_RESEARCH_SAVING_TICKS = 10;
/** Höchstens so viele Bauaufträge (je einer pro Gebäudetyp) pro Zug. */
export const AI_MAX_BUILD_ORDERS_PER_TURN = 5;
/** Anteil der eigenen Kampfschiffe, die die KI auf einen Angriff schickt. */
export const AI_ATTACK_FLEET_SHARE = 0.8;
/** KI-Handel: angestrebter Titanium-Vorrat je Quadrant. Unter der Hälfte davon kauft sie Titanium. */
export const AI_TITANIUM_TARGET_PER_QUADRANT = 100;
/**
 * Über diesem Vielfachen des Ziels verkauft die KI Titanium, bis zum zweiten Vielfachen hinunter.
 * Bewusst hoch: Mehr Verkäufe fließen in Expansion und lassen die KI kaum noch angreifen.
 */
export const AI_TITANIUM_SELL_ABOVE = 5;
export const AI_TITANIUM_SELL_DOWN_TO = 4;
/** Anteil der verfügbaren Credits, den die KI höchstens für Titanium ausgibt. */
export const AI_MARKET_BUDGET_SHARE = 0.3;
/**
 * Die KI handelt nur in der Nähe des Grundkurses: Sie kauft höchstens bis MAX × Grundkurs und
 * verkauft nur bis hinunter zu MIN × Grundkurs, damit sie den Markt nicht leer- oder hochtreibt.
 */
export const AI_MARKET_MAX_BUY_FACTOR = 1.25;
export const AI_MARKET_MIN_SELL_FACTOR = 0.9;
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
    'colonialAdministration',
    'extendedCapacity',
    'reinforcedShields',
    'modularShipyards',
    'defenseGrid',
    'cloakingFields',
    'hyperdrive',
  ],
  reserveCredits: 5_000,
  fleetPowerPerQuadrant: 10,
  spiesPerQuadrant: 0.2,
  shipBudgetShare: 0.5,
  annexBudgetShare: 0.8,
  spyChancePerTick: 0.15,
  attackChancePerTick: 0.15,
  attackMargin: 1.3,
};

export const AI_PROFILES: Readonly<Record<RaceId, AiProfile>> = {
  terran: BASE_AI_PROFILE,
  drakonid: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.4, titaniumMine: 0.2, dock: 0.1, scoutStation: 0.2, constructionHall: 0.1 },
    researchPriority: [
      'weaponTech', 'economicDevelopment', 'reinforcedShields', 'defenseBelt', 'deepDrilling',
      'hyperdrive', 'modularShipyards', 'extendedCapacity', 'colonialAdministration', 'defenseGrid', 'cloakingFields',
    ],
    fleetPowerPerQuadrant: 20,
    spiesPerQuadrant: 0.05,
    shipBudgetShare: 0.6,
    attackChancePerTick: 0.3,
    attackMargin: 1.15,
  },
  elonid: {
    ...BASE_AI_PROFILE,
    researchPriority: [
      'economicDevelopment', 'weaponTech', 'cloakingFields', 'defenseBelt', 'defenseGrid', 'deepDrilling',
      'colonialAdministration', 'extendedCapacity', 'reinforcedShields', 'modularShipyards', 'hyperdrive',
    ],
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
  // Festungsbauer: mehr Minen und Späher-Stationen, greifen selten und nur mit klarem Vorteil an
  korund: {
    ...BASE_AI_PROFILE,
    buildingMix: { spaceport: 0.35, titaniumMine: 0.3, dock: 0.1, scoutStation: 0.15, constructionHall: 0.1 },
    researchPriority: [
      'deepDrilling', 'defenseBelt', 'economicDevelopment', 'defenseGrid', 'reinforcedShields', 'colonialAdministration',
      'extendedCapacity', 'weaponTech', 'modularShipyards', 'cloakingFields', 'hyperdrive',
    ],
    fleetPowerPerQuadrant: 12,
    attackChancePerTick: 0.08,
    attackMargin: 1.4,
  },
  // Gelehrte: forschen zuerst die Wirtschaft und die Kapazität aus, bauen die Flotte langsamer auf
  lumen: {
    ...BASE_AI_PROFILE,
    researchPriority: [
      'economicDevelopment', 'deepDrilling', 'extendedCapacity', 'colonialAdministration', 'weaponTech', 'defenseBelt',
      'modularShipyards', 'reinforcedShields', 'defenseGrid', 'cloakingFields', 'hyperdrive',
    ],
    fleetPowerPerQuadrant: 8,
    shipBudgetShare: 0.4,
    attackChancePerTick: 0.1,
  },
};

// ---------------------------------------------------------------------------
// Multiplayer
// ---------------------------------------------------------------------------

/** Höchster Wert, den die Spielleitung für Ressourcen, Quadranten, Einrichtungen oder Schiffe setzen kann */
export const ADMIN_MAX_VALUE = 1_000_000_000_000;

/** Maximale Länge eines Imperiumsnamens (nach Bereinigung) */
export const MAX_EMPIRE_NAME_LENGTH = 40;

/**
 * Namen der KI-Imperien je Rasse. Sprachneutrale Eigennamen: Imperiumsnamen sind Spieldaten,
 * die alle Spieler gleich sehen, und werden nicht übersetzt.
 */
export const AI_EMPIRE_NAMES: Readonly<Record<RaceId, readonly string[]>> = {
  terran: ['Sol Concordia', 'Unio Terrae', 'Nova Atlantica', 'Foedus Proxima', 'Res Publica Vega'],
  drakonid: ['Draconis Ignis', 'Khar Vossrak', 'Azhkar', 'Skarnath', 'Vyrm Tholgar'],
  elonid: ['Elonis Umbra', 'Velathen', 'Sylvaris', 'Iorin Vael', 'Thalenor'],
  collective: ['Nexus Septem', 'Synthex', 'Omikron-12', 'Matrix Delta-9', 'Axiom Prime'],
  korund: ['Korund Altheim', 'Basaltis', 'Durgan Petra', 'Ferrum Kaldor', 'Obsidian Thrain'],
  lumen: ['Lumen Aeterna', 'Ordo Lucis', 'Codex Solaris', 'Lux Zenith', 'Aurelion'],
};

// ---------------------------------------------------------------------------
// Verlauf des eigenen Imperiums
// ---------------------------------------------------------------------------

/** Anzahl Ticks, für die je Imperium ein Messpunkt (Punkte, Platz, Quadranten, Ressourcen) gespeichert wird. */
export const EMPIRE_HISTORY_TICKS = 1000;
