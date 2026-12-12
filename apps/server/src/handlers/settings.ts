/** Server-Einstellungen im Admin-Bereich (Phase 100): ansehen, ändern, auf den Standard zurücksetzen. */
import type { HandlerTable } from './context';

export const settingsHandlers: HandlerTable<'ADMIN_SETTINGS_QUERY' | 'ADMIN_SETTING_SET'> = {
  ADMIN_SETTINGS_QUERY: {
    needs: 'admin',
    handle(ctx, socket) {
      ctx.send(socket, { type: 'ADMIN_SETTINGS', settings: ctx.settings.view() });
    },
  },

  /**
   * Prüft den Bereich, speichert die Datei und wendet die Änderung sofort an (Zuhörer in server.ts und main.ts).
   * Wer geändert hat, steht im Verlauf der Einstellungen und im Server-Log.
   */
  ADMIN_SETTING_SET: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const admin = conn.account?.username ?? conn.empireId;
      let result;
      try {
        result = ctx.settings.set(msg.key, msg.value, admin, ctx.now());
      } catch (error) {
        ctx.log(`Fehler beim Ändern der Einstellung ${msg.key}: ${String(error)}`);
        result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
      }
      ctx.send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result: result.ok ? { ok: true } : result });
      if (!result.ok || !result.changed) return;
      ctx.log(`Einstellung ${msg.key}: ${result.before} → ${result.after}${msg.value === null ? ' (Standard)' : ''} von ${admin}`);
      ctx.broadcastAdminSettings();
    },
  },
};
