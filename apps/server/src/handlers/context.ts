/**
 * Gemeinsamer Kontext der Nachrichten-Handler (Phase 87): Verbindungszustand, Spielraum, Datenbanken,
 * Limits und die Bausteine zum Senden und Verteilen. `server.ts` baut ihn einmal je Server auf;
 * die Handler in diesem Ordner sind reine Funktionen über diesem Kontext.
 */
import type { WebSocket } from 'ws';
import type { ClientMessage, EmpireId, ProtocolErrorCode, ServerMessage, WorldInfo, ValidationResult } from '@quadrant-reign/game-core';
import type { Account, AuthService } from '../accounts';
import type { AchievementService } from '../achievements';
import type { FeedbackStore } from '../feedback';
import type { HostilityStore } from '../hostility';
import type { PushService } from '../push';
import type { RequestLog } from '../requestLog';
import type { GameRoom } from '../room';
import type { SeasonAdminOptions } from '../seasonAdmin';
import type { ServerSettings } from '../settings';
import type { StateBroadcaster } from './stateBroadcast';
import type { SlidingWindowLimiter, TokenBucket } from '../security';

/** Zustand einer Verbindung. */
export interface Connection {
  /** null = noch nicht beigetreten */
  empireId: EmpireId | null;
  /** angemeldetes Konto und seine Sitzung; null = ohne Konto */
  account: Account | null;
  session: string | null;
  /** eine Anmeldung wird gerade geprüft (scrypt läuft asynchron) */
  authPending: boolean;
  ip: string;
  bucket: TokenBucket;
  /** eigene, strengere Grenze für Chatnachrichten */
  chatBucket: TokenBucket;
  /** eigene Grenze für Chat-Reaktionen (Phase 118) */
  reactionBucket: TokenBucket;
  /** führt den Verlauf seines Imperiums selbst weiter (Phase 167): bekommt nur neue Messpunkte */
  keepsHistory: boolean;
  /** verworfene Nachrichten in Folge */
  dropped: number;
  /** hat seit dem letzten Ping geantwortet */
  alive: boolean;
  joinTimer: ReturnType<typeof setTimeout> | null;
}

/** Verbindung, die einem Imperium beigetreten ist (nach der Prüfung `needs: 'joined' | 'admin'`). */
export type JoinedConnection = Connection & { empireId: EmpireId };

/** Grenzen je Adresse bzw. für alle zusammen (aus den Sicherheitseinstellungen). */
export interface ServerLimits {
  newEmpires: SlidingWindowLimiter;
  failedLogins: SlidingWindowLimiter;
  newAccounts: SlidingWindowLimiter;
  feedbackPerIp: SlidingWindowLimiter;
  /** alle Verbindungen zusammen: ein Schlüssel für alle */
  feedbackTotal: SlidingWindowLimiter;
}

export interface ServerContext {
  room: GameRoom;
  auth: AuthService;
  /** ohne Datenbank lehnt der Server Feedback ab */
  feedback: FeedbackStore | null;
  /** ohne Datenbank bleiben Protokoll und Berichtsarchiv leer */
  hostility: HostilityStore | null;
  /** Web-Push (Phase 158); null = Server ohne Push */
  push: PushService | null;
  /** Achievements der Konten (Phase 170); null = Server ohne Achievements */
  achievements: AchievementService | null;
  /** Schickt dem Konto seine noch nicht gemeldeten Achievements, sofern es mit dieser Welt verbunden ist. */
  announceAchievements: (accountId: number) => void;
  /** Hat das Konto gerade eine Verbindung zu dieser Welt (beigetreten)? Dann kein Push. */
  accountConnected: (accountId: number) => boolean;
  /** Imperien, deren Konto es gibt, mit diesem Konto (Phase 167) */
  ownedEmpires: () => { account: Account; empireId: EmpireId }[];
  /** ohne Archiv meldet die Season-Übersicht `available: false` */
  seasons: SeasonAdminOptions | null;
  /** Serverversion (`unknown` ohne Angabe) */
  version: string;
  /** Welt dieses Servers (Phase 153); null ohne Weltkonfiguration */
  world: WorldInfo | null;
  /** alle Welten in Anzeigereihenfolge (Phase 153); leer ohne Weltkonfiguration */
  worlds: WorldInfo[];
  /** aktuelle Tickdauer; Admins können sie zur Laufzeit ändern (Phase 100) */
  tickIntervalMs: () => number;
  /** Einstellungen, die Admins zur Laufzeit ändern (Phase 100) */
  settings: ServerSettings;
  clients: Map<WebSocket, Connection>;
  limits: ServerLimits;
  /** kaputte Nachrichten und abgelehnte Aktionen, zusammengefasst im Server-Protokoll (Phase 152) */
  requestLog: RequestLog;
  now: () => number;
  log: (message: string) => void;
  /** Millisekunden bis zum nächsten geplanten Tick */
  msUntilNextTick: () => number;
  /** Admin ist ein angemeldetes Konto aus ADMIN_ACCOUNTS, das einem Imperium beigetreten ist. */
  isAdmin: (conn: Connection) => boolean;
  /** Konto mit Admin-Rechten, auch vor dem Beitritt (Phase 153) */
  isAdminAccount: (account: Account) => boolean;
  /** Imperien von Admin-Konten (Etikett „Admin“ für alle Spieler, Phase 86) */
  adminEmpires: () => EmpireId[];
  /**
   * Neue Season per Admin-Knopf (Phase 125); `by` für das Log. Abgelehnt, wenn sich der alte Stand nicht sichern lässt
   * (Phase 166); sonst läuft `accepted`, bevor alle Verbindungen getrennt werden.
   */
  startNewSeason: (by: string, accepted?: () => void) => ValidationResult;
  /** Ende der Season angekündigt oder aufgehoben: Zeitgeber neu planen und allen SEASON_UPDATE schicken (Phase 90). */
  seasonScheduleChanged: () => void;
  /** Nach jeder Änderung am Spielstand: protokollieren, dann speichern (`urgent` = sofort, sonst gebündelt, Phase 167). */
  changed: (urgent?: boolean) => void;
  send: (socket: WebSocket, message: ServerMessage) => void;
  sendError: (socket: WebSocket, code: ProtocolErrorCode, requestId?: number) => void;
  /** Verteilt Spielersichten und die Übersicht der Admins (Phase 167). */
  state: StateBroadcaster;
  /** Schickt allen verbundenen Admins die aktuelle Übersicht. */
  broadcastAdmin: () => void;
  /** Schickt allen verbundenen Admins das neueste Feedback. */
  broadcastAdminFeedback: () => void;
  /** Phase 137: wie broadcastAdminFeedback, aber nur, wenn sich die Zahl ungelesener Einträge seit dem letzten Senden geändert hat. */
  syncAdminFeedback: () => void;
  /** Schickt allen verbundenen Admins die Server-Einstellungen (Phase 100). */
  broadcastAdminSettings: () => void;
  /** Schickt allen verbundenen Admins die Chat-Meldungen. */
  broadcastAdminChatReports: () => void;
  adminFeedbackMessage: () => ServerMessage | null;
  adminChatReportsMessage: () => ServerMessage;
  /** Eigene Räume und Blockierliste; mit `history` auch den ganzen sichtbaren Verlauf (ersetzt den bisherigen). */
  sendChatState: (socket: WebSocket, empireId: EmpireId, history?: boolean) => void;
  /** Aktualisiert Räume (Mitgliederzahl) bei allen verbundenen Mitgliedern außer `except`. */
  sendRoomMembersState: (channel: string, except: WebSocket) => void;
}

export type ClientMessageType = ClientMessage['type'];
export type MessageOf<T extends ClientMessageType> = Extract<ClientMessage, { type: T }>;

type Result = void | Promise<void>;

/**
 * Eintrag der Verteiltabelle. `needs` prüft der Verteiler vor dem Aufruf an einer Stelle:
 * `joined` antwortet sonst `NOT_JOINED`, `admin` zusätzlich `NOT_ADMIN`.
 */
export type Handler<T extends ClientMessageType> =
  | { needs?: undefined; handle: (ctx: ServerContext, socket: WebSocket, conn: Connection, msg: MessageOf<T>) => Result }
  | { needs: 'joined' | 'admin'; handle: (ctx: ServerContext, socket: WebSocket, conn: JoinedConnection, msg: MessageOf<T>) => Result };

/** Handler für einen Teil der Nachrichtentypen (je Bereich eine Datei). */
export type HandlerTable<T extends ClientMessageType> = { [K in T]: Handler<K> };
