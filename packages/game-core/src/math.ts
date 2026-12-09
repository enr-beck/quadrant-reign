import { ROUNDING_EPSILON } from './constants';

/** Rundet auf, toleriert aber Gleitkomma-Fehler knapp über einer Ganzzahl. */
export function ceilSafe(value: number): number {
  // "+ 0" macht aus -0 (z. B. bei Kosten 0) eine normale 0
  return Math.ceil(value - ROUNDING_EPSILON) + 0;
}

/** Rundet ab, toleriert aber Gleitkomma-Fehler knapp unter einer Ganzzahl. */
export function floorSafe(value: number): number {
  return Math.floor(value + ROUNDING_EPSILON);
}

/** Rundet kaufmännisch (x,5 → auf), toleriert Gleitkomma-Fehler. */
export function roundSafe(value: number): number {
  return Math.floor(value + 0.5 + ROUNDING_EPSILON);
}

/** Rundet Bruchteile auf 6 Nachkommastellen, damit sich Gleitkomma-Fehler beim Aufsummieren nicht ansammeln. */
export function tidyFraction(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
