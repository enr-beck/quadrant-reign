/** Baut den Handler-Kontext: Senden und Verteilen an die verbundenen Clients, Admin-Prüfung, Protokoll und Speichern. */
import type { WebSocket } from 'ws';
import { parseChannel, usernameKey, type EmpireId, type ServerMessage } from '@quadrant-reign/game-core';
import type { GameRoom } from '../room';
import type { Account } from '../accounts';
import type { Connection, ServerContext } from './context';

/** So viele neueste Feedback-Einträge bekommt die Admin-Ansicht */
export const ADMIN_FEEDBACK_LIMIT = 100;

export interface ContextOptions extends Pick<ServerContext, 'room' | 'auth' | 'feedback' | 'hostility' | 'push' | 'seasons' | 'version' | 'world' | 'worlds' | 'tickIntervalMs' | 'settings' | 'clients' | 'limits' | 'requestLog' | 'now' | 'log' | 'msUntilNextTick' | 'seasonScheduleChanged' | 'startNewSeason'> {
  /** Konten (Benutzernamen) mit Admin-Rechten */
  adminAccounts: Iterable<string>;
  /** Nur für Browser-Tests: jedes beigetretene Konto hat Admin-Rechte */
  allAdmins: boolean;
  /** Wird nach jeder Änderung am Spielstand aufgerufen (Speichern) */
  onChange: (room: GameRoom) => void;
}

export function createContext(options: ContextOptions): ServerContext {
  const { room, clients, feedback, hostility, push, now, log } = options;
  const adminAccounts = new Set([...options.adminAccounts].map(usernameKey));
  const allAdmins = options.allAdmins;

  /** Admin-Konto unabhängig vom Beitritt (Phase 153: Gründen vor der Eröffnung) */
  const isAdminAccount = (account: Account): boolean => allAdmins || adminAccounts.has(usernameKey(account.username));
  const isAdmin = (conn: Connection): boolean => conn.empireId !== null && conn.account !== null && isAdminAccount(conn.account);

  function adminEmpires(): EmpireId[] {
    if (!allAdmins && adminAccounts.size === 0) return [];
    return room
      .accountEmpires()
      .filter(({ accountId }) => {
        const account = options.auth.account(accountId);
        return account !== null && (allAdmins || adminAccounts.has(usernameKey(account.username)));
      })
      .map(({ empireId }) => empireId);
  }

  /** Benutzername je Imperium mit Konto, nur für Admins (Phase 147). */
  function empireAccounts(): Record<EmpireId, string> {
    return Object.fromEntries(
      room.accountEmpires().flatMap(({ accountId, empireId }) => {
        const account = options.auth.account(accountId);
        return account === null ? [] : [[empireId, account.username]];
      }),
    );
  }

  const adminStateMessage = (): ServerMessage => ({ type: 'ADMIN_STATE', admin: room.adminView(), log: room.adminLog(), accounts: empireAccounts() });

  /**
   * Konto mit einer offenen Verbindung zu dieser Welt? Eine schließende Verbindung (Close-Frame schon erhalten, `close`
   * noch nicht ausgelöst) zählt nicht: Sie bekommt nichts mehr (siehe `send`), also soll stattdessen ein Push kommen.
   */
  const accountConnected = (accountId: number): boolean => {
    for (const [socket, conn] of clients) if (socket.readyState === socket.OPEN && conn.empireId !== null && conn.account?.id === accountId) return true;
    return false;
  };

  /** Neue Ereignisse als Web-Push an Konten ohne Verbindung (Phase 158); ein Fehler darf Tick und Aktionen nicht aufhalten. */
  function sendPush(): void {
    if (!push) return;
    try {
      push.afterChange(room.state, room.accountEmpires(), accountConnected);
    } catch (error) {
      log(`Fehler beim Push: ${String(error)}`);
    }
  }

  /** Neue Angriffe und Spionage ins Protokoll; ein Fehler dort darf Tick und Aktionen nicht aufhalten. */
  function recordHostility(): void {
    if (!hostility) return;
    try {
      hostility.record(room.matchId, room.state, now());
    } catch (error) {
      log(`Fehler im Protokoll der Angriffe: ${String(error)}`);
    }
  }

  /** Phase 124: Angriffswarnungen und geteilte Berichte in die Berichte-Kanäle der Allianzen, an alle, die sie sehen dürfen. */
  function postAllyNotices(): void {
    try {
      for (const message of room.postAllyNotices(now())) {
        for (const [socket, conn] of clients) {
          if (conn.empireId !== null && room.chat.canSee(conn.empireId, message)) send(socket, { type: 'CHAT_MESSAGE', message });
        }
      }
    } catch (error) {
      log(`Fehler bei den Angriffswarnungen: ${String(error)}`);
    }
  }

  /** Spielstand speichern; ein Fehler darf Tick und Aktionen nicht aufhalten (Phase 166, main.ts versucht es erneut). */
  function save(): void {
    try {
      options.onChange(room);
    } catch (error) {
      log(`FEHLER beim Speichern: ${String(error)}`);
    }
  }

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  function broadcast(make: (empireId: EmpireId) => ServerMessage, except?: WebSocket): void {
    for (const [socket, conn] of clients) {
      // erst die Verbindung prüfen, dann die Sicht berechnen: eine schließende bekommt nichts mehr
      if (conn.empireId === null || socket === except || socket.readyState !== socket.OPEN) continue;
      try {
        send(socket, make(conn.empireId));
      } catch (error) {
        // ein Fehler bei einem Empfänger darf die übrigen nicht aufhalten (Phase 166)
        log(`FEHLER beim Senden an ${conn.empireId}: ${String(error)}`);
      }
    }
  }

  /** Schickt allen verbundenen Admins eine Nachricht, die erst beim ersten Admin erzeugt wird (null = nichts senden). */
  function sendToAdmins(make: () => ServerMessage | null): void {
    let message: ServerMessage | null | undefined;
    for (const [socket, conn] of clients) {
      if (!isAdmin(conn)) continue;
      if (message === undefined) message = make();
      if (message) send(socket, message);
    }
  }

  function broadcastAdmin(): void {
    if (!allAdmins && adminAccounts.size === 0) return;
    sendToAdmins(adminStateMessage);
  }

  /** Zuletzt an Admins verschickte Zahl ungelesener Rückmeldungen (Phase 137, Abgleich beim Tick). */
  let sentFeedbackUnread: number | null = null;
  const adminFeedbackMessage = (): ServerMessage | null => {
    if (!feedback) return null;
    const unread = feedback.unreadCount();
    sentFeedbackUnread = unread;
    return { type: 'ADMIN_FEEDBACK', entries: feedback.list(ADMIN_FEEDBACK_LIMIT), unread };
  };

  /**
   * Phase 137: Die Kommandozeile (feedbackCli) schreibt als eigener Prozess in die Datenbank. Weicht die Zahl
   * ungelesener Einträge von der zuletzt verschickten ab, bekommen alle verbundenen Admins die aktuelle Liste.
   */
  function syncAdminFeedback(): void {
    if (!feedback || feedback.unreadCount() === sentFeedbackUnread) return;
    sendToAdmins(adminFeedbackMessage);
  }

  const adminChatReportsMessage = (): ServerMessage => ({ type: 'ADMIN_CHAT_REPORTS', reports: room.chat.reports(), open: room.chat.openReports() });

  function sendChatState(socket: WebSocket, empireId: EmpireId, history = false): void {
    send(socket, { type: 'CHAT_STATE', ...room.chat.state(empireId) });
    if (history) send(socket, { type: 'CHAT_HISTORY', messages: room.chat.history(empireId) });
  }

  return {
    room,
    auth: options.auth,
    feedback,
    hostility,
    push,
    seasons: options.seasons,
    version: options.version,
    world: options.world,
    worlds: options.worlds,
    tickIntervalMs: options.tickIntervalMs,
    settings: options.settings,
    clients,
    limits: options.limits,
    requestLog: options.requestLog,
    now,
    log,
    msUntilNextTick: options.msUntilNextTick,
    seasonScheduleChanged: options.seasonScheduleChanged,
    startNewSeason: options.startNewSeason,
    accountConnected,
    isAdmin,
    isAdminAccount,
    adminEmpires,
    changed() {
      recordHostility();
      postAllyNotices();
      sendPush();
      save();
    },
    send,
    sendError: (socket, code, requestId) => send(socket, { type: 'ERROR', code, ...(requestId === undefined ? {} : { requestId }) }),
    broadcast,
    broadcastState(except) {
      const admins = adminEmpires();
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id), adminEmpires: admins }), except);
      broadcastAdmin();
    },
    adminStateMessage,
    broadcastAdmin,
    broadcastAdminFeedback: () => sendToAdmins(adminFeedbackMessage),
    syncAdminFeedback,
    broadcastAdminChatReports: () => sendToAdmins(adminChatReportsMessage),
    broadcastAdminSettings: () => sendToAdmins(() => ({ type: 'ADMIN_SETTINGS', settings: options.settings.view() })),
    adminFeedbackMessage,
    adminChatReportsMessage,
    sendChatState,
    sendRoomMembersState(channel, except) {
      const parsed = parseChannel(channel);
      if (parsed?.kind !== 'room') return;
      const members = new Set(room.chat.roomMembers(parsed.key));
      for (const [socket, conn] of clients) {
        if (socket !== except && conn.empireId !== null && members.has(conn.empireId)) sendChatState(socket, conn.empireId);
      }
    },
  };
}
