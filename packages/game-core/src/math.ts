import { ROUNDING_EPSILON } from './constants';

/** Rundet auf, toleriert aber Gleitkomma-Fehler knapp über einer Ganzzahl. */
export function ceilSafe(value: number): number {
  return Math.ceil(value - ROUNDING_EPSILON);
}

/** Rundet ab, toleriert aber Gleitkomma-Fehler knapp unter einer Ganzzahl. */
export function floorSafe(value: number): number {
  return Math.floor(value + ROUNDING_EPSILON);
}

/** Rundet kaufmännisch (x,5 → auf), toleriert Gleitkomma-Fehler. */
export function roundSafe(value: number): number {
  return Math.floor(value + 0.5 + ROUNDING_EPSILON);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
