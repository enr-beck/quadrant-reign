/**
 * Rechnen mit Schiffslisten (`ShipCounts`): zählen, gewichtet summieren, addieren, abziehen.
 * Alle Funktionen sind rein und geben eine neue Liste zurück; Einträge mit 0 Schiffen fehlen im Ergebnis.
 */
import { SHIP_TYPE_IDS } from './constants';
import type { ShipCounts, ShipTypeId } from './types';

/**
 * Summe über alle Schiffstypen: Anzahl × `weight(id)`, in der festen Reihenfolge von `SHIP_TYPE_IDS`.
 * `start` ist der Anfangswert, auf den fortlaufend addiert wird (hält die Reihenfolge der Additionen stabil).
 */
export function sumShips(ships: ShipCounts, weight: (id: ShipTypeId) => number, start = 0): number {
  let total = start;
  for (const id of SHIP_TYPE_IDS) total += (ships[id] ?? 0) * weight(id);
  return total;
}

/** Gesamtzahl der Schiffe in einer Schiffsliste. */
export function countShips(ships: ShipCounts): number {
  let total = 0;
  for (const id of SHIP_TYPE_IDS) total += ships[id] ?? 0;
  return total;
}

/** Schiffsliste nur mit bekannten Typen und positiven Anzahlen. */
export function normalizeShips(ships: ShipCounts): ShipCounts {
  const result: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) {
    const count = ships[id] ?? 0;
    if (count > 0) result[id] = count;
  }
  return result;
}

/** `ships` plus `add`. */
export function addShips(ships: ShipCounts, add: ShipCounts): ShipCounts {
  const result: ShipCounts = { ...ships };
  for (const id of SHIP_TYPE_IDS) {
    const n = add[id] ?? 0;
    if (n > 0) result[id] = (result[id] ?? 0) + n;
  }
  return result;
}

/** `ships` ohne `minus`; ein Typ, von dem nichts übrig bleibt, entfällt (nie negativ). */
export function subtractShips(ships: ShipCounts, minus: ShipCounts): ShipCounts {
  const result: ShipCounts = { ...ships };
  for (const id of SHIP_TYPE_IDS) {
    const m = minus[id] ?? 0;
    if (m === 0) continue;
    const left = (result[id] ?? 0) - m;
    if (left > 0) result[id] = left;
    else delete result[id];
  }
  return result;
}
