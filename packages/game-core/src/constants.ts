/**
 * Zentrales Balancing. Alle Kosten, Bauzeiten, Produktionsraten, Rassenboni
 * und Formelfaktoren stehen hier – keine Magic Numbers in anderen Dateien.
 * Die Werte sind vorläufig (Phase 1) und werden später justiert.
 */
import type {
  AiProfile,
  BuildingDef,
  BuildingId,
  CombatForceTier,
  MissionDef,
  MissionId,
  PercentBuildingId,
  MissionRequirements,
  RaceDef,
  RaceId,
  RaceModifiers,
  ResearchDef,
  ResearchId,
  ResearchRequirement,
  ResearchStep,
  ResearchTier,
  ResearchTierDef,
  ShipAbility,
  ShipDef,
  SiegeStatus,
  ShipTypeId,
  SpyMission,
  TradeGood,
} from './types';

export const STATE_VERSION = 25;

/** Standard-Bauzeit in Ticks für jede Einrichtung, jedes Schiff und jeden Quadrantenkauf (Phase 31). */
export const STANDARD_BUILD_TICKS = 20;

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
  naniteFactory: 0,
  resourceBunker: 0,
  undergroundHangar: 0,
  intelligenceCenter: 0,
  refinery: 0,
};

// ---------------------------------------------------------------------------
// Rassen
// ---------------------------------------------------------------------------

const NO_MODIFIERS: RaceModifiers = {
  combatLosses: 0,
  conqueredQuadrants: 0,
  creditsProduction: 0,
  annexCost: 0,
  shipCapacity: 0,
  combatShipCost: 0,
  spyShipCost: 0,
  spyLosses: 0,
  extraSpyActionsPerTick: 0,
  titaniumProduction: 0,
  nexiumProduction: 0,
  buildingCost: 0,
  researchCost: 0,
  researchDuration: 0,
  buildingTicks: 0,
  shipTicks: 0,
  travelTicks: 0,
  recycling: 0,
  enemyLosses: 0,
  theftAmount: 0,
  enemySpyLosses: 0,
  enemySpyActionsDestroyed: 0,
  shipBrood: 0,
  cloakedAttacks: 0,
};

export const RACES: Readonly<Record<RaceId, RaceDef>> = {
  // Werte der Rassen seit Phase 32 nach der Vorlage (planning/reference/), eigene Namen
  terran: {
    id: 'terran',
    modifiers: { ...NO_MODIFIERS, annexCost: -0.15, buildingTicks: -5, shipCapacity: 0.15, recycling: 0.15 },
  },
  drakonid: {
    id: 'drakonid',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.3, travelTicks: -10, conqueredQuadrants: 0.2, nexiumProduction: -0.25 },
  },
  nyxari: {
    id: 'nyxari',
    modifiers: { ...NO_MODIFIERS, spyLosses: -0.5, extraSpyActionsPerTick: 1, theftAmount: 0.5, annexCost: -0.2 },
  },
  collective: {
    id: 'collective',
    modifiers: { ...NO_MODIFIERS, combatShipCost: -0.15, annexCost: -0.1, buildingCost: -0.15, shipCapacity: 0.7, shipBrood: 0.03 },
  },
  korund: {
    id: 'korund',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.4, shipTicks: -5, researchDuration: -0.25, nexiumProduction: 0.25 },
  },
  lumen: {
    id: 'lumen',
    modifiers: { ...NO_MODIFIERS, researchCost: -0.25, buildingCost: -0.5, researchDuration: -0.25, nexiumProduction: 0.5 },
  },
  sylph: {
    id: 'sylph',
    modifiers: { ...NO_MODIFIERS, travelTicks: -5, extraSpyActionsPerTick: 1, buildingTicks: -10, shipTicks: -9 },
  },
  chitari: {
    id: 'chitari',
    modifiers: { ...NO_MODIFIERS, combatLosses: -0.6, conqueredQuadrants: 0.4, shipCapacity: 0.1 },
  },
  pyrarch: {
    id: 'pyrarch',
    modifiers: { ...NO_MODIFIERS, travelTicks: -5, enemyLosses: 0.3, shipCapacity: 0.1, nexiumProduction: -0.25 },
  },
  umbrite: {
    id: 'umbrite',
    modifiers: { ...NO_MODIFIERS, travelTicks: -8, enemySpyLosses: 0.5, enemySpyActionsDestroyed: 0.5, cloakedAttacks: 0.8 },
  },
};

// ---------------------------------------------------------------------------
// Einrichtungen
// ---------------------------------------------------------------------------

/**
 * Einrichtungen kosten seit Phase 73 nur Credits: Der frühere Titanium-Anteil ist zum Marktgrundpreis
 * (MARKET_BASE_PRICE = 4 Credits) wertneutral aufgeschlagen (z. B. Dock 1.500 Cr + 300 Ti → 2.700 Cr).
 * costTitanium bleibt im Typ (gemeinsame Kostenrechnung mit Schiffen) und ist überall 0; ein Test sichert das.
 */
export const BUILDINGS: Readonly<Record<BuildingId, BuildingDef>> = {
  spaceport: {
    id: 'spaceport',
    costCredits: 2_400,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  titaniumMine: {
    id: 'titaniumMine',
    costCredits: 2_500,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  dock: {
    id: 'dock',
    costCredits: 2_700,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  scoutStation: {
    id: 'scoutStation',
    costCredits: 4_600,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  constructionHall: {
    id: 'constructionHall',
    costCredits: 5_000,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  naniteFactory: {
    id: 'naniteFactory',
    costCredits: 5_000,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  resourceBunker: {
    id: 'resourceBunker',
    costCredits: 3_600,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  undergroundHangar: {
    id: 'undergroundHangar',
    costCredits: 4_900,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  intelligenceCenter: {
    id: 'intelligenceCenter',
    costCredits: 4_600,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
  },
  // Phase 89: wandelt Titanium und Credits in Nexium um (REFINERY_*), erst mit Nexium-Synthese baubar
  refinery: {
    id: 'refinery',
    costCredits: 6_000,
    costTitanium: 0,
    buildTicks: STANDARD_BUILD_TICKS,
    requiresResearch: 'nexiumSynthesis',
  },
};

/** Maximal eine Einrichtung pro Quadrant. */
export const BUILDINGS_PER_QUADRANT = 1;

export const SPACEPORT_CREDITS_PER_TICK = 200;
export const MINE_TITANIUM_PER_TICK = 50;
/**
 * Raffinerie (Phase 89): verbraucht je Tick REFINERY_TITANIUM_PER_TICK Titanium und REFINERY_CREDITS_PER_TICK Credits und
 * erzeugt REFINERY_NEXIUM_PER_TICK Nexium (× Rassenfaktor × Nexium-Synthese). Fehlt ein Einsatz, läuft sie anteilig.
 * Startwerte: Einsatz 400 Cr-Wert + entgangener Raumhafen (200 Cr) = 600 Cr für 6 Nexium = 100 Cr je Nexium
 * (MARKET_START_PRICE.nexium) – ohne Rassenbonus gerade kostendeckend.
 */
export const REFINERY_TITANIUM_PER_TICK = 50;
export const REFINERY_CREDITS_PER_TICK = 200;
export const REFINERY_NEXIUM_PER_TICK = 6;
export const DOCK_SHIP_CAPACITY = 20;

/** Späher-Station: +1 % Angriff/Verteidigung pro % bebauter Quadranten, max. +40 %. */
export const SCOUT_STATION_BONUS_PER_PERCENT = 0.01;
export const SCOUT_STATION_BONUS_MAX = 0.4;

/** Geheimdienstzentrale (Phase 63): +2 % Spionageangriff und -abwehr pro % bebauter Quadranten, max. +40 % (bei 20 %). */
export const INTELLIGENCE_CENTER_BONUS_PER_PERCENT = 0.02;
export const INTELLIGENCE_CENTER_BONUS_MAX = 0.4;

/**
 * Konstruktionshalle: −4 % Schiffskosten pro % bebauter Quadranten, max. −60 % (erreicht bei 15 % Anteil, Phase 64).
 * Bis 0.61.2 −2,5 %/−50 % (Halle lohnte praktisch nie gegenüber einem Raumhafen), bis 0.63.5 −5 %/−75 %: zu stark
 * (+47 % Punkte und Angriffskraft gegenüber KI ohne Hallen) und mit Bergungsteams ein Titanium-Gewinn je verlorenem
 * Schiff. Simulation (20 KI, 5 Seeds, 600 Ticks) mit 4 %/60 %: +6 % Punkte, +27 % Angriffskraft.
 */
export const CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT = 0.04;
export const CONSTRUCTION_HALL_DISCOUNT_MAX = 0.6;

/**
 * Entlassen von Schiffen (Phase 73): Erstattung als Anteil des Grundpreises (inkl. Rassenauf-/abschlag, ohne
 * Hallenrabatt), in Credits und Titanium. Höchstens 1 − CONSTRUCTION_HALL_DISCOUNT_MAX, weil ein Schiff mindestens so viel
 * kostet: Bauen und Entlassen bringt so nie Gewinn, auch nicht nach dem Abriss von Hallen (ein Test sichert das).
 */
export const SHIP_DISMISS_REFUND_SHARE = 0.4;

/** Nanitenfabrik: −1 % Kosten für Einrichtungen pro % bebauter Quadranten, max. −20 %. */
export const NANITE_FACTORY_DISCOUNT_PER_PERCENT = 0.01;
export const NANITE_FACTORY_DISCOUNT_MAX = 0.2;
/** Nanitenfabrik: −1 Tick Bauzeit für Einrichtungen je volle 5 % bebauter Quadranten, max. −4 Ticks. */
export const NANITE_FACTORY_PERCENT_PER_TICK = 5;
export const NANITE_FACTORY_TICKS_MAX = 4;

/**
 * Prozent-Einrichtungen: Ihre Wirkung ist Anteil an allen Quadranten (in %) × `perPercent`, höchstens `max`.
 * Eine weitere Einrichtung dieser Art braucht nur einen Eintrag hier (`getPercentBuildingEffect`, `getBuildingEffectCap`).
 */
export const PERCENT_BUILDINGS = {
  scoutStation: { perPercent: SCOUT_STATION_BONUS_PER_PERCENT, max: SCOUT_STATION_BONUS_MAX },
  intelligenceCenter: { perPercent: INTELLIGENCE_CENTER_BONUS_PER_PERCENT, max: INTELLIGENCE_CENTER_BONUS_MAX },
  constructionHall: { perPercent: CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT, max: CONSTRUCTION_HALL_DISCOUNT_MAX },
  naniteFactory: { perPercent: NANITE_FACTORY_DISCOUNT_PER_PERCENT, max: NANITE_FACTORY_DISCOUNT_MAX },
} as const satisfies Record<PercentBuildingId, { perPercent: number; max: number }>;

/** Ressourcenbunker: so viele Credits und Titanium je Bunker sind vor Sonden und Diebstahl geschützt. */
export const RESOURCE_BUNKER_CREDITS = 5_000;
export const RESOURCE_BUNKER_TITANIUM = 1_500;
/** Phase 89: ≈ 6.000 Cr-Wert beim Startkurs, wie beim Titanium. */
export const RESOURCE_BUNKER_NEXIUM = 60;

/** Untergrundhangar: so viele Kampfschiffe je Hangar gehen bei der Verteidigung weniger verloren. */
export const UNDERGROUND_HANGAR_SHIPS = 4;

// ---------------------------------------------------------------------------
// Quadranten & Kapazität
// ---------------------------------------------------------------------------


/** Grundkapazität an Schiffen (Kampf + Spionage) pro Quadrant. */
export const BASE_SHIP_CAPACITY_PER_QUADRANT = 10;

/** Schiffstyp der Schiffsbrut, solange das Imperium gar keine Schiffe hat; jede Rasse mit shipBrood > 0 braucht einen Eintrag (Test). */
export const SHIP_BROOD_FALLBACK_SHIP: Readonly<Partial<Record<RaceId, ShipTypeId>>> = {
  collective: 'collectiveBlastDrone',
};

/**
 * Verfall über der Kapazität (Phase 77): Liegt die belegte Kapazität (Heimat, Flotten, Bauschleife) über der
 * Kapazität, verfällt jeden Tick dieser Anteil des Überschusses (aufgerundet, mindestens 1), nur aus den Heimatschiffen.
 */
export const SHIP_OVERCAPACITY_DECAY_RATE = 0.1;

/** Kosten des n-ten neuen Quadranten: (BASE + PER_QUADRANT × aktuelle Anzahl) × Rassenfaktor. */
export const ANNEX_BASE_COST = 1_000;
export const ANNEX_COST_PER_QUADRANT = 20;
/** Gekaufte Quadranten kommen nach so vielen Ticks dazu (bezahlt wird beim Auftrag). */
export const ANNEX_TICKS = STANDARD_BUILD_TICKS;
/**
 * Pionierprogramm (Phase 53): Quadranten je Tick = Stufe × effectPerLevel / (1 + Quadranten / diesem Wert).
 * Bei so vielen Quadranten erschließen Pioniere nur noch halb so viel – Hilfe vor allem für kleine Imperien.
 */
export const PIONEER_HALF_EFFECT_QUADRANTS = 500;
/** Kürzeste Bauzeit von Einrichtungen und Quadrantenkäufen, auch mit Rassenbonus. */
export const MIN_BUILD_TICKS = 1;

// ---------------------------------------------------------------------------
// Schiffe (je Rasse 4 Kampfschiffe + 1–2 Spionageschiffe)
// ---------------------------------------------------------------------------

/** Schiffswerte; ohne Angabe gilt die Standard-Bauzeit. */
type ShipStats = Omit<ShipDef, 'id' | 'race' | 'kind' | 'buildTicks' | 'costNexium' | 'capacity' | 'ability'> & { buildTicks?: number };

function combat(id: ShipTypeId, race: RaceId, stats: ShipStats): ShipDef {
  return { id, race, kind: 'combat', buildTicks: STANDARD_BUILD_TICKS, costNexium: 0, capacity: 1, ...stats };
}

function spy(id: ShipTypeId, race: RaceId, stats: ShipStats): ShipDef {
  return { id, race, kind: 'spy', buildTicks: STANDARD_BUILD_TICKS, costNexium: 0, capacity: 1, ...stats };
}

// Spezialschiffe (Phase 92, Konzept planning/concept-new-resource-special-ships.md, Teil 2): Startwerte vor der Simulation
/** Kosten je Spezialschiff (≈ 34.000 Cr-Wert bei Titanium 4 Cr und Nexium 100 Cr). */
export const SPECIAL_SHIP_COST_CREDITS = 2_000;
export const SPECIAL_SHIP_COST_TITANIUM = 500;
export const SPECIAL_SHIP_COST_NEXIUM = 300;
export const SPECIAL_SHIP_BUILD_TICKS = 40;
/** Belegte Schiffskapazität je Spezialschiff. */
export const SPECIAL_SHIP_CAPACITY = 5;
/** Grenze: höchstens 1 Spezialschiff je so viele Quadranten (Heimat, Flotten und Bauschleife zählen). */
export const SPECIAL_SHIP_QUADRANTS_PER_SHIP = 50;
/** … aber mindestens so viele, auch bei kleinen Imperien. */
export const SPECIAL_SHIP_MIN_LIMIT = 1;
/** Schattenkurier: Anteil der Ressourcenbunker, den ein Diebstahl mit ihm umgeht. */
export const SHADOW_COURIER_BUNKER_BYPASS = 0.5;
/** Tiefenbohrschiff: Förderung je Schiff im Heimatsektor und Tick (ohne Boni). */
export const DEEP_DRILLER_TITANIUM_PER_TICK = 20;
export const DEEP_DRILLER_NEXIUM_PER_TICK = 1;
/** Leitstern: Bonus je zählendem Schiff auf Angriff und Verteidigung seiner Schiffsgruppe; 1 zählt je so viele Schiffe. */
export const GUIDING_STAR_BONUS = 0.02;
export const GUIDING_STAR_SHIPS_PER_STAR = 100;
/** Sprungkorvette: Faktor auf die Flugzeit, wenn mindestens 1 Korvette je so viele Schiffe mitfliegt. */
export const JUMP_CORVETTE_TRAVEL_FACTOR = 0.5;
export const JUMP_CORVETTE_SHIPS_PER_CORVETTE = 250;
/** Nestschiff: alle so viele Ticks je Nestschiff im Heimatsektor so viele Panzerlinge. */
export const NEST_SHIP_INTERVAL_TICKS = 10;
export const NEST_SHIP_BROOD = 1;
/** Bergungsträger (Phase 93): nach einem Sieg je Träger bis zu so viele zerstörte eigene Kampfschiffe zurück, höchstens dieser Anteil der Verluste. */
export const SALVAGE_CARRIER_SHIPS_PER_CARRIER = 5;
export const SALVAGE_CARRIER_MAX_SHARE = 0.15;
/** Hortplünderer: Anteil der ungeschützten Vorräte, den ein gewonnener Angriff raubt; Laderaum je Schiff in Credit-Wert (Titanium zum Marktgrundpreis), Nexium ohne Grenze. */
export const HOARD_RAIDER_SHARE = 0.15;
export const HOARD_RAIDER_CARGO_PER_SHIP = 10_000;
/** Assimilator: je Schiff dieser Anteil der zerstörten Gegnerschiffe wird zu eigenen Sprengdrohnen, höchstens MAX_SHARE, bis zur freien Kapazität. */
export const ASSIMILATOR_SHARE_PER_SHIP = 0.025;
export const ASSIMILATOR_MAX_SHARE = 0.05;
/** Glutbomber: zerstört nach gewonnenem Angriff Einrichtungen; nicht gegen Ziele unter diesem Anteil der eigenen Punkte. */
export const EMBER_BOMBER_BUILDINGS_PER_SHIP = 2;
export const EMBER_BOMBER_MAX_PER_BATTLE = 6;
export const EMBER_BOMBER_MIN_SCORE_RATIO = 0.5;
/** Abfangnetz: je Netz im Heimatsektor diese Chance, eine feindliche Spionagemission abzufangen, höchstens MAX. */
export const INTERCEPTOR_NET_CHANCE_PER_NET = 0.03;
export const INTERCEPTOR_NET_MAX_CHANCE = 0.2;

function special(id: ShipTypeId, race: RaceId, kind: ShipDef['kind'], stats: Pick<ShipDef, 'attack' | 'defense' | 'spyAttack' | 'spyDefense'>, ability: ShipAbility): ShipDef {
  return {
    id,
    race,
    kind,
    ...stats,
    costCredits: SPECIAL_SHIP_COST_CREDITS,
    costTitanium: SPECIAL_SHIP_COST_TITANIUM,
    costNexium: SPECIAL_SHIP_COST_NEXIUM,
    buildTicks: SPECIAL_SHIP_BUILD_TICKS,
    capacity: SPECIAL_SHIP_CAPACITY,
    ability,
  };
}

const NO_SPY = { spyAttack: 0, spyDefense: 0 };
const NO_COMBAT = { attack: 0, defense: 0 };

export const SHIPS: Readonly<Record<ShipTypeId, ShipDef>> = {
  // Werte und Kosten seit Phase 32 nach der Vorlage (planning/reference/), eigene Namen.
  // Phase 75: Kampf- und Spionagewerte ×10, die früheren Rassenboni auf Angriff/Verteidigung/Spionage sind eingerechnet
  // (Wert × 10 × (1 + Bonus), x,5 aufgerundet).
  // Reihenfolge je Rasse wie in der Vorlage; das Spionageschiff mit dem höchsten Spionageangriff geht auf Missionen.

  // Terraner
  terranPatrolFighter: combat('terranPatrolFighter', 'terran', { attack: 20, defense: 23, ...NO_SPY, costCredits: 600, costTitanium: 0 }),
  terranEscortFrigate: combat('terranEscortFrigate', 'terran', { attack: 0, defense: 35, ...NO_SPY, costCredits: 40, costTitanium: 140 }),
  terranLineCruiser: combat('terranLineCruiser', 'terran', { attack: 50, defense: 69, ...NO_SPY, costCredits: 3_485, costTitanium: 272 }),
  terranBattlecruiser: combat('terranBattlecruiser', 'terran', { attack: 100, defense: 115, ...NO_SPY, costCredits: 7_480, costTitanium: 1_062 }),
  terranNightjar: spy('terranNightjar', 'terran', { ...NO_COMBAT, spyAttack: 20, spyDefense: 10, costCredits: 400, costTitanium: 125 }),
  terranSignalWarden: spy('terranSignalWarden', 'terran', { ...NO_COMBAT, spyAttack: 10, spyDefense: 20, costCredits: 600, costTitanium: 75 }),
  terranSalvageCarrier: special('terranSalvageCarrier', 'terran', 'combat', { attack: 0, defense: 30, ...NO_SPY }, { kind: 'salvage', shipsPerCarrier: SALVAGE_CARRIER_SHIPS_PER_CARRIER, maxShare: SALVAGE_CARRIER_MAX_SHARE }),

  // Drakoniden
  drakonidClawFighter: combat('drakonidClawFighter', 'drakonid', { attack: 54, defense: 0, ...NO_SPY, costCredits: 600, costTitanium: 270 }),
  drakonidScaleFrigate: combat('drakonidScaleFrigate', 'drakonid', { attack: 0, defense: 33, ...NO_SPY, costCredits: 200, costTitanium: 150 }),
  drakonidFlameCruiser: combat('drakonidFlameCruiser', 'drakonid', { attack: 81, defense: 44, ...NO_SPY, costCredits: 2_000, costTitanium: 560 }),
  drakonidWyrmDreadnought: combat('drakonidWyrmDreadnought', 'drakonid', { attack: 135, defense: 88, ...NO_SPY, costCredits: 4_720, costTitanium: 1_344 }),
  drakonidMistStalker: spy('drakonidMistStalker', 'drakonid', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0, costCredits: 500, costTitanium: 25 }),
  drakonidHoardWard: spy('drakonidHoardWard', 'drakonid', { ...NO_COMBAT, spyAttack: 10, spyDefense: 20, costCredits: 0, costTitanium: 225 }),
  drakonidHoardRaider: special('drakonidHoardRaider', 'drakonid', 'combat', { attack: 20, defense: 20, ...NO_SPY }, { kind: 'plunder', share: HOARD_RAIDER_SHARE, cargoPerShip: HOARD_RAIDER_CARGO_PER_SHIP }),

  // Nyxari
  nyxariLightGlider: combat('nyxariLightGlider', 'nyxari', { attack: 20, defense: 20, ...NO_SPY, costCredits: 600, costTitanium: 40 }),
  nyxariPrismFrigate: combat('nyxariPrismFrigate', 'nyxari', { attack: 0, defense: 30, ...NO_SPY, costCredits: 280, costTitanium: 80 }),
  nyxariSpectralCruiser: combat('nyxariSpectralCruiser', 'nyxari', { attack: 40, defense: 60, ...NO_SPY, costCredits: 2_080, costTitanium: 560 }),
  nyxariStarArk: combat('nyxariStarArk', 'nyxari', { attack: 70, defense: 70, ...NO_SPY, costCredits: 3_360, costTitanium: 1_320 }),
  nyxariWhisperScout: spy('nyxariWhisperScout', 'nyxari', { ...NO_COMBAT, spyAttack: 40, spyDefense: 0, costCredits: 400, costTitanium: 200 }),
  nyxariVeilKeeper: spy('nyxariVeilKeeper', 'nyxari', { ...NO_COMBAT, spyAttack: 20, spyDefense: 20, costCredits: 1_000, costTitanium: 0 }),
  nyxariShadowCourier: special('nyxariShadowCourier', 'nyxari', 'spy', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0 }, { kind: 'bunkerBypass', share: SHADOW_COURIER_BUNKER_BYPASS }),

  // Tech-Kollektiv
  collectiveBlastDrone: combat('collectiveBlastDrone', 'collective', { attack: 30, defense: 0, ...NO_SPY, costCredits: 1_000, costTitanium: 30 }),
  collectiveGuardDrone: combat('collectiveGuardDrone', 'collective', { attack: 0, defense: 10, ...NO_SPY, costCredits: 0, costTitanium: 30 }),
  collectiveMonolith: combat('collectiveMonolith', 'collective', { attack: 40, defense: 30, ...NO_SPY, costCredits: 375, costTitanium: 450 }),
  collectiveConstructColossus: combat('collectiveConstructColossus', 'collective', { attack: 60, defense: 50, ...NO_SPY, costCredits: 2_700, costTitanium: 900 }),
  collectiveProbeNode: spy('collectiveProbeNode', 'collective', { ...NO_COMBAT, spyAttack: 20, spyDefense: 10, costCredits: 0, costTitanium: 200 }),
  collectiveCloakNode: spy('collectiveCloakNode', 'collective', { ...NO_COMBAT, spyAttack: 10, spyDefense: 20, costCredits: 800, costTitanium: 0 }),
  collectiveAssimilator: special('collectiveAssimilator', 'collective', 'combat', { attack: 20, defense: 20, ...NO_SPY }, { kind: 'assimilate', ship: 'collectiveBlastDrone', sharePerShip: ASSIMILATOR_SHARE_PER_SHIP, maxShare: ASSIMILATOR_MAX_SHARE }),

  // Korund-Clans
  korundDrillCutter: combat('korundDrillCutter', 'korund', { attack: 30, defense: 20, ...NO_SPY, costCredits: 0, costTitanium: 200 }),
  korundBastionFrigate: combat('korundBastionFrigate', 'korund', { attack: 0, defense: 40, ...NO_SPY, costCredits: 0, costTitanium: 270 }),
  korundCrystalCruiser: combat('korundCrystalCruiser', 'korund', { attack: 60, defense: 60, ...NO_SPY, costCredits: 0, costTitanium: 960 }),
  korundMountainFortress: combat('korundMountainFortress', 'korund', { attack: 120, defense: 100, ...NO_SPY, costCredits: 0, costTitanium: 2_560 }),
  korundTremorProbe: spy('korundTremorProbe', 'korund', { ...NO_COMBAT, spyAttack: 10, spyDefense: 30, costCredits: 0, costTitanium: 450 }),
  korundDeepDriller: special('korundDeepDriller', 'korund', 'combat', { attack: 0, defense: 30, ...NO_SPY }, { kind: 'homeProduction', titanium: DEEP_DRILLER_TITANIUM_PER_TICK, nexium: DEEP_DRILLER_NEXIUM_PER_TICK }),

  // Lumen-Orden
  lumenLightSeeker: combat('lumenLightSeeker', 'lumen', { attack: 40, defense: 0, ...NO_SPY, costCredits: 900, costTitanium: 0 }),
  lumenArchivistFrigate: combat('lumenArchivistFrigate', 'lumen', { attack: 0, defense: 30, ...NO_SPY, costCredits: 0, costTitanium: 140 }),
  lumenRefractorCruiser: combat('lumenRefractorCruiser', 'lumen', { attack: 60, defense: 50, ...NO_SPY, costCredits: 0, costTitanium: 850 }),
  lumenLightCathedral: combat('lumenLightCathedral', 'lumen', { attack: 80, defense: 100, ...NO_SPY, costCredits: 3_876, costTitanium: 1_751 }),
  lumenGlimmerProbe: spy('lumenGlimmerProbe', 'lumen', { ...NO_COMBAT, spyAttack: 20, spyDefense: 20, costCredits: 1_200, costTitanium: 100 }),
  lumenGuidingStar: special('lumenGuidingStar', 'lumen', 'combat', { attack: 20, defense: 20, ...NO_SPY }, { kind: 'fleetCommand', bonus: GUIDING_STAR_BONUS, perShips: GUIDING_STAR_SHIPS_PER_STAR }),

  // Sylphen
  sylphGustFighter: combat('sylphGustFighter', 'sylph', { attack: 30, defense: 0, ...NO_SPY, costCredits: 0, costTitanium: 120 }),
  sylphWindShield: combat('sylphWindShield', 'sylph', { attack: 0, defense: 30, ...NO_SPY, costCredits: 0, costTitanium: 150 }),
  sylphCycloneFrigate: combat('sylphCycloneFrigate', 'sylph', { attack: 50, defense: 50, ...NO_SPY, costCredits: 0, costTitanium: 935 }),
  sylphHurricaneDreadnought: combat('sylphHurricaneDreadnought', 'sylph', { attack: 90, defense: 90, ...NO_SPY, costCredits: 0, costTitanium: 2_465 }),
  sylphWhisperwing: spy('sylphWhisperwing', 'sylph', { ...NO_COMBAT, spyAttack: 30, spyDefense: 10, costCredits: 800, costTitanium: 150 }),
  sylphCalmWarden: spy('sylphCalmWarden', 'sylph', { ...NO_COMBAT, spyAttack: 0, spyDefense: 30, costCredits: 150, costTitanium: 300 }),
  sylphJumpCorvette: special('sylphJumpCorvette', 'sylph', 'combat', { attack: 20, defense: 20, ...NO_SPY }, { kind: 'jumpDrive', travelFactor: JUMP_CORVETTE_TRAVEL_FACTOR, perShips: JUMP_CORVETTE_SHIPS_PER_CORVETTE }),

  // Chitari
  chitariCarapaceDrone: combat('chitariCarapaceDrone', 'chitari', { attack: 10, defense: 30, ...NO_SPY, costCredits: 100, costTitanium: 200 }),
  chitariBladewing: combat('chitariBladewing', 'chitari', { attack: 40, defense: 0, ...NO_SPY, costCredits: 400, costTitanium: 160 }),
  chitariBroodCruiser: combat('chitariBroodCruiser', 'chitari', { attack: 60, defense: 50, ...NO_SPY, costCredits: 4_880, costTitanium: 0 }),
  chitariHiveQueen: combat('chitariHiveQueen', 'chitari', { attack: 100, defense: 90, ...NO_SPY, costCredits: 4_920, costTitanium: 1_728 }),
  chitariFeeler: spy('chitariFeeler', 'chitari', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0, costCredits: 300, costTitanium: 50 }),
  chitariNestGuard: spy('chitariNestGuard', 'chitari', { ...NO_COMBAT, spyAttack: 0, spyDefense: 20, costCredits: 200, costTitanium: 100 }),
  chitariNestShip: special('chitariNestShip', 'chitari', 'combat', { attack: 0, defense: 30, ...NO_SPY }, { kind: 'nest', ship: 'chitariCarapaceDrone', count: NEST_SHIP_BROOD, intervalTicks: NEST_SHIP_INTERVAL_TICKS }),

  // Pyrarchen
  pyrarchHeatShield: combat('pyrarchHeatShield', 'pyrarch', { attack: 0, defense: 20, ...NO_SPY, costCredits: 300, costTitanium: 0 }),
  pyrarchSparkFighter: combat('pyrarchSparkFighter', 'pyrarch', { attack: 48, defense: 0, ...NO_SPY, costCredits: 400, costTitanium: 150 }),
  pyrarchEmberBreaker: combat('pyrarchEmberBreaker', 'pyrarch', { attack: 36, defense: 70, ...NO_SPY, costCredits: 1_575, costTitanium: 825 }),
  pyrarchFireColossus: combat('pyrarchFireColossus', 'pyrarch', { attack: 144, defense: 60, ...NO_SPY, costCredits: 4_640, costTitanium: 1_000 }),
  pyrarchSmoketongue: spy('pyrarchSmoketongue', 'pyrarch', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0, costCredits: 660, costTitanium: 0 }),
  pyrarchAshWatch: spy('pyrarchAshWatch', 'pyrarch', { ...NO_COMBAT, spyAttack: 0, spyDefense: 30, costCredits: 0, costTitanium: 330 }),
  pyrarchEmberBomber: special('pyrarchEmberBomber', 'pyrarch', 'combat', { attack: 30, defense: 10, ...NO_SPY }, { kind: 'scorch', buildingsPerShip: EMBER_BOMBER_BUILDINGS_PER_SHIP, maxPerBattle: EMBER_BOMBER_MAX_PER_BATTLE, minScoreRatio: EMBER_BOMBER_MIN_SCORE_RATIO }),

  // Umbriten
  umbriteDuskBlade: combat('umbriteDuskBlade', 'umbrite', { attack: 30, defense: 10, ...NO_SPY, costCredits: 650, costTitanium: 80 }),
  umbriteTwilightScreen: combat('umbriteTwilightScreen', 'umbrite', { attack: 0, defense: 30, ...NO_SPY, costCredits: 500, costTitanium: 50 }),
  umbriteNightReaver: combat('umbriteNightReaver', 'umbrite', { attack: 70, defense: 30, ...NO_SPY, costCredits: 1_050, costTitanium: 412 }),
  umbriteDarkThrone: combat('umbriteDarkThrone', 'umbrite', { attack: 100, defense: 80, ...NO_SPY, costCredits: 0, costTitanium: 1_955 }),
  umbriteListener: spy('umbriteListener', 'umbrite', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0, costCredits: 800, costTitanium: 40 }),
  umbriteMirage: spy('umbriteMirage', 'umbrite', { ...NO_COMBAT, spyAttack: 0, spyDefense: 45, costCredits: 150, costTitanium: 500 }),
  umbriteInterceptorNet: special('umbriteInterceptorNet', 'umbrite', 'spy', { ...NO_COMBAT, spyAttack: 0, spyDefense: 20 }, { kind: 'interceptSpy', chancePerShip: INTERCEPTOR_NET_CHANCE_PER_NET, maxChance: INTERCEPTOR_NET_MAX_CHANCE }),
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
/**
 * Höchstzahl begonnener Forschungen je Ebene (Phase 59): Eine Forschung belegt einen Platz ab Stufe 1 oder solange sie
 * läuft. Ebenen ohne Eintrag sind unbegrenzt. Plätze gibt es nur auf Ebenen, die nie Voraussetzung sind.
 */
export const RESEARCH_TIER_SLOTS: Readonly<Partial<Record<ResearchTier, number>>> = { 3: 4 };

const req = (research: ResearchId, level: number): ResearchRequirement => ({ research, level });

// Seit Phase 51 haben alle Forschungen Höchststufe 10; Hyperraumantrieb −1 Tick und Kolonialverwaltung −2,5 % je Stufe,
// damit Stufe 10 nicht alle Flugzeiten auf 1 Tick bzw. die Annexionskosten auf die Hälfte drückt.
export const RESEARCH: Readonly<Record<ResearchId, ResearchDef>> = {
  // Ebene 1 – ohne Voraussetzungen
  economicDevelopment: { id: 'economicDevelopment', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  deepDrilling: { id: 'deepDrilling', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  weaponTech: { id: 'weaponTech', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },
  defenseBelt: { id: 'defenseBelt', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },

  // Ebene 2
  // Phase 54: Annexion je Stufe um effectPerLevel Ticks kürzer (getAnnexTicks, mindestens MIN_BUILD_TICKS); Expansionszweig
  // vor Kolonialverwaltung und Pionierprogramm. Flach statt anteilig: schnelle Rassen (Sylphen) erreichen 1 Tick – gewollter Bonus.
  settlementLogistics: { id: 'settlementLogistics', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('economicDevelopment', 2)] },
  reinforcedShields: { id: 'reinforcedShields', tier: 2, effectPerLevel: 0.04, maxLevel: 10, requires: [req('defenseBelt', 2)] },
  modularShipyards: { id: 'modularShipyards', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  extendedCapacity: { id: 'extendedCapacity', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  // Phase 51, nach der Vorlage: +1 Schiffskapazität je Dock und Stufe
  dockExtension: { id: 'dockExtension', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  cloakingFields: { id: 'cloakingFields', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('weaponTech', 2)] },
  defenseGrid: { id: 'defenseGrid', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('defenseBelt', 2)] },

  // Ebene 3
  // Phase 51, nach der Vorlage: Chance je Stufe, den Auftraggeber erfolgreicher Spionage zu erkennen
  traceAnalysis: { id: 'traceAnalysis', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('defenseGrid', 2)] },
  // Phase 52, nach der Vorlage: +0,1 Spionageaktionen je Tick und Stufe
  rapidDeployment: { id: 'rapidDeployment', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('cloakingFields', 2)] },
  // Phase 52, nach der Vorlage: +5 Aktionen Obergrenze des Vorrats je Stufe (dazu OPERATIONS_RESERVE_ENEMY_SPY_LOSSES)
  operationsReserve: {
    id: 'operationsReserve', tier: 3, effectPerLevel: 5, maxLevel: 10, requires: [req('cloakingFields', 3), req('defenseGrid', 2)],
  },
  hyperdrive: { id: 'hyperdrive', tier: 3, effectPerLevel: 1, maxLevel: 10, requires: [req('modularShipyards', 3)] },
  // Phase 53, nach der Vorlage: Pioniere erschließen Quadranten je Tick (siehe PIONEER_HALF_EFFECT_QUADRANTS)
  pioneerProgram: { id: 'pioneerProgram', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('settlementLogistics', 3)] },
  colonialAdministration: {
    id: 'colonialAdministration', tier: 3, effectPerLevel: 0.025, maxLevel: 10, requires: [req('settlementLogistics', 2)],
  },
  // Phase 58: Kampf- und Logistikzweig hinter Verstärkten Schilden, Erweiterter Planetenkapazität und Dockerweiterung
  // +1 Verteidigung je Quadrant und Stufe (zu QUADRANT_BASE_DEFENSE); bis 0.64 0,5, bis 0.74 0,1 (Phase 75: Kraftwerte ×10)
  planetaryBulwarks: {
    id: 'planetaryBulwarks', tier: 3, effectPerLevel: 1, maxLevel: 10, requires: [req('reinforcedShields', 3), req('extendedCapacity', 2)],
  },
  // Anteil je Stufe am Titanium eigener zerstörter Kampfschiffe, der nach dem Kampf zurückkommt
  salvageTeams: { id: 'salvageTeams', tier: 3, effectPerLevel: 0.015, maxLevel: 10, requires: [req('reinforcedShields', 3), req('weaponTech', 3)] },
  // +3 % gesamte Schiffskapazität je Stufe (nach dem Rassenbonus)
  carrierDocks: { id: 'carrierDocks', tier: 3, effectPerLevel: 0.03, maxLevel: 10, requires: [req('dockExtension', 3), req('extendedCapacity', 3)] },
  // +0,5 Prozentpunkte Eroberungsrate je Stufe (zu CONQUEST_RATE)
  invasionDoctrine: {
    id: 'invasionDoctrine', tier: 3, effectPerLevel: 0.005, maxLevel: 10, requires: [req('weaponTech', 3), req('reinforcedShields', 2)],
  },
  // Phase 89 (Ebene 2): Stufe 1 schaltet die Raffinerie frei; jede Stufe +5 % Nexium-Ertrag (wie Tiefenbohrer bei Minen)
  nexiumSynthesis: { id: 'nexiumSynthesis', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('deepDrilling', 3)] },
  // Phase 92: reine Freischaltung des Spezialschiffs der eigenen Rasse (eine Stufe, belegt einen Platz der Ebene 3)
  specialProjects: { id: 'specialProjects', tier: 3, effectPerLevel: 0, maxLevel: 1, requires: [req('nexiumSynthesis', 2)] },
};

/**
 * Nexium-Kosten der Forschung (Phase 89): Stufen ab RESEARCH_NEXIUM_FROM_LEVEL einer Forschung der Ebene
 * RESEARCH_NEXIUM_TIER kosten zusätzlich RESEARCH_NEXIUM_PER_LEVEL × (Zielstufe − RESEARCH_NEXIUM_FROM_LEVEL + 1) Nexium
 * (Stufe 6: 500, Stufe 10: 2.500; mit dem Rassenfaktor der Forschungskosten).
 */
export const RESEARCH_NEXIUM_TIER: ResearchTier = 3;
export const RESEARCH_NEXIUM_FROM_LEVEL = 6;
export const RESEARCH_NEXIUM_PER_LEVEL = 500;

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
export const FLEET_TRAVEL_TICKS = 20;
/** Kürzeste Flugzeit, auch mit Hyperraumantrieb. */
export const MIN_FLEET_TRAVEL_TICKS = 1;

/**
 * Grundverteidigung pro Quadrant (Planetare Abwehr), unabhängig von Schiffen. Phase 46: 5 → 1, Phase 65: 1 → 0 –
 * Verteidigung kommt nur noch aus Schiffen und Planetaren Bollwerken. Ein Wert ungleich 0 wäre seit Phase 75
 * in der Skala der Schiffswerte (×10) anzugeben.
 */
export const QUADRANT_BASE_DEFENSE = 0;

/**
 * Größenschutz (Phase 46): Ist der Angreifer r-mal so groß wie der Verteidiger (Punkte, r > 1), verliert der Verteidiger
 * nur (1/r)^Exponent seiner Schiffs- und Quadrantenverluste – bei doppelt so großem Angreifer und Exponent 2 also 25 %.
 */
export const SIZE_PROTECTION_EXPONENT = 2;

/** Zufallsschwankung der Kampfkraft je Seite: Faktor in [1 − v, 1 + v]. */
export const COMBAT_RANDOM_VARIANCE = 0.1;

/**
 * Einschätzung im Kampfbericht des Angreifers (Phase 65): statt der Verteidigungskraft nur eine Stufe des
 * Verhältnisses Angriff ÷ Verteidigung (beide mit Glück). Je Stufe die untere Grenze (einschließlich), absteigend;
 * „slightlySuperior“ beginnt knapp über 1, weil bei Gleichstand der Verteidiger gewinnt.
 */
export const COMBAT_FORCE_TIERS: readonly { tier: CombatForceTier; minRatio: number }[] = [
  { tier: 'farSuperior', minRatio: 2 },
  { tier: 'superior', minRatio: 1.25 },
  { tier: 'slightlySuperior', minRatio: 1 },
  { tier: 'slightlyInferior', minRatio: 0.8 },
  { tier: 'inferior', minRatio: 0.5 },
  { tier: 'farInferior', minRatio: 0 },
];

/** Verlustrate des Siegers bei gleich starken Seiten; sinkt mit Überlegenheit. */
export const WINNER_BASE_LOSS_RATE = 0.1;
/** Verlustrate des Verlierers bei gleich starken Seiten; steigt mit Unterlegenheit. */
export const LOSER_BASE_LOSS_RATE = 0.3;
/** Obergrenze des Kräfteverhältnisses für die Verlierer-Verlustrate. */
export const LOSER_LOSS_RATIO_CAP = 2;

/** Anteil der Verteidiger-Quadranten, die bei einem Sieg erobert werden. */
export const CONQUEST_RATE = 0.1;
/**
 * Obergrenze der Eroberung je Sieg als Anteil der eigenen Quadranten des Angreifers (Phase 47): Seit der Korridor nach
 * oben offen ist, soll kein Imperium durch einen einzigen Sieg gegen ein viel größeres auf ein Vielfaches anwachsen.
 * Bei 1 greift die Grenze ohne Rassenbonus erst gegen ein mehr als zehnmal so großes Ziel.
 */
export const CONQUEST_MAX_SHARE_OF_OWN = 1;
/** Kein Imperium fällt durch Eroberung unter diese Quadrantenzahl. */
export const MIN_EMPIRE_QUADRANTS = 10;

// ---------------------------------------------------------------------------
// Spionage (Phase 2)
// ---------------------------------------------------------------------------

export const BASE_SPY_ACTIONS_PER_TICK = 1;
/** Einsatzreserve (Phase 52): fehlgeschlagene feindliche Spione verlieren je Stufe diesen Anteil mehr. */
export const OPERATIONS_RESERVE_ENEMY_SPY_LOSSES = 0.02;
/** Spionageabwehr pro Quadrant, auch ohne eigene Spionageschiffe. Phase 65: 0,5 → 0 – Abwehr nur noch aus Spionageschiffen (Skala seit Phase 75 ×10). */
export const SPY_BASE_DEFENSE_PER_QUADRANT = 0;
export const SPY_MIN_SUCCESS_CHANCE = 0.05;
export const SPY_MAX_SUCCESS_CHANCE = 0.95;
/** Schwierigkeit je Mission als Faktor auf den Spionageangriff. */
export const SPY_MISSION_FACTORS: Readonly<Record<SpyMission, number>> = {
  recon: 1,
  theft: 0.6,
  sabotage: 0.4,
};
/** Flugzeit der Spione zum Ziel und ebenso zurück, in Ticks (Phase 49; für alle Rassen gleich). */
export const SPY_TRAVEL_TICKS = 2;

/**
 * Stufen des Aufklärungsberichts (Phase 63) nach Verhältnis Spionageangriff ÷ Spionageabwehr des Ziels
 * (dieselben Werte wie für die Erfolgschance): darunter Basis (Quadranten, Gebäude, Ressourcen),
 * ab EXTENDED zusätzlich Schiffe daheim, ab FULL zusätzlich Forschung.
 */
export const RECON_EXTENDED_RATIO = 1.25;
export const RECON_FULL_RATIO = 1.5;
export const SPY_LOSS_RATE_ON_FAILURE = 0.3;
export const SPY_LOSS_RATE_ON_SUCCESS = 0.05;

/** Ressourcenraub: Anteil der Ziel-Ressourcen, gedeckelt pro eingesetztem Spion. */
export const THEFT_RATE = 0.05;
export const THEFT_CREDITS_CAP_PER_SPY = 1_000;
export const THEFT_TITANIUM_CAP_PER_SPY = 250;
/** Phase 89: ≈ 1.000 Cr-Wert beim Startkurs, wie bei Credits und Titanium. */
export const THEFT_NEXIUM_CAP_PER_SPY = 10;

/** Sabotage: Anteil zerstörter Kampfschiffe je Typ, gedeckelt pro eingesetztem Spion. */
export const SABOTAGE_RATE = 0.05;
export const SABOTAGE_MAX_SHIPS_PER_SPY = 0.5;

// ---------------------------------------------------------------------------
// Schutzregeln (Phase 2)
// ---------------------------------------------------------------------------

/** Anfängerschutz ab Spielstart in Ticks. */
export const NEWBIE_PROTECTION_TICKS = 96;

// ---------------------------------------------------------------------------
// Aufträge – feste Kette; die ersten acht führen als Tutorial durch das Spiel
// ---------------------------------------------------------------------------

/** Kurzform für Voraussetzungen aus erledigten Aufträgen. */
const after = (...missions: MissionId[]): MissionRequirements => ({ missions });

/**
 * Aufträge (Phase 56: mit Voraussetzungen, mehrere gleichzeitig). Das Tutorial (die ersten TUTORIAL_MISSION_COUNT) bleibt eine
 * Kette, alle späteren setzen sein Ende voraus. Die Reihenfolge ist eine mögliche Spielreihenfolge: Voraussetzungen stehen
 * immer davor (das Kostenmodell im Test spielt sie so durch).
 */
export const MISSIONS: readonly MissionDef[] = [
  // Die ersten drei Bauziele zählen ab dem Startbestand: „Baue 5 weitere …“ (vorher 15 Häfen, 8 Minen, 60 Quadranten insgesamt)
  { id: 'buildSpaceports', goal: { type: 'buildings', building: 'spaceport', count: 5, beyondStart: true }, reward: { credits: 15_000, titanium: 0, nexium: 0 } },
  { id: 'buildMines', goal: { type: 'buildings', building: 'titaniumMine', count: 3, beyondStart: true }, reward: { credits: 5_000, titanium: 2_000, nexium: 0 }, requires: after('buildSpaceports') },
  { id: 'queueOrder', goal: { type: 'queued', count: 1 }, reward: { credits: 5_000, titanium: 0, nexium: 0 }, requires: after('buildMines') },
  { id: 'annexQuadrants', goal: { type: 'quadrants', count: 10, beyondStart: true }, reward: { credits: 30_000, titanium: 0, nexium: 0 }, requires: after('queueOrder') },
  { id: 'firstTrade', goal: { type: 'trades', count: 1 }, reward: { credits: 5_000, titanium: 0, nexium: 0 }, requires: after('annexQuadrants') },
  { id: 'buildFleet', goal: { type: 'ships', kind: 'combat', count: 10 }, reward: { credits: 10_000, titanium: 1_000, nexium: 0 }, requires: after('firstTrade') },
  { id: 'firstResearch', goal: { type: 'researchLevels', count: 1 }, reward: { credits: 70_000, titanium: 0, nexium: 0 }, requires: after('buildFleet') },
  { id: 'buildSpies', goal: { type: 'ships', kind: 'spy', count: 5 }, reward: { credits: 10_000, titanium: 1_000, nexium: 0 }, requires: after('firstResearch') },
  { id: 'firstSpyMission', goal: { type: 'spyMissions', count: 1 }, reward: { credits: 15_000, titanium: 0, nexium: 0 }, requires: after('buildSpies') },
  // Etwa die Angriffskraft einer KI gleicher Größe (fleetPowerPerQuadrant × Startquadranten), vor dem Ende des Anfängerschutzes
  { id: 'defendEmpire', goal: { type: 'defensePower', power: 5_000 }, reward: { credits: 170_000, titanium: 0, nexium: 0 }, requires: after('firstSpyMission') },
  { id: 'firstAttack', goal: { type: 'attacks', count: 1 }, reward: { credits: 20_000, titanium: 2_000, nexium: 0 }, requires: after('defendEmpire') },
  // Ab hier nach dem Tutorial: mehrere Aufträge gleichzeitig
  { id: 'reach100Quadrants', goal: { type: 'quadrants', count: 100 }, reward: { credits: 100_000, titanium: 4_000, nexium: 0 }, requires: after('firstAttack') },
  { id: 'buildNaniteFactories', goal: { type: 'buildings', building: 'naniteFactory', count: 3 }, reward: { credits: 20_000, titanium: 0, nexium: 0 }, requires: after('firstAttack') },
  { id: 'researchTier2', goal: { type: 'researchTier', tier: 2 }, reward: { credits: 300_000, titanium: 5_000, nexium: 0 }, requires: after('firstAttack') },
  { id: 'buildScoutStations', goal: { type: 'buildings', building: 'scoutStation', count: 10 }, reward: { credits: 40_000, titanium: 5_000, nexium: 0 }, requires: after('firstAttack') },
  // Kein Kauf nötig, hängt davon ab, ob man angegriffen wird: feste Belohnung
  { id: 'repelAttack', goal: { type: 'defensesWon', count: 1 }, reward: { credits: 50_000, titanium: 0, nexium: 0 }, requires: after('firstAttack') },
  // 2.500 (Phase 75: ×10) braucht einige Abwehrschiffe – erst, wenn das Reich groß genug ist, dass sich Spionage lohnt
  { id: 'spyDefense', goal: { type: 'spyDefensePower', power: 2_500 }, reward: { credits: 230_000, titanium: 0, nexium: 0 }, requires: after('reach100Quadrants') },
  // Erscheint, sobald die Voraussetzung der Forschung erfüllt ist
  {
    id: 'researchSettlementLogistics',
    goal: { type: 'research', research: 'settlementLogistics', level: 1 },
    reward: { credits: 250_000, titanium: 0, nexium: 0 },
    requires: { missions: ['firstAttack'], conditions: [{ type: 'research', research: 'economicDevelopment', level: 2 }] },
  },
  { id: 'reach200Quadrants', goal: { type: 'quadrants', count: 200 }, reward: { credits: 450_000, titanium: 8_000, nexium: 0 }, requires: after('reach100Quadrants') },
  { id: 'researchTier3', goal: { type: 'researchTier', tier: 3 }, reward: { credits: 500_000, titanium: 10_000, nexium: 0 }, requires: after('researchTier2') },
  // Erst, wenn eine Forschung halb ausgebaut ist
  {
    id: 'researchLevel10',
    goal: { type: 'researchMaxLevel', level: 10 },
    reward: { credits: 1_300_000, titanium: 0, nexium: 0 },
    requires: { missions: ['researchTier2'], conditions: [{ type: 'researchMaxLevel', level: 5 }] },
  },
  { id: 'reach500Quadrants', goal: { type: 'quadrants', count: 500 }, reward: { credits: 2_600_000, titanium: 0, nexium: 0 }, requires: after('reach200Quadrants') },
];
/** Anzahl der Aufträge, die zum Tutorial gehören (die ersten in MISSIONS, bis zum ersten Angriff). */
export const TUTORIAL_MISSION_COUNT = 11;
/**
 * Phase 55: Aufträge, für die man baut, kauft oder forscht, geben mindestens so viel zurück, wie sie der teuersten Rasse
 * auf dem billigsten Weg kosten, mal diesem Faktor (Titanium zu MARKET_BASE_PRICE). Geprüft im Unit-Test missionRewards.
 */
export const MISSION_REWARD_COST_FACTOR = 1.1;

// ---------------------------------------------------------------------------
// Markt (Credits ↔ Ware): Angebote der Imperien untereinander (Phase 37, seit Phase 89 je Ware ein Markt)
// ---------------------------------------------------------------------------

/** Anfänglicher Durchschnittspreis (Credits je Titanium), solange noch nicht gehandelt wurde; auch Wert von Titanium in der Kampfbewertung. */
export const MARKET_BASE_PRICE = 4;
/** Neue Angebote und Preisgrenzen nur innerhalb dieses Anteils um den Durchschnittspreis (0,5 = ±50 %). */
export const MARKET_PRICE_BAND = 0.5;
/** Gebühr auf den Credit-Betrag eines Handels; zahlt nur, wer ein wartendes Angebot annimmt. */
export const MARKET_FEE = 0.02;
/** Höchstzahl offener Angebote je Imperium. */
export const MARKET_MAX_OPEN_ORDERS = 10;
/** Anfänglicher Durchschnittspreis je Ware (Phase 89), solange auf diesem Markt noch nicht gehandelt wurde. */
export const MARKET_START_PRICE: Readonly<Record<TradeGood, number>> = { titanium: MARKET_BASE_PRICE, nexium: 100 };
/** Mindestmenge je Angebot bzw. Handel und Ware (≈ 400 Cr-Wert zum Startkurs). */
export const MARKET_MIN_ORDER: Readonly<Record<TradeGood, number>> = { titanium: 100, nexium: 4 };
/** Waren mit eigenem Markt, in Anzeigereihenfolge. */
export const TRADE_GOODS: readonly TradeGood[] = ['titanium', 'nexium'];
/** Laufzeit eines Angebots in Ticks (≈ 7 Tage beim Standardtakt von 30 s); danach kommt der Rest zurück. */
export const MARKET_ORDER_LIFETIME_TICKS = 20_160;
/** Ticks, über die der Durchschnittspreis (mengengewichtet) gebildet wird (≈ 1 Tag beim Standardtakt). */
export const MARKET_REFERENCE_TICKS = 2_880;
/** Anzahl Ticks, deren Handel die Spielersicht für den Kursverlauf enthält. */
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
/**
 * Größenkorridor für Angriff und Spionage: Die Raumquadranten des Ziels müssen zwischen MIN und MAX × eigene Quadranten
 * liegen (seit Phase 81; vorher Punkte). Seit Phase 47 ist er nach oben offen (`Infinity`): Größere dürfen immer
 * angegriffen werden. Ein endlicher Wert führt die Obergrenze wieder ein (die Oberfläche zeigt dann wieder einen Bereich).
 */
export const SIZE_CORRIDOR_MIN = 0.5;
export const SIZE_CORRIDOR_MAX = Infinity;
/** Mindestabstand zwischen zwei Angriffsstarts auf dasselbe Ziel. */
export const ATTACK_COOLDOWN_TICKS = 12;
/**
 * Racherecht: So viele Ticks nach einem Kampf darf das angegriffene Imperium den Angreifer auch außerhalb
 * des Größenkorridors angreifen und ausspionieren. Ein Gegenangriff verbraucht das Recht.
 */
export const REVENGE_TICKS = 48;

/**
 * Angriffs-Status (Phase 38): Verlorene Verteidigungen der letzten SIEGE_WINDOW_TICKS bestimmen den Status
 * (keine = weiß, eine = gelb, mehr = rot). Im gelben und roten Status verliert der Verteidiger bei einem
 * Angriff weniger: eroberte Quadranten und Schiffsverluste × Faktor. Gegen Gruppenüberfälle.
 */
export const SIEGE_WINDOW_TICKS = 48;
export const SIEGE_LOSS_FACTOR: Readonly<Record<SiegeStatus, number>> = { white: 1, yellow: 0.5, red: 0.25 };

/** Punkte-Gewichte für den Größenkorridor. */
export const SCORE_PER_QUADRANT = 10;
export const SCORE_PER_BUILDING = 5;
/**
 * Punkte je Kampf-/Spionagewert eines Schiffes (attack + defense + spyAttack + spyDefense).
 * Bewusst niedrig: Der Korridor soll vor allem die Imperiumsgröße begrenzen, nicht jede Aufrüstung bestrafen.
 * Phase 75: 0,25 → 0,025, weil die Schiffswerte ×10 sind.
 */
export const SCORE_PER_SHIP_POINT = 0.025;
/**
 * Punkte für Forschung (Phase 85): Jede erreichte Stufe zählt mit ihren Grundkosten (ohne Rassenmodifikator)
 * geteilt durch diesen Wert. Zum Vergleich: Einrichtungen ~500 Credits je Punkt, Quadranten im Spätspiel ~4000.
 * Ebene 1 Stufe 1 = 24 Punkte, Ebene 1 komplett = 510, Ebene 3 komplett = 2550.
 */
export const SCORE_RESEARCH_CREDITS_PER_POINT = 2_500;

// ---------------------------------------------------------------------------
// KI (Phase 2)
// ---------------------------------------------------------------------------

/**
 * Die KI annektiert, sobald weniger freie Quadranten übrig sind als dieser Anteil ihrer Quadranten
 * (sie wartet nicht, bis alles bebaut ist). Laufende Käufe zählen als frei; wegen der Wartezeit
 * (ANNEX_TICKS) kauft sie früher nach.
 */
export const AI_ANNEX_FREE_SHARE = 0.2;
/** Höchstens so viele neue Quadranten pro Zug, als Anteil der eigenen Quadranten. */
export const AI_ANNEX_MAX_GROWTH_PER_TURN = 0.1;
/**
 * Die KI annektiert nur, wenn Angriffs- und Verteidigungskraft ihrer Schiffe (inkl. im Bau) mindestens diesen
 * Anteil ihres Flottenziels (fleetPowerPerQuadrant × Quadranten) erreichen (Phase 72): Sie wächst nicht schneller,
 * als sie rüstet.
 */
export const AI_ANNEX_MIN_FLEET_SHARE = 0.5;
/**
 * Expansionsschub (Phase 82): Solange kein Imperium, das die KI angreifen darf, mehr Punkte je Quadrant hat als dieser
 * Faktor × ihre eigenen, wirken die Gegner schwach und die KI kauft schneller Quadranten (AI_RUSH_*-Werte statt
 * AI_ANNEX_*). Neue Quadranten senken ihre eigenen Punkte je Quadrant, sodass sich der Schub von selbst abschwächt.
 */
export const AI_RUSH_MAX_RIVAL_SCORE_RATIO = 1.25;
/** Im Expansionsschub: annektieren, sobald weniger als dieser Anteil der Quadranten frei ist (statt AI_ANNEX_FREE_SHARE). */
export const AI_RUSH_ANNEX_FREE_SHARE = 0.4;
/** Im Expansionsschub: Wachstumsdeckel pro Zug (statt AI_ANNEX_MAX_GROWTH_PER_TURN). */
export const AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN = 0.2;
/** Im Expansionsschub: nötiger Anteil des Flottenziels (statt AI_ANNEX_MIN_FLEET_SHARE). */
export const AI_RUSH_ANNEX_MIN_FLEET_SHARE = 0.25;
/** Höchstens so viele Bauaufträge (je einer pro Gebäudetyp) pro Zug. */
export const AI_MAX_BUILD_ORDERS_PER_TURN = 5;
/**
 * Docks baut die KI erst, wenn weniger als dieser Anteil ihrer Schiffskapazität frei ist (Docks im Bau
 * zählen mit), und nur so viele, bis der Anteil wieder frei ist – höchstens bis zum Dock-Anteil im Mix.
 * Den ungenutzten Dock-Anteil verteilt sie auf die übrigen Einrichtungen.
 */
export const AI_DOCK_FREE_CAPACITY_SHARE = 0.2;

/**
 * Konstruktionshallen (Phase 62): Die KI baut sie bis zur Wirkungsgrenze, wenn eine Halle je Tick mindestens
 * so viel spart, wie ein Raumhafen auf demselben Quadranten einbringt (× diesem Faktor); sonst baut sie keine
 * weiteren. Gespart werden Schiffskosten: shipBudgetShare × (Credits + Titanium × Kurs) je Tick.
 */
export const AI_HALL_WORTH_FACTOR = 1;
/** Anteil der eigenen Kampfschiffe, die die KI auf einen Angriff schickt. */
export const AI_ATTACK_FLEET_SHARE = 0.8;
/** KI-Handel: angestrebter Titanium-Vorrat je Quadrant. Unter der Hälfte davon kauft sie Titanium. */
export const AI_TITANIUM_TARGET_PER_QUADRANT = 100;
/**
 * Über diesem Vielfachen des Ziels bietet die KI Titanium an, bis zum zweiten Vielfachen hinunter.
 * Seit Phase 37 kaufen andere Imperien dieses Titanium (vorher das System); niedrigere Schwellen geben dem Markt Angebote.
 */
export const AI_TITANIUM_SELL_ABOVE = 2;
export const AI_TITANIUM_SELL_DOWN_TO = 1.5;
/** Anteil der verfügbaren Credits, den die KI höchstens für Titanium ausgibt. */
export const AI_MARKET_BUDGET_SHARE = 0.3;
/**
 * Die KI kauft höchstens bis zu diesem Vielfachen ihres Gleichgewichtspreises (getTitaniumBreakEvenPrice):
 * Noch teurer lohnt sich Kaufen nicht, weil eigene Minen günstiger fördern (Phase 41).
 */
export const AI_MARKET_MAX_BUY_FACTOR = 1.25;
/**
 * Verkaufsrabatt der KI auf den Durchschnittspreis (Phase 41): marketMargin des Profils plus dieser Anteil je
 * Vielfachem des Ziels über AI_TITANIUM_SELL_ABOVE, höchstens AI_SELL_MAX_DISCOUNT (Preisband gilt zusätzlich).
 */
export const AI_SELL_DISCOUNT_PER_SURPLUS = 0.15;
export const AI_SELL_MAX_DISCOUNT = 0.3;
/**
 * Die KI verkauft nie unter diesem Vielfachen ihres Gleichgewichtspreises. Ohne diese Grenze fällt der Preis in
 * reinen KI-Partien immer weiter, weil KIs mehr fördern als verbrauchen (Langzeitsimulation Phase 41).
 */
export const AI_MARKET_MIN_SELL_FACTOR = 0.5;
/** Schnäppchen: Verkaufsangebote bis zu diesem Vielfachen von min(Durchschnittspreis, Gleichgewichtspreis) kauft die KI auch ohne Mangel. */
export const AI_MARKET_BARGAIN_FACTOR = 0.8;
/**
 * Gebäude-Mix nach Preis (Phase 41): Der Minen-Anteil des Profils wird mit
 * 1 + SLOPE × (Durchschnittspreis / Gleichgewichtspreis − 1) multipliziert, begrenzt auf MIN … MAX;
 * der Raumhafen-Anteil gleicht aus (Summe beider bleibt). Mit SLOPE 2 baut die KI bei halbem
 * Gleichgewichtspreis keine neuen Minen mehr.
 */
export const AI_MIX_PRICE_SLOPE = 2;
export const AI_MIX_FACTOR_MIN = 0;
export const AI_MIX_FACTOR_MAX = 1.5;
/**
 * Minenanteil nach Bedarf (Phase 79): Die KI schätzt ihre geplanten Ausgaben (Schiffe bis zum Flottenziel, nächste
 * Forschung, Gebäude für freie und geplante Quadranten, Annexion) je Ressource und glättet sie über etwa
 * AI_DEMAND_SMOOTHING_TICKS Züge (gleitender Mittelwert). Der Minenanteil unter Minen und Raumhäfen folgt dem
 * Titanium-Anteil daran (Titanium zum eigenen Gleichgewichtspreis bewertet), danach wirkt der Preisfaktor
 * (aiMineFactor), begrenzt auf AI_MINE_SHARE_MIN … AI_MINE_SHARE_MAX.
 */
export const AI_DEMAND_SMOOTHING_TICKS = 50;
export const AI_MINE_SHARE_MIN = 0.1;
export const AI_MINE_SHARE_MAX = 0.6;

/**
 * Nexium (Phase 89): Die KI erforscht Nexium-Synthese bis zu dieser Stufe, bevor sie Forschung mit Nexium-Kosten
 * beginnt (withNexiumSupply). Sie hält AI_NEXIUM_TARGET_PER_QUADRANT Nexium je Quadrant (mindestens die Kosten der
 * nächsten Forschung); fehlt Nexium für die nächste Forschung, kauft sie zu (Markt, sonst System-Händler). Über
 * AI_NEXIUM_SELL_ABOVE × Ziel bietet sie den Überschuss bis zum Ziel zum Durchschnittspreis − marketMargin an.
 */
export const AI_NEXIUM_SYNTHESIS_LEVEL = 3;
export const AI_NEXIUM_TARGET_PER_QUADRANT = 2;
export const AI_NEXIUM_SELL_ABOVE = 2;
/**
 * Abriss bei Schieflage (Phase 79): Weicht der Minenanteil unter Minen und Raumhäfen (inkl. Bau) mehr als
 * AI_DEMOLISH_DEVIATION vom Ziel ab, und zwar AI_DEMOLISH_AFTER_TICKS Züge in Folge in dieselbe Richtung, reißt die KI
 * ohne freie Quadranten je Zug höchstens AI_DEMOLISH_MAX_SHARE_PER_TURN der beiden (mindestens 1) vom überzähligen Typ
 * ab, nur bis aufs Ziel und nur, wenn sie den Ersatz sofort bezahlen kann; der Ersatz geht im selben Zug in Bau.
 */
export const AI_DEMOLISH_DEVIATION = 0.2;
export const AI_DEMOLISH_AFTER_TICKS = 50;
export const AI_DEMOLISH_MAX_SHARE_PER_TURN = 0.02;
/**
 * Schiffstausch (Phase 79): Ist weniger als AI_SWAP_FREE_CAPACITY_SHARE der Schiffskapazität frei (mindestens 1 Platz)
 * und liegt Angriff oder Verteidigung unter dem Flottenziel, entlässt die KI schwache Schiffe daheim, wenn das stärkste
 * bezahlbare Schiff im fehlenden Wert mindestens AI_SWAP_MIN_GAIN-mal so stark ist.
 */
export const AI_SWAP_FREE_CAPACITY_SHARE = 0.02;
export const AI_SWAP_MIN_GAIN = 2;
/**
 * Lagerziel nach Preis (Phase 41): AI_TITANIUM_TARGET_PER_QUADRANT wird mit
 * (Gleichgewichtspreis / Durchschnittspreis) ^ ELASTICITY multipliziert, begrenzt auf MIN … MAX.
 */
export const AI_TARGET_PRICE_ELASTICITY = 1;
export const AI_TARGET_FACTOR_MIN = 0.5;
export const AI_TARGET_FACTOR_MAX = 2;
/** Eigene Angebote, die älter sind, zieht die KI zurück und stellt sie bei Bedarf zum aktuellen Preis neu ein. */
export const AI_MARKET_ORDER_MAX_AGE_TICKS = 120;
/** Anteil der eigenen Spionageschiffe, die die KI auf eine Mission schickt. */
export const AI_SPY_SHARE_PER_MISSION = 0.5;
/**
 * Gezielte Spionage der KI (Phase 38, seit Phase 63 nur nach eigenen Berichten): Die gewürfelte Mission braucht ein
 * passendes Ziel; findet sie keines, klärt die KI stattdessen auf.
 * - Aufklärung: Ziele ohne brauchbaren Bericht (keiner, älter als AI_INTEL_MAX_AGE_TICKS oder ohne Schiffe) –
 *   das mit der kleinsten öffentlichen Punktzahl.
 * - Raub: Ziele mit mindestens AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT Vorrat je Quadrant laut Bericht (Credits +
 *   Titanium zum Grundkurs) – das reichste.
 * - Sabotage: Ziele, deren Kampfschiffe laut Bericht mehr Angriffskraft haben als die eigene Verteidigung – das stärkste.
 * Ein Ziel, das irgendeine KI in den letzten AI_SPY_TARGET_COOLDOWN_TICKS ausspioniert hat, lassen alle KI aus –
 * so bekommt kein Imperium Berichte im Minutentakt (Spieler sind davon nicht eingeschränkt).
 * Raubschwelle bis 0.63.5 2.000: Typisch sind 300–600 Vorrat je Quadrant, mit den Hallen aus Phase 64 erreichte kein Reich
 * mehr 2.000 (KI-Raub 0). Mit 1.000 (Simulation 20 KI, 5 Seeds, 600 Ticks): 87 Raubzüge über die ganze Partie verteilt,
 * 4–14 % der Reiche über der Schwelle (vorher 63, fast nur Tick 100–300).
 */
export const AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT = 1_000;
export const AI_SPY_TARGET_COOLDOWN_TICKS = 24;
/** Ältester Aufklärungsbericht, nach dem die KI noch angreift, stiehlt oder sabotiert (Phase 63). */
export const AI_INTEL_MAX_AGE_TICKS = 60;
/**
 * Fehlen im Bericht die Schiffe (Basisstufe), schätzt die KI sie aus der öffentlichen Punktzahl (guessShipsFromScore).
 * Darin stecken auch Spionageschiffe und Flotten unterwegs; die KI rechnet deshalb nur diesen Anteil als Kampfschiffe daheim.
 */
export const AI_GUESS_HOME_COMBAT_SHARE = 0.4;
/**
 * Mindestverteidigung aus einem verlorenen Angriff (Phase 65): Der Kampfbericht zeigt nur die Stufe des
 * Kräfteverhältnisses; die KI leitet daraus die kleinste mögliche Verteidigung ab (eigene Angriffskraft ÷ obere
 * Stufengrenze ÷ größtmögliches Glück des Verteidigers) und nimmt sie bis AI_INTEL_MAX_AGE_TICKS als Untergrenze.
 */
export const AI_DEFENSE_FLOOR_MAX_AGE_TICKS = AI_INTEL_MAX_AGE_TICKS;
/** Wahrscheinlichkeitsgrenzen für die Missionswahl der KI: < recon → Aufklärung, < theft → Raub, sonst Sabotage. */
export const AI_SPY_MISSION_THRESHOLDS = { recon: 0.4, theft: 0.8 } as const;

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
function withPrerequisites(steps: readonly ResearchStep[]): ResearchStep[] {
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
  marketMargin: 0.05,
};

const AI_PROFILES_WITHOUT_SPECIAL: Readonly<Record<RaceId, AiProfile>> = {
  terran: {
    ...BASE_AI_PROFILE,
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
// Multiplayer
// ---------------------------------------------------------------------------

/** Höchster Wert, den die Spielleitung für Ressourcen, Quadranten, Einrichtungen oder Schiffe setzen kann */
export const ADMIN_MAX_VALUE = 1_000_000_000_000;

/** Maximale Länge eines Imperiumsnamens (nach Bereinigung) */
export const MAX_EMPIRE_NAME_LENGTH = 40;

/** Allianzen (Phase 91): höchstens so viele Mitglieder einschließlich Gründer; offene Einladungen zählen mit. */
export const ALLIANCE_MAX_MEMBERS = 5;
/** Länge des Allianznamens in Zeichen (nach Bereinigung) */
export const ALLIANCE_NAME_MIN_LENGTH = 3;
export const ALLIANCE_NAME_MAX_LENGTH = 30;
/** Länge des Allianz-Kürzels (nur Buchstaben und Ziffern) */
export const ALLIANCE_TAG_MIN_LENGTH = 2;
export const ALLIANCE_TAG_MAX_LENGTH = 5;

/**
 * Anzahl der KI-Gegner im Einzelspiel. Gemessen (0.61.2): mit 15 KI ≈ 3 ms je Tick (KI-Züge + advanceTick)
 * und ≈ 1 MB Spielstand nach 600 Ticks – passt in den Browserspeicher.
 */
export const SINGLE_PLAYER_MIN_OPPONENTS = 3;
export const SINGLE_PLAYER_MAX_OPPONENTS = 15;

/**
 * Namen der KI-Imperien: sprachneutrale Eigennamen. Imperiumsnamen sind Spieldaten, die alle Spieler gleich sehen,
 * und werden nicht übersetzt.
 */
/** Bausteine eines KI-Namens einer Rasse (Phase 76): Präfix + Suffix ergeben ein Wort, gelegentlich mit Zusatz. */
export interface AiNameParts {
  prefixes: readonly string[];
  suffixes: readonly string[];
  epithets: readonly string[];
}

/**
 * Bausteine der KI-Namen je Rasse (Phase 76, vorher 5 feste Namen je Rasse): je 12 × 12 Grundnamen im Klang der Rasse.
 * Präfixe beginnen groß, Suffixe klein; der Zusatz steht nach dem Wort („Vyrnath Ignis“).
 */
export const AI_NAME_PARTS: Readonly<Record<RaceId, AiNameParts>> = {
  terran: {
    prefixes: ['Sol', 'Ter', 'Veg', 'Prox', 'Atlant', 'Concord', 'Aur', 'Nov', 'Centaur', 'Lun', 'Merid', 'Castr'],
    suffixes: ['ia', 'ara', 'ion', 'ora', 'ica', 'um', 'ea', 'ana', 'ita', 'eon', 'is', 'enna'],
    epithets: ['Concordia', 'Republica', 'Foedus', 'Unio', 'Prima', 'Libera', 'Nova', 'Magna'],
  },
  drakonid: {
    prefixes: ['Khar', 'Vyr', 'Azh', 'Skar', 'Drak', 'Thol', 'Gor', 'Voss', 'Zhar', 'Krag', 'Rhaz', 'Mor'],
    suffixes: ['nath', 'rak', 'oth', 'gar', 'ax', 'ur', 'esh', 'kar', 'ok', 'ar', 'ynn', 'mor'],
    epithets: ['Ignis', 'Draconis', 'Rex', 'Furor', 'Ferox', 'Igniferus', 'Squama', 'Terror'],
  },
  nyxari: {
    prefixes: ['Vel', 'Syl', 'Thal', 'Ior', 'Nyx', 'Ael', 'Lyr', 'Ith', 'Vael', 'Elen', 'Mir', 'Cael'],
    suffixes: ['athen', 'aris', 'enor', 'ara', 'iel', 'ion', 'orin', 'ethra', 'ys', 'ael', 'iris', 'unel'],
    epithets: ['Prime', 'Vael', 'Astra', 'Umbrae', 'Lunaris', 'Serena', 'Velata', 'Silvae'],
  },
  collective: {
    prefixes: ['Syn', 'Nex', 'Omi', 'Ax', 'Dat', 'Kern', 'Vekt', 'Prax', 'Cyb', 'Log', 'Matr', 'Quant'],
    suffixes: ['thex', 'us', 'kron', 'iom', 'ix', 'ion', 'ar', 'ode', 'ex', 'ia', 'um', 'ech'],
    epithets: ['Prime', 'Delta', 'Sigma', 'Omega', 'Septem', 'Theta', 'Null', 'Kappa'],
  },
  korund: {
    prefixes: ['Dur', 'Kald', 'Bas', 'Ferr', 'Thra', 'Grom', 'Brak', 'Hald', 'Petr', 'Ost', 'Gran', 'Kor'],
    suffixes: ['gan', 'or', 'heim', 'altis', 'ain', 'und', 'ek', 'ar', 'um', 'ad', 'ost', 'rin'],
    epithets: ['Petra', 'Ferrum', 'Lapis', 'Magma', 'Saxum', 'Montis', 'Profundis', 'Adamas'],
  },
  lumen: {
    prefixes: ['Lum', 'Aurel', 'Sol', 'Cod', 'Clar', 'Luc', 'Zen', 'Orl', 'Rad', 'Splend', 'Cand', 'Ith'],
    suffixes: ['ion', 'en', 'aris', 'ith', 'ora', 'ex', 'ium', 'ael', 'an', 'ys', 'entia', 'ar'],
    epithets: ['Aeterna', 'Lucis', 'Solaris', 'Zenith', 'Sanctum', 'Veritas', 'Ordo', 'Clara'],
  },
  sylph: {
    prefixes: ['Zeph', 'Aer', 'Vent', 'Cael', 'Hal', 'Lir', 'Aur', 'Bris', 'Zir', 'Fen', 'Nim', 'Sif'],
    suffixes: ['yrion', 'ia', 'is', 'ara', 'cyra', 'ira', 'ael', 'enne', 'os', 'ys', 'alia', 'uma'],
    epithets: ['Aura', 'Vent', 'Caelum', 'Zephyr', 'Lira', 'Ventis', 'Alba', 'Nimbus'],
  },
  chitari: {
    prefixes: ["Chi'", 'Vex', 'Krr', 'Ssk', 'Mand', 'Thrix', "Kz'", 'Xik', 'Tchk', 'Zzar', 'Kla', 'Rrik'],
    suffixes: ['tar', 'kara', 'thassa', 'ix', 'arra', 'ik', 'ett', 'ssa', 'ax', 'tik', 'rak', 'ezz'],
    epithets: ['Prime', 'Brut', 'Nidus', 'Colonia', 'Regina', 'Vespa', 'Formis', 'Chitin'],
  },
  pyrarch: {
    prefixes: ['Pyr', 'Cind', 'Flamm', 'Ign', 'Embr', 'Ard', 'Cal', 'Fulg', 'Brand', 'Ash', 'Vulk', 'Scor'],
    suffixes: ['ara', 'ral', 'ark', 'ion', 'is', 'ens', 'ax', 'or', 'una', 'eth', 'ix', 'um'],
    epithets: ['Ignara', 'Ardens', 'Ignis', 'Flamma', 'Cinis', 'Incendia', 'Vulcanis', 'Fervens'],
  },
  umbrite: {
    prefixes: ['Umbr', 'Vesp', 'Teneb', 'Crep', 'Morr', 'Noct', 'Obsc', 'Skot', 'Grav', 'Mal', 'Nihl', 'Calig'],
    suffixes: ['a', 'era', 'ris', 'us', 'owen', 'is', 'ar', 'eth', 'ion', 'ath', 'ul', 'ira'],
    epithets: ['Noctis', 'Umbra', 'Tenebris', 'Obscura', 'Crepuscula', 'Silentia', 'Nox', 'Vesperis'],
  },
};
/** Anteil der KI-Namen mit Zusatz (Phase 76). */
export const AI_NAME_EPITHET_CHANCE = 0.3;
/** So oft wird ein zufälliger KI-Name gezogen, bevor ein belegter Name mit Zählung versehen wird („Vyrnath 2“). */
export const AI_NAME_MAX_ATTEMPTS = 50;

// ---------------------------------------------------------------------------
// Verlauf des eigenen Imperiums
// ---------------------------------------------------------------------------

/** Anzahl Ticks, für die je Imperium ein Messpunkt (Punkte, Platz, Quadranten, Ressourcen) gespeichert wird. */
export const EMPIRE_HISTORY_TICKS = 1000;

// ---------------------------------------------------------------------------
// Imperiums-Wappen (Phase 67)
// ---------------------------------------------------------------------------

/** Anzahl der Grundformen (Schild, Kreis, Sechseck, Raute, Banner); Bilder und Namen liegen im Web. */
export const EMBLEM_SHAPE_COUNT = 5;
/** Anzahl der Teilungen/Muster (einfarbig, waagerecht, senkrecht, diagonal, Kreuz, Sparren, Ring); 0 = einfarbig */
export const EMBLEM_PATTERN_COUNT = 7;
/** Anzahl der Symbole */
export const EMBLEM_SYMBOL_COUNT = 12;
/** Anzahl der Farben der Wappen-Palette */
export const EMBLEM_COLOR_COUNT = 12;
