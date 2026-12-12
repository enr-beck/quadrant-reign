/** Feedback der Spieler und das Gelesen-Markieren durch Admins. */
import { normalizeFeedbackText, type ProtocolErrorCode } from '@quadrant-reign/game-core';
import type { HandlerTable } from './context';

export const feedbackHandlers: HandlerTable<'FEEDBACK' | 'ADMIN_FEEDBACK_READ'> = {
  /** Feedback: auch vor Anmeldung und Beitritt (Einzelspiel); Konto und Imperium kommen aus der Verbindung. */
  FEEDBACK: {
    handle(ctx, socket, conn, msg) {
      const { feedback, limits, log } = ctx;
      const reply = (result: { ok: true } | { ok: false; code: ProtocolErrorCode }) => ctx.send(socket, { type: 'FEEDBACK_RESULT', requestId: msg.requestId, result });
      const text = normalizeFeedbackText(msg.text);
      if (!feedback || text === null) return reply({ ok: false, code: 'INVALID_FEEDBACK' });
      const at = ctx.now();
      if (!limits.feedbackPerIp.allows(conn.ip, at) || !limits.feedbackTotal.allows('*', at)) {
        log(`Feedback abgelehnt (zu viele): ${conn.ip}`);
        return reply({ ok: false, code: 'FEEDBACK_RATE_LIMITED' });
      }
      limits.feedbackPerIp.record(conn.ip, at);
      limits.feedbackTotal.record('*', at);
      const empire = conn.empireId === null ? undefined : ctx.room.state.empires[conn.empireId];
      const entry = feedback.add({
        at,
        kind: msg.kind,
        text,
        context: msg.context,
        accountId: conn.account?.id ?? null,
        username: conn.account?.username ?? null,
        empireId: conn.empireId,
        empireName: empire?.name ?? null,
      });
      log(`Feedback #${entry.id} (${entry.kind}, ${msg.context.mode}${conn.account ? `, Konto ${conn.account.username}` : ''}): ${text.length} Zeichen`);
      reply({ ok: true });
      ctx.broadcastAdminFeedback();
    },
  },

  ADMIN_FEEDBACK_READ: {
    needs: 'admin',
    handle(ctx, _socket, _conn, msg) {
      if (ctx.feedback && ctx.feedback.markRead(msg.upToId, ctx.now()) > 0) ctx.broadcastAdminFeedback();
    },
  },
};
