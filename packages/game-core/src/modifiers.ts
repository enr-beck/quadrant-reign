/**
 * Reine Berechnungsfunktionen für Produktion, Kosten, Kapazität und Boni.
 * Keine Zustandsänderungen – alle Werte werden aus einem Empire abgeleitet.
 */
import {
  ANNEX_BASE_COST,
  ANNEX_TICKS,
  ANNEX_COST_PER_QUADRANT,
  BASE_SHIP_CAPACITY_PER_QUADRANT,
  BUILDINGS,
  BUILDINGS_PER_QUADRANT,
  CONSTRUCTION_HALL_DISCOUNT_MAX,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  DOCK_SHIP_CAPACITY,
  MIN_BUILD_TICKS,
  MIN_SHIP_BUILD_TICKS,
  MINE_TITANIUM_PER_TICK,
  RACES,
  RESEARCH,
  SCOUT_STATION_BONUS_MAX,
  SCOUT_STATION_BONUS_PER_PERCENT,
  SHIP_TYPE_IDS,
  SHIPS,
  SPACEPORT_CREDITS_PER_TICK,
  FLEET_TRAVEL_TICKS,
  MIN_FLEET_TRAVEL_TICKS,
} from './constants';
import { ceilSafe, floorSafe } from './math';
import type { BuildingId, Empire, Resources, ShipCounts, ShipTypeId } from './types';

/** Gesamtzahl der Schiffe in einer Schiffsliste. */
export function countShips(ships: ShipCounts): number {
  let total = 0;
  for (const id of SHIP_TYPE_IDS) total += ships[id] ?? 0;
  return total;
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
  const multiplier =
    1 +
    RACES[empire.race].modifiers.titaniumProduction +
    RESEARCH.deepDrilling.effectPerLevel * empire.research.deepDrilling;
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

/**
 * Anzahl einer Prozent-Einrichtung, ab der ihr Bonus beim aktuellen Quadrantenstand voll ist (jede weitere
 * bringt nichts). `null` für Einrichtungen, deren Wirkung je Stück zählt (Raumhafen, Mine, Dock).
 */
export function getBuildingEffectCap(empire: Empire, building: BuildingId): number | null {
  const maxPercent =
    building === 'scoutStation'
      ? SCOUT_STATION_BONUS_MAX / SCOUT_STATION_BONUS_PER_PERCENT
      : building === 'constructionHall'
        ? CONSTRUCTION_HALL_DISCOUNT_MAX / CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT
        : null;
  return maxPercent === null ? null : ceilSafe((maxPercent / 100) * empire.quadrants);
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

/** Quadranten aus laufenden Käufen, die noch nicht angekommen sind. */
export function getPendingQuadrants(empire: Empire): number {
  let pending = 0;
  for (const order of empire.annexQueue) pending += order.count;
  return pending;
}

/** Credits-Kosten, um `count` weitere Quadranten zu annektieren (laufende Käufe zählen schon mit). */
export function getAnnexCost(empire: Empire, count: number): number {
  const q = empire.quadrants + getPendingQuadrants(empire);
  // Σ_{i=0}^{count-1} (BASE + PER × (q + i))
  const base = count * ANNEX_BASE_COST + ANNEX_COST_PER_QUADRANT * (count * q + (count * (count - 1)) / 2);
  const research = 1 - RESEARCH.colonialAdministration.effectPerLevel * empire.research.colonialAdministration;
  return ceilSafe(base * (1 + RACES[empire.race].modifiers.annexCost) * research);
}

/** Flugzeit einer Angriffsflotte je Richtung; Rasse und Hyperraumantrieb verkürzen sie. */
export function getFleetTravelTicks(empire: Empire): number {
  const reduction = RESEARCH.hyperdrive.effectPerLevel * empire.research.hyperdrive;
  return Math.max(MIN_FLEET_TRAVEL_TICKS, FLEET_TRAVEL_TICKS + RACES[empire.race].modifiers.travelTicks - reduction);
}

/** Bauzeit einer Einrichtung für das Imperium (Rassenbonus). */
export function getBuildingTicks(empire: Empire, building: BuildingId): number {
  return Math.max(MIN_BUILD_TICKS, BUILDINGS[building].buildTicks + RACES[empire.race].modifiers.buildingTicks);
}

/** Dauer eines Quadrantenkaufs für das Imperium (Rassenbonus wie bei Einrichtungen). */
export function getAnnexTicks(empire: Empire): number {
  return Math.max(MIN_BUILD_TICKS, ANNEX_TICKS + RACES[empire.race].modifiers.buildingTicks);
}

// ---------------------------------------------------------------------------
// Gebäude
// ---------------------------------------------------------------------------

/** Kosten von `count` Einrichtungen: Stückpreis mit Rassenmodifikator (aufgerundet) × Anzahl. */
export function getBuildingCost(empire: Empire, building: BuildingId, count: number): Resources {
  const def = BUILDINGS[building];
  const factor = 1 + RACES[empire.race].modifiers.buildingCost;
  return { credits: ceilSafe(def.costCredits * factor) * count, titanium: ceilSafe(def.costTitanium * factor) * count };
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

/** Belegte Kapazität: Heimatschiffe + Bauschleife + Schiffe in Flotten (Kampf und Spionage). */
export function getUsedCapacity(empire: Empire): number {
  let used = countShips(empire.ships);
  for (const order of empire.shipQueue) used += order.count;
  for (const fleet of empire.fleets) used += countShips(fleet.ships);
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
  return Math.max(MIN_SHIP_BUILD_TICKS, SHIPS[shipType].buildTicks + RACES[empire.race].modifiers.shipTicks - reduction);
}

// ---------------------------------------------------------------------------
// Forschung
