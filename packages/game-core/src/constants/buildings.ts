import type { BuildingDef, BuildingId, PercentBuildingId, RaceId, ResearchId, ShipTypeId, UpgradableBuildingId } from '../types';
import { STANDARD_BUILD_TICKS } from './general';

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

// ---------------------------------------------------------------------------
// Ausbaustufen (Phase 146): Nexium-Senke, die mit der Zahl der Einrichtungen wächst
// ---------------------------------------------------------------------------

/** Einrichtungen mit Ausbaustufen: die vier Prozent-Einrichtungen (Verdichtung) und Docks. */
export const UPGRADABLE_BUILDING_IDS = ['scoutStation', 'intelligenceCenter', 'constructionHall', 'naniteFactory', 'dock'] as const satisfies readonly BuildingId[];

/** Höchste Ausbaustufe; Stufe 1 ist der Grundzustand jeder Einrichtung. */
export const BUILDING_MAX_LEVEL = 3;

/** Ausbau erst mit dieser Forschung (Stufe ≥ 1). */
export const BUILDING_UPGRADE_REQUIRES: ResearchId = 'nexiumSynthesis';

/** Dauer eines Ausbaus in Ticks (bezahlt beim Start, je Imperium nur ein Ausbau gleichzeitig, Phase 151). */
export const BUILDING_UPGRADE_TICKS = 24;

/**
 * Nexium je vorhandener Einrichtung für den Ausbau auf Stufe 2 bzw. 3 (Index = Stufe). Dieselbe Summe bis zur Stufe des
 * Typs kostet jede später neu gebaute Einrichtung zusätzlich. Verdichtung: ein frei werdender Quadrant bringt als Raumhafen
 * 200 Cr ≈ 2 Nexium je Tick; Stufe 2 spart ⅓ der Einrichtungen, Amortisation ≈ 150 Ticks.
 */
const DENSIFY_NEXIUM = [0, 0, 100, 200] as const;
export const BUILDING_UPGRADE_NEXIUM: Readonly<Record<UpgradableBuildingId, readonly number[]>> = {
  scoutStation: DENSIFY_NEXIUM,
  intelligenceCenter: DENSIFY_NEXIUM,
  constructionHall: DENSIFY_NEXIUM,
  naniteFactory: DENSIFY_NEXIUM,
  dock: [0, 0, 30, 60],
};

/** Verdichtung: so viele Einrichtungen zählt eine Prozent-Einrichtung beim Anteil (Index = Stufe); der Deckel bleibt. */
export const PERCENT_BUILDING_DENSITY = [1, 1, 1.5, 2] as const;

/** Plätze je Dock nach Ausbaustufe (Index = Stufe), vor Dockerweiterung, Rasse und Trägerdocks. */
export const DOCK_CAPACITY_BY_LEVEL = [DOCK_SHIP_CAPACITY, DOCK_SHIP_CAPACITY, 24, 28] as const;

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
