/** Chat: Nachrichten, Räume, Blockieren und Melden. */
import type { WebSocket } from 'ws';
import { dmPartner, type ChatMessage, type EmpireId, type ProtocolErrorCode } from '@quadrant-reign/game-core';
import type { HandlerTable, ServerContext } from './context';

/** Direktnachricht an ein Konto ohne Verbindung zu dieser Welt: Push (Phase 158), sofern der Empfänger die Nachricht sehen darf. */
function pushDirectMessage(ctx: ServerContext, sender: EmpireId, message: ChatMessage): void {
  if (!ctx.push) return;
  const partner = dmPartner(message.channel, sender);
  if (partner === null || !ctx.room.chat.canSee(partner, message)) return;
  const owner = ctx.room.accountEmpires().find((e) => e.empireId === partner);
  if (!owner || ctx.accountConnected(owner.accountId)) return;
  try {
    ctx.push.notify(owner.accountId, 'messages', { name: message.name });
  } catch (error) {
    ctx.log(`Fehler beim Push einer Direktnachricht: ${String(error)}`);
  }
}

function chatResult(
  ctx: ServerContext,
  socket: WebSocket,
  requestId: number,
  result: { ok: true; channel?: string } | { ok: false; code: ProtocolErrorCode },
): void {
  ctx.send(socket, { type: 'CHAT_RESULT', requestId, result: result.ok ? { ok: true, ...(result.channel !== undefined ? { channel: result.channel } : {}) } : result });
}

export const chatHandlers: HandlerTable<'CHAT_SEND' | 'CHAT_ROOM' | 'CHAT_OLDER' | 'CHAT_REACT' | 'CHAT_BLOCK' | 'CHAT_REPORT'> = {
  CHAT_SEND: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      if (!conn.chatBucket.take(ctx.now())) return ctx.sendError(socket, 'CHAT_RATE_LIMITED');
      const result = room.chat.send(conn.empireId, msg.channel, msg.text, ctx.now());
      if (!result.ok) return ctx.sendError(socket, result.code);
      // Jeder bekommt nur, was er sehen darf (Raum, Direktnachricht, Blockierungen)
      for (const [other, otherConn] of ctx.clients) {
        if (otherConn.empireId !== null && room.chat.canSee(otherConn.empireId, result.message)) ctx.send(other, { type: 'CHAT_MESSAGE', message: result.message });
      }
      pushDirectMessage(ctx, conn.empireId, result.message);
    },
  },

  /** Raum anlegen, betreten oder verlassen; danach Räume und Verlauf des Raums an den Spieler, Mitgliederzahl an die anderen. */
  CHAT_ROOM: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      const empireId = conn.empireId;
      if (!conn.chatBucket.take(ctx.now())) return chatResult(ctx, socket, msg.requestId, { ok: false, code: 'CHAT_RATE_LIMITED' });
      const result = room.chat.room(empireId, msg.op, msg.room, ctx.now());
      chatResult(ctx, socket, msg.requestId, result);
      if (!result.ok || result.channel === undefined) return;
      ctx.sendChatState(socket, empireId);
      if (msg.op !== 'leave') ctx.send(socket, { type: 'CHAT_HISTORY', channel: result.channel, messages: room.chat.channelHistory(empireId, result.channel) });
      ctx.sendRoomMembersState(result.channel, socket);
    },
  },

  /** Ältere Nachrichten eines Kanals (Phase 108); was der Spieler nicht sehen darf, bleibt leer. */
  CHAT_OLDER: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const page = ctx.room.chat.older(conn.empireId, msg.channel, msg.beforeId);
      ctx.send(socket, { type: 'CHAT_OLDER_PAGE', requestId: msg.requestId, channel: msg.channel, ...page });
    },
  },

  /** Reaktion setzen oder entfernen (Phase 118); jeder, der die Nachricht sieht, bekommt die Reaktionen ohne seine Blockierten. */
  CHAT_REACT: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      if (!conn.reactionBucket.take(ctx.now())) return ctx.sendError(socket, 'CHAT_RATE_LIMITED');
      const result = room.chat.react(conn.empireId, msg.messageId, msg.emoji, msg.on, ctx.now());
      if (!result.ok) return ctx.sendError(socket, result.code);
      if (!result.changed) return;
      const { message } = result;
      for (const [other, otherConn] of ctx.clients) {
        if (otherConn.empireId === null || !room.chat.canSee(otherConn.empireId, message)) continue;
        ctx.send(other, { type: 'CHAT_REACTIONS', messageId: message.id, channel: message.channel, reactions: room.chat.reactionsOf(otherConn.empireId, message.id) });
      }
    },
  },

  /** Blockieren wirkt auf den ganzen Verlauf: der Spieler bekommt ihn neu. */
  CHAT_BLOCK: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const result = ctx.room.chat.block(conn.empireId, msg.empireId, msg.block, ctx.now());
      chatResult(ctx, socket, msg.requestId, result);
      if (result.ok) ctx.sendChatState(socket, conn.empireId, true);
    },
  },

  CHAT_REPORT: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      const result = ctx.room.chat.report(conn.empireId, msg.empireId, msg.reason, ctx.now());
      chatResult(ctx, socket, msg.requestId, result.ok ? { ok: true } : result);
      if (!result.ok) return;
      ctx.log(`Chat-Meldung #${result.id}: ${conn.empireId} meldet ${msg.empireId}`);
      ctx.broadcastAdminChatReports();
    },
  },
};
