/**
 * Online-Modus ohne React und ohne Netzwerk: Verbindungszustand als Reducer,
 * gespeicherte Zugangsdaten und Hilfsfunktionen. Der Hook useOnlineGame verdrahtet das mit dem WebSocket.
 */
import {
  CLOSE_CODE_ACCOUNT_DELETED,
  CLOSE_CODE_REPLACED,
  PROTOCOL_VERSION,
  type AccountRequestKind,
  type AccountSeason,
  type AdminLogEntry,
  type AdminView,
  type ChatBlockedEmpire,
  type ChatMessage,
  type ChatReport,
  type ChatRoomInfo,
  type ClientMessage,
  type EmpireId,
  type FeedbackEntry,
  type GameEvent,
  type HostileLogEntry,
  type Empire,
  type PlayerView,
  type ProtocolErrorCode,
  type RaceId,
  type SeasonSchedule,
  type ServerMessage,
  appendHistory,
  type ServerSettingsView,
  type ValidationResult,
  type Emblem,
} from '@quadrant-reign/game-core';
import type { AchievementProgress, EarnedTier } from './achievements';
import { applyReactions, keepJoinedRooms, mergeChat } from './chat';
import { sameServer } from './worlds';
import { trySetItem, type StorageLike } from './persistence';

// ---------------------------------------------------------------------------
// Gespeicherte Zugangsdaten
// ---------------------------------------------------------------------------

export const ONLINE_KEY = 'quadrant-reign.online';

/**
 * Zugang zu einem Server: Sitzung eines Kontos (ersetzt das Passwort, das nie gespeichert wird)
 * und/oder Token eines Imperiums ohne Konto aus der Zeit vor den Konten.
 */
export interface OnlineRecord {
  url: string;
  /** true = laufende Partie; seit Phase 165 verbindet die Seite einer Welt immer, der Wert zählt nur noch für ältere Fassungen und die erste Weiterleitung */
  active: boolean;
  session: string | null;
  username: string | null;
  /** Imperium ohne Konto: Token zum Wiederverbinden bzw. zum Übernehmen in ein Konto */
  token: string | null;
  /** Imperium des Tokens */
  playerId: EmpireId | null;
  /** Name des zuletzt gespielten Imperiums (Anzeige) */
  name: string | null;
}

/**
 * DAUERHAFTER VERTRAG (Phase 165): Alle Welten teilen sich diesen Eintrag, ihre Oberflächen laufen aber auf verschiedenen
 * Versionen. Felder dürfen nur dazukommen, nie umbenannt, entfernt oder umgedeutet werden (`online.test.ts`). Felder
 * einer neueren Version zur selben Sitzung bleiben beim Speichern stehen.
 */
export function saveOnlineRecord(storage: StorageLike, record: OnlineRecord): void {
  let unknown: Record<string, unknown> = {};
  try {
    const stored: unknown = JSON.parse(storage.getItem(ONLINE_KEY) ?? 'null');
    if (typeof stored === 'object' && stored !== null && (stored as OnlineRecord).session === record.session) unknown = { ...stored };
  } catch {
    // defekt → überschreiben
  }
  // Speicher voll oder gesperrt: nach dem Neuladen muss man sich dann neu anmelden
  trySetItem(storage, ONLINE_KEY, JSON.stringify({ ...unknown, ...record }));
}

/** Darf der Spieler die Serveradresse selbst wählen? Nur mit VITE_SERVER_SELECTION=true (Browser-Tests mit eigenen Servern). */
export function serverSelectionEnabled(env: { VITE_SERVER_SELECTION?: string }): boolean {
  return env.VITE_SERVER_SELECTION === 'true';
}

/**
 * Gespeicherte Anmeldung nur für den festen Server: Ohne Serverwahl gehört eine Anmeldung bei einem anderen Server
 * (z. B. einem früheren Tunnel) nicht mehr zum Spiel – sonst würde der Client dorthin weiter verbinden.
 * Seit Phase 153 zählt jede Welt des festen Servers dazu (gleicher Rechner, anderer Pfad).
 */
export function recordForServer(record: OnlineRecord | null, fixedUrl: string | null): OnlineRecord | null {
  return record && fixedUrl !== null && record.url !== fixedUrl && !sameServer(record.url, fixedUrl) ? null : record;
}

export function clearOnlineRecord(storage: StorageLike): void {
  storage.removeItem(ONLINE_KEY);
}

export function loadOnlineRecord(storage: StorageLike): OnlineRecord | null {
  const raw = storage.getItem(ONLINE_KEY);
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof OnlineRecord, unknown>>;
    const str = (x: unknown) => (typeof x === 'string' ? x : null);
    const record: OnlineRecord = {
      url: str(v.url) ?? '',
      active: v.active === true,
      session: str(v.session),
      username: str(v.username),
      token: str(v.token),
      playerId: str(v.playerId),
      name: str(v.name),
    };
    // Vor Phase 24 gespeichert: url, token, playerId, name, active – passt in dieselbe Form
    if (record.url !== '' && typeof v.active === 'boolean' && ((record.session && record.username) || record.token)) return record;
  } catch {
    // defekt → wie nicht vorhanden
  }
  return null;
}

// ---------------------------------------------------------------------------
// Verbindungszustand
// ---------------------------------------------------------------------------

/** Verbindungswunsch: Konto anmelden oder registrieren, gespeicherte Sitzung, oder Imperium ohne Konto (Token). */
export type JoinRequest =
  | { url: string; mode: 'login' | 'register'; username: string; password: string }
  | { url: string; session: string }
  | { url: string; token: string };

/** `ACCOUNT_DELETED`: das Konto wurde gelöscht (hier oder auf einem anderen Gerät) */
export type OnlineError = ProtocolErrorCode | 'CONNECTION_FAILED' | 'REPLACED' | 'ACCOUNT_DELETED';

/** Antwort des Servers auf eine Kontoverwaltung (ohne den Datenexport selbst). */
export interface AccountResult {
  requestId: number;
  request: AccountRequestKind;
  result: { ok: true } | { ok: false; code: ProtocolErrorCode };
}

export type OnlinePhase =
  /** keine Verbindung gewünscht */
  | 'idle'
  /** erster Verbindungsaufbau / Anmeldung / Beitritt läuft */
  | 'connecting'
  /** angemeldet, das Konto hat in dieser Partie noch kein Imperium (gründen oder übernehmen) */
  | 'authenticated'
  /** beigetreten, Sicht aktuell */
  | 'joined'
  /** Verbindung verloren, wird mit Token wiederhergestellt */
  | 'reconnecting'
  /** abgebrochen; Grund in error */
  | 'failed';

/** Antwort auf ein Push-Abo (Phase 158) */
export interface PushResult {
  requestId: number;
  result: { ok: true } | { ok: false; code: ProtocolErrorCode };
}

export interface OnlineState {
  phase: OnlinePhase;
  request: JoinRequest | null;
  token: string | null;
  /** Sitzung und Name des angemeldeten Kontos */
  session: string | null;
  username: string | null;
  playerId: EmpireId | null;
  view: PlayerView | null;
  tickIntervalMs: number;
  /** lokaler Zeitpunkt des nächsten Ticks */
  nextTickAt: number | null;
  error: OnlineError | null;
  /** Code eines Hinweises (abgelehnte Aktion, Protokollfehler im Spiel) */
  notice: string | null;
  /** zählt jeden neuen Hinweis, damit auch ein gleicher Code wieder erscheint */
  noticeSeq: number;
  /** Fehlgeschlagene Wiederverbindungsversuche in Folge */
  retries: number;
  /** Chat der Partie (alle sichtbaren Kanäle), älteste zuerst */
  chat: ChatMessage[];
  /** zählt jeden vom Server geschickten Verlauf hoch (Hinweise behandeln ihn als schon bekannt) */
  chatHistorySeq: number;
  /**
   * Nachladen älterer Nachrichten je Kanal (Phase 108): ID für die nächste Anfrage oder null am Anfang des Verlaufs.
   * Fehlt ein Kanal, gilt die älteste Nachricht im Client; ein neuer Verlauf vom Server setzt den Kanal zurück.
   */
  chatOlder: Record<string, number | null>;
  /** zuletzt beantwortete Anfrage CHAT_OLDER (die Ansicht beendet damit das Laden) */
  chatOlderLoaded: { requestId: number; channel: string } | null;
  /** eigene Chaträume */
  chatRooms: ChatRoomInfo[];
  /** von mir blockierte Imperien (auf dem Server gespeichert) */
  chatBlocked: ChatBlockedEmpire[];
  /** Antwort auf den letzten Raum-, Blockier- oder Meldebefehl */
  chatResult: ChatResult | null;
  /**
   * Letzte abgelehnte Chatnachricht (z. B. Empfänger nimmt keine Direktnachrichten an). Der Chat zeigt sie am
   * Eingabefeld statt in der Statusleiste; `seq` zählt hoch, damit auch derselbe Fehler erneut erscheint.
   */
  chatSendError: { code: ProtocolErrorCode; seq: number } | null;
  /** Chat-Meldungen, neueste zuerst (nur für Admins) */
  adminChatReports: ChatReport[];
  adminChatReportsOpen: number;
  /** Verbindung hat Admin-Rechte (vom Server bestimmt) */
  admin: boolean;
  /** Imperien von Admin-Konten (Etikett „Admin“, Phase 86) */
  adminEmpires: EmpireId[];
  /** Übersicht aller Imperien, nur für Admins */
  adminView: AdminView | null;
  /** Änderungsprotokoll der Spielleitung, älteste zuerst (nur für Admins) */
  adminLog: AdminLogEntry[];
  /** Benutzername je Imperium mit Konto (nur für Admins, Phase 147) */
  adminEmpireAccounts: Record<EmpireId, string>;
  /** Ergebnis der letzten Admin-Aktion */
  adminResult: { requestId: number; result: ValidationResult } | null;
  /** Ergebnis der letzten Kontoverwaltung (Passwort, Export, Löschen) */
  accountResult: AccountResult | null;
  /** Phase 125: „Meine Seasons“ (Antwort auf ACCOUNT_SEASONS_QUERY) */
  accountSeasons: { requestId: number; available: boolean; seasons: AccountSeason[] } | null;
  /** Achievements des Kontos (Phase 170, Antwort auf ACHIEVEMENTS_QUERY) */
  achievements: (AchievementProgress & { available: boolean }) | null;
  /** zuletzt gemeldete neue Stufen */
  achievementsEarned: EarnedTier[] | null;
  /** neuestes Feedback, neueste zuerst (nur für Admins) */
  adminFeedback: FeedbackEntry[];
  adminFeedbackUnread: number;
  /** Antwort auf das zuletzt über diese Verbindung geschickte Feedback */
  feedbackResult: FeedbackResult | null;
  /** letzte Antwort auf eine Abfrage des Protokolls der Angriffe und Spionage (nur für Admins) */
  adminHostile: HostilePage | null;
  /** letzte Antwort auf eine Abfrage der Details eines Imperiums (nur für Admins) */
  adminEmpire: AdminEmpireDetail | null;
  /** letzte Antworten der Season-Ansicht (nur für Admins, Phase 70) */
  adminSeasons: AdminSeasons | null;
  adminSeason: AdminSeasonDetail | null;
  adminSeasonArchived: AdminSeasonArchived | null;
  /** Server-Einstellungen (nur für Admins, Phase 100); null, bis der Server sie geschickt hat */
  adminSettings: ServerSettingsView | null;
  /** letztes Übergangspasswort aus „Passwort zurücksetzen“ (nur Admins, Phase 112) */
  adminPasswordReset: AdminPasswordReset | null;
  /** öffentlicher VAPID-Schlüssel des Servers (Phase 158); null = Server ohne Push oder ohne Konto */
  pushKey: string | null;
  /** Antwort auf das zuletzt geschickte Push-Abo (Phase 158) */
  pushResult: PushResult | null;
  /** angekündigtes bzw. erreichtes Ende der Season (Phase 90) */
  season: SeasonSchedule;
  /** Phase 125: Start der laufenden Season (aus AUTH_OK bzw. der Season); null, solange unbekannt */
  seasonStartedAt: number | null;
  /** letzte Seiten aus dem eigenen Berichtsarchiv (Phase 66), älteste zuerst, höchstens REPORT_PAGES_KEPT */
  reportsPages: ReportsPage[];
}

/** So viele Antworten aus dem Berichtsarchiv hält der Client, damit gleichzeitige Anfragen (Liste, Verlauf) keine verlieren. */
export const REPORT_PAGES_KEPT = 8;

/** Eine Seite aus dem Berichtsarchiv des Servers (Antwort auf REPORTS_QUERY), neueste zuerst. */
export interface ReportsPage {
  requestId: number;
  events: GameEvent[];
  hasMore: boolean;
  /** false: Der Server führt kein Archiv */
  available: boolean;
}

/** Season-Übersicht für Admins (Antwort auf ADMIN_SEASONS_QUERY, Phase 70). */
export type AdminSeasons = Omit<Extract<ServerMessage, { type: 'ADMIN_SEASONS' }>, 'type'>;
/** Details einer Season für Admins (Antwort auf ADMIN_SEASON_QUERY, Phase 70). */
export type AdminSeasonDetail = Omit<Extract<ServerMessage, { type: 'ADMIN_SEASON' }>, 'type'>;
/** Ergebnis von „Zwischenstand archivieren“ (Antwort auf ADMIN_SEASON_ARCHIVE, Phase 70). */
export type AdminSeasonArchived = Omit<Extract<ServerMessage, { type: 'ADMIN_SEASON_ARCHIVED' }>, 'type'>;
/** Ergebnis von „Passwort zurücksetzen“ (Antwort auf ADMIN_RESET_PASSWORD, Phase 112). */
export type AdminPasswordReset = Omit<Extract<ServerMessage, { type: 'ADMIN_PASSWORD_RESET' }>, 'type'>;

/** Alle Details eines Imperiums für die Admin-Ansicht (Antwort auf ADMIN_EMPIRE_QUERY). */
export interface AdminEmpireDetail {
  requestId: number;
  tick: number;
  /** null: Das Imperium gibt es nicht (mehr) */
  empire: Empire | null;
  /** eigene Nachrichten im allgemeinen Chat, älteste zuerst */
  chat: ChatMessage[];
}

/** Eine Seite aus dem Protokoll der Angriffe und Spionage, neueste zuerst. */
export interface HostilePage {
  requestId: number;
  entries: HostileLogEntry[];
  hasMore: boolean;
}

/**
 * Fehlercodes, die der Server als ERROR nur beim Senden einer Chatnachricht (CHAT_SEND) schickt.
 * Sie gehören an das Eingabefeld des Chats, nicht in die Statusleiste.
 */
export const CHAT_SEND_ERRORS: ReadonlySet<ProtocolErrorCode> = new Set<ProtocolErrorCode>([
  'INVALID_CHAT',
  'NOT_IN_CHANNEL',
  'INVALID_TARGET',
  'TARGET_BLOCKED',
  'DM_REFUSED',
  'CHAT_RATE_LIMITED',
]);

export interface ChatResult {
  requestId: number;
  result: { ok: true; channel?: string } | { ok: false; code: ProtocolErrorCode };
}

export interface FeedbackResult {
  requestId: number;
  result: { ok: true } | { ok: false; code: ProtocolErrorCode };
}

export const INITIAL_ONLINE_STATE: OnlineState = {
  phase: 'idle',
  request: null,
  token: null,
  session: null,
  username: null,
  playerId: null,
  view: null,
  tickIntervalMs: 0,
  nextTickAt: null,
  error: null,
  notice: null,
  noticeSeq: 0,
  retries: 0,
  chat: [],
  chatHistorySeq: 0,
  chatOlder: {},
  chatOlderLoaded: null,
  chatRooms: [],
  chatBlocked: [],
  chatResult: null,
  chatSendError: null,
  adminChatReports: [],
  adminChatReportsOpen: 0,
  admin: false,
  adminEmpires: [],
  adminView: null,
  adminLog: [],
  adminEmpireAccounts: {},
  adminResult: null,
  accountResult: null,
  accountSeasons: null,
  achievements: null,
  achievementsEarned: null,
  adminFeedback: [],
  adminFeedbackUnread: 0,
  feedbackResult: null,
  adminHostile: null,
  adminEmpire: null,
  adminSeasons: null,
  adminSeason: null,
  adminSeasonArchived: null,
  adminSettings: null,
  adminPasswordReset: null,
  pushKey: null,
  pushResult: null,
  season: { endsAt: null, endedAt: null },
  seasonStartedAt: null,
  reportsPages: [],
};

export type OnlineEvent =
  | { type: 'connect'; request: JoinRequest }
  | { type: 'message'; message: ServerMessage; receivedAt: number }
  | { type: 'socketClosed'; code: number }
  /** Verbindung beenden; `error` erklärt auf dem Startbildschirm, warum (z. B. Konto gelöscht) */
  | { type: 'leave'; error?: OnlineError }
  | { type: 'dismissNotice' }
  /** Hinweis aus dem Client, z. B. eine wartende Aktion, die nach dem neuen Stand nicht mehr geht */
  | { type: 'notice'; code: string };

/** Kopie mit gesetztem Schlüssel; Kanalnamen kommen vom Server, daher als gewöhnliche Eigenschaft. */
function withKey<T>(record: Record<string, T>, key: string, value: T): Record<string, T> {
  const copy = { ...record };
  Object.defineProperty(copy, key, { value, enumerable: true, writable: true, configurable: true });
  return copy;
}

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return record;
  const copy = { ...record };
  delete copy[key];
  return copy;
}

function withNotice(state: OnlineState, code: string): OnlineState {
  return { ...state, notice: code, noticeSeq: state.noticeSeq + 1 };
}

export function onlineReducer(state: OnlineState, event: OnlineEvent): OnlineState {
  switch (event.type) {
    case 'connect':
      return { ...INITIAL_ONLINE_STATE, phase: 'connecting', request: event.request };

    case 'leave':
      return event.error ? { ...INITIAL_ONLINE_STATE, error: event.error } : INITIAL_ONLINE_STATE;

    case 'dismissNotice':
      return { ...state, notice: null };

    case 'notice':
      return withNotice(state, event.code);

    case 'socketClosed': {
      if (state.phase === 'idle' || state.phase === 'failed') return state;
      if (event.code === CLOSE_CODE_REPLACED) return { ...state, phase: 'failed', error: 'REPLACED' };
      // Konto auf einem anderen Gerät gelöscht: nicht wiederverbinden
      if (event.code === CLOSE_CODE_ACCOUNT_DELETED) return { ...INITIAL_ONLINE_STATE, error: 'ACCOUNT_DELETED' };
      // Abbruch vor der ersten Anmeldung bzw. dem ersten Beitritt: aufgeben; danach mit Sitzung/Token neu versuchen
      if (state.phase === 'connecting' && state.session === null) return { ...state, phase: 'failed', error: state.error ?? 'CONNECTION_FAILED' };
      // joined, angemeldet oder reconnecting: mit Sitzung bzw. Token erneut versuchen, Sicht bleibt stehen
      return { ...state, phase: 'reconnecting', retries: state.phase === 'reconnecting' ? state.retries + 1 : 0 };
    }

    case 'message': {
      const msg = event.message;
      switch (msg.type) {
        case 'AUTH_OK': {
          const url = state.request?.url ?? '';
          return {
            ...state,
            // Mit Imperium tritt der Hook gleich bei; ohne wartet die Verbindung auf „gründen“ oder „übernehmen“
            phase: msg.empireId === null ? 'authenticated' : state.phase === 'reconnecting' ? 'reconnecting' : 'connecting',
            session: msg.session,
            username: msg.username,
            // Das Passwort wird nicht länger gebraucht
            request: { url, session: msg.session },
            error: null,
            seasonStartedAt: msg.seasonStartedAt ?? state.seasonStartedAt,
          };
        }
        case 'WELCOME':
          return {
            ...state,
            phase: 'joined',
            token: msg.token ?? null,
            username: msg.username,
            playerId: msg.playerId,
            view: msg.view,
            tickIntervalMs: msg.tickIntervalMs,
            nextTickAt: event.receivedAt + msg.msUntilNextTick,
            error: null,
            retries: 0,
            admin: msg.admin,
            adminEmpires: msg.adminEmpires,
            season: msg.season,
            seasonStartedAt: msg.season.startedAt ?? state.seasonStartedAt,
            pushKey: msg.pushKey ?? null,
            pushResult: null,
            adminView: msg.admin ? state.adminView : null,
            adminLog: msg.admin ? state.adminLog : [],
            adminEmpireAccounts: msg.admin ? state.adminEmpireAccounts : {},
            adminFeedback: msg.admin ? state.adminFeedback : [],
            adminFeedbackUnread: msg.admin ? state.adminFeedbackUnread : 0,
            adminHostile: msg.admin ? state.adminHostile : null,
            adminEmpire: msg.admin ? state.adminEmpire : null,
            adminSeasons: msg.admin ? state.adminSeasons : null,
            adminSeason: msg.admin ? state.adminSeason : null,
            adminSeasonArchived: msg.admin ? state.adminSeasonArchived : null,
            adminSettings: msg.admin ? state.adminSettings : null,
            reportsPages: [],
            adminChatReports: msg.admin ? state.adminChatReports : [],
            adminChatReportsOpen: msg.admin ? state.adminChatReportsOpen : 0,
          };
        case 'SEASON_UPDATE':
          return { ...state, season: msg.season, seasonStartedAt: msg.season.startedAt ?? state.seasonStartedAt };
        case 'TICK_TIMING':
          return { ...state, tickIntervalMs: msg.tickIntervalMs, nextTickAt: event.receivedAt + msg.msUntilNextTick };
        case 'ADMIN_SETTINGS':
          return state.admin ? { ...state, adminSettings: msg.settings } : state;
        case 'TICK_UPDATE':
          return { ...state, view: withHistory(state.view, msg), nextTickAt: event.receivedAt + msg.msUntilNextTick, adminEmpires: msg.adminEmpires };
        case 'STATE_UPDATE':
          return { ...state, view: withHistory(state.view, msg), adminEmpires: msg.adminEmpires };
        case 'ACTION_RESULT':
          return msg.result.ok ? state : withNotice(state, msg.result.reason);
        case 'ERROR':
          if (msg.requestId !== undefined) {
            // Kein Grund, die Verbindung aufzugeben: nur diese eine Anfrage ist gescheitert
            return state.phase === 'authenticated' ? { ...state, error: msg.code } : withNotice(state, msg.code);
          }
          // Im laufenden Spiel nur ein Hinweis; angemeldet ohne Imperium bleibt die Verbindung (z. B. ungültiger Name)
          if (state.phase === 'joined') {
            if (CHAT_SEND_ERRORS.has(msg.code)) return { ...state, chatSendError: { code: msg.code, seq: (state.chatSendError?.seq ?? 0) + 1 } };
            return withNotice(state, msg.code);
          }
          if (state.phase === 'authenticated') return { ...state, error: msg.code };
          // abgelaufene Sitzung: nicht erneut damit versuchen
          if (msg.code === 'SESSION_EXPIRED') return { ...state, phase: 'failed', error: msg.code, session: null };
          return { ...state, phase: 'failed', error: msg.code };
        case 'CHAT_HISTORY':
          return {
            ...state,
            chat: mergeChat(state.chat, msg.messages, msg.channel === undefined ? { kind: 'all' } : { kind: 'channel', channel: msg.channel }),
            chatHistorySeq: state.chatHistorySeq + 1,
            chatOlder: msg.channel === undefined ? {} : withoutKey(state.chatOlder, msg.channel),
          };
        case 'CHAT_OLDER_PAGE':
          return {
            ...state,
            chat: mergeChat(state.chat, msg.messages, { kind: 'older' }),
            chatOlder: withKey(state.chatOlder, msg.channel, msg.nextBeforeId),
            chatOlderLoaded: { requestId: msg.requestId, channel: msg.channel },
          };
        case 'CHAT_MESSAGE':
          return { ...state, chat: mergeChat(state.chat, [msg.message], { kind: 'append' }) };
        case 'CHAT_REACTIONS':
          return { ...state, chat: applyReactions(state.chat, msg.messageId, msg.reactions) };
        case 'CHAT_STATE':
          return { ...state, chatRooms: msg.rooms, chatBlocked: msg.blocked, chat: keepJoinedRooms(state.chat, msg.rooms) };
        case 'CHAT_RESULT':
          return { ...state, chatResult: { requestId: msg.requestId, result: msg.result } };
        case 'ADMIN_CHAT_REPORTS':
          return state.admin ? { ...state, adminChatReports: msg.reports, adminChatReportsOpen: msg.open } : state;
        case 'ADMIN_STATE':
          return state.admin ? { ...state, adminView: msg.admin, adminLog: msg.log ?? [], adminEmpireAccounts: msg.accounts ?? {} } : state;
        case 'ADMIN_RESULT':
          return { ...state, adminResult: { requestId: msg.requestId, result: msg.result } };
        case 'ACCOUNT_RESULT':
          return { ...state, accountResult: { requestId: msg.requestId, request: msg.request, result: msg.result } };
        case 'FEEDBACK_RESULT':
          return { ...state, feedbackResult: { requestId: msg.requestId, result: msg.result } };
        case 'PUSH_RESULT':
          return { ...state, pushResult: { requestId: msg.requestId, result: msg.result } };
        case 'ACCOUNT_SEASONS':
          return { ...state, accountSeasons: { requestId: msg.requestId, available: msg.available, seasons: msg.seasons } };
        case 'ACHIEVEMENTS':
          return { ...state, achievements: { available: msg.available, earned: msg.earned, best: msg.best } };
        case 'ACHIEVEMENTS_EARNED':
          return { ...state, achievementsEarned: msg.earned };
        case 'SEASONS_INFO':
          // nur für die eigene kurze Verbindung der Startseite (seasonsInfo.ts), nicht für das laufende Spiel
          return state;
        case 'ADMIN_FEEDBACK':
          return state.admin ? { ...state, adminFeedback: msg.entries, adminFeedbackUnread: msg.unread } : state;
        case 'ADMIN_HOSTILE_LOG':
          return state.admin ? { ...state, adminHostile: { requestId: msg.requestId, entries: msg.entries, hasMore: msg.hasMore } } : state;
        case 'REPORTS_PAGE':
          return {
            ...state,
            reportsPages: [...state.reportsPages, { requestId: msg.requestId, events: msg.events, hasMore: msg.hasMore, available: msg.available }].slice(-REPORT_PAGES_KEPT),
          };
        case 'ADMIN_EMPIRE_DETAIL':
          return state.admin ? { ...state, adminEmpire: { requestId: msg.requestId, tick: msg.tick, empire: msg.empire, chat: msg.chat } } : state;
        case 'ADMIN_SEASONS': {
          const { type: _type, ...seasons } = msg;
          return state.admin ? { ...state, adminSeasons: seasons } : state;
        }
        case 'ADMIN_SEASON': {
          const { type: _type, ...season } = msg;
          return state.admin ? { ...state, adminSeason: season } : state;
        }
        case 'ADMIN_SEASON_ARCHIVED':
          return state.admin ? { ...state, adminSeasonArchived: { requestId: msg.requestId, season: msg.season } } : state;
        case 'ADMIN_PASSWORD_RESET':
          return state.admin ? { ...state, adminPasswordReset: { requestId: msg.requestId, username: msg.username, password: msg.password } } : state;
      }
    }
  }
}

/**
 * Erste Nachricht einer Verbindung: Anmeldung mit Sitzung oder Passwort, sonst Beitritt mit Token
 * (Imperium ohne Konto).
 */
export function openingMessage(state: OnlineState): ClientMessage | null {
  const request = state.request;
  const session = state.session ?? (request && 'session' in request ? request.session : null);
  if (session) return { type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session };
  if (request && 'mode' in request) {
    return { type: 'AUTH', protocol: PROTOCOL_VERSION, mode: request.mode, username: request.username, password: request.password };
  }
  const token = state.token ?? (request && 'token' in request ? request.token : null);
  if (token) return joinMessage({ token });
  return null;
}

/** Neue Sicht; schickt der Server nur neue Messpunkte des Verlaufs, kommen sie an den vorhandenen (Phase 167). */
function withHistory(previous: PlayerView | null, msg: Extract<ServerMessage, { type: 'STATE_UPDATE' | 'TICK_UPDATE' }>): PlayerView {
  if (!msg.historyTail || !previous) return msg.view;
  return { ...msg.view, self: { ...msg.view.self, history: appendHistory(previous.self.history, msg.view.self.history) } };
}

/** Beitritt: Imperium des Kontos übernehmen (ohne Angaben), neues gründen (Name, Rasse) oder per Token. */
export function joinMessage(what: { token: string } | { name: string; race: RaceId; emblem?: Emblem } | Record<string, never>): ClientMessage {
  if ('token' in what) return { type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', token: what.token, keepsHistory: true };
  if ('name' in what) return { type: 'JOIN', protocol: PROTOCOL_VERSION, name: what.name, race: what.race, ...(what.emblem ? { emblem: what.emblem } : {}), keepsHistory: true };
  return { type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', keepsHistory: true };
}

/** Wartezeit vor dem nächsten Wiederverbindungsversuch (exponentiell, max. 10 s). */
export function reconnectDelayMs(retries: number): number {
  return Math.min(10_000, 1_000 * 2 ** retries);
}

/**
 * Standardadresse des Spielservers: Build-Variable oder gleicher Host, Port 8787.
 * Von einer HTTPS-Seite aus verschlüsselt (wss://) – Browser blockieren ws:// dort ohnehin.
 */
export function defaultServerUrl(
  env: { VITE_GAME_SERVER_URL?: string },
  hostname: string | undefined,
  pageProtocol?: string,
): string {
  const scheme = pageProtocol === 'https:' ? 'wss' : 'ws';
  return env.VITE_GAME_SERVER_URL || `${scheme}://${hostname || 'localhost'}:8787`;
}

/** Dateiname des Datenexports, z. B. `quadrant-reign-Cap-2026-12-06.json` (Datum in UTC). */
export function exportFileName(username: string, exportedAt: number): string {
  const day = new Date(exportedAt).toISOString().slice(0, 10);
  return `quadrant-reign-${username}-${day}.json`;
}
