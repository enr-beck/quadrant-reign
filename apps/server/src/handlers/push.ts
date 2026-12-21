/** Web-Push-Abos (Phase 158): anlegen bzw. ändern und löschen; nur angemeldet, das Abo hängt an der Sitzung. */
import { hashToken } from '../security';
import type { HandlerTable } from './context';

export const pushHandlers: HandlerTable<'PUSH_SUBSCRIBE' | 'PUSH_UNSUBSCRIBE'> = {
  PUSH_SUBSCRIBE: {
    handle(ctx, socket, conn, msg) {
      const reply = (result: { ok: true } | { ok: false; code: 'PUSH_UNAVAILABLE' | 'PUSH_INVALID' | 'NOT_AUTHENTICATED' }) =>
        ctx.send(socket, { type: 'PUSH_RESULT', requestId: msg.requestId, result });
      if (!conn.account || !conn.session) return reply({ ok: false, code: 'NOT_AUTHENTICATED' });
      if (!ctx.push) return reply({ ok: false, code: 'PUSH_UNAVAILABLE' });
      let result;
      try {
        result = ctx.push.subscribe(conn.account.id, hashToken(conn.session), msg.subscription, msg.kinds);
      } catch (error) {
        ctx.log(`Fehler beim Speichern eines Push-Abos: ${String(error)}`);
        return reply({ ok: false, code: 'PUSH_UNAVAILABLE' });
      }
      if (!result.ok) ctx.log(`Push-Abo abgelehnt (${result.code}): ${conn.account.username} (${conn.ip})`);
      ctx.send(socket, { type: 'PUSH_RESULT', requestId: msg.requestId, result });
    },
  },

  PUSH_UNSUBSCRIBE: {
    handle(ctx, _socket, conn, msg) {
      if (!conn.account || !ctx.push) return;
      try {
        ctx.push.unsubscribe(conn.account.id, msg.endpoint);
      } catch (error) {
        ctx.log(`Fehler beim Löschen eines Push-Abos: ${String(error)}`);
      }
    },
  },
};
