/** Admin-Werkzeuge: Änderungen an Imperien, Chat-Meldungen, Protokoll der Angriffe, Imperiumsdetails. */
import type { ChatMessage, HostileLogEntry } from '@quadrant-reign/game-core';
import type { HandlerTable } from './context';

export const adminHandlers: HandlerTable<'ADMIN_ACTION' | 'ADMIN_CHAT_REPORT_DONE' | 'ADMIN_HOSTILE_QUERY' | 'ADMIN_EMPIRE_QUERY'> = {
  ADMIN_ACTION: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const empireId = conn.empireId;
      let result;
      try {
        result = ctx.room.adminAct(empireId, msg.action, ctx.now());
      } catch (error) {
        ctx.log(`Fehler bei Admin-Aktion ${msg.action.type}: ${String(error)}`);
        result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
      }
      ctx.send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result: result.ok ? { ok: true } : result });
      if (result.ok) {
        const fields = result.entry.fields.map((f) => `${'id' in f ? `${f.field}:${f.id}` : f.field} ${f.before} → ${f.after}`);
        ctx.log(`Admin ${empireId} ändert ${msg.action.targetId} (#${result.entry.id}): ${fields.join(', ') || 'keine Änderung'}`);
        ctx.changed();
        ctx.state.changed(socket);
      }
    },
  },

  ADMIN_CHAT_REPORT_DONE: {
    needs: 'admin',
    handle(ctx, _socket, _conn, msg) {
      if (ctx.room.chat.markHandled(msg.id, ctx.now())) ctx.broadcastAdminChatReports();
    },
  },

  /** Protokoll der Angriffe und Spionage: nur für Admins, gefiltert und seitenweise aus der Datenbank. */
  ADMIN_HOSTILE_QUERY: {
    needs: 'admin',
    handle(ctx, socket, _conn, msg) {
      let page: { entries: HostileLogEntry[]; hasMore: boolean } = { entries: [], hasMore: false };
      if (ctx.hostility) {
        try {
          page = ctx.hostility.query(ctx.room.matchId, {
            filter: msg.filter,
            ...(msg.beforeId !== undefined ? { beforeId: msg.beforeId } : {}),
            ...(msg.limit !== undefined ? { limit: msg.limit } : {}),
          });
        } catch (error) {
          ctx.log(`Fehler beim Lesen des Protokolls der Angriffe: ${String(error)}`);
        }
      }
      ctx.send(socket, { type: 'ADMIN_HOSTILE_LOG', requestId: msg.requestId, ...page });
    },
  },

  /** Alle Details eines Imperiums für die Admin-Ansicht: vollständiges Imperium und seine Nachrichten im allgemeinen Chat. */
  ADMIN_EMPIRE_QUERY: {
    needs: 'admin',
    handle(ctx, socket, _conn, msg) {
      const state = ctx.room.state;
      const empire = Object.prototype.hasOwnProperty.call(state.empires, msg.empireId) ? state.empires[msg.empireId]! : null;
      let chat: ChatMessage[] = [];
      if (empire) {
        try {
          chat = ctx.room.chat.recentGeneral(empire.id);
        } catch (error) {
          ctx.log(`Fehler beim Lesen des Chats für die Admin-Ansicht: ${String(error)}`);
        }
      }
      ctx.send(socket, { type: 'ADMIN_EMPIRE_DETAIL', requestId: msg.requestId, tick: state.tick, empire, chat });
    },
  },
};
