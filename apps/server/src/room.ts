/**
 * Eine laufende Partie auf dem Server – ohne Netzwerk, damit sie direkt testbar ist.
 * Alle Spielregeln kommen aus game-core; hier wird nur verwaltet, wer welches Imperium steuert.
 */
import {
  abandonEmpire,
  addEmpire,
  allianceReportsChannel,
  isSelectableEmblem,
  adminFieldChanges,
  applyAdminAction,
  advanceTick,
  applyAction,
  createInitialState,
  aiEmpireNames,
  findAllianceOf,
  getAllianceIntel,
  freeAiEmpireName,
  getAlliances,
  getEmpireScore,
  getVictoryLeader,
  isSeasonWon,
  nextVictoryStreak,
  type VictoryStreak,
  getAdminView,
  getPlayerView,
  migrateState,
  mixEntropy,
  normalizeEmpireName,
  RACE_IDS,
  RACES,
  runAiTurns,
  validateAction,
  validateAdminAction,
  withRules,
  type AdminAction,
  type AdminLogEntry,
  type AdminView,
  type ChatMessage,
  type EmpireId,
  type GameRules,
  type GameState,
  type SharedSpyReport,
  type PlayerAction,
  type SeasonSchedule,
  type PlayerSetup,
  type PlayerView,
  type ProtocolErrorCode,
  type RaceId,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AccountRef } from './accounts';
import { AdminLog, checkAdminLog, DEFAULT_ADMIN_LOG_SIZE } from './adminLog';
import { ChatStore } from './chat';
import { ChatService, type ChatLimits } from './chatService';
import { hashesEqual, hashToken } from './security';

/**
 * Ein menschlicher Spieler: sein Imperium gehört einem Konto (accountId) oder, bei Imperien aus der Zeit
 * vor den Konten, einem Token (gespeichert nur als Hash). Beim Verknüpfen wird das Token ungültig.
 */
export interface PlayerRecord {
  tokenHash: string | null;
  empireId: EmpireId;
  accountId?: number;
  /** Anlagezeitpunkt des Kontos (Phase 167); fehlt in älteren Spielständen, bis der Server ihn beim Start ergänzt */
  accountCreatedAt?: number;
}

/** Gehört das Imperium diesem Konto? Ohne Anlagezeitpunkt (älterer Spielstand) zählt nur die Nummer. */
const ownedBy = (p: PlayerRecord, account: AccountRef): boolean =>
  p.accountId === account.id && (p.accountCreatedAt === undefined || p.accountCreatedAt === account.createdAt);

export const SNAPSHOT_FORMAT = 2;

/** Frischer Zufall, der vor diesem Tick eingemischt wurde (Phase 167). */
export interface TickEntropy {
  /** Tick, der damit berechnet wurde */
  tick: number;
  entropy: number;
}

/** So viele letzte Werte stehen im Spielstand: Damit lässt sich ein Tick aus einer Sicherung nachrechnen. */
export const TICK_ENTROPY_KEEP = 100;

/** Inhalt der Speicherdatei. */
export interface RoomSnapshot {
  format: typeof SNAPSHOT_FORMAT;
  state: GameState;
  players: PlayerRecord[];
  /** Änderungsprotokoll der Spielleitung; fehlt in Dateien vor Phase 23 */
  adminLog?: AdminLogEntry[];
  /** Kennung der Partie (Protokoll der Angriffe und Spionage); fehlt in Dateien vor Phase 33 */
  matchId?: string;
  /** Start der Partie (ms seit 1970, Season-Übersicht); fehlt in Dateien vor Phase 88 */
  startedAt?: number;
  /** angekündigtes Ende der Season (ms seit 1970, Phase 90); fehlt ohne Termin */
  endsAt?: number;
  /** tatsächliches Ende der Season (Phase 90); fehlt, solange sie läuft */
  endedAt?: number;
  /** Phase 125: Start der nächsten Season nach dem Ende; fehlt, wenn sie sofort beim Ende startet */
  nextStartsAt?: number;
  /** Tickdauer wurde in dieser Season geändert (Phase 100); fehlt sonst */
  tickChanged?: true;
  /** Phase 125: laufende Serie der Siegbedingung; fehlt ohne */
  victoryStreak?: VictoryStreak;
  /** Phase 125: Sieger, wenn die Season durch die Siegbedingung endete */
  winnerId?: EmpireId;
  /** Phase 153: Eröffnung der Welt; fehlt, wenn sie offen ist */
  opensAt?: number;
  /** Phase 167: Zufall der letzten Ticks, älteste zuerst; fehlt, solange es keinen gab */
  tickEntropy?: TickEntropy[];
}

/** Reason bzw. Fehlercode, solange die Season beendet ist (Phase 90). */
export const SEASON_ENDED = 'SEASON_ENDED';
/** Ablehnung einer Eröffnung auf einer Welt mit laufender Season (Phase 166) */
export const WORLD_OPENING_RUNNING = 'WORLD_OPENING_RUNNING';

export interface RoomOptions {
  /** Höchstzahl menschlicher Spieler */
  maxPlayers: number;
  /** Erzeugt ein neues, schwer zu ratendes Token */
  createToken: () => string;
  /** Grenzen des Chats (Verlauf je Kanal, Räume je Spieler, Meldungen je Stunde); fehlende Werte nach Standard */
  chatLimits?: Partial<ChatLimits>;
  /** Chat-Datenbank; ohne Angabe eine im Speicher (Tests) */
  chat?: ChatStore;
  /** gespeicherte Einträge im Änderungsprotokoll (Standard DEFAULT_ADMIN_LOG_SIZE) */
  adminLogSize?: number;
  /** Zeitquelle für den Start einer neuen Partie (Standard Date.now) */
  now?: () => number;
  /** Frischer Zufall je Tick als uint32 (Standard: Zufall des Betriebssystems; Tests geben feste Werte vor) */
  tickEntropy?: () => number;
  /** Sekunden je Tick: schätzt den Start alter Spielstände ohne `startedAt` als jetzt − Tick × Tickdauer (Standard 0) */
  tickSeconds?: number;
}

export type AdminResult = { ok: true; entry: AdminLogEntry } | { ok: false; reason: string };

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

const randomEntropy = (): number => randomBytes(4).readUInt32LE(0);

/** KI-Gegner reihum über alle Rassen, mit zufälligen Namen aus dem Seed der Partie (Phase 76). */
export function aiPlayers(seed: number, count: number): PlayerSetup[] {
  const races = Array.from({ length: count }, (_, i) => RACE_IDS[i % RACE_IDS.length]!);
  const names = aiEmpireNames(seed, races);
  return races.map((race, i) => ({ name: names[i]!, race, isAI: true }));
}

export class GameRoom {
  private gameState: GameState;
  private players: PlayerRecord[];
  /** Chat dieser Partie (Kanäle, Räume, Blockieren, Meldungen); neu mit jeder Season (Phase 125) */
  chat: ChatService;
  private readonly chatStore: ChatStore;
  private adminLogBook: AdminLog;
  /** Kennung der Partie; neu bei jeder neuen Partie (auch per `restart`), bleibt beim Laden erhalten */
  matchId: string;
  /** Start der Partie (ms seit 1970); bei alten Spielständen beim ersten Laden geschätzt (Phase 88) */
  startedAt: number;
  /** Phase 125: Siegbedingung in Prozent (Server-Einstellung, 0 = aus), laufende Serie und Sieger */
  private victoryShare = 0;
  /** Phase 125: Start der nächsten Season nach dem Ende (ms seit 1970); null = sofort beim Ende */
  private nextStart: number | null;
  /** Phase 153: Eröffnung der Welt (ms seit 1970); null = offen */
  private opening: number | null;
  private victoryStreak: VictoryStreak | null;
  private winnerId: EmpireId | null;
  /** Serie vor dem letzten updateVictory (für victoryChanged) */
  private previousStreak: VictoryStreak | null = null;
  private plannedEnd: number | null;
  private endTime: number | null;
  private tickDurationChanged: boolean;
  /** Höchstzahl menschlicher Spieler; ändert sich mit den Admin-Einstellungen (Phase 100) */
  private maxPlayers: number;
  /** Ab dieser Ereignis-ID sind Angriffswarnungen noch nicht in den Allianz-Kanal gemeldet (Phase 124) */
  private noticedEventId: number;
  /** Schon gemeldete geteilte Aufklärung (Phase 148): Speicher beim letzten Aufruf von postAllyNotices */
  private noticedIntel: readonly SharedSpyReport[];
  /** Zufall der letzten Ticks (Phase 167) */
  private tickEntropy: TickEntropy[];

  constructor(
    state: GameState,
    players: readonly PlayerRecord[],
    private readonly options: RoomOptions,
    adminLog: readonly AdminLogEntry[] = [],
    matchId: string = randomUUID(),
    startedAt?: number,
    season: { endsAt?: number; endedAt?: number; nextStartsAt?: number; tickChanged?: boolean; victoryStreak?: VictoryStreak; winnerId?: EmpireId; opensAt?: number; tickEntropy?: TickEntropy[] } = {},
  ) {
    this.nextStart = season.nextStartsAt ?? null;
    this.opening = season.opensAt ?? null;
    this.tickEntropy = [...(season.tickEntropy ?? [])];
    this.victoryStreak = season.victoryStreak ?? null;
    this.winnerId = season.winnerId ?? null;
    this.matchId = matchId;
    this.tickDurationChanged = season.tickChanged === true;
    this.maxPlayers = options.maxPlayers;
    this.plannedEnd = season.endsAt ?? null;
    this.endTime = season.endedAt ?? null;
    this.startedAt = startedAt ?? (options.now ?? Date.now)() - state.tick * (options.tickSeconds ?? 0) * 1000;
    this.gameState = state;
    this.noticedEventId = state.nextEventId;
    this.noticedIntel = getAllianceIntel(state);
    this.players = [...players];
    this.chatStore = options.chat ?? ChatStore.open(':memory:');
    this.chat = this.createChat(matchId);
    this.adminLogBook = new AdminLog(options.adminLogSize ?? DEFAULT_ADMIN_LOG_SIZE, adminLog);
  }

  private createChat(matchId: string): ChatService {
    return new ChatService(
      this.chatStore,
      matchId,
      (id) => {
        const empire = this.gameState.empires[id];
        if (!empire) return null;
        const allianceId = findAllianceOf(getAlliances(this.gameState), id)?.id;
        return { name: empire.name, isAI: empire.isAI, ...(allianceId !== undefined ? { allianceId } : {}) };
      },
      this.options.chatLimits,
    );
  }

  /**
   * Neue Season im laufenden Server (Phase 125, Admin-Knopf): neue Partie nur mit KI-Imperien, neue Kennung, ohne
   * Spieler, Termin, Sieger und Änderungsprotokoll. Chat und Archiv der alten Partie bleiben in den Datenbanken.
   * Grenzen des Chats bleiben wie zuletzt eingestellt.
   */
  restart(seed: number, aiOpponents: number, at: number): void {
    if (aiOpponents < 1) throw new Error('GameRoom.restart: mindestens ein KI-Gegner erforderlich');
    const limits = this.chat.currentLimits();
    this.gameState = createInitialState({ seed, players: aiPlayers(seed, aiOpponents) });
    this.players = [];
    this.matchId = randomUUID();
    this.startedAt = at;
    this.plannedEnd = null;
    this.endTime = null;
    this.nextStart = null;
    this.opening = null;
    this.tickEntropy = [];
    this.tickDurationChanged = false;
    this.victoryStreak = null;
    this.winnerId = null;
    this.noticedEventId = this.gameState.nextEventId;
    this.noticedIntel = getAllianceIntel(this.gameState);
    this.chat = this.createChat(this.matchId);
    this.chat.setLimits(limits);
    this.adminLogBook = new AdminLog(this.options.adminLogSize ?? DEFAULT_ADMIN_LOG_SIZE, []);
  }

  /** Hat sich die Serie beim letzten updateVictory geändert (neu, anderer Führender oder beendet)? */
  victoryChanged(): boolean {
    return this.previousStreak !== this.victoryStreak;
  }

  /**
   * Regel-Einstellungen in den Spielstand schreiben (Phase 127, `GameState.rules`); bei beendeter Season bleibt der
   * archivierte Stand unverändert. Gibt true zurück, wenn sich der Spielstand geändert hat.
   */
  setRules(rules: GameRules): boolean {
    const current = this.gameState.rules ?? {};
    const keys = Object.keys(rules) as (keyof GameRules)[];
    if (this.ended || keys.every((key) => current[key] === rules[key])) return false;
    this.gameState = withRules(this.gameState, rules);
    return true;
  }

  /** Siegbedingung ein- oder ausschalten (Prozent, 0 = aus); beim Ausschalten endet eine laufende Serie. */
  setVictoryShare(percent: number): void {
    this.victoryShare = percent;
    if (percent === 0) this.victoryStreak = null;
  }

  /**
   * Nach einem Tick (Phase 125): Serie des Führenden fortschreiben; gibt den Sieger zurück, sobald er die Schwelle
   * lange genug gehalten hat (der Server beendet dann die Season), sonst null.
   */
  updateVictory(): EmpireId | null {
    if (this.ended) return null;
    this.previousStreak = this.victoryStreak;
    const empires = Object.values(this.gameState.empires).map((e) => ({ id: e.id, score: getEmpireScore(e) }));
    this.victoryStreak = nextVictoryStreak(this.victoryStreak, getVictoryLeader(empires), this.gameState.tick, this.victoryShare);
    return isSeasonWon(this.victoryStreak, this.gameState.tick) ? this.victoryStreak.empireId : null;
  }

  /** Neue Partie nur mit KI-Imperien; Menschen treten später bei. */
  static create(seed: number, aiOpponents: number, options: RoomOptions): GameRoom {
    if (aiOpponents < 1) throw new Error('GameRoom.create: mindestens ein KI-Gegner erforderlich');
    return new GameRoom(createInitialState({ seed, players: aiPlayers(seed, aiOpponents) }), [], options);
  }

  static fromSnapshot(snapshot: RoomSnapshot, options: RoomOptions): GameRoom {
    return new GameRoom(snapshot.state, snapshot.players, options, snapshot.adminLog ?? [], snapshot.matchId, snapshot.startedAt, {
      ...(snapshot.endsAt !== undefined ? { endsAt: snapshot.endsAt } : {}),
      ...(snapshot.endedAt !== undefined ? { endedAt: snapshot.endedAt } : {}),
      ...(snapshot.nextStartsAt !== undefined ? { nextStartsAt: snapshot.nextStartsAt } : {}),
      ...(snapshot.opensAt !== undefined ? { opensAt: snapshot.opensAt } : {}),
      ...(snapshot.tickEntropy ? { tickEntropy: snapshot.tickEntropy } : {}),
      ...(snapshot.tickChanged ? { tickChanged: true } : {}),
      ...(snapshot.victoryStreak ? { victoryStreak: snapshot.victoryStreak } : {}),
      ...(snapshot.winnerId !== undefined ? { winnerId: snapshot.winnerId } : {}),
    });
  }

  get state(): GameState {
    return this.gameState;
  }

  snapshot(): RoomSnapshot {
    return {
      format: SNAPSHOT_FORMAT,
      state: this.gameState,
      players: this.players.map((p) => ({ ...p })),
      adminLog: this.adminLogBook.entries(),
      matchId: this.matchId,
      startedAt: this.startedAt,
      ...(this.plannedEnd !== null ? { endsAt: this.plannedEnd } : {}),
      ...(this.endTime !== null ? { endedAt: this.endTime } : {}),
      ...(this.nextStart !== null ? { nextStartsAt: this.nextStart } : {}),
      ...(this.opening !== null ? { opensAt: this.opening } : {}),
      ...(this.tickEntropy.length > 0 ? { tickEntropy: [...this.tickEntropy] } : {}),
      ...(this.tickDurationChanged ? { tickChanged: true as const } : {}),
      ...(this.victoryStreak ? { victoryStreak: this.victoryStreak } : {}),
      ...(this.winnerId !== null ? { winnerId: this.winnerId } : {}),
    };
  }

  /** Tickdauer wurde in dieser Season geändert (Season-Archiv zeigt sie dann als „geändert“, Phase 100). */
  get tickChanged(): boolean {
    return this.tickDurationChanged;
  }

  /** Tickdauer geändert: für die laufende Season festhalten; nach dem Ende nicht mehr. */
  markTickChanged(): void {
    if (!this.ended) this.tickDurationChanged = true;
  }

  /** Höchstzahl menschlicher Spieler ändern; wer schon beigetreten ist, bleibt (Phase 100). */
  setMaxPlayers(max: number): void {
    this.maxPlayers = max;
  }

  /** Angekündigtes und tatsächliches Ende der Season (Phase 90). */
  get season(): SeasonSchedule {
    return {
      endsAt: this.plannedEnd,
      endedAt: this.endTime,
      startedAt: this.startedAt,
      ...(this.nextStart !== null ? { nextStartsAt: this.nextStart } : {}),
      ...(this.victoryShare > 0 && !this.ended ? { victoryShare: this.victoryShare } : {}),
      ...(this.victoryStreak && !this.ended ? { victoryStreak: this.victoryStreak } : {}),
      ...(this.winnerId !== null ? { winnerId: this.winnerId } : {}),
      ...(this.opening !== null ? { opensAt: this.opening } : {}),
    };
  }

  /** Season beendet: keine Ticks, keine Aktionen, keine neuen Imperien; Ansehen, Chat und Berichte gehen weiter. */
  get ended(): boolean {
    return this.endTime !== null;
  }

  /**
   * Ende ankündigen, verschieben oder (null) aufheben; nach dem Ende nicht mehr. Die Prüfung der Zeitpunkte macht der
   * Server. `nextStartsAt` (Phase 125): Start der nächsten Season nach dem Ende, null = sofort beim Ende.
   */
  scheduleEnd(endsAt: number | null, nextStartsAt: number | null = null): ValidationResult {
    if (this.ended) return { ok: false, reason: SEASON_ENDED };
    this.plannedEnd = endsAt;
    this.nextStart = nextStartsAt;
    return { ok: true };
  }

  /**
   * Start der nächsten Season nach dem Ende (Phase 125); null = sofort beim Ende. Bei einer Season, die schon vor
   * Phase 125 ohne Termin endete, ebenfalls null: sie bleibt eingefroren, bis der Admin eine neue startet.
   */
  get nextStartsAt(): number | null {
    return this.nextStart;
  }

  /**
   * Eröffnung der Welt (Phase 153): bis dahin keine Ticks, neue Imperien nur für Admins (prüft der Server); zur Eröffnung
   * legt der Server eine frische Season an. null = offen.
   */
  get opensAt(): number | null {
    return this.opening;
  }

  /**
   * Eröffnung setzen, verschieben oder (null) aufheben; nicht in einer beendeten Season. Neu planen geht nur, solange die
   * Season nicht läuft (Phase 166), denn zur Eröffnung startet eine frische: noch kein Tick und keine Imperien von
   * Spielern außer denen in `setupEmpires` (Admins beim Einrichten). Zeitpunkte prüft der Server.
   */
  setOpening(at: number | null, setupEmpires: readonly EmpireId[] = []): ValidationResult {
    if (this.ended) return { ok: false, reason: SEASON_ENDED };
    const running = this.opening === null && (this.gameState.tick > 0 || this.players.some((p) => !setupEmpires.includes(p.empireId)));
    if (at !== null && running) return { ok: false, reason: WORLD_OPENING_RUNNING };
    this.opening = at;
    return { ok: true };
  }

  /** Eröffnungstermin erreicht (Phase 153). */
  openingDue(now: number): boolean {
    return this.opening !== null && now >= this.opening;
  }

  /** Pause nach dem Ende vorbei (Phase 125): die Season ist beendet und der geplante Start erreicht. */
  restartDue(now: number): boolean {
    return this.ended && this.nextStart !== null && now >= this.nextStart;
  }

  /** Start der nächsten Season nach dem Ende festlegen oder verschieben (Phase 166: der alte Stand ist noch nicht gesichert). */
  setNextStart(at: number): void {
    if (this.ended) this.nextStart = at;
  }

  /** Das angekündigte Ende ist erreicht (`now` ≥ `endsAt`), die Season aber noch nicht beendet. */
  endDue(now: number): boolean {
    return !this.ended && this.plannedEnd !== null && now >= this.plannedEnd;
  }

  /** Season beenden: die Welt bleibt eingefroren, bis die nächste Season startet (sofort, zum Termin oder per Admin-Knopf). */
  end(at: number, winnerId?: EmpireId): void {
    if (this.ended) return;
    this.endTime = at;
    if (winnerId !== undefined) this.winnerId = winnerId;
  }

  /** IDs aller menschlichen Imperien. */
  playerIds(): EmpireId[] {
    return this.players.map((p) => p.empireId);
  }

  /** Anzahl aller KI-Imperien der Partie (Start-KIs und je Rasse ergänzte). */
  aiEmpireCount(): number {
    return Object.values(this.gameState.empires).filter((e) => e.isAI).length;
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

  /**
   * Legt ein neues menschliches Imperium an (Name, Rasse und Wappen werden geprüft).
   * Ohne Wappen vergibt addEmpire ein Zufallswappen; danach ist es im Match nicht mehr änderbar (Phase 67).
   */
  private createEmpire(name: string, race: string, owner: { account: AccountRef } | { tokenHash: string }, emblem?: unknown): JoinResult & { ok: true } | { ok: false; code: ProtocolErrorCode } {
    if (this.ended) return { ok: false, code: SEASON_ENDED };
    const cleanName = normalizeEmpireName(name);
    if (!cleanName || !Object.prototype.hasOwnProperty.call(RACES, race)) return { ok: false, code: 'INVALID_NAME' };
    // 0.99.0: neu gewählte Wappen brauchen genug Kontrast (gespeicherte bleiben gültig)
    if (emblem !== undefined && !isSelectableEmblem(emblem)) return { ok: false, code: 'INVALID_EMBLEM' };
    if (this.players.length >= this.maxPlayers) return { ok: false, code: 'GAME_FULL' };
    const { state, empireId } = addEmpire(this.gameState, { name: cleanName, race: race as RaceId, isAI: false, ...(emblem !== undefined ? { emblem } : {}) });
    this.gameState = state;
    if ('account' in owner) this.players.push({ tokenHash: null, empireId, accountId: owner.account.id, accountCreatedAt: owner.account.createdAt });
    else this.players.push({ tokenHash: owner.tokenHash, empireId });
    return { ok: true, empireId, rejoined: false };
  }

  /**
   * Beitritt ohne Konto: mit gültigem Token wird das bestehende Imperium übernommen,
   * sonst wird ein neues Token-Imperium angelegt. Der Server lässt neue Imperien nur mit Konto zu
   * (joinAccount); ohne Token wird das hier nur noch von Tests genutzt.
   */
  join(name: string, race: string, token?: string, emblem?: unknown): JoinResult {
    if (token !== undefined) {
      const known = this.byToken(token);
      return known ? { ok: true, empireId: known.empireId, token, rejoined: true } : { ok: false, code: 'UNKNOWN_TOKEN' };
    }
    const newToken = this.options.createToken();
    const result = this.createEmpire(name, race, { tokenHash: hashToken(newToken) }, emblem);
    return result.ok ? { ...result, token: newToken } : result;
  }

  /** Imperien mit Konto und wem sie gehören; ob es das Konto noch gibt, prüft der Aufrufer (`ownedBy` wie beim Beitritt). */
  accountEmpires(): { accountId: number; accountCreatedAt?: number; empireId: EmpireId }[] {
    return this.players.flatMap((p) =>
      p.accountId === undefined
        ? []
        : [{ accountId: p.accountId, ...(p.accountCreatedAt === undefined ? {} : { accountCreatedAt: p.accountCreatedAt }), empireId: p.empireId }],
    );
  }

  /** Imperien, deren Konto es gibt, mit diesem Konto (Phase 167). */
  ownedEmpires<T extends AccountRef>(find: (accountId: number) => T | null): { account: T; empireId: EmpireId }[] {
    return this.players.flatMap((p) => {
      const account = p.accountId === undefined ? null : find(p.accountId);
      return account !== null && ownedBy(p, account) ? [{ account, empireId: p.empireId }] : [];
    });
  }

  /** Ergänzt fehlende Anlagezeitpunkte aus der Kontendatenbank (Spielstände vor Phase 167); true, wenn sich etwas geändert hat. */
  completeAccounts(createdAt: (accountId: number) => number | null): boolean {
    let changed = false;
    this.players = this.players.map((p) => {
      const at = p.accountId === undefined || p.accountCreatedAt !== undefined ? null : createdAt(p.accountId);
      if (at === null) return p;
      changed = true;
      return { ...p, accountCreatedAt: at };
    });
    return changed;
  }

  /** Imperium eines Kontos in dieser Partie oder null. */
  accountEmpire(account: AccountRef): EmpireId | null {
    return this.players.find((p) => ownedBy(p, account))?.empireId ?? null;
  }

  /**
   * Beitritt mit Konto: Hat das Konto ein Imperium, wird es übernommen. Sonst verknüpft `token` ein
   * Imperium ohne Konto (dessen Token wird ungültig), oder Name und Rasse legen ein neues an.
   */
  joinAccount(account: AccountRef, name: string, race: string, token?: string, emblem?: unknown): JoinResult {
    const own = this.accountEmpire(account);
    if (own !== null) return { ok: true, empireId: own, rejoined: true };
    if (token !== undefined) {
      const hash = hashToken(token);
      const index = this.players.findIndex((p) => p.tokenHash !== null && hashesEqual(p.tokenHash, hash));
      if (index < 0) return { ok: false, code: 'UNKNOWN_TOKEN' };
      const player = this.players[index]!;
      if (player.accountId !== undefined) return { ok: false, code: 'ALREADY_LINKED' };
      this.players[index] = { tokenHash: null, empireId: player.empireId, accountId: account.id, accountCreatedAt: account.createdAt };
      return { ok: true, empireId: player.empireId, rejoined: true, linked: true };
    }
    return this.createEmpire(name, race, { account }, emblem);
  }

  /**
   * Konto gelöscht: Das Imperium gehört niemandem mehr, die KI übernimmt es unter einem KI-Namen.
   * Seine Chatnachrichten, Raummitgliedschaften und Blockierungen verschwinden, im Änderungsprotokoll steht der neue Name.
   * Gibt das freigegebene Imperium zurück (null, wenn das Konto keins hat).
   */
  releaseAccount(account: AccountRef): EmpireId | null {
    return this.releasePlayer((p) => ownedBy(p, account))?.empireId ?? null;
  }

  private releasePlayer(match: (p: PlayerRecord) => boolean): PlayerRecord | null {
    const index = this.players.findIndex(match);
    if (index < 0) return null;
    const player = this.players[index]!;
    const { empireId } = player;
    this.players.splice(index, 1);
    this.gameState = abandonEmpire(this.gameState, empireId);
    this.chat.removeEmpire(empireId);
    this.adminLogBook.rename(empireId, this.gameState.empires[empireId]!.name);
    return player;
  }

  /**
   * Imperien, deren Konto gelöscht wurde, gibt der Server wie beim Löschen eines Kontos frei (die KI übernimmt).
   * Das passiert, wenn nur der Spielstand aus einer Sicherung zurückgespielt wurde und Konten seitdem gelöscht wurden.
   */
  releaseDeletedAccounts(wasDeleted: (accountId: number, createdAt?: number) => boolean): { accountId: number; empireId: EmpireId }[] {
    const deleted = this.players.filter((p) => p.accountId !== undefined && wasDeleted(p.accountId, p.accountCreatedAt));
    for (const player of deleted) this.releasePlayer((p) => p === player);
    return deleted.map((p) => ({ accountId: p.accountId!, empireId: p.empireId }));
  }

  /** Spieldaten eines Imperiums für den Datenexport des Kontos. */
  exportEmpire(empireId: EmpireId): { empire: PlayerView; adminLog: AdminLogEntry[] } & ReturnType<ChatService['exportFor']> {
    return {
      empire: this.view(empireId),
      ...this.chat.exportFor(empireId),
      adminLog: this.adminLogBook.entries().filter((e) => e.adminId === empireId || e.targetId === empireId),
    };
  }

  /** Prüft und wendet eine Aktion an; das Imperium kommt immer aus der Verbindung. */
  act(empireId: EmpireId, action: PlayerAction): ValidationResult {
    if (this.ended) return { ok: false, reason: SEASON_ENDED };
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
    if (this.ended) return { ok: false, reason: SEASON_ENDED };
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

  /**
   * Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. Vorher kommt frischer Zufall in den
   * Generator (Phase 167); die Werte stehen im Spielstand, damit ein Tick nachrechenbar bleibt.
   */
  tick(): void {
    if (this.ended) return;
    const entropy = (this.options.tickEntropy ?? randomEntropy)() >>> 0;
    this.gameState = advanceTick(runAiTurns({ ...this.gameState, rng: mixEntropy(this.gameState.rng, entropy) }));
    this.tickEntropy = [...this.tickEntropy, { tick: this.gameState.tick, entropy }].slice(-TICK_ENTROPY_KEEP);
  }

  view(empireId: EmpireId): PlayerView {
    return getPlayerView(this.gameState, empireId);
  }

  /**
   * Phase 124: Neue Kämpfe gegen Allianzmitglieder (Ereignis ALLY_COMBAT) als Systemnachricht in den Berichte-Kanal der Allianz,
   * eine je Kampf. Jeder Verbündete des Ziels bekommt ein eigenes Ereignis; ein Kampf endet, sobald ein Empfänger
   * wieder vorkommt (zwei Kämpfe im selben Tick). Gibt die neuen Nachrichten zurück; jeder Kampf wird nur einmal gemeldet.
   * Phase 128: Ebenso entdeckte Flotten auf dem Weg zu einem Mitglied (THREAT_SPOTTED mit Allianz, ein Ereignis je Flotte).
   * Phase 148: Ebenso neu geteilte Aufklärung (neue Einträge in `allianceIntel`, per Häkchen oder nachträglich).
   */
  postAllyNotices(now: number): ChatMessage[] {
    const messages: ChatMessage[] = [];
    const recipients = new Map<string, Set<EmpireId>>();
    for (const event of this.gameState.events) {
      if (event.id < this.noticedEventId) continue;
      if (event.type === 'THREAT_SPOTTED' && event.allianceId !== undefined && !this.gameState.empires[event.targetId]?.isAI) {
        const threat = {
          kind: 'allyThreat' as const,
          targetId: event.targetId,
          attackerId: event.attackerId,
          spotterId: event.spotterId,
          arrivalTick: event.arrivalTick,
          ...(event.mission ? { mission: event.mission } : {}),
        };
        messages.push(this.chat.system(allianceReportsChannel(event.allianceId), threat, now));
        continue;
      }
      if (event.type !== 'ALLY_COMBAT') continue;
      // KI-Allianzen (Phase 127) haben niemanden, der den Kanal liest
      if (this.gameState.empires[event.targetId]?.isAI) continue;
      const key = `${event.allianceId}:${event.targetId}:${event.attackerId ?? ''}:${event.tick}`;
      const seen = recipients.get(key);
      if (seen && !seen.has(event.empireId)) {
        seen.add(event.empireId);
        continue;
      }
      recipients.set(key, new Set([event.empireId]));
      const notice = { kind: 'allyCombat' as const, targetId: event.targetId, attackerId: event.attackerId, tick: event.tick, attackerWon: event.attackerWon };
      messages.push(this.chat.system(allianceReportsChannel(event.allianceId), notice, now));
    }
    this.noticedEventId = this.gameState.nextEventId;
    const intel = getAllianceIntel(this.gameState);
    if (intel !== this.noticedIntel) {
      const known = new Set(this.noticedIntel.map((x) => `${x.allianceId}:${x.eventId}`));
      for (const x of intel) {
        if (known.has(`${x.allianceId}:${x.eventId}`) || this.gameState.empires[x.sharedBy]?.isAI) continue;
        const notice = { kind: 'allyReport' as const, sharedBy: x.sharedBy, targetId: x.report.targetId, tick: x.tick, eventId: x.eventId };
        messages.push(this.chat.system(allianceReportsChannel(x.allianceId), notice, now));
      }
      this.noticedIntel = intel;
    }
    return messages;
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
    const p = (typeof raw === 'object' && raw !== null ? raw : {}) as { token?: unknown; tokenHash?: unknown; empireId?: unknown; accountId?: unknown; accountCreatedAt?: unknown };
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
    const accountCreatedAt = Number.isSafeInteger(p.accountCreatedAt) ? { accountCreatedAt: p.accountCreatedAt as number } : {};
    players.push(accountId === undefined ? { tokenHash, empireId: p.empireId } : { tokenHash, empireId: p.empireId, accountId, ...accountCreatedAt });
  }
  const adminLog = checkAdminLog((value as { adminLog?: unknown }).adminLog);
  const rawMatchId = (value as { matchId?: unknown }).matchId;
  const matchId = typeof rawMatchId === 'string' && rawMatchId.length > 0 ? rawMatchId : undefined;
  const rawStartedAt = (value as { startedAt?: unknown }).startedAt;
  const startedAt = typeof rawStartedAt === 'number' && Number.isFinite(rawStartedAt) ? rawStartedAt : undefined;
  const time = (raw: unknown) => (typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined);
  const endsAt = time((value as { endsAt?: unknown }).endsAt);
  const endedAt = time((value as { endedAt?: unknown }).endedAt);
  const nextStartsAt = time((value as { nextStartsAt?: unknown }).nextStartsAt);
  const opensAt = time((value as { opensAt?: unknown }).opensAt);
  // Phase 167: nur fürs Nachrechnen; Ungültiges fällt still weg
  const rawEntropy = (value as { tickEntropy?: unknown }).tickEntropy;
  const tickEntropy = (Array.isArray(rawEntropy) ? (rawEntropy as Partial<TickEntropy>[]) : []).flatMap((e) =>
    Number.isSafeInteger(e?.tick) && Number.isSafeInteger(e?.entropy) ? [{ tick: e.tick!, entropy: e.entropy! }] : [],
  );
  const tickChanged = (value as { tickChanged?: unknown }).tickChanged === true;
  // Phase 125: Serie der Siegbedingung und Sieger; Ungültiges fällt still weg
  const rawStreak = (value as { victoryStreak?: unknown }).victoryStreak as { empireId?: unknown; since?: unknown } | undefined;
  const victoryStreak =
    rawStreak && typeof rawStreak.empireId === 'string' && Number.isInteger(rawStreak.since) ? { empireId: rawStreak.empireId, since: rawStreak.since as number } : undefined;
  const rawWinner = (value as { winnerId?: unknown }).winnerId;
  const winnerId = typeof rawWinner === 'string' ? rawWinner : undefined;
  return {
    ok: true,
    snapshot: {
      format: SNAPSHOT_FORMAT,
      state,
      players,
      adminLog,
      ...(matchId ? { matchId } : {}),
      ...(startedAt !== undefined ? { startedAt } : {}),
      ...(endsAt !== undefined ? { endsAt } : {}),
      ...(endedAt !== undefined ? { endedAt } : {}),
      ...(nextStartsAt !== undefined ? { nextStartsAt } : {}),
      ...(opensAt !== undefined ? { opensAt } : {}),
      ...(tickEntropy.length > 0 ? { tickEntropy } : {}),
      ...(tickChanged ? { tickChanged: true as const } : {}),
      ...(victoryStreak ? { victoryStreak } : {}),
      ...(winnerId !== undefined ? { winnerId } : {}),
    },
  };
}
