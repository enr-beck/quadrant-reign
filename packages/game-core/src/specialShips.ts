/**
 * Spezialschiffe (Phase 92): je Rasse höchstens ein Schiffstyp mit Fähigkeit (`ShipDef.ability`), freigeschaltet
 * durch die Forschung Sonderprojekte, begrenzt auf 1 je SPECIAL_SHIP_QUADRANTS_PER_SHIP Quadranten.
 * Hier stehen die Regeln der Fähigkeiten; sie werden von Kampf, Spionage, Flotten und Tick aufgerufen.
 */
import { SHIP_TYPE_IDS, SHIPS, SPECIAL_SHIP_MIN_LIMIT, SPECIAL_SHIP_QUADRANTS_PER_SHIP } from './constants';
import { ceilSafe, floorSafe } from './math';
import { countShips, sumShips } from './ships';
import type { Empire, RaceId, Resources, ShipAbility, ShipCounts, ShipTypeId } from './types';

/** Hat dieser Schiffstyp eine Fähigkeit (Spezialschiff)? */
export function isSpecialShip(id: ShipTypeId): boolean {
  return SHIPS[id].ability !== undefined;
}

/** Das Spezialschiff einer Rasse; undefined, solange es noch fehlt (Teil 3 des Konzepts). */
export function getSpecialShipType(race: RaceId): ShipTypeId | undefined {
  return SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && isSpecialShip(id));
}

/** Fähigkeit einer bestimmten Art eines Schiffstyps (oder undefined). */
function abilityOf<K extends ShipAbility['kind']>(id: ShipTypeId, kind: K): Extract<ShipAbility, { kind: K }> | undefined {
  const ability = SHIPS[id].ability;
  return ability?.kind === kind ? (ability as Extract<ShipAbility, { kind: K }>) : undefined;
}

/** Belegte Schiffskapazität einer Schiffsliste (Spezialschiffe zählen mehrfach). */
export function getCapacityUse(ships: ShipCounts): number {
  return sumShips(ships, (id) => SHIPS[id].capacity);
}

/** Höchstzahl an Spezialschiffen: 1 je SPECIAL_SHIP_QUADRANTS_PER_SHIP Quadranten, mindestens SPECIAL_SHIP_MIN_LIMIT. */
export function getSpecialShipLimit(empire: Pick<Empire, 'quadrants'>): number {
  return Math.max(SPECIAL_SHIP_MIN_LIMIT, floorSafe(empire.quadrants / SPECIAL_SHIP_QUADRANTS_PER_SHIP));
}

/** Spezialschiffe des Imperiums: Heimat, Flotten (auch Spione unterwegs) und Bauschleife. */
export function countSpecialShips(empire: Pick<Empire, 'ships' | 'fleets' | 'shipQueue'>): number {
  const special = (ships: ShipCounts) => sumShips(ships, (id) => (isSpecialShip(id) ? 1 : 0));
  let total = special(empire.ships);
  for (const fleet of empire.fleets) total += special(fleet.ships);
  for (const order of empire.shipQueue) if (isSpecialShip(order.shipType)) total += order.count;
  return total;
}

/**
 * Leitstern: Bonus auf Angriff und Verteidigung einer Schiffsgruppe (Flotte bzw. Heimatschiffe). Je Schiff
 * `bonus`, aber höchstens 1 Schiff je angefangene `perShips` Schiffe der Gruppe zählt.
 */
export function getCommandBonus(ships: ShipCounts): number {
  const total = countShips(ships);
  let bonus = 0;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'fleetCommand');
    const n = ships[id] ?? 0;
    if (!ability || n === 0) continue;
    bonus += Math.min(n, ceilSafe(total / ability.perShips)) * ability.bonus;
  }
  return bonus;
}

/** Sprungkorvette: Faktor auf die Flugzeit einer Flotte (1, wenn zu wenige Korvetten mitfliegen). */
export function getJumpTravelFactor(ships: ShipCounts): number {
  const total = countShips(ships);
  let factor = 1;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'jumpDrive');
    const n = ships[id] ?? 0;
    if (!ability || n === 0) continue;
    if (n >= ceilSafe(total / ability.perShips)) factor = Math.min(factor, ability.travelFactor);
  }
  return factor;
}

/** Tiefenbohrschiff: Förderung der Schiffe im Heimatsektor je Tick (ohne Boni). */
export function getShipProduction(empire: Pick<Empire, 'ships'>): Pick<Resources, 'titanium' | 'nexium'> {
  let titanium = 0;
  let nexium = 0;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'homeProduction');
    const n = empire.ships[id] ?? 0;
    if (!ability || n === 0) continue;
    titanium += n * ability.titanium;
    nexium += n * ability.nexium;
  }
  return { titanium, nexium };
}

/**
 * Nestschiff: Schiffe, die im Tick `tick` aus den Nestschiffen im Heimatsektor schlüpfen (jeden `intervalTicks`-ten
 * Tick), höchstens bis zur freien Kapazität `free` (in Kapazitätseinheiten).
 */
export function getNestBrood(empire: Pick<Empire, 'ships'>, tick: number, free: number): ShipCounts {
  const bred: ShipCounts = {};
  let left = Math.max(0, free);
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'nest');
    const n = empire.ships[id] ?? 0;
    if (!ability || n === 0 || tick % ability.intervalTicks !== 0) continue;
    const size = SHIPS[ability.ship].capacity;
    const count = Math.min(n * ability.count, floorSafe(left / size));
    if (count <= 0) continue;
    bred[ability.ship] = (bred[ability.ship] ?? 0) + count;
    left -= count * size;
  }
  return bred;
}

/** Schattenkurier: Anteil der Ressourcenbunker, den ein Diebstahl mit diesen Schiffen umgeht (0 ohne Kurier). */
export function getBunkerBypass(sent: ShipCounts): number {
  let share = 0;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'bunkerBypass');
    if (ability && (sent[id] ?? 0) > 0) share = Math.max(share, ability.share);
  }
  return share;
}
