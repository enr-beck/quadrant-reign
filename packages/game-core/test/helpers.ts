import { createEmpire } from '../src/state';
import type { Empire, RaceId } from '../src/types';

/** Erzeugt ein Test-Imperium mit Startwerten und optionalen Überschreibungen. */
export function makeEmpire(race: RaceId = 'terran', overrides: Partial<Empire> = {}): Empire {
  return { ...createEmpire('empire-01', { name: 'Test', race, isAI: false }), ...overrides };
}

/** Friert ein Objekt rekursiv ein, um Mutationen in Tests aufzudecken. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}
