/**
 * Online-Modus ohne React und ohne Netzwerk: Verbindungszustand als Reducer,
 * gespeicherte Zugangsdaten und Hilfsfunktionen. Der Hook useOnlineGame verdrahtet das mit dem WebSocket.
 */
import {
  CLOSE_CODE_REPLACED,
  PROTOCOL_VERSION,
  type AdminLogEntry,
  type AdminView,
  type ChatMessage,
  type ClientMessage,
  type EmpireId,
  type PlayerView,
  type ProtocolErrorCode,
  type RaceId,
  type ServerMessage,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import { mergeChat } from './chat';
import type { StorageLike } from './persistence';

// ---------------------------------------------------------------------------
// Gespeicherte Zugangsdaten
// ---------------------------------------------------------------------------

export const ONLINE_KEY = 'quadrant-reign.online';

/** Zugang zu einem Imperium auf einem Server (Token = Geheimnis zum Wiederverbinden). */
export interface OnlineRecord {
  url: string;
  token: string;
  playerId: EmpireId;
  name: string;
  /** true = beim nächsten Seitenaufruf automatisch wieder verbinden */
  active: boolean;
}

export function saveOnlineRecord(storage: StorageLike, record: OnlineRecord): void {
  storage.setItem(ONLINE_KEY, JSON.stringify(record));
}

export function clearOnlineRecord(storage: StorageLike): void {
  storage.removeItem(ONLINE_KEY);
}

export function loadOnlineRecord(storage: StorageLike): OnlineRecord | null {
  const raw = storage.getItem(ONLINE_KEY);
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as Partial<OnlineRecord>;
    if (
      typeof v.url === 'string' &&
      typeof v.token === 'string' &&
      typeof v.playerId === 'string' &&
      typeof v.name === 'string' &&
      typeof v.active === 'boolean'
    ) {
      return { url: v.url, token: v.token, playerId: v.playerId, name: v.name, active: v.active };
    }
  } catch {
    // defekt → wie nicht vorhanden
  }
  return null;
}

// ---------------------------------------------------------------------------
// Verbindungszustand
// ---------------------------------------------------------------------------

export type JoinRequest = { url: string; name: string; race: RaceId } | { url: string; token: string };

export type OnlineError = ProtocolErrorCode | 'CONNECTION_FAILED' | 'REPLACED';

export type OnlinePhase =
  /** keine Verbindung gewünscht */
  | 'idle'
  /** erster Verbindungsaufbau / Beitritt läuft */
  | 'connecting'
  /** beigetreten, Sicht aktuell */
  | 'joined'
  /** Verbindung verloren, wird mit Token wiederhergestellt */
  | 'reconnecting'
  /** abgebrochen; Grund in error */
  | 'failed';

export interface OnlineState {
  phase: OnlinePhase;
  request: JoinRequest | null;
  token: string | null;
  playerId: EmpireId | null;
  view: PlayerView | null;
  tickIntervalMs: number;
  /** lokaler Zeitpunkt des nächsten Ticks */
  nextTickAt: number | null;
  error: OnlineError | null;
  /** Code eines Hinweises (abgelehnte Aktion, Protokollfehler im Spiel) */
  notice: string | null;
  /** Fehlgeschlagene Wiederverbindungsversuche in Folge */
  retries: number;
  /** Chat der Partie, älteste zuerst */
  chat: ChatMessage[];
  /** Verbindung hat Admin-Rechte (vom Server bestimmt) */
  admin: boolean;
  /** Übersicht aller Imperien, nur für Admins */
  adminView: AdminView | null;
  /** Änderungsprotokoll der Spielleitung, älteste zuerst (nur für Admins) */
  adminLog: AdminLogEntry[];
  /** Ergebnis der letzten Admin-Aktion */
  adminResult: { requestId: number; result: ValidationResult } | null;
}

export const INITIAL_ONLINE_STATE: OnlineState = {
  phase: 'idle',
  request: null,
  token: null,
  playerId: null,
  view: null,
  tickIntervalMs: 0,
  nextTickAt: null,
  error: null,
  notice: null,
  retries: 0,
  chat: [],
  admin: false,
  adminView: null,
  adminLog: [],
  adminResult: null,
};

export type OnlineEvent =
  | { type: 'connect'; request: JoinRequest }
  | { type: 'message'; message: ServerMessage; receivedAt: number }
  | { type: 'socketClosed'; code: number }
  | { type: 'leave' }
  | { type: 'dismissNotice' };

export function onlineReducer(state: OnlineState, event: OnlineEvent): OnlineState {
  switch (event.type) {
    case 'connect':
      return { ...INITIAL_ONLINE_STATE, phase: 'connecting', request: event.request };

    case 'leave':
      return INITIAL_ONLINE_STATE;

    case 'dismissNotice':
      return { ...state, notice: null };

    case 'socketClosed': {
      if (state.phase === 'idle' || state.phase === 'failed') return state;
      if (event.code === CLOSE_CODE_REPLACED) return { ...state, phase: 'failed', error: 'REPLACED' };
      if (state.phase === 'connecting') return { ...state, phase: 'failed', error: state.error ?? 'CONNECTION_FAILED' };
      // joined oder reconnecting: mit Token erneut versuchen, Sicht bleibt stehen
      return { ...state, phase: 'reconnecting', retries: state.phase === 'reconnecting' ? state.retries + 1 : 0 };
    }

    case 'message': {
      const msg = event.message;
      switch (msg.type) {
        case 'WELCOME':
          return {
            ...state,
            phase: 'joined',
            token: msg.token,
            playerId: msg.playerId,
            view: msg.view,
            tickIntervalMs: msg.tickIntervalMs,
            nextTickAt: event.receivedAt + msg.msUntilNextTick,
            error: null,
            retries: 0,
            admin: msg.admin,
            adminView: msg.admin ? state.adminView : null,
            adminLog: msg.admin ? state.adminLog : [],
          };
        case 'TICK_UPDATE':
          return { ...state, view: msg.view, nextTickAt: event.receivedAt + msg.msUntilNextTick };
        case 'STATE_UPDATE':
          return { ...state, view: msg.view };
        case 'ACTION_RESULT':
          return msg.result.ok ? state : { ...state, notice: msg.result.reason };
        case 'ERROR':
          // Fehler beim Beitritt beenden den Versuch; im laufenden Spiel nur ein Hinweis
          if (state.phase === 'joined') return { ...state, notice: msg.code };
          return { ...state, phase: 'failed', error: msg.code };
        case 'CHAT_HISTORY':
          return { ...state, chat: mergeChat(state.chat, msg.messages, true) };
        case 'CHAT_MESSAGE':
          return { ...state, chat: mergeChat(state.chat, [msg.message], false) };
        case 'ADMIN_STATE':
          return state.admin ? { ...state, adminView: msg.admin, adminLog: msg.log ?? [] } : state;
        case 'ADMIN_RESULT':
          return { ...state, adminResult: { requestId: msg.requestId, result: msg.result } };
      }
    }
  }
}

/** Nachricht für den Beitritt: mit Token (Wiederverbinden) oder mit Name und Rasse. */
export function joinMessage(state: OnlineState): ClientMessage | null {
  const token = state.token ?? (state.request && 'token' in state.request ? state.request.token : null);
  if (token) return { type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', token };
  if (state.request && 'name' in state.request) {
    return { type: 'JOIN', protocol: PROTOCOL_VERSION, name: state.request.name, race: state.request.race };
  }
  return null;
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
