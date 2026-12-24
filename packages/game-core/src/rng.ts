/**
 * Deterministischer Pseudo-Zufallsgenerator (mulberry32).
 * Der Zustand ist ein uint32 und liegt serialisierbar im GameState.
 * Alle Funktionen sind rein: sie geben den neuen Zustand zurück, statt ihn zu mutieren.
 */
export type RngState = number;

/** Normalisiert einen beliebigen Seed auf einen uint32-Startzustand. */
export function createRng(seed: number): RngState {
  return seed >>> 0;
}

/**
 * Mischt frischen Zufall von außen (uint32) in den Zustand (Phase 167). Der Server macht das vor jedem Tick; der Kern
 * bleibt deterministisch, weil derselbe Wert denselben Folgezustand ergibt.
 */
export function mixEntropy(rng: RngState, entropy: number): RngState {
  return (rng ^ entropy) >>> 0;
}

/** Liefert eine Zahl in [0, 1) und den Folgezustand. */
export function nextFloat(rng: RngState): [number, RngState] {
  const nextState = (rng + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, nextState];
}

/** Liefert eine Ganzzahl in [min, max] (beide inklusive) und den Folgezustand. */
export function nextInt(rng: RngState, min: number, max: number): [number, RngState] {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`nextInt: ungültiger Bereich [${min}, ${max}]`);
  }
  const [f, nextState] = nextFloat(rng);
  return [min + Math.floor(f * (max - min + 1)), nextState];
}
