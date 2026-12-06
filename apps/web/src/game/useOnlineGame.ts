import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { parseServerMessage, validateActionInView, type AdminAction, type PlayerAction, type ValidationResult } from '@quadrant-reign/game-core';
import {
  clearOnlineRecord,
  INITIAL_ONLINE_STATE,
  joinMessage,
  loadOnlineRecord,
  onlineReducer,
  reconnectDelayMs,
  saveOnlineRecord,
  type JoinRequest,
  type OnlineRecord,
  type OnlineState,
} from './online';
import {
  blockEmpire,
  EMPTY_CHAT_PREFS,
  loadChatPrefs,
  markChatSeen,
  saveChatPrefs,
  unblockEmpire,
  unreadChat,
  type ChatPrefs,
} from './chat';
import { browserStorage, type AdminApi, type ChatApi, type GameApi } from './useGame';

/** Ablehnungsgrund, wenn gerade keine Verbindung besteht (nur im Frontend). */
export const NOT_CONNECTED = 'NOT_CONNECTED';

export interface OnlineController {
  /** gesetzt, sobald eine Spielersicht vorliegt und die Partie läuft */
  game: GameApi | null;
  state: OnlineState;
  /** gespeicherter Zugang (zum Fortsetzen) */
  savedRecord: OnlineRecord | null;
  join: (request: JoinRequest) => void;
  /** Mit gespeichertem Zugang wieder verbinden */
  resume: () => void;
  /** Verbindung trennen; der Zugang bleibt zum Fortsetzen gespeichert */
  leave: () => void;
  /** Gespeicherten Zugang löschen */
  forget: () => void;
}

export function useOnlineGame(): OnlineController {
  const [state, dispatchEvent] = useReducer(onlineReducer, INITIAL_ONLINE_STATE);
  const [savedRecord, setSavedRecord] = useState<OnlineRecord | null>(() => {
    const s = browserStorage();
    return s ? loadOnlineRecord(s) : null;
  });

  const socketRef = useRef<WebSocket | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const requestIdRef = useRef(0);

  const storeRecord = useCallback((record: OnlineRecord | null) => {
    const s = browserStorage();
    if (s) {
      if (record) saveOnlineRecord(s, record);
      else clearOnlineRecord(s);
    }
    setSavedRecord(record);
  }, []);

  /** Öffnet eine Verbindung und tritt mit der aktuellen Beitrittsnachricht bei. */
  const openSocket = useCallback(
    (url: string) => {
      socketRef.current?.close();
      let socket: WebSocket;
      try {
        socket = new WebSocket(url);
      } catch {
        dispatchEvent({ type: 'socketClosed', code: 1006 });
        return;
      }
      socketRef.current = socket;
      let joined = false;

      socket.onopen = () => {
        const msg = joinMessage(stateRef.current);
        if (msg) socket.send(JSON.stringify(msg));
        else socket.close();
      };
      socket.onmessage = (ev) => {
        let raw: unknown;
        try {
          raw = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const message = parseServerMessage(raw);
        if (!message) return;
        if (message.type === 'WELCOME') {
          joined = true;
          storeRecord({ url, token: message.token, playerId: message.playerId, name: message.view.self.name, active: true });
        }
        if (message.type === 'ERROR' && !joined) {
          if (message.code === 'UNKNOWN_TOKEN') storeRecord(null);
          socketRef.current = null; // Schließen nicht als Verbindungsabbruch werten
          socket.close();
        }
        dispatchEvent({ type: 'message', message, receivedAt: Date.now() });
      };
      socket.onclose = (ev) => {
        if (socketRef.current !== socket) return;
        socketRef.current = null;
        dispatchEvent({ type: 'socketClosed', code: ev.code });
      };
    },
    [storeRecord],
  );

  const join = useCallback(
    (request: JoinRequest) => {
      dispatchEvent({ type: 'connect', request });
      // stateRef sofort setzen, damit onopen die neue Anfrage sieht
      stateRef.current = onlineReducer(stateRef.current, { type: 'connect', request });
      openSocket(request.url);
    },
    [openSocket],
  );

  const resume = useCallback(() => {
    if (savedRecord) join({ url: savedRecord.url, token: savedRecord.token });
  }, [join, savedRecord]);

  const leave = useCallback(() => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    if (savedRecord) storeRecord({ ...savedRecord, active: false });
    dispatchEvent({ type: 'leave' });
  }, [savedRecord, storeRecord]);

  const forget = useCallback(() => storeRecord(null), [storeRecord]);

  // Beim Laden der Seite automatisch fortsetzen, wenn die letzte Online-Partie aktiv war;
  // beim Abbau die Verbindung schließen. (StrictMode baut im Dev-Modus einmal ab und wieder auf –
  // deshalb beides in einem Effekt, damit nach dem Neuaufbau wieder verbunden wird.)
  const initialRecord = useRef(savedRecord);
  useEffect(() => {
    const record = initialRecord.current;
    if (record?.active) join({ url: record.url, token: record.token });
    return () => {
      const socket = socketRef.current;
      socketRef.current = null;
      socket?.close();
    };
  }, [join]);

  // Wiederverbinden mit wachsender Wartezeit
  useEffect(() => {
    if (state.phase !== 'reconnecting' || !state.request) return;
    const url = state.request.url;
    const handle = window.setTimeout(() => openSocket(url), reconnectDelayMs(state.retries));
    return () => window.clearTimeout(handle);
  }, [state.phase, state.retries, state.request, openSocket]);

  const check = useCallback((action: PlayerAction): ValidationResult => {
    const current = stateRef.current;
    if (current.phase !== 'joined' || !current.view) return { ok: false, reason: NOT_CONNECTED };
    return validateActionInView(current.view, action);
  }, []);

  const dispatch = useCallback(
    (action: PlayerAction): ValidationResult => {
      const result = check(action);
      const socket = socketRef.current;
      if (!result.ok) return result;
      if (!socket || socket.readyState !== WebSocket.OPEN) return { ok: false, reason: NOT_CONNECTED };
      requestIdRef.current += 1;
      socket.send(JSON.stringify({ type: 'ACTION', requestId: requestIdRef.current, action }));
      return result;
    },
    [check],
  );

  const dismissNotice = useCallback(() => dispatchEvent({ type: 'dismissNotice' }), []);

  // Chat: Blockierliste und Lesemarke je Server, im localStorage dieses Browsers
  const serverUrl = state.request?.url ?? null;
  const [chatPrefs, setChatPrefs] = useState<ChatPrefs>(EMPTY_CHAT_PREFS);
  useEffect(() => {
    const s = browserStorage();
    setChatPrefs(serverUrl && s ? loadChatPrefs(s, serverUrl) : EMPTY_CHAT_PREFS);
  }, [serverUrl]);
  const updateChatPrefs = useCallback(
    (change: (prefs: ChatPrefs) => ChatPrefs) => {
      setChatPrefs((prefs) => {
        const next = change(prefs);
        const s = browserStorage();
        if (next !== prefs && serverUrl && s) saveChatPrefs(s, serverUrl, next);
        return next;
      });
    },
    [serverUrl],
  );

  const sendChat = useCallback((text: string): boolean => {
    const socket = socketRef.current;
    if (stateRef.current.phase !== 'joined' || !socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'CHAT_SEND', text }));
    return true;
  }, []);

  const sendAdmin = useCallback((action: AdminAction): number | null => {
    const socket = socketRef.current;
    if (stateRef.current.phase !== 'joined' || !socket || socket.readyState !== WebSocket.OPEN) return null;
    requestIdRef.current += 1;
    socket.send(JSON.stringify({ type: 'ADMIN_ACTION', requestId: requestIdRef.current, action }));
    return requestIdRef.current;
  }, []);

  const { admin: isAdmin, adminView, adminLog, adminResult } = state;
  const admin = useMemo<AdminApi | null>(
    () => (isAdmin ? { view: adminView, log: adminLog, lastResult: adminResult, send: sendAdmin } : null),
    [isAdmin, adminView, adminLog, adminResult, sendAdmin],
  );

  const chatMessages = state.chat;
  const chatSelf = state.playerId;
  const chat = useMemo<ChatApi>(
    () => ({
      messages: chatMessages,
      prefs: chatPrefs,
      unread: chatSelf ? unreadChat(chatMessages, chatPrefs, chatSelf) : 0,
      send: sendChat,
      block: (empireId, name) => updateChatPrefs((p) => blockEmpire(p, empireId, name)),
      unblock: (empireId) => updateChatPrefs((p) => unblockEmpire(p, empireId)),
      markSeen: () => updateChatPrefs((p) => markChatSeen(p, chatMessages)),
    }),
    [chatMessages, chatPrefs, chatSelf, sendChat, updateChatPrefs],
  );

  const live = state.phase === 'joined' || state.phase === 'reconnecting';
  const game = useMemo<GameApi | null>(
    () =>
      live && state.view && state.request
        ? {
            view: state.view,
            check,
            dispatch,
            local: null,
            online: {
              serverUrl: state.request.url,
              connected: state.phase === 'joined',
              nextTickAt: state.nextTickAt,
              tickIntervalMs: state.tickIntervalMs,
              notice: state.notice,
              dismissNotice,
              chat,
              admin,
            },
          }
        : null,
    [live, state, check, dispatch, dismissNotice, chat, admin],
  );

  return { game, state, savedRecord, join, resume, leave, forget };
}
