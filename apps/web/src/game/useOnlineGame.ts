import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  CLOSE_CODE_ACCOUNT_DELETED,
  parseServerMessage,
  validateActionInView,
  type AdminAction,
  type ChatReactionId,
  type ClientMessage,
  type EmpireId,
  type FeedbackContext,
  type HostileFilter,
  type PlayerAction,
  type RaceId,
  type ServerSettingKey,
  type ValidationResult,
  type Emblem,
} from '@quadrant-reign/game-core';
import type { AchievementsApi } from './achievements';
import { ActionPipeline, NOT_CONNECTED } from './actionPipeline';
import { downloadJson } from './download';
import { failRequest } from './failedRequest';
import { FEEDBACK_TIMEOUT_MS, feedbackMessage, type FeedbackDraft, type FeedbackOutcome } from './feedback';
import {
  clearOnlineRecord,
  exportFileName,
  INITIAL_ONLINE_STATE,
  joinMessage,
  loadOnlineRecord,
  recordForServer,
  openingMessage,
  onlineReducer,
  reconnectDelayMs,
  saveOnlineRecord,
  type JoinRequest,
  type OnlineRecord,
  type OnlineState,
} from './online';
import { EMPTY_CHAT_PREFS, keepOwnAlliance, loadChatPrefs, markChannelSeen, saveChatPrefs, totalUnread, unreadByChannel, type ChatPrefs } from './chat';
import { noteSeason } from './seasonSeen';
import { sameServer } from './worlds';
import { browserStorage, type AccountApi, type AdminApi, type ChatApi, type GameApi, type PushApi, type ReportsQuery } from './useGame';

/** Ablehnungsgrund, wenn gerade keine Verbindung besteht (nur im Frontend). */
export { NOT_CONNECTED };

/** Prüft eine Aktion gegen die zuletzt empfangene Spielersicht. */
function checkInState(current: OnlineState, action: PlayerAction): ValidationResult {
  if (current.phase !== 'joined' || !current.view) return { ok: false, reason: NOT_CONNECTED };
  return validateActionInView(current.view, action);
}

export interface OnlineController {
  /** gesetzt, sobald eine Spielersicht vorliegt und die Partie läuft */
  game: GameApi | null;
  state: OnlineState;
  /** gespeicherter Zugang (zum Fortsetzen) */
  savedRecord: OnlineRecord | null;
  /** Kontoverwaltung, sobald eine Sitzung besteht (auch ohne Imperium, Phase 112) */
  account: AccountApi | null;
  /** Anmelden, Registrieren oder Imperium ohne Konto per Token */
  join: (request: JoinRequest) => void;
  /** Mit gespeichertem Zugang wieder verbinden (Sitzung, sonst Token); mit Sitzung auch in eine andere Welt (`url`, Phase 153) */
  resume: (url?: string) => void;
  /** Angemeldet ohne Imperium: neues gründen */
  createEmpire: (name: string, race: RaceId, emblem: Emblem) => void;
  /** Angemeldet ohne Imperium: das im Browser gespeicherte Imperium ohne Konto übernehmen */
  linkEmpire: () => void;
  /** Vor dem Wechsel auf die Seite einer anderen Welt (Phase 165): Zugang auf ihre Adresse umstellen; ihre Seite verbindet damit selbst */
  prepareSwitch: (url: string) => void;
  /** Sitzung auf dem Server beenden und hier vergessen */
  logout: () => void;
  /** Gespeicherten Zugang löschen */
  forget: () => void;
  /** Feedback über die laufende Verbindung (mit Konto und Imperium); null ohne Partie oder Verbindung */
  sendFeedback: (draft: FeedbackDraft, context: FeedbackContext) => Promise<FeedbackOutcome> | null;
  /**
   * Phase 125: Seit dem letzten Besuch hat auf diesem Server eine neue Season begonnen (Hinweis „Neue Season
   * gestartet“, einmalig bis zum Schließen); auch, wenn der Browser beim Wechsel nicht verbunden war.
   */
  newSeason: boolean;
  dismissNewSeason: () => void;
}

export interface OnlineGameOptions {
  /** fester Spielserver (ohne Serverwahl); gespeicherte Anmeldungen bei anderen Servern werden verworfen */
  fixedUrl: string | null;
  /** Server dieser Seite: in einer Welt ihrer, sonst der gemeinsame; mit Serverwahl (Tests) eine unbekannte gespeicherte Adresse */
  serverFor: (record: OnlineRecord | null) => string;
  /** in einer Welt (Phase 165): beim Laden mit gespeichertem Zugang verbinden und dem Imperium beitreten; die Übersicht meldet nur an */
  play: boolean;
}

export function useOnlineGame({ fixedUrl, serverFor, play }: OnlineGameOptions): OnlineController {
  const [state, dispatchEvent] = useReducer(onlineReducer, INITIAL_ONLINE_STATE);
  const [savedRecord, setSavedRecord] = useState<OnlineRecord | null>(() => {
    const s = browserStorage();
    if (!s) return null;
    const loaded = loadOnlineRecord(s);
    const record = recordForServer(loaded, fixedUrl);
    if (loaded && !record) clearOnlineRecord(s);
    return record;
  });

  const socketRef = useRef<WebSocket | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const requestIdRef = useRef(0);
  /** offene Feedback-Anfragen dieser Verbindung */
  const feedbackWaiters = useRef(new Map<number, (outcome: FeedbackOutcome) => void>());

  const serverForRef = useRef(serverFor);
  serverForRef.current = serverFor;

  const savedRef = useRef(savedRecord);
  const storeRecord = useCallback((record: OnlineRecord | null) => {
    const s = browserStorage();
    if (s) {
      if (record) saveOnlineRecord(s, record);
      else clearOnlineRecord(s);
    }
    savedRef.current = record;
    setSavedRecord(record);
  }, []);

  /**
   * Gespeicherter Zugang für diesen Server (ein Token eines anderen Servers gilt hier nicht). Die Sitzung eines Kontos
   * gilt seit Phase 153 in jeder Welt desselben Servers (gemeinsame Konten); Token und Imperium gehören zur Welt.
   */
  const recordFor = (url: string): OnlineRecord => {
    const saved = savedRef.current;
    const empty: OnlineRecord = { url, active: true, session: null, username: null, token: null, playerId: null, name: null };
    if (saved && saved.url === url) return { ...saved, active: true };
    if (saved?.session && sameServer(saved.url, url)) return { ...empty, session: saved.session, username: saved.username };
    return empty;
  };

  const send = (socket: WebSocket | null, message: unknown): boolean => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  };

  /**
   * Anfrage mit neuer Anfrage-Nummer schicken; gibt die Nummer zurück, mit der die Ansicht die Antwort erkennt.
   * null ohne offene Verbindung oder wenn die Voraussetzung fehlt: `joined` = einem Imperium beigetreten, `session` = angemeldet.
   */
  const sendRequest = useCallback((make: (requestId: number) => ClientMessage, needs: 'joined' | 'session' = 'joined'): number | null => {
    const socket = socketRef.current;
    const current = stateRef.current;
    const ready = needs === 'joined' ? current.phase === 'joined' : current.session !== null;
    if (!ready || !socket || socket.readyState !== WebSocket.OPEN) return null;
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    socket.send(JSON.stringify(make(requestId)));
    return requestId;
  }, []);

  /** Spieleraktionen gehen nacheinander an den Server, jede gegen den Stand nach der vorigen geprüft */
  const [pipeline] = useState(
    () =>
      new ActionPipeline({
        check: (action) => checkInState(stateRef.current, action),
        send: (action) => sendRequest((requestId) => ({ type: 'ACTION', requestId, action })),
        reject: (reason) => {
          dispatchEvent({ type: 'notice', code: reason });
          stateRef.current = onlineReducer(stateRef.current, { type: 'notice', code: reason });
        },
        now: () => Date.now(),
      }),
  );

  /** Konto gelöscht (hier oder auf einem anderen Gerät): Zugang vergessen, zurück zum Startbildschirm. */
  const accountGone = useCallback(() => {
    const record = savedRef.current;
    // Ein Imperium ohne Konto im selben Browser bleibt zum Fortsetzen gespeichert
    storeRecord(record?.token ? { ...record, session: null, username: null, active: false } : null);
    dispatchEvent({ type: 'leave', error: 'ACCOUNT_DELETED' });
    stateRef.current = onlineReducer(stateRef.current, { type: 'leave', error: 'ACCOUNT_DELETED' });
  }, [storeRecord]);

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
        const msg = openingMessage(stateRef.current);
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
        if (message.type === 'FEEDBACK_RESULT') {
          feedbackWaiters.current.get(message.requestId)?.(message.result.ok ? { ok: true } : message.result);
        }
        if (message.type === 'ERROR' && message.requestId !== undefined) {
          feedbackWaiters.current.get(message.requestId)?.({ ok: false, code: message.code });
          failRequest({ requestId: message.requestId, code: message.code });
        }
        if (message.type === 'ACCOUNT_RESULT' && message.result.ok) {
          if (message.request === 'exportData' && message.export) {
            downloadJson(exportFileName(message.export.account.username, message.export.exportedAt), message.export);
          }
          if (message.request === 'deleteAccount') {
            socketRef.current = null; // der Server schließt; kein Wiederverbinden
            socket.close();
            accountGone();
            return;
          }
        }
        if (message.type === 'AUTH_OK') {
          const record = recordFor(url);
          storeRecord({ ...record, session: message.session, username: message.username, name: message.empireName ?? record.name });
          // Das Konto hat ein Imperium: gleich beitreten
          if (message.empireId !== null && play) socket.send(JSON.stringify(joinMessage({})));
          // Die Übersicht tritt nie bei: Für sie ist die Anmeldung immer abgeschlossen (Phase „authenticated“)
          if (!play) message.empireId = null;
        }
        if (message.type === 'WELCOME') {
          joined = true;
          const record = recordFor(url);
          const name = message.view.self.name;
          if (message.username === null) {
            storeRecord({ ...record, token: message.token ?? record.token, playerId: message.playerId, name });
          } else {
            // Verknüpftes Token-Imperium wird nicht mehr gebraucht
            const linked = record.playerId === message.playerId;
            storeRecord({ ...record, username: message.username, name, ...(linked ? { token: null, playerId: null } : {}) });
          }
        }
        const authenticated = stateRef.current.phase === 'authenticated';
        if (message.type === 'ERROR' && message.requestId === undefined && !joined && !authenticated) {
          const record = savedRef.current;
          if (record && message.code === 'UNKNOWN_TOKEN') storeRecord(record.session ? { ...record, token: null, playerId: null } : null);
          if (record && message.code === 'SESSION_EXPIRED') {
            storeRecord(record.token ? { ...record, session: null, username: null, active: false } : null);
          }
          socketRef.current = null; // Schließen nicht als Verbindungsabbruch werten
          socket.close();
        }
        dispatchEvent({ type: 'message', message, receivedAt: Date.now() });
        stateRef.current = onlineReducer(stateRef.current, { type: 'message', message, receivedAt: Date.now() });
        // Erst nach dem neuen Stand: wartende Aktionen werden gegen ihn geprüft
        if (message.type === 'ACTION_RESULT') pipeline.onResult(message.requestId, message.result.ok);
        if (message.type === 'ERROR' && message.requestId !== undefined) pipeline.onResult(message.requestId, false);
        if (message.type === 'STATE_UPDATE' || message.type === 'TICK_UPDATE') pipeline.onState();
      };
      socket.onclose = (ev) => {
        if (socketRef.current !== socket) return;
        socketRef.current = null;
        pipeline.reset();
        if (ev.code === CLOSE_CODE_ACCOUNT_DELETED) return accountGone();
        dispatchEvent({ type: 'socketClosed', code: ev.code });
      };
    },
    [storeRecord, accountGone, pipeline, play],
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

  const resume = useCallback(
    (url?: string) => {
      const record = savedRef.current;
      // Phase 153: mit der Sitzung auch in eine andere Welt desselben Servers
      const target = url !== undefined && record?.session && sameServer(record.url, url) ? url : record?.url;
      if (record?.session && target) join({ url: target, session: record.session });
      else if (record?.token) join({ url: record.url, token: record.token });
    },
    [join],
  );

  const createEmpire = useCallback((name: string, race: RaceId, emblem: Emblem) => {
    send(socketRef.current, joinMessage({ name, race, emblem }));
  }, []);

  const linkEmpire = useCallback(() => {
    const token = savedRef.current?.token;
    if (token) send(socketRef.current, joinMessage({ token }));
  }, []);

  const prepareSwitch = useCallback(
    (url: string) => {
      if (savedRef.current?.session) storeRecord(recordFor(url));
    },
    [storeRecord],
  );

  const logout = useCallback(() => {
    const record = savedRef.current;
    const socket = socketRef.current;
    socketRef.current = null;
    // Bestehende Verbindung: der Server löscht die Sitzung und schließt. Sonst kurz verbinden, um sie zu löschen.
    if (socket && socket.readyState === WebSocket.OPEN && stateRef.current.session) {
      socket.send(JSON.stringify({ type: 'LOGOUT' }));
    } else {
      socket?.close();
      if (record?.session) {
        try {
          // Über den Server dieser Seite: Nur er spricht sicher ihr Protokoll, die Sitzungen teilen sich alle Welten
          const once = new WebSocket(serverForRef.current(record));
          const session = record.session;
          once.onopen = () => once.send(JSON.stringify(openingMessage({ ...INITIAL_ONLINE_STATE, session })));
          once.onmessage = () => {
            once.send(JSON.stringify({ type: 'LOGOUT' }));
            once.close();
          };
        } catch {
          // Server nicht erreichbar: die Sitzung läuft dort von selbst ab
        }
      }
    }
    // Ein Imperium ohne Konto bleibt zum Fortsetzen gespeichert
    storeRecord(record?.token ? { ...record, session: null, username: null, active: false } : null);
    dispatchEvent({ type: 'leave' });
    stateRef.current = INITIAL_ONLINE_STATE;
  }, [storeRecord]);

  const forget = useCallback(() => storeRecord(null), [storeRecord]);

  const sendFeedback = useCallback(
    (draft: FeedbackDraft, context: FeedbackContext): Promise<FeedbackOutcome> | null => {
      let pending: Promise<FeedbackOutcome> | null = null;
      sendRequest((requestId) => {
        // Warten auf die Antwort beginnt, bevor die Nachricht hinausgeht
        pending = new Promise((resolve) => {
          const waiters = feedbackWaiters.current;
          const timer = window.setTimeout(() => settle({ ok: false, code: 'CONNECTION_FAILED' }), FEEDBACK_TIMEOUT_MS);
          function settle(outcome: FeedbackOutcome) {
            window.clearTimeout(timer);
            waiters.delete(requestId);
            resolve(outcome);
          }
          waiters.set(requestId, settle);
        });
        return feedbackMessage(requestId, draft, context);
      });
      return pending;
    },
    [sendRequest],
  );

  const markFeedbackRead = useCallback((upToId: number) => {
    send(socketRef.current, { type: 'ADMIN_FEEDBACK_READ', upToId });
  }, []);

  const queryHostile = useCallback(
    (filter: HostileFilter, beforeId?: number, limit?: number) =>
      sendRequest((requestId) => ({
        type: 'ADMIN_HOSTILE_QUERY',
        requestId,
        filter,
        ...(beforeId !== undefined ? { beforeId } : {}),
        ...(limit !== undefined ? { limit } : {}),
      })),
    [sendRequest],
  );

  const queryReports = useCallback(
    (options: ReportsQuery = {}) =>
      sendRequest((requestId) => ({
        type: 'REPORTS_QUERY',
        requestId,
        ...(options.beforeEventId !== undefined ? { beforeEventId: options.beforeEventId } : {}),
        ...(options.opponentId !== undefined ? { opponentId: options.opponentId } : {}),
        ...(options.reportType !== undefined ? { reportType: options.reportType } : {}),
        ...(options.limit !== undefined ? { limit: options.limit } : {}),
      })),
    [sendRequest],
  );
  const { reportsPages } = state;
  const reports = useMemo(() => ({ pages: reportsPages, query: queryReports }), [reportsPages, queryReports]);

  const queryEmpire = useCallback((empireId: EmpireId) => sendRequest((requestId) => ({ type: 'ADMIN_EMPIRE_QUERY', requestId, empireId })), [sendRequest]);
  const querySeasons = useCallback(() => sendRequest((requestId) => ({ type: 'ADMIN_SEASONS_QUERY', requestId })), [sendRequest]);
  const querySeason = useCallback((matchId: string) => sendRequest((requestId) => ({ type: 'ADMIN_SEASON_QUERY', requestId, matchId })), [sendRequest]);
  const archiveSeason = useCallback(() => sendRequest((requestId) => ({ type: 'ADMIN_SEASON_ARCHIVE', requestId })), [sendRequest]);
  const querySettings = useCallback(() => send(socketRef.current, { type: 'ADMIN_SETTINGS_QUERY' }), []);
  const setSetting = useCallback(
    (key: ServerSettingKey, value: number | null) => sendRequest((requestId) => ({ type: 'ADMIN_SETTING_SET', requestId, key, value })),
    [sendRequest],
  );
  const resetPassword = useCallback(
    (username: string) => sendRequest((requestId) => ({ type: 'ADMIN_RESET_PASSWORD', requestId, username })),
    [sendRequest],
  );
  const scheduleSeasonEnd = useCallback(
    (endsAt: number | null, nextStartsAt: number | null) => sendRequest((requestId) => ({ type: 'ADMIN_SEASON_SCHEDULE', requestId, endsAt, nextStartsAt })),
    [sendRequest],
  );
  const startNewSeason = useCallback(() => sendRequest((requestId) => ({ type: 'ADMIN_SEASON_NEW', requestId })), [sendRequest]);
  const setWorldOpening = useCallback(
    (opensAt: number | null) => sendRequest((requestId) => ({ type: 'ADMIN_WORLD_OPENING', requestId, opensAt })),
    [sendRequest],
  );

  // Beim Laden der Seite einer Welt mit dem gespeicherten Zugang verbinden (ein Token nur bei der Welt, zu der es gehört);
  // beim Abbau die Verbindung schließen. (StrictMode baut im Dev-Modus einmal ab und wieder auf –
  // deshalb beides in einem Effekt, damit nach dem Neuaufbau wieder verbunden wird.)
  const initialRecord = useRef(savedRecord);
  useEffect(() => {
    const record = initialRecord.current;
    const url = serverForRef.current(record);
    if (play && record?.session) join({ url, session: record.session });
    else if (play && record?.token && record.url === url) join({ url, token: record.token });
    return () => {
      const socket = socketRef.current;
      socketRef.current = null;
      socket?.close();
    };
  }, [join, play]);

  // Wiederverbinden mit wachsender Wartezeit
  useEffect(() => {
    if (state.phase !== 'reconnecting' || !state.request) return;
    const url = state.request.url;
    const handle = window.setTimeout(() => openSocket(url), reconnectDelayMs(state.retries));
    return () => window.clearTimeout(handle);
  }, [state.phase, state.retries, state.request, openSocket]);

  const check = useCallback((action: PlayerAction): ValidationResult => checkInState(stateRef.current, action), []);

  const dispatch = useCallback((action: PlayerAction): ValidationResult => pipeline.submit(action), [pipeline]);

  const dismissNotice = useCallback(() => dispatchEvent({ type: 'dismissNotice' }), []);

  // Chat: Lesemarken je Server und Kanal, im localStorage dieses Browsers
  const serverUrl = state.request?.url ?? null;

  // Phase 125: Season-Wechsel seit dem letzten Besuch erkennen (Start der Season je Server im localStorage)
  const [newSeason, setNewSeason] = useState(false);
  const seasonStartedAt = state.seasonStartedAt;
  useEffect(() => {
    const s = browserStorage();
    // Nur in der Welt selbst: Die Übersicht würde den Hinweis sonst verbrauchen (Phase 165)
    if (!play || !serverUrl || !s || seasonStartedAt === null) return;
    if (noteSeason(s, serverUrl, seasonStartedAt)) setNewSeason(true);
  }, [play, serverUrl, seasonStartedAt]);
  const dismissNewSeason = useCallback(() => setNewSeason(false), []);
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

  const sendChat = useCallback((channel: string, text: string): boolean => {
    const socket = socketRef.current;
    if (stateRef.current.phase !== 'joined' || !socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'CHAT_SEND', channel, text } satisfies ClientMessage));
    return true;
  }, []);

  const reactChat = useCallback((messageId: number, emoji: ChatReactionId, on: boolean): boolean => {
    const socket = socketRef.current;
    if (stateRef.current.phase !== 'joined' || !socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'CHAT_REACT', messageId, emoji, on } satisfies ClientMessage));
    return true;
  }, []);

  const markChatReportDone = useCallback((id: number) => {
    send(socketRef.current, { type: 'ADMIN_CHAT_REPORT_DONE', id });
  }, []);

  const sendAdmin = useCallback((action: AdminAction) => sendRequest((requestId) => ({ type: 'ADMIN_ACTION', requestId, action })), [sendRequest]);

  const { username, accountResult, accountSeasons } = state;
  const account = useMemo<AccountApi | null>(
    () =>
      username && state.session
        ? {
            username,
            lastResult: accountResult,
            changePassword: (currentPassword, newPassword) =>
              sendRequest((requestId) => ({ type: 'CHANGE_PASSWORD', requestId, currentPassword, newPassword }), 'session'),
            exportData: () => sendRequest((requestId) => ({ type: 'EXPORT_DATA', requestId }), 'session'),
            deleteAccount: (password) => sendRequest((requestId) => ({ type: 'DELETE_ACCOUNT', requestId, password }), 'session'),
            seasons: accountSeasons ? { available: accountSeasons.available, seasons: accountSeasons.seasons } : null,
            querySeasons: () => sendRequest((requestId) => ({ type: 'ACCOUNT_SEASONS_QUERY', requestId }), 'session'),
          }
        : null,
    [username, state.session, accountResult, accountSeasons, sendRequest],
  );

  const { achievements: achievementState, achievementsEarned } = state;
  const hasAccount = account !== null;
  const queryAchievements = useCallback(() => void sendRequest((requestId) => ({ type: 'ACHIEVEMENTS_QUERY', requestId }), 'session'), [sendRequest]);
  const achievements = useMemo<AchievementsApi>(
    () => ({
      scope: 'account',
      progress: achievementState,
      available: hasAccount && achievementState?.available !== false,
      fresh: achievementsEarned,
      query: queryAchievements,
    }),
    [achievementState, achievementsEarned, hasAccount, queryAchievements],
  );

  const { admin: isAdmin, adminView, adminLog, adminEmpireAccounts, adminResult, adminFeedback, adminFeedbackUnread, adminHostile, adminEmpire, adminChatReports, adminChatReportsOpen, adminSeasons, adminSeason, adminSeasonArchived, adminSettings, adminPasswordReset } = state;
  const admin = useMemo<AdminApi | null>(
    () =>
      isAdmin
        ? {
            view: adminView,
            log: adminLog,
            empireAccounts: adminEmpireAccounts,
            lastResult: adminResult,
            send: sendAdmin,
            feedback: { entries: adminFeedback, unread: adminFeedbackUnread, markRead: markFeedbackRead },
            hostile: { last: adminHostile, query: queryHostile },
            empireDetail: { last: adminEmpire, query: queryEmpire },
            seasons: {
              overview: adminSeasons,
              detail: adminSeason,
              archived: adminSeasonArchived,
              queryOverview: querySeasons,
              queryDetail: querySeason,
              archive: archiveSeason,
              scheduleEnd: scheduleSeasonEnd,
              startNew: startNewSeason,
              setOpening: setWorldOpening,
            },
            chatReports: { entries: adminChatReports, open: adminChatReportsOpen, markDone: markChatReportDone },
            settings: { view: adminSettings, query: querySettings, set: setSetting },
            accounts: { lastReset: adminPasswordReset, resetPassword },
          }
        : null,
    [
      isAdmin,
      adminView,
      adminLog,
      adminEmpireAccounts,
      adminResult,
      sendAdmin,
      adminFeedback,
      adminFeedbackUnread,
      markFeedbackRead,
      adminHostile,
      queryHostile,
      adminEmpire,
      queryEmpire,
      adminChatReports,
      adminChatReportsOpen,
      markChatReportDone,
      adminSeasons,
      adminSeason,
      adminSeasonArchived,
      querySeasons,
      querySeason,
      archiveSeason,
      scheduleSeasonEnd,
      startNewSeason,
      setWorldOpening,
      adminSettings,
      querySettings,
      setSetting,
      adminPasswordReset,
      resetPassword,
    ],
  );

  const { chat: allChatMessages, chatHistorySeq, chatOlder, chatOlderLoaded, chatRooms, chatBlocked, chatResult, chatSendError, playerId: chatSelf } = state;
  const ownAllianceId = chatSelf ? state.view?.empires[chatSelf]?.allianceId : undefined;
  const chatMessages = useMemo(() => keepOwnAlliance(allChatMessages, ownAllianceId), [allChatMessages, ownAllianceId]);
  const chat = useMemo<ChatApi>(() => {
    const unread = chatSelf ? unreadByChannel(chatMessages, chatPrefs, chatSelf) : {};
    return {
      messages: chatMessages,
      historySeq: chatHistorySeq,
      rooms: chatRooms,
      blocked: chatBlocked,
      unread,
      unreadTotal: totalUnread(unread),
      lastResult: chatResult,
      sendError: chatSendError,
      send: sendChat,
      react: reactChat,
      room: (op, room) => sendRequest((requestId) => ({ type: 'CHAT_ROOM', requestId, op, room })),
      block: (empireId, block) => sendRequest((requestId) => ({ type: 'CHAT_BLOCK', requestId, empireId, block })),
      report: (empireId, reason) => sendRequest((requestId) => ({ type: 'CHAT_REPORT', requestId, empireId, reason })),
      markSeen: (channel) => updateChatPrefs((p) => markChannelSeen(p, channel, chatMessages)),
      older: chatOlder,
      olderLoaded: chatOlderLoaded,
      loadOlder: (channel, beforeId) => sendRequest((requestId) => ({ type: 'CHAT_OLDER', requestId, channel, beforeId })),
    };
  }, [chatMessages, chatHistorySeq, chatOlder, chatOlderLoaded, chatRooms, chatBlocked, chatResult, chatSendError, chatPrefs, chatSelf, sendChat, reactChat, sendRequest, updateChatPrefs]);

  const { pushKey, pushResult } = state;
  const push = useMemo<PushApi | null>(
    () =>
      pushKey && username
        ? {
            key: pushKey,
            subscribe: (subscription, kinds) => sendRequest((requestId) => ({ type: 'PUSH_SUBSCRIBE', requestId, subscription, kinds }), 'session'),
            unsubscribe: (endpoint) => {
              send(socketRef.current, { type: 'PUSH_UNSUBSCRIBE', endpoint } satisfies ClientMessage);
            },
            lastResult: pushResult,
          }
        : null,
    [pushKey, pushResult, username, sendRequest],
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
              noticeSeq: state.noticeSeq,
              dismissNotice,
              chat,
              admin,
              adminEmpires: state.adminEmpires,
              account,
              push,
              reports,
              season: state.season,
            },
            achievements,
          }
        : null,
    [live, state, check, dispatch, dismissNotice, chat, admin, account, push, reports, achievements],
  );

  return { game, state, savedRecord, account, join, resume, createEmpire, linkEmpire, prepareSwitch, logout, forget, sendFeedback, newSeason, dismissNewSeason };
}
