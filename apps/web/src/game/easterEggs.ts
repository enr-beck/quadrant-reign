/**
 * Verstecke in der Oberfläche (Phase 169): Mütze, Wappen und Festgrafiken melden hier, was zu sehen sein soll; gezeichnet
 * wird es über der ganzen Ansicht (EggStage, Schlitten). Reine Darstellung, kein Einfluss auf das Spiel.
 */
import type { RaceId } from '@quadrant-reign/game-core';
import type { FindId } from './finds';

/** Stelle im Fenster in Pixeln */
export interface Point {
  x: number;
  y: number;
}

export type EggCue =
  | { kind: 'line'; text: string }
  | { kind: 'sparks'; at: Point; colors: readonly string[]; big?: boolean }
  /** Ein Paket platzt auf: Schnipsel und einer der Sprüche */
  | { kind: 'unwrap'; at: Point }
  | { kind: 'gifts'; from: Point; count: number }
  | { kind: 'fleet'; race: RaceId; y: number }
  /** Alle Flotten nacheinander */
  | { kind: 'parade' }
  | { kind: 'sleigh' }
  /** Für das Sammelalbum; gemeldet wird nur der erste Fund */
  | { kind: 'find'; id: FindId };

const listeners = new Set<(cue: EggCue) => void>();

export function showEgg(cue: EggCue): void {
  for (const listener of listeners) listener(cue);
}

export const discover = (id: FindId): void => showEgg({ kind: 'find', id });

export function onEgg(listener: (cue: EggCue) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Geht reihum durch eine Liste ab einem zufälligen Anfang: Nichts wiederholt sich, bevor alles dran war. */
export function createRotation(random: () => number = Math.random): <T>(items: readonly T[]) => T {
  let next: number | null = null;
  return (items) => {
    next = next === null ? Math.floor(random() * items.length) : next + 1;
    return items[next % items.length]!;
  };
}

/** Mitte eines Elements im Fenster */
export function centerOf(element: Element): Point {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}
