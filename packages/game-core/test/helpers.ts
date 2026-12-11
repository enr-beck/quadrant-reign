import { validateAction } from '../src/actions';
import { AI_NAME_PARTS, NEWBIE_PROTECTION_TICKS } from '../src/constants';
import { createEmpire, createInitialState, updateEmpire, type PlayerSetup } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, EmpireId, GameState, PlayerAction, RaceId, ValidationResult } from '../src/types';

/** Spieler einer Testpartie: Rasse (Mensch), `'<rasse>:ai'` (KI) oder vollständige Angaben (z. B. mit Namen). */
export type TestPlayer = RaceId | `${RaceId}:ai` | PlayerSetup;

export interface TestGameOptions {
  /** Seed des PRNG, Standard 1. */
  seed?: number;
  /** Spieler in Reihenfolge der IDs (empire-01, -02 …); Standard ein menschlicher Terraner. Namen ohne Angabe: A, B, C … */
  players?: TestPlayer[];
  /** Start-Tick, Standard 0. */
  tick?: number;
  /** Startet beim Ende des Anfängerschutzes (`tick = NEWBIE_PROTECTION_TICKS`). */
  protectionOver?: boolean;
  /** Flache Überschreibungen je Imperium, z. B. `{ [A]: { ships: { … } } }`. */
  empires?: Record<EmpireId, Partial<Empire>>;
}

function toPlayerSetup(player: TestPlayer, index: number): PlayerSetup {
  if (typeof player === 'object') return player;
  const [race, ai] = player.split(':') as [RaceId, string | undefined];
  return { name: String.fromCharCode(65 + index), race, isAI: ai === 'ai' };
}

/** Erzeugt eine Testpartie mit `createInitialState` und optionalem Tick und Imperiumswerten. */
export function testGame({ seed = 1, players = ['terran'], tick, protectionOver, empires = {} }: TestGameOptions = {}): GameState {
  let s = createInitialState({ seed, players: players.map(toPlayerSetup) });
  const startTick = tick ?? (protectionOver ? NEWBIE_PROTECTION_TICKS : 0);
  if (startTick !== 0) s = { ...s, tick: startTick };
  for (const [id, patch] of Object.entries(empires)) s = updateEmpire(s, id, (e) => ({ ...e, ...patch }));
  return s;
}

/** Grund einer Ablehnung oder `undefined`, wenn das Ergebnis gültig ist. */
export function failReason(result: ValidationResult): string | undefined {
  return result.ok ? undefined : result.reason;
}

/** Grund, aus dem `validateAction` die Aktion ablehnt, oder `undefined`, wenn sie gültig ist. */
export function reasonOf(state: GameState, action: PlayerAction): string | undefined {
  return failReason(validateAction(state, action));
}

/** Führt `n` Ticks aus. */
export function runTicks(state: GameState, n: number): GameState {
  let s = state;
  for (let i = 0; i < n; i++) s = advanceTick(s);
  return s;
}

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

/** Passt der Name zu den Bausteinen der Rasse (Präfix + Suffix, optional Zusatz oder Zählung)? */
export function isRaceName(race: RaceId, name: string): boolean {
  const parts = AI_NAME_PARTS[race];
  const [word, extra, ...rest] = name.split(' ');
  if (rest.length > 0 || word === undefined) return false;
  if (extra !== undefined && !parts.epithets.includes(extra) && !/^\d+$/.test(extra)) return false;
  return parts.prefixes.some((p) => word.startsWith(p) && parts.suffixes.includes(word.slice(p.length)));
}
