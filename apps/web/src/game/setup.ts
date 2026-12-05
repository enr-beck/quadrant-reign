import { createInitialState, RACE_IDS, type PlayerSetup, type RaceId } from '@quadrant-reign/game-core';
import type { Session } from './persistence';
import { AI_EMPIRE_NAMES } from './text';

export const MIN_OPPONENTS = 3;
export const MAX_OPPONENTS = 5;

export interface NewGameOptions {
  playerName: string;
  race: RaceId;
  opponents: number;
  seed: number;
}

/**
 * Gegner bekommen reihum die anderen Rassen (beginnend nach der Spielerrasse),
 * damit jede Partie alle Spielstile enthält.
 */
export function buildPlayers(options: NewGameOptions): PlayerSetup[] {
  const start = RACE_IDS.indexOf(options.race);
  const players: PlayerSetup[] = [{ name: options.playerName.trim() || 'Kommandant', race: options.race, isAI: false }];
  const usedPerRace: Partial<Record<RaceId, number>> = {};
  for (let i = 0; i < options.opponents; i++) {
    const race = RACE_IDS[(start + 1 + i) % RACE_IDS.length]!;
    const n = usedPerRace[race] ?? 0;
    usedPerRace[race] = n + 1;
    const names = AI_EMPIRE_NAMES[race];
    players.push({ name: names[n % names.length]!, race, isAI: true });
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
