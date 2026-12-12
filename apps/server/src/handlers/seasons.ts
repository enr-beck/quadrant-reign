/** Season-Übersicht, Season-Details und Zwischenstand archivieren für Admins (Phase 70). */
import { archiveCurrent, currentSeason, seasonDetail, toSeasonSummary } from '../seasonAdmin';
import type { HandlerTable } from './context';

export const seasonHandlers: HandlerTable<'ADMIN_SEASONS_QUERY' | 'ADMIN_SEASON_QUERY' | 'ADMIN_SEASON_ARCHIVE'> = {
  /** Laufende Partie und archivierte Seasons. */
  ADMIN_SEASONS_QUERY: {
    needs: 'admin',
    handle(ctx, socket, _conn, msg) {
      const { room } = ctx;
      const store = ctx.seasons?.store ?? null;
      const tickSeconds = ctx.tickIntervalMs / 1000;
      try {
        const seasons = store ? store.list().map(toSeasonSummary) : [];
        ctx.send(socket, {
          type: 'ADMIN_SEASONS',
          requestId: msg.requestId,
          available: store !== null,
          current: currentSeason(room.snapshot(), room.matchId, store, tickSeconds, ctx.version),
          seasons,
        });
      } catch (error) {
        ctx.log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
        ctx.send(socket, {
          type: 'ADMIN_SEASONS',
          requestId: msg.requestId,
          available: false,
          current: currentSeason(room.snapshot(), room.matchId, null, tickSeconds, ctx.version),
          seasons: [],
        });
      }
    },
  },

  /** Details einer Season; die laufende Partie aus dem Spielstand im Speicher. */
  ADMIN_SEASON_QUERY: {
    needs: 'admin',
    handle(ctx, socket, _conn, msg) {
      const { room } = ctx;
      let detail;
      try {
        detail = seasonDetail(room.snapshot(), room.matchId, ctx.seasons?.store ?? null, msg.matchId);
      } catch (error) {
        ctx.log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
        detail = seasonDetail(room.snapshot(), room.matchId, null, msg.matchId);
      }
      ctx.send(socket, { type: 'ADMIN_SEASON', requestId: msg.requestId, matchId: msg.matchId, ...detail });
    },
  },

  /** Zwischenstand der laufenden Partie archivieren; `season: null` ohne Archiv oder bei einem Fehler. */
  ADMIN_SEASON_ARCHIVE: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const { room, seasons } = ctx;
      let season = null;
      if (seasons) {
        try {
          season = archiveCurrent(seasons, room.snapshot(), room.matchId, ctx.now(), ctx.tickIntervalMs / 1000, ctx.version);
          ctx.log(`Season-Zwischenstand archiviert von ${conn.account?.username ?? conn.empireId}: ${room.matchId} (Tick ${season.tick}, ${season.empires} Imperien)`);
        } catch (error) {
          ctx.log(`FEHLER beim Archivieren des Season-Zwischenstands: ${String(error)}`);
        }
      }
      ctx.send(socket, { type: 'ADMIN_SEASON_ARCHIVED', requestId: msg.requestId, season });
    },
  },
};
