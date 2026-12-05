import { migrateState, type EmpireId, type GameState } from '@quadrant-reign/game-core';

/** Minimale Storage-Schnittstelle (localStorage oder Test-Attrappe). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'quadrant-reign.save';

/** Schlüssel früherer Projektnamen → aktueller Schlüssel */
export const LEGACY_STORAGE_KEYS: Readonly<Record<string, string>> = {
  'star-attack2.save': SAVE_KEY,
  'star-attack2.online': 'quadrant-reign.online',
  'void-dominion.save': SAVE_KEY,
  'void-dominion.online': 'quadrant-reign.online',
};

/** Übernimmt Spielstände unter alten Schlüsseln, sofern unter dem neuen noch nichts liegt. */
export function migrateLegacyKeys(storage: StorageLike): void {
  for (const [oldKey, newKey] of Object.entries(LEGACY_STORAGE_KEYS)) {
    const old = storage.getItem(oldKey);
    if (old === null) continue;
    if (storage.getItem(newKey) === null) storage.setItem(newKey, old);
    storage.removeItem(oldKey);
  }
}

/** Erlaubte Auto-Tick-Intervalle in Sekunden (0 = aus). */
export const AUTO_TICK_OPTIONS = [0, 5, 15, 60] as const;
export type AutoTickSeconds = (typeof AUTO_TICK_OPTIONS)[number];

export interface Session {
  state: GameState;
  playerId: EmpireId;
  autoTickSeconds: AutoTickSeconds;
}

interface SaveFile {
  format: 1;
  savedAt: number;
  session: Session;
}

export type LoadResult =
  | { status: 'ok'; session: Session }
  | { status: 'none' }
  | { status: 'incompatible'; version: unknown }
  | { status: 'corrupt' };

export function saveSession(storage: StorageLike, session: Session, now: number): void {
  const file: SaveFile = { format: 1, savedAt: now, session };
  storage.setItem(SAVE_KEY, JSON.stringify(file));
}

export function clearSession(storage: StorageLike): void {
  storage.removeItem(SAVE_KEY);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Lädt den Spielstand. Ältere Stände werden mit migrateState angehoben; unbekannte Versionen
 * werden als inkompatibel gemeldet, defekte Daten als corrupt.
 */
export function loadSession(storage: StorageLike): LoadResult {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return { status: 'none' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }
  if (!isObject(parsed) || parsed.format !== 1 || !isObject(parsed.session)) return { status: 'corrupt' };
  const session = parsed.session;
  if (!isObject(session.state) || typeof session.playerId !== 'string') return { status: 'corrupt' };
  const state = migrateState(session.state);
  if (!state) return { status: 'incompatible', version: session.state.version };
  if (!isObject(state.empires) || !(session.playerId in state.empires)) return { status: 'corrupt' };

  const autoTick = (AUTO_TICK_OPTIONS as readonly unknown[]).includes(session.autoTickSeconds)
    ? (session.autoTickSeconds as AutoTickSeconds)
    : 0;
  return {
    status: 'ok',
    session: { state, playerId: session.playerId, autoTickSeconds: autoTick },
  };
}
