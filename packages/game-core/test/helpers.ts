import { createEmpire, updateEmpire } from '../src/state';
import type { Empire, EmpireId, GameState, RaceId } from '../src/types';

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

/**
 * Gibt `spyId` einen vollständigen, aktuellen Aufklärungsbericht über die Ziele (Phase 63: die KI kennt andere nur
 * aus Berichten). Ohne `targets` über alle anderen Imperien.
 */
export function withKnownIntel(state: GameState, spyId: EmpireId, targets?: EmpireId[], tick: number = state.tick): GameState {
  const ids = targets ?? Object.keys(state.empires).filter((id) => id !== spyId);
  const knownIntel = { ...state.empires[spyId]!.knownIntel };
  for (const id of ids) {
    const t = state.empires[id]!;
    knownIntel[id] = {
      tick,
      intel: { resources: { ...t.resources }, quadrants: t.quadrants, buildings: { ...t.buildings }, ships: { ...t.ships }, research: { ...t.research } },
    };
  }
  return updateEmpire(state, spyId, (e) => ({ ...e, knownIntel }));
}
