/**
 * Spezialschiffe (Phase 92): je Rasse höchstens ein Schiffstyp mit Fähigkeit (`ShipDef.ability`), freigeschaltet
 * durch die Forschung Sonderprojekte, begrenzt auf 1 je SPECIAL_SHIP_QUADRANTS_PER_SHIP Quadranten.
 * Hier stehen die Regeln der Fähigkeiten; sie werden von Kampf, Spionage, Flotten und Tick aufgerufen.
 */
import { BUILDING_IDS, SHIP_TYPE_IDS, SHIPS, SPECIAL_SHIP_MIN_LIMIT, SPECIAL_SHIP_QUADRANTS_PER_SHIP } from './constants';
import { ceilSafe, floorSafe } from './math';
import { countShips, sumShips } from './ships';
import type { BuildingId, Empire, RaceId, Resources, ShipAbility, ShipCounts, ShipTypeId } from './types';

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

/** Schattenkurier (Phase 140): Zuschlag auf die Beute eines Diebstahls mit diesen Schiffen, je Kurier mit Obergrenze (0 ohne Kurier). */
export function getTheftBonus(sent: ShipCounts): number {
  let bonus = 0;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, 'theftBoost');
    const count = sent[id] ?? 0;
    if (ability && count > 0) bonus = Math.max(bonus, Math.min(ability.maxBonus, count * ability.bonusPerShip));
  }
  return bonus;
}

/** Phase 140: Kuriere, die für den vollen Zuschlag nötig sind (0 bei Schiffen ohne diese Fähigkeit). */
export function getTheftBonusShipsNeeded(id: ShipTypeId): number {
  const ability = abilityOf(id, 'theftBoost');
  return ability && ability.bonusPerShip > 0 ? ceilSafe(ability.maxBonus / ability.bonusPerShip) : 0;
}

/** Phase 140: Schiffe, die einer erfolgreichen Spionagemission keine Verluste tragen (Schattenkurier). */
export function withoutShadowShips(sent: ShipCounts): ShipCounts {
  const rest: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) if ((sent[id] ?? 0) > 0 && !abilityOf(id, 'theftBoost')) rest[id] = sent[id];
  return rest;
}

// ---------------------------------------------------------------------------
// Phase 93: Fähigkeiten nach dem Kampf und gegen Spionage
// ---------------------------------------------------------------------------

/** Anzahl der Schiffe mit einer Fähigkeit dieser Art und ihre (gemeinsamen) Werte; Werte vom ersten passenden Typ. */
function withAbility<K extends ShipAbility['kind']>(ships: ShipCounts, kind: K): { count: number; ability: Extract<ShipAbility, { kind: K }> } | undefined {
  let count = 0;
  let found: Extract<ShipAbility, { kind: K }> | undefined;
  for (const id of SHIP_TYPE_IDS) {
    const ability = abilityOf(id, kind);
    const n = ships[id] ?? 0;
    if (!ability || n === 0) continue;
    count += n;
    found ??= ability;
  }
  return found && count > 0 ? { count, ability: found } : undefined;
}

/** Nur normale Schiffe (Spezialschiffe werden weder zurückgeholt noch assimiliert). */
function plainShips(ships: ShipCounts): ShipCounts {
  const result: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) if ((ships[id] ?? 0) > 0 && !isSpecialShip(id)) result[id] = ships[id];
  return result;
}

/** Wählt `count` Schiffe anteilig aus `pool` (größter Rest zuerst, bei Gleichstand Reihenfolge der Typen). */
function pickShare(pool: ShipCounts, count: number): ShipCounts {
  const total = countShips(pool);
  const result: ShipCounts = {};
  const take = Math.min(count, total);
  if (take <= 0) return result;
  const rests: { id: ShipTypeId; rest: number }[] = [];
  let assigned = 0;
  for (const id of SHIP_TYPE_IDS) {
    const n = pool[id] ?? 0;
    if (n === 0) continue;
    const exact = (n * take) / total;
    const whole = floorSafe(exact);
    if (whole > 0) result[id] = whole;
    assigned += whole;
    rests.push({ id, rest: exact - whole });
  }
  rests.sort((a, b) => b.rest - a.rest);
  for (const { id } of rests) {
    if (assigned >= take) break;
    result[id] = (result[id] ?? 0) + 1;
    assigned++;
  }
  return result;
}

/**
 * Bergungsträger: Nach einem gewonnenen Kampf holen die überlebenden Träger der Siegerseite einen Teil der eigenen
 * zerstörten Kampfschiffe zurück: je Träger bis zu `shipsPerCarrier`, insgesamt höchstens `maxShare` der Verluste.
 */
export function getRecoveredShips(survivors: ShipCounts, losses: ShipCounts): ShipCounts {
  const carriers = withAbility(survivors, 'salvage');
  if (!carriers) return {};
  const pool = plainShips(losses);
  const count = Math.min(carriers.count * carriers.ability.shipsPerCarrier, floorSafe(countShips(pool) * carriers.ability.maxShare));
  return pickShare(pool, count);
}

/**
 * Assimilator: Nach einem gewonnenen Kampf werden je überlebendem Assimilator `sharePerShip` (höchstens `maxShare`) der
 * zerstörten normalen Gegnerschiffe zu eigenen Schiffen des Typs `ship`, höchstens bis zur freien Kapazität `free`.
 */
export function getAssimilatedShips(survivors: ShipCounts, enemyLosses: ShipCounts, free: number): ShipCounts {
  const found = withAbility(survivors, 'assimilate');
  if (!found) return {};
  const { ability } = found;
  const share = Math.min(found.count * ability.sharePerShip, ability.maxShare);
  const count = Math.min(floorSafe(countShips(plainShips(enemyLosses)) * share), floorSafe(Math.max(0, free) / SHIPS[ability.ship].capacity));
  return count > 0 ? { [ability.ship]: count } : {};
}

/**
 * Hortplünderer: Beute eines gewonnenen Angriffs aus den ungeschützten Vorräten `exposed` des Verteidigers.
 * Credits und Titanium passen nur in den Laderaum (Credit-Wert, Titanium mit `titaniumValue`), Nexium ohne Grenze.
 */
export function getPlunder(survivors: ShipCounts, exposed: Resources, titaniumValue: number): Resources | undefined {
  const raiders = withAbility(survivors, 'plunder');
  if (!raiders) return undefined;
  const { share, cargoPerShip } = raiders.ability;
  let credits = floorSafe(exposed.credits * share);
  let titanium = floorSafe(exposed.titanium * share);
  const nexium = floorSafe(exposed.nexium * share);
  const cargo = raiders.count * cargoPerShip;
  const value = credits + titanium * titaniumValue;
  if (value > cargo) {
    const factor = cargo / value;
    credits = floorSafe(credits * factor);
    titanium = floorSafe(titanium * factor);
  }
  return credits > 0 || titanium > 0 || nexium > 0 ? { credits, titanium, nexium } : undefined;
}

/**
 * Glutbomber: Zahl der Einrichtungen, die ein gewonnener Angriff zusätzlich zerstört: je überlebendem Bomber
 * `buildingsPerShip`, höchstens `maxPerBattle`; 0 gegen Ziele unter `minScoreRatio` der eigenen Punkte.
 */
export function getScorchCount(survivors: ShipCounts, attackerScore: number, defenderScore: number): number {
  const bombers = withAbility(survivors, 'scorch');
  if (!bombers) return 0;
  const { buildingsPerShip, maxPerBattle, minScoreRatio } = bombers.ability;
  if (defenderScore < attackerScore * minScoreRatio) return 0;
  return Math.min(bombers.count * buildingsPerShip, maxPerBattle);
}

/** Zerstört bis zu `count` Einrichtungen, immer die mit dem größten Bestand (Gleichstand: Reihenfolge der Einrichtungen). */
export function burnBuildings(
  buildings: Record<BuildingId, number>,
  count: number,
): { buildings: Record<BuildingId, number>; burned: Partial<Record<BuildingId, number>> } {
  const next = { ...buildings };
  const burned: Partial<Record<BuildingId, number>> = {};
  for (let i = 0; i < count; i++) {
    let largest = BUILDING_IDS[0]!;
    for (const id of BUILDING_IDS) if (next[id] > next[largest]) largest = id;
    if (next[largest] === 0) break;
    next[largest] -= 1;
    burned[largest] = (burned[largest] ?? 0) + 1;
  }
  return { buildings: next, burned };
}

/** Abfangnetz: Chance, dass eine feindliche Spionagemission abgefangen wird (Netze im Heimatsektor des Ziels). */
export function getInterceptChance(empire: Pick<Empire, 'ships'>): number {
  const nets = withAbility(empire.ships, 'interceptSpy');
  return nets ? Math.min(nets.count * nets.ability.chancePerShip, nets.ability.maxChance) : 0;
}
