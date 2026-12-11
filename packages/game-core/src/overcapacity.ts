/**
 * Verfall von Schiffen über der Kapazität (Phase 77).
 * Liegt die belegte Kapazität über der Kapazität (z. B. nach dem Abriss von Docks oder dem Verlust von Quadranten),
 * verfällt jeden Tick ein Teil des Überschusses – nur aus den Heimatschiffen, anteilig je Typ.
 */
import { SHIP_OVERCAPACITY_DECAY_RATE, SHIP_TYPE_IDS } from './constants';
import { ceilSafe, floorSafe } from './math';
import { getShipExcess } from './modifiers';
import { nextFloat, type RngState } from './rng';
import { countShips, subtractShips } from './ships';
import type { Empire, ShipCounts, ShipTypeId } from './types';

/** Anzahl der Schiffe, die bei `excess` überzähligen und `home` Heimatschiffen in diesem Tick verfallen. */
export function getDecayCount(excess: number, home: number): number {
  if (excess <= 0 || home <= 0) return 0;
  return Math.min(home, Math.max(1, ceilSafe(excess * SHIP_OVERCAPACITY_DECAY_RATE)));
}

/**
 * Verteilt `total` Verluste anteilig auf die Schiffstypen von `ships` (Kampf und Spionage). Jeder Typ verliert
 * mindestens den abgerundeten Anteil; die übrigen Schiffe gehen per PRNG an Typen mit Bruchteil, gewichtet nach dem
 * Bruchteil (je Typ höchstens eines mehr). So ist die Summe immer genau `total`.
 */
export function distributeLosses(ships: ShipCounts, total: number, rng: RngState): { losses: ShipCounts; rng: RngState } {
  const home = countShips(ships);
  const losses: ShipCounts = {};
  if (total <= 0 || home === 0) return { losses, rng };
  if (total >= home) {
    for (const id of SHIP_TYPE_IDS) if ((ships[id] ?? 0) > 0) losses[id] = ships[id]!;
    return { losses, rng };
  }
  const fractions: { id: ShipTypeId; frac: number }[] = [];
  let assigned = 0;
  for (const id of SHIP_TYPE_IDS) {
    const count = ships[id] ?? 0;
    if (count === 0) continue;
    const exact = (count * total) / home;
    const lost = floorSafe(exact);
    if (lost > 0) losses[id] = lost;
    assigned += lost;
    const frac = exact - lost;
    if (frac > 0) fractions.push({ id, frac });
  }
  let state = rng;
  for (let left = total - assigned; left > 0 && fractions.length > 0; left--) {
    const sum = fractions.reduce((acc, f) => acc + f.frac, 0);
    const [roll, after] = nextFloat(state);
    state = after;
    let target = roll * sum;
    let index = fractions.length - 1;
    for (let i = 0; i < fractions.length; i++) {
      target -= fractions[i]!.frac;
      if (target < 0) {
        index = i;
        break;
      }
    }
    const { id } = fractions.splice(index, 1)[0]!;
    losses[id] = (losses[id] ?? 0) + 1;
  }
  return { losses, rng: state };
}

/** Verfall eines Imperiums für einen Tick; `losses` ist leer, wenn nichts verfällt. */
export function decayOverCapacity(
  empire: Empire,
  rng: RngState,
): { empire: Empire; losses: ShipCounts; excess: number; rng: RngState } {
  const excess = getShipExcess(empire);
  const total = getDecayCount(excess, countShips(empire.ships));
  if (total === 0) return { empire, losses: {}, excess, rng };
  const result = distributeLosses(empire.ships, total, rng);
  return { empire: { ...empire, ships: subtractShips(empire.ships, result.losses) }, losses: result.losses, excess, rng: result.rng };
}
