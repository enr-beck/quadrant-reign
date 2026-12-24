/** Beitritt und Spielaktionen. */
import { CLOSE_CODE_REPLACED, PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import type { HandlerTable } from './context';

export const gameHandlers: HandlerTable<'JOIN' | 'ACTION'> = {
  JOIN: {
    handle(ctx, socket, conn, msg) {
      const { room, limits, now, log } = ctx;
      if (conn.empireId !== null) return ctx.sendError(socket, 'ALREADY_JOINED');
      if (msg.protocol !== PROTOCOL_VERSION) return ctx.sendError(socket, 'PROTOCOL_MISMATCH');
      if (conn.authPending) return ctx.sendError(socket, 'AUTH_PENDING');
      const account = conn.account;
      // Ohne Konto nur noch Wiederverbinden mit Token; neue Imperien brauchen ein Konto.
      if (!account && msg.token === undefined) return ctx.sendError(socket, 'ACCOUNT_REQUIRED');
      // Neue Imperien sind pro Adresse begrenzt; Wiederverbinden und Verknüpfen nicht.
      const creates = account !== null && msg.token === undefined && room.accountEmpire(account) === null;
      // Phase 153: Vor der Eröffnung gründen nur Admins (zum Einrichten); vorhandene Imperien melden sich weiter an
      if (creates && room.opensAt !== null && !ctx.isAdminAccount(account)) return ctx.sendError(socket, 'WORLD_NOT_OPEN');
      if (creates && !limits.newEmpires.allows(conn.ip, now())) {
        log(`Beitritt abgelehnt (zu viele neue Imperien): ${conn.ip}`);
        return ctx.sendError(socket, 'TOO_MANY_EMPIRES');
      }
      const result = account ? room.joinAccount(account, msg.name, msg.race, msg.token, msg.emblem) : room.join(msg.name, msg.race, msg.token, msg.emblem);
      if (!result.ok) return ctx.sendError(socket, result.code);
      if (!result.rejoined) limits.newEmpires.record(conn.ip, now());

      // Dieselbe Person an anderer Stelle (z. B. zweiter Tab) wird abgemeldet.
      for (const [other, otherConn] of ctx.clients) {
        if (other !== socket && otherConn.empireId === result.empireId) {
          otherConn.empireId = null;
          other.close(CLOSE_CODE_REPLACED, 'replaced');
        }
      }
      conn.empireId = result.empireId;
      conn.keepsHistory = msg.keepsHistory === true;
      if (conn.joinTimer) clearTimeout(conn.joinTimer);
      conn.joinTimer = null;
      const admin = ctx.isAdmin(conn);
      const view = room.view(result.empireId);
      const adminEmpires = ctx.adminEmpires();
      ctx.state.noteSent(socket, view, adminEmpires);
      ctx.send(socket, {
        type: 'WELCOME',
        playerId: result.empireId,
        ...(result.token !== undefined ? { token: result.token } : {}),
        username: account?.username ?? null,
        view,
        tickIntervalMs: ctx.tickIntervalMs(),
        msUntilNextTick: ctx.msUntilNextTick(),
        admin,
        adminEmpires,
        season: room.season,
        ...(ctx.push && account ? { pushKey: ctx.push.publicKey } : {}),
      });
      ctx.sendChatState(socket, result.empireId, true);
      if (account) ctx.announceAchievements(account.id);
      if (admin) {
        ctx.state.sendAdminTo(socket);
        ctx.send(socket, ctx.adminChatReportsMessage());
        const feedbackMessage = ctx.adminFeedbackMessage();
        if (feedbackMessage) ctx.send(socket, feedbackMessage);
      }
      if (result.linked) {
        log(`Verknüpft: ${result.empireId} mit Konto ${account?.username ?? '?'}`);
        ctx.changed();
      }
      if (!result.rejoined) {
        log(`Beitritt: ${result.empireId}${account ? ` (Konto ${account.username})` : ''}`);
        ctx.changed();
        // Das neue Imperium erscheint bei allen anderen in der Galaxie.
        ctx.state.changed();
      }
    },
  },

  ACTION: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      let result;
      try {
        result = ctx.room.act(conn.empireId, msg.action);
      } catch (error) {
        ctx.log(`Fehler bei Aktion ${msg.action.type}: ${String(error)}`);
        result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
      }
      ctx.send(socket, { type: 'ACTION_RESULT', requestId: msg.requestId, result });
      if (!result.ok) ctx.requestLog.rejectedAction(conn, msg.action.type, result.reason, ctx.now());
      if (result.ok) {
        ctx.changed(false);
        ctx.state.changed(socket);
        // Neu in einer Allianz (Phase 91): bisheriger Verlauf der Allianz-Kanäle
        if (msg.action.type === 'ALLIANCE_ACCEPT') {
          for (const channel of ctx.room.chat.allianceChannelsOf(conn.empireId)) ctx.send(socket, { type: 'CHAT_HISTORY', channel, messages: ctx.room.chat.channelHistory(conn.empireId, channel) });
        }
      }
    },
  },
};
