import type { RaceId, ShipAbility, ShipDef, ShipTypeId } from '../types';
import { STANDARD_BUILD_TICKS } from './general';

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
/**
 * Schattenkurier (Phase 140): Zuschlag auf die Beute eines Diebstahls je mitfliegendem Kurier, höchstens MAX (vorher umging
 * schon ein Kurier 50 % der Ressourcenbunker – ein schwacher Hebel). Bei erfolgreichen Missionen gehen Kuriere nicht verloren.
 */
export const SHADOW_COURIER_THEFT_BONUS_PER_SHIP = 0.2;
export const SHADOW_COURIER_THEFT_BONUS_MAX = 2;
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
/** Bergungsträger (Phase 93, Grenze Phase 115): nach einem Sieg je Träger bis zu so viele zerstörte eigene Kampfschiffe zurück, höchstens dieser Anteil der Verluste. */
export const SALVAGE_CARRIER_SHIPS_PER_CARRIER = 5;
export const SALVAGE_CARRIER_MAX_SHARE = 0.3;
/** Hortplünderer: Anteil der ungeschützten Vorräte, den ein gewonnener Angriff raubt; Laderaum je Schiff in Credit-Wert (Titanium zum Marktgrundpreis), Nexium ohne Grenze. */
export const HOARD_RAIDER_SHARE = 0.15;
export const HOARD_RAIDER_CARGO_PER_SHIP = 10_000;
/** Assimilator (Grenze Phase 115): je Schiff dieser Anteil der zerstörten Gegnerschiffe wird zu eigenen Sprengdrohnen, höchstens MAX_SHARE, bis zur freien Kapazität. */
export const ASSIMILATOR_SHARE_PER_SHIP = 0.025;
export const ASSIMILATOR_MAX_SHARE = 0.2;
/** Glutbomber (Grenze Phase 115): zerstört nach gewonnenem Angriff Einrichtungen; nicht gegen Ziele unter diesem Anteil der eigenen Punkte. */
export const EMBER_BOMBER_BUILDINGS_PER_SHIP = 2;
export const EMBER_BOMBER_MAX_PER_BATTLE = 20;
export const EMBER_BOMBER_MIN_SCORE_RATIO = 0.5;
/** Abfangnetz (Grenze Phase 115): je Netz im Heimatsektor diese Chance, eine feindliche Spionagemission abzufangen, höchstens MAX. */
export const INTERCEPTOR_NET_CHANCE_PER_NET = 0.03;
export const INTERCEPTOR_NET_MAX_CHANCE = 0.3;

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
  nyxariShadowCourier: special('nyxariShadowCourier', 'nyxari', 'spy', { ...NO_COMBAT, spyAttack: 20, spyDefense: 0 }, { kind: 'theftBoost', bonusPerShip: SHADOW_COURIER_THEFT_BONUS_PER_SHIP, maxBonus: SHADOW_COURIER_THEFT_BONUS_MAX }),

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
