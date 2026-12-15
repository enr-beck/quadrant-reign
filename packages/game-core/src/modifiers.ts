/**
 * Reine Berechnungsfunktionen für Produktion, Kosten, Kapazität und Boni.
 * Keine Zustandsänderungen – alle Werte werden aus einem Empire abgeleitet.
 */
import {
  SPY_TRAVEL_TICKS,
  ANNEX_BASE_COST,
  ANNEX_TICKS,
  ANNEX_COST_PER_QUADRANT,
  BASE_SHIP_CAPACITY_PER_QUADRANT,
  BUILDINGS,
  BUILDINGS_PER_QUADRANT,
  DOCK_SHIP_CAPACITY,
  PIONEER_HALF_EFFECT_QUADRANTS,
  MIN_BUILD_TICKS,
  MIN_SHIP_BUILD_TICKS,
  MINE_TITANIUM_PER_TICK,
  NANITE_FACTORY_PERCENT_PER_TICK,
  NANITE_FACTORY_TICKS_MAX,
  RACES,
  RESOURCE_BUNKER_CREDITS,
  RESOURCE_BUNKER_TITANIUM,
  RESOURCE_BUNKER_NEXIUM,
  REFINERY_CREDITS_PER_TICK,
  REFINERY_NEXIUM_PER_TICK,
  REFINERY_TITANIUM_PER_TICK,
  UNDERGROUND_HANGAR_SHIPS,
  RESEARCH,
  PERCENT_BUILDINGS,
  SHIP_DISMISS_REFUND_SHARE,
  SHIPS,
  SPACEPORT_CREDITS_PER_TICK,
  FLEET_TRAVEL_TICKS,
  MIN_FLEET_TRAVEL_TICKS,
} from './constants';
import { ceilSafe, floorSafe, tidyFraction } from './math';
import { getCapacityUse, getJumpTravelFactor, getShipProduction } from './specialShips';
import type { BuildingId, Empire, Fleet, PercentBuildingId, Resources, ShipCounts, ShipTypeId } from './types';

/** Anteil eines Gebäudetyps an allen Quadranten in Prozent (0–100). */
export function getBuildingPercent(empire: Pick<Empire, 'buildings' | 'quadrants'>, building: BuildingId): number {
  if (empire.quadrants <= 0) return 0;
  return (empire.buildings[building] / empire.quadrants) * 100;
}

// ---------------------------------------------------------------------------
// Produktion
// ---------------------------------------------------------------------------

/** Faktor auf die Credits-Produktion: Rassenbonus + Wirtschaftsentwicklung. */
export function getCreditsMultiplier(empire: Empire): number {
  return (
    1 +
    RACES[empire.race].modifiers.creditsProduction +
    RESEARCH.economicDevelopment.effectPerLevel * empire.research.economicDevelopment
  );
}

/** Faktor auf die Titanium-Produktion: Rassenbonus + Tiefenbohrung. */
export function getTitaniumMultiplier(empire: Empire): number {
  return (
    1 +
    RACES[empire.race].modifiers.titaniumProduction +
    RESEARCH.deepDrilling.effectPerLevel * empire.research.deepDrilling
  );
}

export function getCreditsPerTick(empire: Empire): number {
  return floorSafe(empire.buildings.spaceport * SPACEPORT_CREDITS_PER_TICK * getCreditsMultiplier(empire));
}

export function getTitaniumPerTick(empire: Empire): number {
  return floorSafe(empire.buildings.titaniumMine * MINE_TITANIUM_PER_TICK * getTitaniumMultiplier(empire));
}

/** Faktor auf den Nexium-Ertrag der Raffinerien (Phase 89): Rassenbonus + Nexium-Synthese. */
export function getNexiumMultiplier(empire: Empire): number {
  return (
    1 +
    RACES[empire.race].modifiers.nexiumProduction +
    RESEARCH.nexiumSynthesis.effectPerLevel * empire.research.nexiumSynthesis
  );
}

/** Umwandlung aller Raffinerien in einem Tick: Einsatz an Credits und Titanium und Ertrag an Nexium. */
export interface RefineryRun {
  credits: number;
  titanium: number;
  nexium: number;
  /** Anteil der vollen Umwandlung (0 … 1); unter 1, wenn ein Einsatz fehlte */
  share: number;
}

/** Was die Raffinerien bei voller Auslastung je Tick verbrauchen und erzeugen (ohne Pause und Vorrat). */
export function getRefineryCapacity(empire: Empire): RefineryRun {
  const n = empire.buildings.refinery;
  return {
    credits: n * REFINERY_CREDITS_PER_TICK,
    titanium: n * REFINERY_TITANIUM_PER_TICK,
    nexium: floorSafe(n * REFINERY_NEXIUM_PER_TICK * getNexiumMultiplier(empire)),
    share: n > 0 ? 1 : 0,
  };
}

/**
 * Umwandlung dieses Ticks aus dem Vorrat `available` (Phase 89): voll, wenn beide Einsätze reichen, sonst anteilig nach
 * dem knapperen Einsatz; Einsätze aufgerundet, Ertrag abgerundet. Pausiert oder ohne Raffinerien: nichts.
 */
export function getRefineryRun(empire: Empire, available: Pick<Resources, 'credits' | 'titanium'>): RefineryRun {
  const full = getRefineryCapacity(empire);
  if (empire.refineriesPaused || full.share === 0) return { credits: 0, titanium: 0, nexium: 0, share: 0 };
  const share = Math.max(0, Math.min(1, available.credits / full.credits, available.titanium / full.titanium));
  if (share >= 1) return full;
  return {
    credits: Math.min(available.credits, ceilSafe(full.credits * share)),
    titanium: Math.min(available.titanium, ceilSafe(full.titanium * share)),
    nexium: floorSafe(full.nexium * share),
    share,
  };
}

/**
 * Vorrat nach der Produktion und den Raffinerien des nächsten Ticks (Phase 89): Produktion kommt dazu, die Raffinerien
 * wandeln danach aus dem neuen Vorrat um. Grundlage für advanceTick und für die Anzeige der Änderung je Tick.
 */
export function getResourcesAfterProduction(empire: Empire): { resources: Resources; refined: RefineryRun } {
  // Tiefenbohrschiffe (Phase 92) fördern zusätzlich, ohne Boni
  const drilled = getShipProduction(empire);
  const produced = {
    credits: empire.resources.credits + getCreditsPerTick(empire),
    titanium: empire.resources.titanium + getTitaniumPerTick(empire) + drilled.titanium,
  };
  const refined = getRefineryRun(empire, produced);
  return {
    resources: {
      credits: produced.credits - refined.credits,
      titanium: produced.titanium - refined.titanium,
      nexium: empire.resources.nexium + drilled.nexium + refined.nexium,
    },
    refined,
  };
}

/** Änderung des Vorrats im nächsten Tick durch Produktion und Raffinerien (ohne Bauaufträge, Handel und Kämpfe). */
export function getResourceDeltaPerTick(empire: Empire): Resources {
  const { resources } = getResourcesAfterProduction(empire);
  return {
    credits: resources.credits - empire.resources.credits,
    titanium: resources.titanium - empire.resources.titanium,
    nexium: resources.nexium - empire.resources.nexium,
  };
}

/** Darf diese Einrichtung schon gebaut werden (Forschungsvoraussetzung, Phase 89)? */
export function isBuildingUnlocked(empire: Pick<Empire, 'research'>, building: BuildingId): boolean {
  const required = BUILDINGS[building].requiresResearch;
  return !required || empire.research[required] > 0;
}

/**
 * Titaniumpreis (Credits je Titanium), bei dem ein Raumhafen und eine Mine dieses Imperiums gleich viel
 * einbringen (Rasse und Forschung eingerechnet). Darunter lohnt es sich, Credits zu erzeugen und Titanium
 * zu kaufen; darüber, selbst zu fördern.
 */
export function getTitaniumBreakEvenPrice(empire: Empire): number {
  return (SPACEPORT_CREDITS_PER_TICK * getCreditsMultiplier(empire)) / (MINE_TITANIUM_PER_TICK * getTitaniumMultiplier(empire));
}

// ---------------------------------------------------------------------------
// Gebäude-Boni
// ---------------------------------------------------------------------------

/** Angriffs-/Verteidigungsbonus durch Späher-Stationen (0 … 0,4). Wirkt ab Phase 2 im Kampf. */
/** Ist das eine Einrichtung, deren Wirkung vom Anteil an allen Quadranten abhängt (`PERCENT_BUILDINGS`)? */
export function isPercentBuilding(building: BuildingId): building is PercentBuildingId {
  return Object.prototype.hasOwnProperty.call(PERCENT_BUILDINGS, building);
}

/** Wirkung einer Prozent-Einrichtung: Anteil an allen Quadranten × Faktor, gedeckelt auf das Maximum. */
export function getPercentBuildingEffect(empire: Pick<Empire, 'buildings' | 'quadrants'>, building: PercentBuildingId): number {
  const { perPercent, max } = PERCENT_BUILDINGS[building];
  return Math.min(getBuildingPercent(empire, building) * perPercent, max);
}

export function getScoutStationBonus(empire: Pick<Empire, 'buildings' | 'quadrants'>): number {
  return getPercentBuildingEffect(empire, 'scoutStation');
}

/** Bonus auf Spionageangriff und -abwehr durch Geheimdienstzentralen (0 … 0,4, Phase 63). */
export function getIntelligenceCenterBonus(empire: Pick<Empire, 'buildings' | 'quadrants'>): number {
  return getPercentBuildingEffect(empire, 'intelligenceCenter');
}

/** Schiffskosten-Rabatt durch Konstruktionshallen (0 … 0,5). */
export function getConstructionHallDiscount(empire: Empire): number {
  return getPercentBuildingEffect(empire, 'constructionHall');
}

/** Kostenrabatt auf Einrichtungen durch Nanitenfabriken (0 … 0,2). */
export function getNaniteFactoryDiscount(empire: Empire): number {
  return getPercentBuildingEffect(empire, 'naniteFactory');
}

/** Ticks, um die Nanitenfabriken die Bauzeit von Einrichtungen verkürzen: je volle 5 % einer, höchstens 4. */
export function getNaniteFactoryTicks(empire: Empire): number {
  return Math.min(
    floorSafe(getBuildingPercent(empire, 'naniteFactory') / NANITE_FACTORY_PERCENT_PER_TICK),
    NANITE_FACTORY_TICKS_MAX,
  );
}

/** Vorrat, den Ressourcenbunker vor Sonden und Diebstahl schützen (höchstens der vorhandene Vorrat). */
export function getBunkerProtection(empire: Empire): Resources {
  const bunkers = empire.buildings.resourceBunker;
  return {
    credits: Math.min(empire.resources.credits, bunkers * RESOURCE_BUNKER_CREDITS),
    titanium: Math.min(empire.resources.titanium, bunkers * RESOURCE_BUNKER_TITANIUM),
    nexium: Math.min(empire.resources.nexium, bunkers * RESOURCE_BUNKER_NEXIUM),
  };
}

/** Vorrat außerhalb der Ressourcenbunker – nur dieser ist für Sonden sichtbar und kann gestohlen werden. */
export function getExposedResources(empire: Empire, bunkerBypass = 0): Resources {
  const protectedRes = getBunkerProtection(empire);
  // Schattenkurier (Phase 92): ein Teil des Bunkers zählt beim Diebstahl nicht
  const kept = 1 - bunkerBypass;
  return {
    credits: Math.max(0, empire.resources.credits - floorSafe(protectedRes.credits * kept)),
    titanium: Math.max(0, empire.resources.titanium - floorSafe(protectedRes.titanium * kept)),
    nexium: Math.max(0, empire.resources.nexium - floorSafe(protectedRes.nexium * kept)),
  };
}

/** Kampfschiffe, die Untergrundhangars bei der Verteidigung vor der Zerstörung bewahren können. */
export function getHangarShelter(empire: Pick<Empire, 'buildings'>): number {
  return empire.buildings.undergroundHangar * UNDERGROUND_HANGAR_SHIPS;
}

/**
 * Anzahl einer Prozent-Einrichtung, ab der ihr Bonus beim aktuellen Quadrantenstand voll ist (jede weitere
 * bringt nichts). `null` für Einrichtungen, deren Wirkung je Stück zählt (Raumhafen, Mine, Dock, Bunker, Hangar).
 */
export function getBuildingEffectCap(empire: Empire, building: BuildingId): number | null {
  if (!isPercentBuilding(building)) return null;
  const { perPercent, max } = PERCENT_BUILDINGS[building];
  return ceilSafe((max / perPercent / 100) * empire.quadrants);
}

/**
 * Wirkungsgrenze einer Prozent-Einrichtung für die Anzeige: ab welchem Anteil (0 … 1) die volle Wirkung erreicht ist,
 * wie viele Gebäude das bei der aktuellen Quadrantenzahl sind und wie viele davon noch fehlen (0 = erreicht).
 * Wächst mit jedem neuen Quadranten mit; null bei Einrichtungen ohne Prozentwirkung.
 */
export function getBuildingEffectCapInfo(empire: Empire, building: BuildingId): { share: number; buildings: number; missing: number } | null {
  const cap = getBuildingEffectCap(empire, building);
  if (cap === null || !isPercentBuilding(building)) return null;
  const { perPercent, max } = PERCENT_BUILDINGS[building];
  return { share: max / perPercent / 100, buildings: cap, missing: Math.max(0, cap - empire.buildings[building]) };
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

/** Einrichtungen einer Art, die gerade gebaut werden (laufende Aufträge, ohne Warteschlange; 0.97.1). */
export function getBuildingsInProgress(empire: Pick<Empire, 'buildQueue'>, building: BuildingId): number {
  let count = 0;
  for (const order of empire.buildQueue) if (order.building === building) count += order.count;
  return count;
}

/** Credits-Kosten, um `count` weitere Quadranten zu annektieren (laufende Käufe zählen schon mit). */
export function getAnnexCost(empire: Empire, count: number): number {
  const q = empire.quadrants + getPendingQuadrants(empire);
  // Σ_{i=0}^{count-1} (BASE + PER × (q + i))
  const base = count * ANNEX_BASE_COST + ANNEX_COST_PER_QUADRANT * (count * q + (count * (count - 1)) / 2);
  const research = 1 - RESEARCH.colonialAdministration.effectPerLevel * empire.research.colonialAdministration;
  return ceilSafe(base * (1 + RACES[empire.race].modifiers.annexCost) * research);
}

/** Quadranten, die Pioniere je Tick erschließen (Phase 53, Bruchteile möglich). */
export function getPioneerQuadrantsPerTick(empire: Pick<Empire, 'quadrants' | 'research'>): number {
  const level = empire.research.pioneerProgram;
  if (level <= 0) return 0;
  return tidyFraction((level * RESEARCH.pioneerProgram.effectPerLevel) / (1 + empire.quadrants / PIONEER_HALF_EFFECT_QUADRANTS));
}

/** Ticks bis zum nächsten Pionier-Quadranten bei der aktuellen Rate (null ohne Pionierprogramm). */
export function getTicksToNextPioneerQuadrant(empire: Pick<Empire, 'quadrants' | 'research' | 'pioneerProgress'>): number | null {
  const rate = getPioneerQuadrantsPerTick(empire);
  return rate > 0 ? Math.max(1, ceilSafe((1 - empire.pioneerProgress) / rate)) : null;
}

/** Flugzeit einer Angriffsflotte je Richtung; Rasse und Hyperraumantrieb verkürzen sie. */
export function getFleetTravelTicks(empire: Pick<Empire, 'race' | 'research'>, ships: ShipCounts = {}): number {
  const reduction = RESEARCH.hyperdrive.effectPerLevel * empire.research.hyperdrive;
  const base = Math.max(MIN_FLEET_TRAVEL_TICKS, FLEET_TRAVEL_TICKS + RACES[empire.race].modifiers.travelTicks - reduction);
  // Sprungkorvetten (Phase 92) verkürzen die Flugzeit der Flotte, in der sie fliegen
  const factor = getJumpTravelFactor(ships);
  return factor < 1 ? Math.max(MIN_FLEET_TRAVEL_TICKS, ceilSafe(base * factor)) : base;
}

/**
 * Rückflugdauer einer zurückgerufenen Flotte (Phase 119): so lange wie der bisherige Hinflug, mindestens MIN_FLEET_TRAVEL_TICKS.
 * Ältere Flotten ohne gespeicherte Flugdauer rechnen sie mit dem heutigen Stand nach.
 */
export function getRecallTicks(empire: Empire, fleet: Fleet): number {
  const outbound = fleet.travelTicks ?? (fleet.mission ? SPY_TRAVEL_TICKS : getFleetTravelTicks(empire, fleet.ships));
  return Math.max(MIN_FLEET_TRAVEL_TICKS, outbound - fleet.ticksLeft);
}

/** Bauzeit einer Einrichtung für das Imperium (Rassenbonus und Nanitenfabriken). */
export function getBuildingTicks(empire: Empire, building: BuildingId): number {
  return Math.max(
    MIN_BUILD_TICKS,
    BUILDINGS[building].buildTicks + RACES[empire.race].modifiers.buildingTicks - getNaniteFactoryTicks(empire),
  );
}

/**
 * Dauer eines Quadrantenkaufs für das Imperium: Rassenbonus wie bei Einrichtungen, Siedlungslogistik (Phase 54)
 * verkürzt das je Stufe um einen festen Wert in Ticks, höchstens bis MIN_BUILD_TICKS.
 */
export function getAnnexTicks(empire: Pick<Empire, 'race' | 'research'>): number {
  const base = ANNEX_TICKS + RACES[empire.race].modifiers.buildingTicks;
  const reduction = RESEARCH.settlementLogistics.effectPerLevel * empire.research.settlementLogistics;
  return Math.max(MIN_BUILD_TICKS, base - reduction);
}

// ---------------------------------------------------------------------------
// Gebäude
// ---------------------------------------------------------------------------

/** Kosten von `count` Einrichtungen: Stückpreis mit Rassen- und Nanitenrabatt (aufgerundet) × Anzahl. */
export function getBuildingCost(empire: Empire, building: BuildingId, count: number): Resources {
  const def = BUILDINGS[building];
  const factor = (1 + RACES[empire.race].modifiers.buildingCost) * (1 - getNaniteFactoryDiscount(empire));
  return { credits: ceilSafe(def.costCredits * factor) * count, titanium: ceilSafe(def.costTitanium * factor) * count, nexium: 0 };
}

// ---------------------------------------------------------------------------
// Schiffe
// ---------------------------------------------------------------------------

/** Schiffskapazität je Dock: Grundwert + Dockerweiterung (vor dem Rassenbonus). */
export function getDockShipCapacity(empire: Pick<Empire, 'research'>): number {
  return DOCK_SHIP_CAPACITY + RESEARCH.dockExtension.effectPerLevel * empire.research.dockExtension;
}

/** Bonus der Orbitalen Trägerdocks auf die gesamte Schiffskapazität als Anteil (Phase 58). */
export function getCarrierDocksBonus(empire: Pick<Empire, 'research'>): number {
  return tidyFraction(RESEARCH.carrierDocks.effectPerLevel * empire.research.carrierDocks);
}

/** Schiffskapazität: (Quadranten × Plätze je Quadrant + Docks × Plätze je Dock) × (1 + Rasse) × (1 + Trägerdocks). */
export function getShipCapacity(empire: Pick<Empire, 'race' | 'quadrants' | 'research' | 'buildings'>): number {
  const perQuadrant =
    BASE_SHIP_CAPACITY_PER_QUADRANT +
    RESEARCH.extendedCapacity.effectPerLevel * empire.research.extendedCapacity;
  const raw = perQuadrant * empire.quadrants + empire.buildings.dock * getDockShipCapacity(empire);
  return floorSafe(raw * (1 + RACES[empire.race].modifiers.shipCapacity) * (1 + getCarrierDocksBonus(empire)));
}

/** Belegte Kapazität: Heimatschiffe + Bauschleife + Schiffe in Flotten (Kampf und Spionage). */
export function getUsedCapacity(empire: Empire): number {
  // Spezialschiffe belegen mehr als einen Platz (Phase 92)
  let used = getCapacityUse(empire.ships);
  for (const order of empire.shipQueue) used += order.count * SHIPS[order.shipType].capacity;
  for (const fleet of empire.fleets) used += getCapacityUse(fleet.ships);
  return used;
}

/** Überzählige Schiffe über der Kapazität (0, solange die Flotte hineinpasst; Phase 77). */
export function getShipExcess(empire: Empire): number {
  return Math.max(0, getUsedCapacity(empire) - getShipCapacity(empire));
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
    nexium: ceilSafe(def.costNexium * multiplier) * count,
  };
}

/**
 * Erstattung beim Entlassen von count Schiffen (Phase 73): SHIP_DISMISS_REFUND_SHARE des Grundpreises mit Rassenauf-
 * bzw. -abschlag, ohne Hallenrabatt, abgerundet.
 */
export function getShipDismissRefund(empire: Empire, shipType: ShipTypeId, count: number): Resources {
  const def = SHIPS[shipType];
  const raceMods = RACES[empire.race].modifiers;
  const factor = SHIP_DISMISS_REFUND_SHARE * (1 + (def.kind === 'combat' ? raceMods.combatShipCost : raceMods.spyShipCost));
  return {
    credits: floorSafe(def.costCredits * factor * count),
    titanium: floorSafe(def.costTitanium * factor * count),
    nexium: floorSafe(def.costNexium * factor * count),
  };
}

export function getShipBuildTicks(empire: Empire, shipType: ShipTypeId): number {
  const reduction = RESEARCH.modularShipyards.effectPerLevel * empire.research.modularShipyards;
  return Math.max(MIN_SHIP_BUILD_TICKS, SHIPS[shipType].buildTicks + RACES[empire.race].modifiers.shipTicks - reduction);
}

// ---------------------------------------------------------------------------
// Forschung
