import {
  AI_EMPIRE_NAMES,
  createInitialState,
  createRng,
  nextInt,
  RACE_IDS,
  SINGLE_PLAYER_MAX_OPPONENTS,
  SINGLE_PLAYER_MIN_OPPONENTS,
  type PlayerSetup,
  type RaceId,
  isValidEmblem,
  type Emblem,
} from '@quadrant-reign/game-core';
import type { Session } from './persistence';

export const MIN_OPPONENTS = SINGLE_PLAYER_MIN_OPPONENTS;
export const MAX_OPPONENTS = SINGLE_PLAYER_MAX_OPPONENTS;

/** Wie die Gegner ihre Rassen bekommen: reihum, zufällig aus dem Seed oder vom Spieler gewählt. */
export type OpponentRaceMode = 'cycle' | 'random' | 'custom';
export const OPPONENT_RACE_MODES: readonly OpponentRaceMode[] = ['cycle', 'random', 'custom'];

export interface NewGameOptions {
  playerName: string;
  race: RaceId;
  /** Gewähltes Wappen des Spielers (Phase 67); ohne Angabe vergibt der Kern eines */
  emblem?: Emblem;
  opponents: number;
  seed: number;
  /** Standard: reihum */
  raceMode?: OpponentRaceMode;
  /** Rassen je Gegner bei `custom`; fehlende Einträge werden reihum ergänzt */
  opponentRaces?: readonly RaceId[];
}

/** Reihum die anderen Rassen, beginnend nach der Spielerrasse, damit jede Partie alle Spielstile enthält. */
export function cycleRaces(race: RaceId, opponents: number): RaceId[] {
  const start = RACE_IDS.indexOf(race);
  return Array.from({ length: opponents }, (_, i) => RACE_IDS[(start + 1 + i) % RACE_IDS.length]!);
}

/** Zufällige Rassen, aber reproduzierbar aus dem Seed der Partie (eigener Strom, unabhängig vom Spielstand). */
function randomRaces(seed: number, opponents: number): RaceId[] {
  let rng = createRng(seed ^ 0x9e3779b9);
  const races: RaceId[] = [];
  for (let i = 0; i < opponents; i++) {
    const [index, next] = nextInt(rng, 0, RACE_IDS.length - 1);
    rng = next;
    races.push(RACE_IDS[index]!);
  }
  return races;
}

export function opponentRaces(options: NewGameOptions): RaceId[] {
  const cycle = cycleRaces(options.race, options.opponents);
  switch (options.raceMode ?? 'cycle') {
    case 'random':
      return randomRaces(options.seed, options.opponents);
    case 'custom':
      return cycle.map((fallback, i) => {
        const chosen = options.opponentRaces?.[i];
        return chosen && RACE_IDS.includes(chosen) ? chosen : fallback;
      });
    case 'cycle':
      return cycle;
  }
}

const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/**
 * Spieler zuerst, dann die KI-Gegner. Gleiche Rassen bekommen die nächsten Namen ihrer Liste;
 * ist die Liste aufgebraucht, beginnt sie mit römischer Zählung von vorn („Sylvaris II“).
 */
export function buildPlayers(options: NewGameOptions): PlayerSetup[] {
  const players: PlayerSetup[] = [
    { name: options.playerName.trim(), race: options.race, isAI: false, ...(options.emblem && isValidEmblem(options.emblem) ? { emblem: options.emblem } : {}) },
  ];
  const usedPerRace: Partial<Record<RaceId, number>> = {};
  for (const race of opponentRaces(options)) {
    const n = usedPerRace[race] ?? 0;
    usedPerRace[race] = n + 1;
    const names = AI_EMPIRE_NAMES[race];
    const round = Math.floor(n / names.length);
    const base = names[n % names.length]!;
    players.push({ name: round === 0 ? base : `${base} ${ROMAN[round] ?? round + 1}`, race, isAI: true });
  }
  return players;
}

export function createSession(options: NewGameOptions): Session {
  const opponents = Math.min(MAX_OPPONENTS, Math.max(MIN_OPPONENTS, Math.round(options.opponents)));
  const state = createInitialState({ seed: options.seed, players: buildPlayers({ ...options, opponents }) });
  // createInitialState vergibt IDs in Spielerreihenfolge; der Mensch steht an erster Stelle.
  const playerId = Object.keys(state.empires).sort()[0]!;
  return { state, playerId, autoTickSeconds: 0 };
}
