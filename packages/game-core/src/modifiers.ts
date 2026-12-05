/**
 * Reine Berechnungsfunktionen für Produktion, Kosten, Kapazität und Boni.
 * Keine Zustandsänderungen – alle Werte werden aus einem Empire abgeleitet.
 */
import {
  ANNEX_BASE_COST,
  ANNEX_COST_PER_QUADRANT,
  BASE_SHIP_CAPACITY_PER_QUADRANT,
  BUILDINGS,
  BUILDINGS_PER_QUADRANT,
  CONSTRUCTION_HALL_DISCOUNT_MAX,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  DOCK_SHIP_CAPACITY,
  MIN_SHIP_BUILD_TICKS,
  MINE_TITANIUM_PER_TICK,
  RACES,
  RESEARCH,
  RESEARCH_BASE_COST,
  RESEARCH_COST_GROWTH_PER_LEVEL,
  RESEARCH_IDS,
  ROUNDING_EPSILON,
  SCOUT_STATION_BONUS_MAX,
  SCOUT_STATION_BONUS_PER_PERCENT,
  SHIP_TYPE_IDS,
  SHIPS,
  SPACEPORT_CREDITS_PER_TICK,
} from './constants';
import type { BuildingId, Empire, Resources, ShipTypeId } from './types';

/** Rundet auf, toleriert aber Gleitkomma-Fehler knapp über einer Ganzzahl. */
function ceilSafe(value: number): number {
  return Math.ceil(value - ROUNDING_EPSILON);
}

/** Rundet ab, toleriert aber Gleitkomma-Fehler knapp unter einer Ganzzahl. */
function floorSafe(value: number): number {
  return Math.floor(value + ROUNDING_EPSILON);
}

/** Anteil eines Gebäudetyps an allen Quadranten in Prozent (0–100). */
export function getBuildingPercent(empire: Empire, building: BuildingId): number {
  if (empire.quadrants <= 0) return 0;
  return (empire.buildings[building] / empire.quadrants) * 100;
}

// ---------------------------------------------------------------------------
// Produktion
// ---------------------------------------------------------------------------

export function getCreditsPerTick(empire: Empire): number {
  const multiplier =
    1 +
    RACES[empire.race].modifiers.creditsProduction +
    RESEARCH.economicDevelopment.effectPerLevel * empire.research.economicDevelopment;
  return floorSafe(empire.buildings.spaceport * SPACEPORT_CREDITS_PER_TICK * multiplier);
}

export function getTitaniumPerTick(empire: Empire): number {
  const multiplier = 1 + RESEARCH.deepDrilling.effectPerLevel * empire.research.deepDrilling;
  return floorSafe(empire.buildings.titaniumMine * MINE_TITANIUM_PER_TICK * multiplier);
}

// ---------------------------------------------------------------------------
// Gebäude-Boni
// ---------------------------------------------------------------------------

/** Angriffs-/Verteidigungsbonus durch Späher-Stationen (0 … 0,4). Wirkt ab Phase 2 im Kampf. */
export function getScoutStationBonus(empire: Empire): number {
  return Math.min(
    getBuildingPercent(empire, 'scoutStation') * SCOUT_STATION_BONUS_PER_PERCENT,
    SCOUT_STATION_BONUS_MAX,
  );
}

/** Schiffskosten-Rabatt durch Konstruktionshallen (0 … 0,5). */
export function getConstructionHallDiscount(empire: Empire): number {
  return Math.min(
    getBuildingPercent(empire, 'constructionHall') * CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
    CONSTRUCTION_HALL_DISCOUNT_MAX,
  );
}

// ---------------------------------------------------------------------------
// Quadranten
// ---------------------------------------------------------------------------

/** Quadranten, die weder bebaut noch durch einen laufenden Bauauftrag belegt sind. */
export function getFreeQuadrants(empire: Empire): number {
  let used = 0;
  for (const id of Object.keys(empire.buildings) as BuildingId[]) used += empire.buildings[id];
  for (const order of empire.buildQueue) used += order.count;
  return empire.quadrants * BUILDINGS_PER_QUADRANT - used;
}

/** Credits-Kosten, um `count` weitere Quadranten zu annektieren. */
export function getAnnexCost(empire: Empire, count: number): number {
  const q = empire.quadrants;
  // Σ_{i=0}^{count-1} (BASE + PER × (q + i))
  const base = count * ANNEX_BASE_COST + ANNEX_COST_PER_QUADRANT * (count * q + (count * (count - 1)) / 2);
  return ceilSafe(base * (1 + RACES[empire.race].modifiers.annexCost));
}

// ---------------------------------------------------------------------------
// Gebäude
// ---------------------------------------------------------------------------

export function getBuildingCost(building: BuildingId, count: number): Resources {
  const def = BUILDINGS[building];
  return { credits: def.costCredits * count, titanium: def.costTitanium * count };
}

// ---------------------------------------------------------------------------
// Schiffe
// ---------------------------------------------------------------------------

export function getShipCapacity(empire: Empire): number {
  const perQuadrant =
    BASE_SHIP_CAPACITY_PER_QUADRANT +
    RESEARCH.extendedCapacity.effectPerLevel * empire.research.extendedCapacity;
  const raw = perQuadrant * empire.quadrants + empire.buildings.dock * DOCK_SHIP_CAPACITY;
  return floorSafe(raw * (1 + RACES[empire.race].modifiers.shipCapacity));
}

/** Belegte Kapazität: fertige Schiffe + Schiffe in der Bauschleife (Kampf und Spionage). */
export function getUsedCapacity(empire: Empire): number {
  let used = 0;
  for (const id of SHIP_TYPE_IDS) used += empire.ships[id] ?? 0;
  for (const order of empire.shipQueue) used += order.count;
  return used;
}

/** Kosten für `count` Schiffe inkl. Konstruktionshallen- und Rassenrabatt (pro Stück aufgerundet). */
export function getShipCost(empire: Empire, shipType: ShipTypeId, count: number): Resources {
  const def = SHIPS[shipType];
  const raceMods = RACES[empire.race].modifiers;
  const raceMod = def.kind === 'combat' ? raceMods.combatShipCost : raceMods.spyShipCost;
  const multiplier = (1 - getConstructionHallDiscount(empire)) * (1 + raceMod);
  return {
    credits: ceilSafe(def.costCredits * multiplier) * count,
    titanium: ceilSafe(def.costTitanium * multiplier) * count,
  };
}

export function getShipBuildTicks(empire: Empire, shipType: ShipTypeId): number {
  const reduction = RESEARCH.modularShipyards.effectPerLevel * empire.research.modularShipyards;
  return Math.max(MIN_SHIP_BUILD_TICKS, SHIPS[shipType].buildTicks - reduction);
}

// ---------------------------------------------------------------------------
// Forschung
// ---------------------------------------------------------------------------

export function getTotalResearchLevels(empire: Empire): number {
  let total = 0;
  for (const id of RESEARCH_IDS) total += empire.research[id];
  return total;
}

/** Credits-Kosten der nächsten Forschung; steigen mit jeder abgeschlossenen Stufe. */
export function getResearchCost(empire: Empire): number {
  return ceilSafe(
    RESEARCH_BASE_COST * (1 + RESEARCH_COST_GROWTH_PER_LEVEL * getTotalResearchLevels(empire)),
  );
}
