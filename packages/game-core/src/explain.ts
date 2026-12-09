/**
 * Erklärte Werte (Phase 57): Woraus sich die effektiven Werte eines Schiffs und die Dauern eines Imperiums
 * zusammensetzen. Nur Ableitungen aus den Regelfunktionen – der Client zeigt sie an, rechnet aber nichts selbst.
 */
import { MIN_SHIP_BUILD_TICKS, RACES, RESEARCH, RESEARCH_TIERS, SHIP_TYPE_IDS, SHIPS, SPY_TRAVEL_TICKS } from './constants';
import { getAttackBonusParts, getDefenseBonusParts, type PowerBonusParts } from './combat';
import { getSpyAttackBonusParts, getSpyDefenseBonusParts } from './espionage';
import {
  getAnnexTicks,
  getBuildingTicks,
  getConstructionHallDiscount,
  getFleetTravelTicks,
  getShipBuildTicks,
  getShipCost,
} from './modifiers';
import { getResearchDuration } from './research';
import type { Empire, ResearchId, ResearchTier, Resources, ShipTypeId } from './types';

/** Ein Kampf- oder Spionagewert je Schiff: Grundwert, Boni als Anteile (multiplikativ) und Ergebnis. */
export interface StatBreakdown {
  base: number;
  race: number;
  research: number;
  /** Späher-Stationen (Angriff und Verteidigung im Kampf) bzw. Geheimdienstzentralen (Spionage, Phase 63) */
  buildings: number;
  /** Grundwert × (1 + Rasse) × (1 + Forschung) × (1 + Gebäude) */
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

const stat = (base: number, parts: { race: number; research: number; scouts?: number; building?: number }): StatBreakdown => {
  const buildings = parts.scouts ?? parts.building ?? 0;
  return {
    base,
    race: parts.race,
    research: parts.research,
    buildings,
    value: base * (1 + parts.race) * (1 + parts.research) * (1 + buildings),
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
      base: { credits: def.costCredits, titanium: def.costTitanium },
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
