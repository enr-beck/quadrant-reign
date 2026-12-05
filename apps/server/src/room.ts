/**
 * Eine laufende Partie auf dem Server – ohne Netzwerk, damit sie direkt testbar ist.
 * Alle Spielregeln kommen aus game-core; hier wird nur verwaltet, wer welches Imperium steuert.
 */
import {
  addEmpire,
  applyAdminAction,
  AI_EMPIRE_NAMES,
  advanceTick,
  applyAction,
  createInitialState,
  getAdminView,
  getPlayerView,
  migrateState,
  normalizeChatText,
  normalizeEmpireName,
  RACE_IDS,
  RACES,
  runAiTurns,
  validateAction,
  validateAdminAction,
  type AdminAction,
  type AdminView,
  type ChatMessage,
  type EmpireId,
  type GameState,
  type PlayerAction,
  type PlayerSetup,
  type PlayerView,
  type ProtocolErrorCode,
  type RaceId,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import { ChatLog, checkChat, DEFAULT_CHAT_HISTORY } from './chat';
import { hashesEqual, hashToken } from './security';

/** Zuordnung Token → Imperium eines menschlichen Spielers. Gespeichert wird nur der Hash des Tokens. */
export interface PlayerRecord {
  tokenHash: string;
  empireId: EmpireId;
}

export const SNAPSHOT_FORMAT = 2;

/** Inhalt der Speicherdatei. */
export interface RoomSnapshot {
  format: typeof SNAPSHOT_FORMAT;
  state: GameState;
  players: PlayerRecord[];
  /** letzte Chatnachrichten; fehlt in Dateien vor Phase 19 */
  chat?: ChatMessage[];
}

export interface RoomOptions {
  /** Höchstzahl menschlicher Spieler */
  maxPlayers: number;
  /** Erzeugt ein neues, schwer zu ratendes Token */
  createToken: () => string;
  /** gespeicherte Chatnachrichten (Standard DEFAULT_CHAT_HISTORY) */
  chatHistory?: number;
}

export type ChatResult = { ok: true; message: ChatMessage } | { ok: false; code: ProtocolErrorCode };

export type JoinResult =
  | { ok: true; empireId: EmpireId; token: string; rejoined: boolean }
  | { ok: false; code: ProtocolErrorCode };

/** KI-Gegner reihum über alle Rassen. */
export function aiPlayers(count: number): PlayerSetup[] {
  const players: PlayerSetup[] = [];
  for (let i = 0; i < count; i++) {
    const race = RACE_IDS[i % RACE_IDS.length]!;
    const names = AI_EMPIRE_NAMES[race];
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
  private readonly chatLog: ChatLog;

  constructor(
    state: GameState,
    players: readonly PlayerRecord[],
    private readonly options: RoomOptions,
    chat: readonly ChatMessage[] = [],
  ) {
    this.gameState = state;
    this.players = [...players];
    this.chatLog = new ChatLog(options.chatHistory ?? DEFAULT_CHAT_HISTORY, chat);
  }

  /** Neue Partie nur mit KI-Imperien; Menschen treten später bei. */
  static create(seed: number, aiOpponents: number, options: RoomOptions): GameRoom {
    if (aiOpponents < 1) throw new Error('GameRoom.create: mindestens ein KI-Gegner erforderlich');
    return new GameRoom(createInitialState({ seed, players: aiPlayers(aiOpponents) }), [], options);
  }

  static fromSnapshot(snapshot: RoomSnapshot, options: RoomOptions): GameRoom {
    return new GameRoom(snapshot.state, snapshot.players, options, snapshot.chat ?? []);
  }

  get state(): GameState {
    return this.gameState;
  }

  snapshot(): RoomSnapshot {
    return {
      format: SNAPSHOT_FORMAT,
      state: this.gameState,
      players: this.players.map((p) => ({ ...p })),
      chat: this.chatLog.messages(),
    };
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
      const hash = hashToken(token);
      const known = this.players.find((p) => hashesEqual(p.tokenHash, hash));
      return known ? { ok: true, empireId: known.empireId, token, rejoined: true } : { ok: false, code: 'UNKNOWN_TOKEN' };
    }
    const cleanName = normalizeEmpireName(name);
    if (!cleanName || !Object.prototype.hasOwnProperty.call(RACES, race)) return { ok: false, code: 'INVALID_NAME' };
    if (this.players.length >= this.options.maxPlayers) return { ok: false, code: 'GAME_FULL' };

    const { state, empireId } = addEmpire(this.gameState, { name: cleanName, race: race as RaceId, isAI: false });
    const newToken = this.options.createToken();
    this.gameState = state;
    this.players.push({ tokenHash: hashToken(newToken), empireId });
    return { ok: true, empireId, token: newToken, rejoined: false };
  }

  /** Prüft und wendet eine Aktion an; das Imperium kommt immer aus der Verbindung. */
  act(empireId: EmpireId, action: PlayerAction): ValidationResult {
    const own = { ...action, empireId } as PlayerAction;
    const result = validateAction(this.gameState, own);
    if (result.ok) this.gameState = applyAction(this.gameState, own);
    return result;
  }

  /** Eingriff der Spielleitung; ob der Absender Admin ist, prüft der Server. */
  adminAct(action: AdminAction): ValidationResult {
    const result = validateAdminAction(this.gameState, action);
    if (result.ok) this.gameState = applyAdminAction(this.gameState, action);
    return result;
  }

  adminView(): AdminView {
    return getAdminView(this.gameState);
  }

  /** Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. */
  tick(): void {
    this.gameState = advanceTick(runAiTurns(this.gameState));
  }

  /** Chatnachricht eines Spielers; Text bereinigt, Name aus dem Spielstand. */
  chat(empireId: EmpireId, text: string, sentAt: number): ChatResult {
    const clean = normalizeChatText(text);
    const empire = this.gameState.empires[empireId];
    if (!clean || !empire) return { ok: false, code: 'INVALID_CHAT' };
    return { ok: true, message: this.chatLog.add(empireId, empire.name, clean, sentAt) };
  }

  chatHistory(): ChatMessage[] {
    return this.chatLog.messages();
  }

  view(empireId: EmpireId): PlayerView {
    return getPlayerView(this.gameState, empireId);
  }
}

/**
 * Prüft grob, ob eine gelesene Datei ein passender Spielstand ist.
 * Format 1 (bis Phase 5, Tokens im Klartext) wird dabei auf Format 2 (nur Hashes) umgestellt.
 */
export function checkSnapshot(value: unknown): { ok: true; snapshot: RoomSnapshot } | { ok: false; reason: 'corrupt' | 'incompatible' } {
  if (typeof value !== 'object' || value === null) return { ok: false, reason: 'corrupt' };
  const v = value as { format?: unknown; state?: GameState | null; players?: unknown };
  const format = v.format;
  if ((format !== 1 && format !== SNAPSHOT_FORMAT) || typeof v.state !== 'object' || v.state === null || !Array.isArray(v.players)) {
    return { ok: false, reason: 'corrupt' };
  }
  if (typeof v.state.empires !== 'object' || v.state.empires === null) return { ok: false, reason: 'corrupt' };
  const state = migrateState(v.state);
  if (!state) return { ok: false, reason: 'incompatible' };
  const players: PlayerRecord[] = [];
  for (const raw of v.players as unknown[]) {
    const p = (typeof raw === 'object' && raw !== null ? raw : {}) as { token?: unknown; tokenHash?: unknown; empireId?: unknown };
    if (typeof p.empireId !== 'string' || !Object.prototype.hasOwnProperty.call(state.empires, p.empireId)) {
      return { ok: false, reason: 'corrupt' };
    }
    if (format === 1 && typeof p.token === 'string') players.push({ tokenHash: hashToken(p.token), empireId: p.empireId });
    else if (format === SNAPSHOT_FORMAT && typeof p.tokenHash === 'string') players.push({ tokenHash: p.tokenHash, empireId: p.empireId });
    else return { ok: false, reason: 'corrupt' };
  }
  const chat = checkChat((value as { chat?: unknown }).chat);
  return { ok: true, snapshot: { format: SNAPSHOT_FORMAT, state, players, chat } };
}
