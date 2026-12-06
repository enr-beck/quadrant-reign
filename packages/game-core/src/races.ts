import { MIN_SHIP_BUILD_TICKS, RACES, SHIP_TYPE_IDS, SHIPS } from './constants';
import { ceilSafe } from './math';
import type { RaceId, ShipTypeId } from './types';

/** Werte eines Schiffs mit Rassenboni (auch Bauzeit), ohne Forschung, Späher-Stationen und Konstruktionshallen. */
export interface RaceShipStats {
  attack: number;
  defense: number;
  spyAttack: number;
  spyDefense: number;
  costCredits: number;
  costTitanium: number;
  buildTicks: number;
}

/** Schiffe einer Rasse in der Reihenfolge der Konstanten: Kampfschiffe, dann die Spionageschiffe. */
export function getRaceShipTypes(race: RaceId): ShipTypeId[] {
  const own = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race);
  return [...own.filter((id) => SHIPS[id].kind === 'combat'), ...own.filter((id) => SHIPS[id].kind === 'spy')];
}

/**
 * Werte eines Schiffs für die Rasse, der es gehört, nach denselben Formeln wie Kampf, Spionage und Werft
 * (Rassenfaktor multipliziert, Kosten aufgerundet). Für Übersichten wie die Hilfe.
 */
export function getRaceShipStats(shipType: ShipTypeId): RaceShipStats {
  const def = SHIPS[shipType];
  const mods = RACES[def.race].modifiers;
  const costFactor = 1 + (def.kind === 'combat' ? mods.combatShipCost : mods.spyShipCost);
  return {
    attack: def.attack * (1 + mods.attack),
    defense: def.defense * (1 + mods.defense),
    spyAttack: def.spyAttack * (1 + mods.spyAttack),
    spyDefense: def.spyDefense * (1 + mods.spyDefense),
    costCredits: ceilSafe(def.costCredits * costFactor),
    costTitanium: ceilSafe(def.costTitanium * costFactor),
    buildTicks: Math.max(MIN_SHIP_BUILD_TICKS, def.buildTicks + mods.shipTicks),
  };
}
