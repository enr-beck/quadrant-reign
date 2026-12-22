/** Anmeldung, Abmeldung und Kontoänderungen (Passwort, Löschen, Datenexport). */
import type { WebSocket } from 'ws';
import { CLOSE_CODE_ACCOUNT_DELETED, PROTOCOL_VERSION, type AccountRequestKind, type EmpireId, type GameEvent } from '@quadrant-reign/game-core';
import type { Account, AccountChangeResult, AuthResult } from '../accounts';
import type { Connection, HandlerTable, ServerContext } from './context';
import { anonymizeArchivedAccount } from '../seasonAdmin';

function sendAccountResult(ctx: ServerContext, socket: WebSocket, requestId: number, request: AccountRequestKind, result: AccountChangeResult): void {
  ctx.send(socket, { type: 'ACCOUNT_RESULT', requestId, request, result });
}

/** Andere Verbindungen desselben Kontos (weitere Geräte oder Tabs) trennen. */
function closeOtherConnections(ctx: ServerContext, socket: WebSocket, accountId: number, code: number, reason: string): void {
  for (const [other, otherConn] of ctx.clients) {
    if (other === socket || otherConn.account?.id !== accountId) continue;
    otherConn.account = null;
    otherConn.session = null;
    otherConn.empireId = null;
    other.close(code, reason);
  }
}

/**
 * Gemeinsamer Ablauf für Änderungen mit Passwort: angemeldet, keine laufende Prüfung, Limit für Fehlversuche
 * (zählt wie falsche Anmeldungen). `run` prüft das Passwort und ändert das Konto.
 */
async function withPassword(
  ctx: ServerContext,
  socket: WebSocket,
  conn: Connection,
  requestId: number,
  request: AccountRequestKind,
  run: (account: Account) => Promise<AccountChangeResult>,
): Promise<{ account: Account; result: AccountChangeResult } | null> {
  const { limits, now, log } = ctx;
  const account = conn.account;
  if (!account) {
    sendAccountResult(ctx, socket, requestId, request, { ok: false, code: 'NOT_AUTHENTICATED' });
    return null;
  }
  if (conn.authPending) {
    sendAccountResult(ctx, socket, requestId, request, { ok: false, code: 'AUTH_PENDING' });
    return null;
  }
  if (!limits.failedLogins.allows(conn.ip, now())) {
    log(`Kontoänderung abgelehnt (zu viele Fehlversuche): ${conn.ip}`);
    sendAccountResult(ctx, socket, requestId, request, { ok: false, code: 'AUTH_RATE_LIMITED' });
    return null;
  }
  conn.authPending = true;
  let result: AccountChangeResult;
  try {
    result = await run(account);
  } catch (error) {
    log(`Fehler bei der Kontoänderung: ${String(error)}`);
    result = { ok: false, code: 'BAD_CREDENTIALS' };
  } finally {
    conn.authPending = false;
  }
  if (!result.ok && result.code === 'BAD_CREDENTIALS') limits.failedLogins.record(conn.ip, now());
  return { account, result };
}

/** Archivierte Berichte für den Datenexport; ein Fehler der Datenbank darf den Export nicht verhindern. */
function exportReports(ctx: ServerContext, empireId: EmpireId | null): GameEvent[] {
  if (!ctx.hostility || empireId === null) return [];
  try {
    return ctx.hostility.allReports(ctx.room.matchId, empireId);
  } catch (error) {
    ctx.log(`Fehler beim Lesen des Berichtsarchivs: ${String(error)}`);
    return [];
  }
}

export const accountHandlers: HandlerTable<'AUTH' | 'LOGOUT' | 'CHANGE_PASSWORD' | 'DELETE_ACCOUNT' | 'EXPORT_DATA' | 'ADMIN_RESET_PASSWORD'> = {
  /**
   * Passwort-Reset durch einen Admin (Phase 112): wie `accountsCli reset-password`, aber im laufenden Server, sodass
   * auch offene Verbindungen des Kontos enden. Das Übergangspasswort geht nur an den anfragenden Admin, nicht ins Log.
   */
  ADMIN_RESET_PASSWORD: {
    needs: 'admin',
    async handle(ctx, socket, conn, msg) {
      const admin = conn.account?.username ?? conn.empireId;
      let reset: Awaited<ReturnType<ServerContext['auth']['resetPassword']>> = null;
      try {
        reset = await ctx.auth.resetPassword(msg.username);
      } catch (error) {
        ctx.log(`Fehler beim Zurücksetzen des Passworts: ${String(error)}`);
      }
      if (reset) {
        ctx.log(`Passwort zurückgesetzt: ${reset.username} von ${admin}`);
        closeOtherConnections(ctx, socket, reset.accountId, 1000, 'password reset');
      }
      if (!ctx.clients.has(socket)) return;
      ctx.send(socket, { type: 'ADMIN_PASSWORD_RESET', requestId: msg.requestId, username: reset?.username ?? null, password: reset?.password ?? null });
    },
  },


  /** Anmeldung vor dem Beitritt; Passwörter werden asynchron geprüft. */
  AUTH: {
    async handle(ctx, socket, conn, msg) {
      const { auth, limits, now, log } = ctx;
      if (conn.authPending) return ctx.sendError(socket, 'AUTH_PENDING');
      if (conn.account !== null || conn.empireId !== null) return ctx.sendError(socket, 'ALREADY_AUTHENTICATED');
      if (msg.protocol !== PROTOCOL_VERSION) return ctx.sendError(socket, 'PROTOCOL_MISMATCH');
      const at = now();
      let result: AuthResult;
      if (msg.mode === 'session') {
        result = auth.resume(msg.session, at);
      } else {
        const limiter = msg.mode === 'register' ? limits.newAccounts : limits.failedLogins;
        if (!limiter.allows(conn.ip, at)) {
          log(`Anmeldung abgelehnt (zu viele Versuche): ${conn.ip}`);
          return ctx.sendError(socket, 'AUTH_RATE_LIMITED');
        }
        conn.authPending = true;
        try {
          result = msg.mode === 'register' ? await auth.register(msg.username, msg.password, at) : await auth.login(msg.username, msg.password, at);
        } catch (error) {
          log(`Fehler bei der Anmeldung: ${String(error)}`);
          result = { ok: false, code: 'BAD_CREDENTIALS' };
        } finally {
          conn.authPending = false;
        }
        if (msg.mode === 'register' ? result.ok : !result.ok) limiter.record(conn.ip, now());
      }
      // Verbindung inzwischen geschlossen: Sitzung wird trotzdem gespeichert, der Client meldet sich neu an
      if (!ctx.clients.has(socket)) return;
      if (!result.ok) return ctx.sendError(socket, result.code);
      conn.account = result.account;
      conn.session = result.session;
      // Angemeldete Verbindungen dürfen sich Zeit lassen (z. B. Imperium gründen)
      if (conn.joinTimer) clearTimeout(conn.joinTimer);
      conn.joinTimer = null;
      if (msg.mode === 'register') log(`Neues Konto: ${result.account.username} (${conn.ip})`);
      const empireId = ctx.room.accountEmpire(result.account.id);
      ctx.send(socket, {
        type: 'AUTH_OK',
        username: result.account.username,
        session: result.session,
        empireId,
        empireName: empireId === null ? null : (ctx.room.state.empires[empireId]?.name ?? null),
        seasonStartedAt: ctx.room.startedAt,
      });
    },
  },

  LOGOUT: {
    handle(ctx, socket, conn) {
      if (conn.session !== null) ctx.auth.logout(conn.session);
      conn.account = null;
      conn.session = null;
      conn.empireId = null;
      socket.close(1000, 'logout');
    },
  },

  CHANGE_PASSWORD: {
    async handle(ctx, socket, conn, msg) {
      const done = await withPassword(ctx, socket, conn, msg.requestId, 'changePassword', (account) =>
        ctx.auth.changePassword(account.id, msg.currentPassword, msg.newPassword, conn.session),
      );
      if (!done) return;
      if (done.result.ok) {
        ctx.log(`Passwort geändert: ${done.account.username} (${conn.ip})`);
        // Die übrigen Sitzungen sind gelöscht; offene Verbindungen damit enden auch
        closeOtherConnections(ctx, socket, done.account.id, 1000, 'password changed');
      }
      sendAccountResult(ctx, socket, msg.requestId, 'changePassword', done.result);
    },
  },

  DELETE_ACCOUNT: {
    async handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      let released: EmpireId | null = null;
      const done = await withPassword(ctx, socket, conn, msg.requestId, 'deleteAccount', (account) =>
        // Erst das Imperium freigeben, dann das Konto löschen
        ctx.auth.deleteAccount(account.id, msg.password, () => {
          released = room.releaseAccount(account.id);
          ctx.push?.removeAccount(account.id);
          ctx.feedback?.anonymizeAccount(account.id);
          if (ctx.seasons) anonymizeArchivedAccount(ctx.seasons, account.id);
        }),
      );
      if (!done) return;
      if (!done.result.ok) return sendAccountResult(ctx, socket, msg.requestId, 'deleteAccount', done.result);
      ctx.log(`Konto gelöscht: ${done.account.username}${released ? ` (Imperium ${released} an die KI)` : ''} (${conn.ip})`);
      closeOtherConnections(ctx, socket, done.account.id, CLOSE_CODE_ACCOUNT_DELETED, 'account deleted');
      sendAccountResult(ctx, socket, msg.requestId, 'deleteAccount', done.result);
      conn.account = null;
      conn.session = null;
      conn.empireId = null;
      socket.close(1000, 'account deleted');
      if (released !== null) {
        ctx.changed();
        ctx.broadcastState();
        // Nachrichten, Räume und Blockierungen des Imperiums sind weg
        for (const [other, otherConn] of ctx.clients) {
          if (otherConn.empireId !== null) ctx.sendChatState(other, otherConn.empireId, true);
        }
      }
    },
  },

  EXPORT_DATA: {
    handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      const data = conn.account ? ctx.auth.exportAccount(conn.account.id, conn.session) : null;
      if (!conn.account || !data) return sendAccountResult(ctx, socket, msg.requestId, 'exportData', { ok: false, code: 'NOT_AUTHENTICATED' });
      const empireId = room.accountEmpire(conn.account.id);
      const game =
        empireId === null ? { empire: null, chat: [], chatRooms: [], chatBlocked: [], chatReports: [], chatReactions: [], adminLog: [] } : room.exportEmpire(empireId);
      ctx.send(socket, {
        type: 'ACCOUNT_RESULT',
        requestId: msg.requestId,
        request: 'exportData',
        result: { ok: true },
        export: {
          format: 6,
          exportedAt: ctx.now(),
          ...data,
          ...game,
          reports: exportReports(ctx, empireId),
          feedback: ctx.feedback?.forAccount(conn.account.id) ?? [],
          pushSubscriptions: ctx.push?.exportFor(conn.account.id) ?? [],
        },
      });
    },
  },
};
