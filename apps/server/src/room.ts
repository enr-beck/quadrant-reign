/**
 * Eine laufende Partie auf dem Server – ohne Netzwerk, damit sie direkt testbar ist.
 * Alle Spielregeln kommen aus game-core; hier wird nur verwaltet, wer welches Imperium steuert.
 */
import {
  abandonEmpire,
  addEmpire,
  adminFieldChanges,
  applyAdminAction,
  AI_EMPIRE_NAMES,
  advanceTick,
  applyAction,
  createInitialState,
  freeAiEmpireName,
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
  type AdminLogEntry,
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
import { randomUUID } from 'node:crypto';
import { AdminLog, checkAdminLog, DEFAULT_ADMIN_LOG_SIZE } from './adminLog';
import { ChatLog, checkChat, DEFAULT_CHAT_HISTORY } from './chat';
import { hashesEqual, hashToken } from './security';

/**
 * Ein menschlicher Spieler: sein Imperium gehört einem Konto (accountId) oder, bei Imperien aus der Zeit
 * vor den Konten, einem Token (gespeichert nur als Hash). Beim Verknüpfen wird das Token ungültig.
 */
export interface PlayerRecord {
  tokenHash: string | null;
  empireId: EmpireId;
  accountId?: number;
}

export const SNAPSHOT_FORMAT = 2;

/** Inhalt der Speicherdatei. */
export interface RoomSnapshot {
  format: typeof SNAPSHOT_FORMAT;
  state: GameState;
  players: PlayerRecord[];
  /** letzte Chatnachrichten; fehlt in Dateien vor Phase 19 */
  chat?: ChatMessage[];
  /** Änderungsprotokoll der Spielleitung; fehlt in Dateien vor Phase 23 */
  adminLog?: AdminLogEntry[];
  /** Kennung der Partie (Protokoll der Angriffe und Spionage); fehlt in Dateien vor Phase 33 */
  matchId?: string;
}

export interface RoomOptions {
  /** Höchstzahl menschlicher Spieler */
  maxPlayers: number;
  /** Erzeugt ein neues, schwer zu ratendes Token */
  createToken: () => string;
  /** gespeicherte Chatnachrichten (Standard DEFAULT_CHAT_HISTORY) */
  chatHistory?: number;
  /** gespeicherte Einträge im Änderungsprotokoll (Standard DEFAULT_ADMIN_LOG_SIZE) */
  adminLogSize?: number;
}

export type AdminResult = { ok: true; entry: AdminLogEntry } | { ok: false; reason: string };

export type ChatResult = { ok: true; message: ChatMessage } | { ok: false; code: ProtocolErrorCode };

export type JoinResult =
  | {
      ok: true;
      empireId: EmpireId;
      /** nur bei Imperien ohne Konto */
      token?: string;
      /** bestehendes Imperium übernommen (auch beim Verknüpfen) */
      rejoined: boolean;
      /** Token-Imperium wurde gerade mit dem Konto verknüpft */
      linked?: boolean;
    }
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
  private readonly adminLogBook: AdminLog;
  /** Kennung der Partie; neu bei jeder neuen Partie, bleibt beim Laden erhalten */
  readonly matchId: string;

  constructor(
    state: GameState,
    players: readonly PlayerRecord[],
    private readonly options: RoomOptions,
    chat: readonly ChatMessage[] = [],
    adminLog: readonly AdminLogEntry[] = [],
    matchId: string = randomUUID(),
  ) {
    this.matchId = matchId;
    this.gameState = state;
    this.players = [...players];
    this.chatLog = new ChatLog(options.chatHistory ?? DEFAULT_CHAT_HISTORY, chat);
    this.adminLogBook = new AdminLog(options.adminLogSize ?? DEFAULT_ADMIN_LOG_SIZE, adminLog);
  }

  /** Neue Partie nur mit KI-Imperien; Menschen treten später bei. */
  static create(seed: number, aiOpponents: number, options: RoomOptions): GameRoom {
    if (aiOpponents < 1) throw new Error('GameRoom.create: mindestens ein KI-Gegner erforderlich');
    return new GameRoom(createInitialState({ seed, players: aiPlayers(aiOpponents) }), [], options);
  }

  static fromSnapshot(snapshot: RoomSnapshot, options: RoomOptions): GameRoom {
    return new GameRoom(snapshot.state, snapshot.players, options, snapshot.chat ?? [], snapshot.adminLog ?? [], snapshot.matchId);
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
      adminLog: this.adminLogBook.entries(),
      matchId: this.matchId,
    };
  }

  /** IDs aller menschlichen Imperien. */
  playerIds(): EmpireId[] {
    return this.players.map((p) => p.empireId);
  }

  /**
   * Ergänzt KI-Imperien, bis jede Rasse mindestens `perRace` davon hat (Reihenfolge RACE_IDS).
   * Sie treten wie späte Spieler bei (Ausgleich aus addEmpire) und zählen nicht gegen maxPlayers.
   * Gibt die neuen Imperien zurück; ohne fehlende KI ändert sich nichts.
   */
  ensureAiPerRace(perRace: number): { empireId: EmpireId; name: string; race: RaceId }[] {
    const added: { empireId: EmpireId; name: string; race: RaceId }[] = [];
    for (const race of RACE_IDS) {
      const present = Object.values(this.gameState.empires).filter((e) => e.isAI && e.race === race).length;
      for (let i = present; i < perRace; i++) {
        const name = freeAiEmpireName(this.gameState, race);
        const { state, empireId } = addEmpire(this.gameState, { name, race, isAI: true });
        this.gameState = state;
        added.push({ empireId, name, race });
      }
    }
    return added;
  }

  /** Spieler zu einem Token (nur Imperien ohne Konto). */
  private byToken(token: string): PlayerRecord | undefined {
    const hash = hashToken(token);
    return this.players.find((p) => p.tokenHash !== null && hashesEqual(p.tokenHash, hash));
  }

  /** Legt ein neues menschliches Imperium an (Name/Rasse werden geprüft). */
  private createEmpire(name: string, race: string, owner: { accountId: number } | { tokenHash: string }): JoinResult & { ok: true } | { ok: false; code: ProtocolErrorCode } {
    const cleanName = normalizeEmpireName(name);
    if (!cleanName || !Object.prototype.hasOwnProperty.call(RACES, race)) return { ok: false, code: 'INVALID_NAME' };
    if (this.players.length >= this.options.maxPlayers) return { ok: false, code: 'GAME_FULL' };
    const { state, empireId } = addEmpire(this.gameState, { name: cleanName, race: race as RaceId, isAI: false });
    this.gameState = state;
    if ('accountId' in owner) this.players.push({ tokenHash: null, empireId, accountId: owner.accountId });
    else this.players.push({ tokenHash: owner.tokenHash, empireId });
    return { ok: true, empireId, rejoined: false };
  }

  /**
   * Beitritt ohne Konto: mit gültigem Token wird das bestehende Imperium übernommen,
   * sonst wird ein neues Token-Imperium angelegt. Der Server lässt neue Imperien nur mit Konto zu
   * (joinAccount); ohne Token wird das hier nur noch von Tests genutzt.
   */
  join(name: string, race: string, token?: string): JoinResult {
    if (token !== undefined) {
      const known = this.byToken(token);
      return known ? { ok: true, empireId: known.empireId, token, rejoined: true } : { ok: false, code: 'UNKNOWN_TOKEN' };
    }
    const newToken = this.options.createToken();
    const result = this.createEmpire(name, race, { tokenHash: hashToken(newToken) });
    return result.ok ? { ...result, token: newToken } : result;
  }

  /** Imperium eines Kontos in dieser Partie oder null. */
  accountEmpire(accountId: number): EmpireId | null {
    return this.players.find((p) => p.accountId === accountId)?.empireId ?? null;
  }

  /**
   * Beitritt mit Konto: Hat das Konto ein Imperium, wird es übernommen. Sonst verknüpft `token` ein
   * Imperium ohne Konto (dessen Token wird ungültig), oder Name und Rasse legen ein neues an.
   */
  joinAccount(accountId: number, name: string, race: string, token?: string): JoinResult {
    const own = this.accountEmpire(accountId);
    if (own !== null) return { ok: true, empireId: own, rejoined: true };
    if (token !== undefined) {
      const hash = hashToken(token);
      const index = this.players.findIndex((p) => p.tokenHash !== null && hashesEqual(p.tokenHash, hash));
      if (index < 0) return { ok: false, code: 'UNKNOWN_TOKEN' };
      const player = this.players[index]!;
      if (player.accountId !== undefined) return { ok: false, code: 'ALREADY_LINKED' };
      this.players[index] = { tokenHash: null, empireId: player.empireId, accountId };
      return { ok: true, empireId: player.empireId, rejoined: true, linked: true };
    }
    return this.createEmpire(name, race, { accountId });
  }

  /**
   * Konto gelöscht: Das Imperium gehört niemandem mehr, die KI übernimmt es unter einem KI-Namen.
   * Seine Chatnachrichten verschwinden, im Änderungsprotokoll steht der neue Name.
   * Gibt das freigegebene Imperium zurück (null, wenn das Konto keins hat).
   */
  releaseAccount(accountId: number): EmpireId | null {
    const index = this.players.findIndex((p) => p.accountId === accountId);
    if (index < 0) return null;
    const { empireId } = this.players[index]!;
    this.players.splice(index, 1);
    this.gameState = abandonEmpire(this.gameState, empireId);
    this.chatLog.removeFrom(empireId);
    this.adminLogBook.rename(empireId, this.gameState.empires[empireId]!.name);
    return empireId;
  }

  /**
   * Imperien, deren Konto es nicht mehr gibt, gibt der Server wie beim Löschen eines Kontos frei (die KI übernimmt).
   * Das passiert, wenn nur der Spielstand aus einer Sicherung zurückgespielt wurde und Konten seitdem gelöscht wurden.
   */
  releaseDeletedAccounts(wasDeleted: (accountId: number) => boolean): { accountId: number; empireId: EmpireId }[] {
    const missing = this.players.filter((p) => p.accountId !== undefined && wasDeleted(p.accountId)).map((p) => p.accountId!);
    return missing.map((accountId) => ({ accountId, empireId: this.releaseAccount(accountId)! }));
  }

  /** Spieldaten eines Imperiums für den Datenexport des Kontos. */
  exportEmpire(empireId: EmpireId): { empire: PlayerView; chat: ChatMessage[]; adminLog: AdminLogEntry[] } {
    return {
      empire: this.view(empireId),
      chat: this.chatLog.messages().filter((m) => m.empireId === empireId),
      adminLog: this.adminLogBook.entries().filter((e) => e.adminId === empireId || e.targetId === empireId),
    };
  }

  /** Prüft und wendet eine Aktion an; das Imperium kommt immer aus der Verbindung. */
  act(empireId: EmpireId, action: PlayerAction): ValidationResult {
    const own = { ...action, empireId } as PlayerAction;
    const result = validateAction(this.gameState, own);
    if (result.ok) this.gameState = applyAction(this.gameState, own);
    return result;
  }

  /**
   * Eingriff der Spielleitung; ob der Absender Admin ist, prüft der Server.
   * Gültige Eingriffe kommen mit altem und neuem Wert je Feld ins Änderungsprotokoll.
   */
  adminAct(adminId: EmpireId, action: AdminAction, at: number): AdminResult {
    const result = validateAdminAction(this.gameState, action);
    if (!result.ok) return result;
    const before = this.gameState;
    const fields = adminFieldChanges(before, action);
    this.gameState = applyAdminAction(before, action);
    const entry = this.adminLogBook.add({
      at,
      tick: before.tick,
      adminId,
      adminName: before.empires[adminId]?.name ?? adminId,
      targetId: action.targetId,
      targetName: before.empires[action.targetId]!.name,
      fields,
    });
    return { ok: true, entry };
  }

  /** Änderungsprotokoll, älteste zuerst. */
  adminLog(): AdminLogEntry[] {
    return this.adminLogBook.entries();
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
    const p = (typeof raw === 'object' && raw !== null ? raw : {}) as { token?: unknown; tokenHash?: unknown; empireId?: unknown; accountId?: unknown };
    if (typeof p.empireId !== 'string' || !Object.prototype.hasOwnProperty.call(state.empires, p.empireId)) {
      return { ok: false, reason: 'corrupt' };
    }
    if (format === 1 && typeof p.token === 'string') {
      players.push({ tokenHash: hashToken(p.token), empireId: p.empireId });
      continue;
    }
    if (format !== SNAPSHOT_FORMAT) return { ok: false, reason: 'corrupt' };
    // Format 2: Token-Hash und/oder Konto (ab Phase 24); mindestens eins von beiden
    const accountId = Number.isSafeInteger(p.accountId) ? (p.accountId as number) : undefined;
    if (p.accountId !== undefined && accountId === undefined) return { ok: false, reason: 'corrupt' };
    const tokenHash = typeof p.tokenHash === 'string' ? p.tokenHash : null;
    if ((p.tokenHash !== null && p.tokenHash !== undefined && tokenHash === null) || (tokenHash === null && accountId === undefined)) {
      return { ok: false, reason: 'corrupt' };
    }
    players.push(accountId === undefined ? { tokenHash, empireId: p.empireId } : { tokenHash, empireId: p.empireId, accountId });
  }
  const chat = checkChat((value as { chat?: unknown }).chat);
  const adminLog = checkAdminLog((value as { adminLog?: unknown }).adminLog);
  const rawMatchId = (value as { matchId?: unknown }).matchId;
  const matchId = typeof rawMatchId === 'string' && rawMatchId.length > 0 ? rawMatchId : undefined;
  return { ok: true, snapshot: { format: SNAPSHOT_FORMAT, state, players, chat, adminLog, ...(matchId ? { matchId } : {}) } };
}
