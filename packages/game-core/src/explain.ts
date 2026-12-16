/**
 * Erklärte Werte (Phase 57): Woraus sich die effektiven Werte eines Schiffs und die Dauern eines Imperiums
 * zusammensetzen. Nur Ableitungen aus den Regelfunktionen – der Client zeigt sie an, rechnet aber nichts selbst.
 */
import { ANNEX_BASE_COST, ANNEX_COST_PER_QUADRANT, ANNEX_TICKS, CONQUEST_MAX_SHARE_OF_OWN, MIN_BUILD_TICKS, RESEARCH_COST_GROWTH_PER_LEVEL, RESEARCH_NEXIUM_FROM_LEVEL, RESEARCH_NEXIUM_PER_LEVEL, RESEARCH_NEXIUM_TIER, RESEARCH_MASTER_DURATION_TICKS, RESEARCH_MASTER_NEXIUM_BASE, RESEARCH_MASTER_NEXIUM_GROWTH, MIN_EMPIRE_QUADRANTS, MINE_TITANIUM_PER_TICK, MIN_SHIP_BUILD_TICKS, SIEGE_LOSS_FACTOR, RACES, REFINERY_NEXIUM_PER_TICK, RESEARCH, RESEARCH_TIERS, SHIP_TYPE_IDS, SHIPS, SPACEPORT_CREDITS_PER_TICK, SPY_TRAVEL_TICKS } from './constants';
import { getAttackBonusParts, getConquestCount, getConquestRate, getDefenseBonusParts, type PowerBonusParts } from './combat';
import { getSpyAttackBonusParts, getSpyDefenseBonusParts } from './espionage';
import {
  getAnnexCost,
  getAnnexTicks,
  getBuildingTicks,
  getConstructionHallDiscount,
  getCreditsPerTick,
  getFleetTravelTicks,
  getPendingQuadrants,
  getResourceDeltaPerTick,
  getResourcesAfterProduction,
  getTitaniumPerTick,
  getShipBuildTicks,
  getShipCost,
} from './modifiers';
import { floorSafe } from './math';
import { getSizeProtectionFactor } from './protection';
import { getMasterLevel, getResearchCost, getResearchDuration, getResearchEffect, getResearchNexiumCost, isMasterStep } from './research';
import { getShipProduction } from './specialShips';
import type { Empire, ResearchId, ResearchTier, Resources, ShipTypeId, SiegeStatus } from './types';

/** Ein Kampf- oder Spionagewert je Schiff: Grundwert, Boni als Anteile (multiplikativ) und Ergebnis. */
export interface StatBreakdown {
  base: number;
  research: number;
  /** Späher-Stationen (Angriff und Verteidigung im Kampf) bzw. Geheimdienstzentralen (Spionage, Phase 63) */
  buildings: number;
  /** Grundwert × (1 + Forschung) × (1 + Gebäude); Rassenstärke steckt seit Phase 75 im Grundwert */
  value: number;
}

/** Kosten je Schiff: Grundkosten, Rassenmodifikator, Rabatt der Konstruktionshallen und Ergebnis (aufgerundet). */
export interface CostBreakdown {
  base: Resources;
  race: number;
  /** Rabatt als positiver Anteil (0,1 = −10 %) */
  buildings: number;
  value: Resources;
}

/** Eine Dauer in Ticks: Grundwert, Änderungen in Ticks (negativ = schneller), Untergrenze und Ergebnis. */
export interface TicksBreakdown {
  base: number;
  race: number;
  research: number;
  min: number;
  value: number;
}

export interface ShipStatsBreakdown {
  attack: StatBreakdown;
  defense: StatBreakdown;
  spyAttack: StatBreakdown;
  spyDefense: StatBreakdown;
  cost: CostBreakdown;
  buildTicks: TicksBreakdown;
}

const stat = (base: number, parts: { research: number; scouts?: number; building?: number }): StatBreakdown => {
  const buildings = parts.scouts ?? parts.building ?? 0;
  return {
    base,
    research: parts.research,
    buildings,
    value: base * (1 + parts.research) * (1 + buildings),
  };
};

/** Effektive Werte eines Schiffstyps für dieses Imperium, aufgeschlüsselt nach Herkunft. */
export function getShipStatsBreakdown(empire: Empire, shipType: ShipTypeId): ShipStatsBreakdown {
  const def = SHIPS[shipType];
  const raceMods = RACES[empire.race].modifiers;
  const attackParts: PowerBonusParts = getAttackBonusParts(empire);
  const defenseParts: PowerBonusParts = getDefenseBonusParts(empire);
  return {
    attack: stat(def.attack, attackParts),
    defense: stat(def.defense, defenseParts),
    spyAttack: stat(def.spyAttack, getSpyAttackBonusParts(empire)),
    spyDefense: stat(def.spyDefense, getSpyDefenseBonusParts(empire)),
    cost: {
      base: { credits: def.costCredits, titanium: def.costTitanium, nexium: def.costNexium },
      race: def.kind === 'combat' ? raceMods.combatShipCost : raceMods.spyShipCost,
      buildings: getConstructionHallDiscount(empire),
      value: getShipCost(empire, shipType, 1),
    },
    buildTicks: {
      base: def.buildTicks,
      race: raceMods.shipTicks,
      research: -RESEARCH.modularShipyards.effectPerLevel * empire.research.modularShipyards,
      min: MIN_SHIP_BUILD_TICKS,
      value: getShipBuildTicks(empire, shipType),
    },
  };
}

/** Eine Forschung je Ebene als Stellvertreter für die Dauer (alle Forschungen einer Ebene dauern gleich lang). */
function researchOfTier(tier: ResearchTier): ResearchId {
  const id = (Object.keys(RESEARCH) as ResearchId[]).find((r) => RESEARCH[r].tier === tier);
  if (!id) throw new Error(`researchOfTier: keine Forschung in Ebene ${tier}`);
  return id;
}

/** Aktuelle Dauern des Imperiums in Ticks (Rasse, Forschung und Gebäude eingerechnet). */
export interface DurationOverview {
  building: number;
  annex: number;
  /** kürzeste und längste Bauzeit der eigenen Schiffe */
  shipsMin: number;
  shipsMax: number;
  research: Record<ResearchTier, number>;
  /** Flugzeit einer Angriffsflotte je Richtung */
  fleetTravel: number;
  /** Flugzeit der Spione je Richtung */
  spyTravel: number;
}

export function getDurationOverview(empire: Empire): DurationOverview {
  const shipTicks = SHIP_TYPE_IDS
    .filter((id) => SHIPS[id].race === empire.race)
    .map((id) => getShipBuildTicks(empire, id));
  const tiers = Object.keys(RESEARCH_TIERS).map(Number) as ResearchTier[];
  return {
    // Alle Einrichtungen haben seit Phase 31 dieselbe Grundbauzeit
    building: getBuildingTicks(empire, 'spaceport'),
    annex: getAnnexTicks(empire),
    shipsMin: Math.min(...shipTicks),
    shipsMax: Math.max(...shipTicks),
    research: Object.fromEntries(tiers.map((tier) => [tier, getResearchDuration(empire, researchOfTier(tier))])) as Record<ResearchTier, number>,
    fleetTravel: getFleetTravelTicks(empire),
    spyTravel: SPY_TRAVEL_TICKS,
  };
}

/** Produktion einer Ressource je Tick, aufgeschlüsselt für die Statusleiste (0.90.0). */
export interface ProductionBreakdown {
  /** Erzeugende Einrichtung: Weltraumhafen, Titanium-Mine bzw. Raffinerie (Nexium) */
  building: 'spaceport' | 'titaniumMine' | 'refinery';
  count: number;
  perBuilding: number;
  /** Anzahl × Ertrag je Einrichtung, vor den Boni */
  base: number;
  /** Rassenbonus als Anteil (0,1 = +10 %; negativ = Nachteil) */
  race: number;
  /** Forschung, die den Ertrag steigert, mit Stufe und Anteil */
  research: { id: ResearchId; level: number; bonus: number };
  /** Ertrag der Einrichtungen mit Boni (abgerundet; Nexium: tatsächliche Umwandlung, auch anteilig oder pausiert) */
  produced: number;
  /** Förderung durch Schiffe (Tiefenbohrschiffe), ohne Boni */
  ships: number;
  /** Verbrauch der Raffinerien (negativ, nur Credits und Titanium) */
  refinery: number;
  /** Änderung des Vorrats im nächsten Tick, wie in der Statusleiste */
  total: number;
}

/**
 * Woraus sich die Änderung von Credits, Titanium und Nexium im nächsten Tick zusammensetzt: Einrichtungen mit Rassen- und
 * Forschungsbonus, Förderschiffe und die Raffinerien. `total` entspricht `getResourceDeltaPerTick`.
 */
export function getProductionBreakdown(empire: Empire): Record<keyof Resources, ProductionBreakdown> {
  const { refined } = getResourcesAfterProduction(empire);
  const delta = getResourceDeltaPerTick(empire);
  const drilled = getShipProduction(empire);
  const race = RACES[empire.race].modifiers;
  const research = (id: ResearchId) => ({ id, level: empire.research[id], bonus: RESEARCH[id].effectPerLevel * empire.research[id] });
  return {
    credits: {
      building: 'spaceport',
      count: empire.buildings.spaceport,
      perBuilding: SPACEPORT_CREDITS_PER_TICK,
      base: empire.buildings.spaceport * SPACEPORT_CREDITS_PER_TICK,
      race: race.creditsProduction,
      research: research('economicDevelopment'),
      produced: getCreditsPerTick(empire),
      ships: 0,
      refinery: 0 - refined.credits,
      total: delta.credits,
    },
    titanium: {
      building: 'titaniumMine',
      count: empire.buildings.titaniumMine,
      perBuilding: MINE_TITANIUM_PER_TICK,
      base: empire.buildings.titaniumMine * MINE_TITANIUM_PER_TICK,
      race: race.titaniumProduction,
      research: research('deepDrilling'),
      produced: getTitaniumPerTick(empire),
      ships: drilled.titanium,
      refinery: 0 - refined.titanium,
      total: delta.titanium,
    },
    nexium: {
      building: 'refinery',
      count: empire.buildings.refinery,
      perBuilding: REFINERY_NEXIUM_PER_TICK,
      base: empire.buildings.refinery * REFINERY_NEXIUM_PER_TICK,
      race: race.nexiumProduction,
      research: research('nexiumSynthesis'),
      produced: refined.nexium,
      ships: drilled.nexium,
      refinery: 0,
      total: delta.nexium,
    },
  };
}

/** Vorschau der Eroberung bei einem Sieg (0.90.0): alle Faktoren aus öffentlichen Daten, wie `getConquestCount` im Kampf. */
export interface ConquestPreview {
  defenderQuadrants: number;
  /** Grundanteil inkl. Invasionsdoktrin */
  rate: number;
  /** Rassenbonus auf eroberte Quadranten (Anteil) */
  race: number;
  siege: SiegeStatus;
  siegeFactor: number;
  /** Größenschutz (1, wenn der Angreifer nicht größer ist) */
  sizeFactor: number;
  /** Faktor auf die Schiffsverluste des Verteidigers (Angriffs-Status × Größenschutz) */
  defenderLossFactor: number;
  /** Höchstens so viele Quadranten (Anteil an den eigenen) */
  cap: number;
  /** So viele kann das Ziel abgeben, ohne unter die Mindestgröße zu fallen */
  available: number;
  /** Eroberte Quadranten bei einem Sieg */
  count: number;
  /** Was die Zahl begrenzt hat, sonst null */
  limitedBy: 'cap' | 'minimum' | null;
}

export function getConquestPreview(
  attacker: Pick<Empire, 'race' | 'quadrants' | 'research'>,
  defender: { quadrants: number; siege: SiegeStatus },
): ConquestPreview {
  const siegeFactor = SIEGE_LOSS_FACTOR[defender.siege];
  const sizeFactor = getSizeProtectionFactor(attacker.quadrants, defender.quadrants);
  const factor = siegeFactor * sizeFactor;
  const count = getConquestCount(attacker, defender, factor);
  const cap = floorSafe(attacker.quadrants * CONQUEST_MAX_SHARE_OF_OWN);
  const available = Math.max(0, defender.quadrants - MIN_EMPIRE_QUADRANTS);
  const uncapped = Math.max(1, floorSafe(defender.quadrants * getConquestRate(attacker) * (1 + RACES[attacker.race].modifiers.conqueredQuadrants) * factor));
  return {
    defenderQuadrants: defender.quadrants,
    rate: getConquestRate(attacker),
    race: RACES[attacker.race].modifiers.conqueredQuadrants,
    siege: defender.siege,
    siegeFactor,
    sizeFactor,
    defenderLossFactor: factor,
    cap,
    available,
    count,
    limitedBy: count >= uncapped ? null : count === available ? 'minimum' : 'cap',
  };
}

/** Preis und Dauer einer Annexion (0.90.0): woraus sich der Preis des nächsten Quadranten zusammensetzt. */
export interface AnnexBreakdown {
  /** Quadranten inklusive laufender Käufe; der nächste Quadrant baut darauf auf */
  quadrants: number;
  baseCost: number;
  perQuadrant: number;
  /** Grundpreis + je Quadrant × Quadranten, vor den Rabatten */
  base: number;
  /** Rassenmodifikator als Anteil (negativ = Rabatt) */
  race: number;
  /** Kolonialverwaltung: Stufe und Rabatt als positiver Anteil */
  research: { level: number; discount: number };
  /** Preis des nächsten Quadranten (wie getAnnexCost für einen) */
  next: number;
  /** Anzahl und Preis der gewählten Menge (wie getAnnexCost) */
  count: number;
  total: number;
  /** Dauer: Grundwert, Rasse und Siedlungslogistik in Ticks, Untergrenze */
  ticks: TicksBreakdown;
}

export function getAnnexBreakdown(empire: Empire, count: number): AnnexBreakdown {
  const quadrants = empire.quadrants + getPendingQuadrants(empire);
  return {
    quadrants,
    baseCost: ANNEX_BASE_COST,
    perQuadrant: ANNEX_COST_PER_QUADRANT,
    base: ANNEX_BASE_COST + ANNEX_COST_PER_QUADRANT * quadrants,
    race: RACES[empire.race].modifiers.annexCost,
    research: {
      level: empire.research.colonialAdministration,
      discount: getResearchEffect(empire, 'colonialAdministration'),
    },
    next: getAnnexCost(empire, 1),
    count,
    total: getAnnexCost(empire, count),
    ticks: {
      base: ANNEX_TICKS,
      race: RACES[empire.race].modifiers.buildingTicks,
      research: -RESEARCH.settlementLogistics.effectPerLevel * empire.research.settlementLogistics,
      min: MIN_BUILD_TICKS,
      value: getAnnexTicks(empire),
    },
  };
}

/** Kosten und Dauer der nächsten Stufe einer Forschung (0.90.0). */
export interface ResearchCostBreakdown {
  tier: ResearchTier;
  /** Grundkosten der Ebene in Credits */
  tierCost: number;
  /** erreichte Stufe; die nächste Stufe ist level + 1 */
  level: number;
  /** Verteuerung als Anteil der Grundkosten (Stufe × Verteuerung je Stufe) */
  growth: number;
  growthPerLevel: number;
  /** Rassenmodifikator der Forschungskosten (negativ = Rabatt) */
  race: number;
  credits: number;
  /** Nexium (nur Ebene RESEARCH_NEXIUM_TIER, sonst null): ab welcher Stufe, je Stufe, Kosten der nächsten Stufe */
  nexium: { fromLevel: number; perLevel: number; value: number } | null;
  /** Meisterstufe (Phase 145, sonst null): Nummer der nächsten Meisterstufe, Grundkosten und Faktor je Stufe */
  master: { level: number; base: number; growth: number } | null;
  duration: { base: number; race: number; value: number };
}

export function getResearchCostBreakdown(empire: Empire, id: ResearchId): ResearchCostBreakdown {
  const def = RESEARCH[id];
  const level = empire.research[id];
  const mods = RACES[empire.race].modifiers;
  return {
    tier: def.tier,
    tierCost: RESEARCH_TIERS[def.tier].baseCost,
    level,
    growth: RESEARCH_COST_GROWTH_PER_LEVEL * level,
    growthPerLevel: RESEARCH_COST_GROWTH_PER_LEVEL,
    race: mods.researchCost,
    credits: getResearchCost(empire, id),
    nexium:
      def.tier === RESEARCH_NEXIUM_TIER
        ? { fromLevel: RESEARCH_NEXIUM_FROM_LEVEL, perLevel: RESEARCH_NEXIUM_PER_LEVEL, value: getResearchNexiumCost(empire, id) }
        : null,
    master: isMasterStep(empire, id)
      ? { level: getMasterLevel(empire, id) + 1, base: RESEARCH_MASTER_NEXIUM_BASE, growth: RESEARCH_MASTER_NEXIUM_GROWTH }
      : null,
    duration: { base: isMasterStep(empire, id) ? RESEARCH_MASTER_DURATION_TICKS : RESEARCH_TIERS[def.tier].durationTicks, race: mods.researchDuration, value: getResearchDuration(empire, id) },
  };
}
