/** Eigenes Berichtsarchiv (Phase 66). */
import type { GameEvent } from '@quadrant-reign/game-core';
import type { HandlerTable } from './context';

export const reportHandlers: HandlerTable<'REPORTS_QUERY'> = {
  /** Nur Berichte des eigenen Imperiums, seitenweise. */
  REPORTS_QUERY: {
    needs: 'joined',
    handle(ctx, socket, conn, msg) {
      let page: { events: GameEvent[]; hasMore: boolean } = { events: [], hasMore: false };
      if (ctx.hostility) {
        try {
          page = ctx.hostility.queryReports(ctx.room.matchId, conn.empireId, {
            ...(msg.beforeEventId !== undefined ? { beforeEventId: msg.beforeEventId } : {}),
            ...(msg.limit !== undefined ? { limit: msg.limit } : {}),
            ...(msg.opponentId !== undefined ? { opponentId: msg.opponentId } : {}),
            ...(msg.reportType !== undefined ? { reportType: msg.reportType } : {}),
          });
        } catch (error) {
          ctx.log(`Fehler beim Lesen des Berichtsarchivs: ${String(error)}`);
        }
      }
      ctx.send(socket, { type: 'REPORTS_PAGE', requestId: msg.requestId, ...page, available: ctx.hostility !== null });
    },
  },
};
