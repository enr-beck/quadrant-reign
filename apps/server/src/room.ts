/**
 * Eine laufende Partie auf dem Server – ohne Netzwerk, damit sie direkt testbar ist.
 * Alle Spielregeln kommen aus game-core; hier wird nur verwaltet, wer welches Imperium steuert.
 */
import {
  addEmpire,
  advanceTick,
  applyAction,
  createInitialState,
  getPlayerView,
  normalizeEmpireName,
  RACE_IDS,
  RACES,
  runAiTurns,
  STATE_VERSION,
  validateAction,
  type EmpireId,
  type GameState,
  type PlayerAction,
  type PlayerSetup,
  type PlayerView,
  type ProtocolErrorCode,
  type RaceId,
  type ValidationResult,
} from '@quadrant-reign/game-core';

/** Zuordnung Token → Imperium eines menschlichen Spielers. */
export interface PlayerRecord {
  token: string;
  empireId: EmpireId;
}

/** Inhalt der Speicherdatei. */
export interface RoomSnapshot {
  format: 1;
  state: GameState;
  players: PlayerRecord[];
}

export interface RoomOptions {
  /** Höchstzahl menschlicher Spieler */
  maxPlayers: number;
  /** Erzeugt ein neues, schwer zu ratendes Token */
  createToken: () => string;
}

export type JoinResult =
  | { ok: true; empireId: EmpireId; token: string; rejoined: boolean }
  | { ok: false; code: ProtocolErrorCode };

/** Namen der KI-Imperien des Servers. */
const AI_NAMES: Record<RaceId, string[]> = {
  terran: ['Terranische Allianz', 'Liga von Sol'],
  drakonid: ['Drakonisches Imperium', 'Klan der Glutschwingen'],
  elonid: ['Elonidischer Bund', 'Rat der Schatten'],
  collective: ['Das Kollektiv', 'Knoten Sieben'],
};

/** KI-Gegner reihum über alle Rassen. */
export function aiPlayers(count: number): PlayerSetup[] {
  const players: PlayerSetup[] = [];
  for (let i = 0; i < count; i++) {
    const race = RACE_IDS[i % RACE_IDS.length]!;
    const names = AI_NAMES[race];
    const round = Math.floor(i / RACE_IDS.length);
    const base = names[round % names.length]!;
    const suffix = round >= names.length ? ` ${round + 1}` : '';
    players.push({ name: `${base}${suffix}`, race, isAI: true });
  }
  return players;
}

export class GameRoom {
  private gameState: GameState;
  private readonly players: PlayerRecord[];

  constructor(
    state: GameState,
    players: readonly PlayerRecord[],
    private readonly options: RoomOptions,
  ) {
    this.gameState = state;
    this.players = [...players];
  }

  /** Neue Partie nur mit KI-Imperien; Menschen treten später bei. */
  static create(seed: number, aiOpponents: number, options: RoomOptions): GameRoom {
    if (aiOpponents < 1) throw new Error('GameRoom.create: mindestens ein KI-Gegner erforderlich');
    return new GameRoom(createInitialState({ seed, players: aiPlayers(aiOpponents) }), [], options);
  }

  static fromSnapshot(snapshot: RoomSnapshot, options: RoomOptions): GameRoom {
    return new GameRoom(snapshot.state, snapshot.players, options);
  }

  get state(): GameState {
    return this.gameState;
  }

  snapshot(): RoomSnapshot {
    return { format: 1, state: this.gameState, players: this.players.map((p) => ({ ...p })) };
  }

  /** IDs aller menschlichen Imperien. */
  playerIds(): EmpireId[] {
    return this.players.map((p) => p.empireId);
  }

  /**
   * Beitritt: mit gültigem Token wird das bestehende Imperium übernommen,
   * sonst wird ein neues angelegt (Name/Rasse werden geprüft).
   */
  join(name: string, race: string, token?: string): JoinResult {
    if (token !== undefined) {
      const known = this.players.find((p) => p.token === token);
      return known ? { ok: true, empireId: known.empireId, token: known.token, rejoined: true } : { ok: false, code: 'UNKNOWN_TOKEN' };
    }
    const cleanName = normalizeEmpireName(name);
    if (!cleanName || !Object.prototype.hasOwnProperty.call(RACES, race)) return { ok: false, code: 'INVALID_NAME' };
    if (this.players.length >= this.options.maxPlayers) return { ok: false, code: 'GAME_FULL' };

    const { state, empireId } = addEmpire(this.gameState, { name: cleanName, race: race as RaceId, isAI: false });
    const record = { token: this.options.createToken(), empireId };
    this.gameState = state;
    this.players.push(record);
    return { ok: true, empireId, token: record.token, rejoined: false };
  }

  /** Prüft und wendet eine Aktion an; das Imperium kommt immer aus der Verbindung. */
  act(empireId: EmpireId, action: PlayerAction): ValidationResult {
    const own = { ...action, empireId } as PlayerAction;
    const result = validateAction(this.gameState, own);
    if (result.ok) this.gameState = applyAction(this.gameState, own);
    return result;
  }

  /** Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. */
  tick(): void {
    this.gameState = advanceTick(runAiTurns(this.gameState));
  }

  view(empireId: EmpireId): PlayerView {
    return getPlayerView(this.gameState, empireId);
  }
}

/** Prüft grob, ob eine gelesene Datei ein passender Spielstand ist. */
export function checkSnapshot(value: unknown): { ok: true; snapshot: RoomSnapshot } | { ok: false; reason: 'corrupt' | 'incompatible' } {
  if (typeof value !== 'object' || value === null) return { ok: false, reason: 'corrupt' };
  const v = value as Partial<RoomSnapshot>;
  if (v.format !== 1 || typeof v.state !== 'object' || v.state === null || !Array.isArray(v.players)) {
    return { ok: false, reason: 'corrupt' };
  }
  if (v.state.version !== STATE_VERSION) return { ok: false, reason: 'incompatible' };
  for (const p of v.players) {
    if (typeof p?.token !== 'string' || typeof p?.empireId !== 'string' || !(p.empireId in v.state.empires)) {
      return { ok: false, reason: 'corrupt' };
    }
  }
  return { ok: true, snapshot: v as RoomSnapshot };
}
