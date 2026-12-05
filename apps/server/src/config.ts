/** Serverkonfiguration aus Umgebungsvariablen (mit Standardwerten). */
export interface ServerConfig {
  port: number;
  tickSeconds: number;
  dataFile: string;
  aiOpponents: number;
  maxPlayers: number;
  /** Seed für eine neue Partie; ohne Angabe zufällig */
  seed: number | null;
}

export const DEFAULT_CONFIG: ServerConfig = {
  port: 8787,
  tickSeconds: 30,
  dataFile: 'data/game.json',
  aiOpponents: 3,
  maxPlayers: 8,
  seed: null,
};

function intFrom(value: string | undefined, fallback: number, min: number, max: number, name: string): number {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Ungültiger Wert für ${name}: "${value}" (erlaubt: ganze Zahl ${min}–${max})`);
  }
  return n;
}

export function readConfig(env: Record<string, string | undefined>): ServerConfig {
  return {
    port: intFrom(env.PORT, DEFAULT_CONFIG.port, 0, 65_535, 'PORT'),
    tickSeconds: intFrom(env.TICK_SECONDS, DEFAULT_CONFIG.tickSeconds, 1, 86_400, 'TICK_SECONDS'),
    dataFile: env.DATA_FILE?.trim() || DEFAULT_CONFIG.dataFile,
    aiOpponents: intFrom(env.AI_OPPONENTS, DEFAULT_CONFIG.aiOpponents, 1, 12, 'AI_OPPONENTS'),
    maxPlayers: intFrom(env.MAX_PLAYERS, DEFAULT_CONFIG.maxPlayers, 1, 64, 'MAX_PLAYERS'),
    seed: env.SEED?.trim() ? intFrom(env.SEED, 0, 0, 2 ** 32 - 1, 'SEED') : null,
  };
}
