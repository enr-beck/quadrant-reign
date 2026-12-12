import { MIN_SHIP_BUILD_TICKS, RACES, SHIP_TYPE_IDS, SHIPS } from './constants';
import { ceilSafe } from './math';
import type { RaceId, ShipTypeId } from './types';

/** Werte eines Schiffs mit Rassenboni auf Kosten und Bauzeit, ohne Forschung, Späher-Stationen und Konstruktionshallen. */
export interface RaceShipStats {
  attack: number;
  defense: number;
  spyAttack: number;
  spyDefense: number;
  costCredits: number;
  costTitanium: number;
  /** Nexium (nur Spezialschiffe, Phase 92) */
  costNexium: number;
  buildTicks: number;
}

/** Schiffe einer Rasse in der Reihenfolge der Konstanten: Kampfschiffe, dann die Spionageschiffe, zuletzt das Spezialschiff (Phase 92). */
export function getRaceShipTypes(race: RaceId): ShipTypeId[] {
  const own = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race);
  const plain = own.filter((id) => !SHIPS[id].ability);
  return [
    ...plain.filter((id) => SHIPS[id].kind === 'combat'),
    ...plain.filter((id) => SHIPS[id].kind === 'spy'),
    ...own.filter((id) => SHIPS[id].ability),
  ];
}

/**
 * Werte eines Schiffs für die Rasse, der es gehört, nach denselben Formeln wie Kampf, Spionage und Werft
 * (Kampf- und Spionagewerte enthalten die Rassenstärke seit Phase 75 selbst, Kosten aufgerundet). Für Übersichten wie die Hilfe.
 */
export function getRaceShipStats(shipType: ShipTypeId): RaceShipStats {
  const def = SHIPS[shipType];
  const mods = RACES[def.race].modifiers;
  const costFactor = 1 + (def.kind === 'combat' ? mods.combatShipCost : mods.spyShipCost);
  return {
    attack: def.attack,
    defense: def.defense,
    spyAttack: def.spyAttack,
    spyDefense: def.spyDefense,
    costCredits: ceilSafe(def.costCredits * costFactor),
    costTitanium: ceilSafe(def.costTitanium * costFactor),
    costNexium: ceilSafe(def.costNexium * costFactor),
    buildTicks: Math.max(MIN_SHIP_BUILD_TICKS, def.buildTicks + mods.shipTicks),
  };
}
