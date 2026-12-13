/**
 * Erklärte Werte (Phase 57): Woraus sich die effektiven Werte eines Schiffs und die Dauern eines Imperiums
 * zusammensetzen. Nur Ableitungen aus den Regelfunktionen – der Client zeigt sie an, rechnet aber nichts selbst.
 */
import { MINE_TITANIUM_PER_TICK, MIN_SHIP_BUILD_TICKS, RACES, REFINERY_NEXIUM_PER_TICK, RESEARCH, RESEARCH_TIERS, SHIP_TYPE_IDS, SHIPS, SPACEPORT_CREDITS_PER_TICK, SPY_TRAVEL_TICKS } from './constants';
import { getAttackBonusParts, getDefenseBonusParts, type PowerBonusParts } from './combat';
import { getSpyAttackBonusParts, getSpyDefenseBonusParts } from './espionage';
import {
  getAnnexTicks,
  getBuildingTicks,
  getConstructionHallDiscount,
  getCreditsPerTick,
  getFleetTravelTicks,
  getResourceDeltaPerTick,
  getResourcesAfterProduction,
  getTitaniumPerTick,
  getShipBuildTicks,
  getShipCost,
} from './modifiers';
import { getResearchDuration } from './research';
import { getShipProduction } from './specialShips';
import type { Empire, ResearchId, ResearchTier, Resources, ShipTypeId } from './types';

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
