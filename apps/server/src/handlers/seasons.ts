/** Season-Übersicht, Season-Details und Zwischenstand archivieren für Admins (Phase 70); öffentliche Übersicht (Phase 88). */
import { archiveCurrent, currentSeason, publicSeasons, seasonDetail, toSeasonSummary } from '../seasonAdmin';
import { isOpeningUnannounced, PROTOCOL_VERSION, type ValidationResult } from '@quadrant-reign/game-core';
import type { HandlerTable, ServerContext } from './context';

/** Name des Imperiums, das zum Konto der Sitzung gehört, oder null (keine gültige Sitzung, kein Imperium). */
function accountEmpireName(ctx: ServerContext, session: string): string | null {
  const auth = ctx.auth.resume(session, ctx.now());
  if (!auth.ok) return null;
  const id = ctx.room.accountEmpire(auth.account);
  return id === null ? null : (ctx.room.state.empires[id]?.name ?? null);
}

const DAY_MS = 86_400_000;
/** Betriebsgrenze: so weit in der Zukunft darf ein angekündigtes Ende höchstens liegen (Tippfehler im Jahr abfangen). */
export const SEASON_END_MAX_DAYS = 366;

export const seasonHandlers: HandlerTable<
  'SEASONS_INFO_QUERY' | 'ADMIN_WORLD_OPENING' | 'ADMIN_SEASONS_QUERY' | 'ADMIN_SEASON_QUERY' | 'ADMIN_SEASON_ARCHIVE' | 'ADMIN_SEASON_SCHEDULE' | 'ADMIN_SEASON_NEW' | 'ACCOUNT_SEASONS_QUERY' | 'ACHIEVEMENTS_QUERY'
> = {
  /**
   * Neue Season starten (Phase 125): beendet eine laufende Season, archiviert sie und legt eine neue Partie an. Die
   * Antwort kommt vor dem Trennen aller Verbindungen. Lässt sich der alte Stand nicht sichern, läuft er weiter (Phase 166).
   */
  ADMIN_SEASON_NEW: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const answer = (result: ValidationResult) => ctx.send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result });
      const started = ctx.startNewSeason(conn.account?.username ?? conn.empireId, () => answer({ ok: true }));
      if (!started.ok) answer(started);
    },
  },

  /** „Meine Seasons“ (Phase 125): nur mit Konto; ohne Archiv oder bei einem Lesefehler `available: false`. */
  ACCOUNT_SEASONS_QUERY: {
    handle(ctx, socket, conn, msg) {
      const store = ctx.seasons?.store ?? null;
      if (!conn.account) return ctx.sendError(socket, 'NOT_AUTHENTICATED');
      let seasons = null;
      try {
        seasons = store ? store.accountSeasons(conn.account.id) : null;
      } catch (error) {
        ctx.log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
      }
      ctx.send(socket, { type: 'ACCOUNT_SEASONS', requestId: msg.requestId, available: seasons !== null, seasons: seasons ?? [] });
    },
  },

  /** Ansicht „Erfolge“ (Phase 170): nur mit Konto; ohne Datenbank oder bei einem Lesefehler `available: false`. */
  ACHIEVEMENTS_QUERY: {
    handle(ctx, socket, conn, msg) {
      if (!conn.account) return ctx.sendError(socket, 'NOT_AUTHENTICATED');
      let data = null;
      try {
        data = ctx.achievements?.overview(conn.account.id) ?? null;
      } catch (error) {
        ctx.log(`Fehler beim Lesen der Achievements: ${String(error)}`);
      }
      ctx.send(socket, { type: 'ACHIEVEMENTS', requestId: msg.requestId, available: data !== null, ...(data ?? { earned: [], best: {} }) });
    },
  },

  /**
   * Ende der Season ankündigen, verschieben oder aufheben (Phase 90). Der Termin muss in der Zukunft liegen und höchstens
   * SEASON_END_MAX_DAYS entfernt sein; der Server plant danach den Zeitgeber neu und schickt allen SEASON_UPDATE.
   * Phase 125: Ein Start der nächsten Season braucht ein Ende und muss danach liegen (ebenfalls höchstens
   * SEASON_END_MAX_DAYS entfernt); ohne startet die nächste Season sofort beim Ende.
   */
  ADMIN_SEASON_SCHEDULE: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const { room } = ctx;
      const now = ctx.now();
      const next = msg.nextStartsAt ?? null;
      const latest = now + SEASON_END_MAX_DAYS * DAY_MS;
      let result: ValidationResult;
      if (msg.endsAt !== null && msg.endsAt <= now) result = { ok: false, reason: 'SEASON_END_IN_PAST' };
      else if (msg.endsAt !== null && msg.endsAt > latest) result = { ok: false, reason: 'SEASON_END_TOO_FAR' };
      else if (next !== null && msg.endsAt === null) result = { ok: false, reason: 'SEASON_NEXT_START_WITHOUT_END' };
      else if (next !== null && msg.endsAt !== null && next <= msg.endsAt) result = { ok: false, reason: 'SEASON_NEXT_START_BEFORE_END' };
      else if (next !== null && next > latest) result = { ok: false, reason: 'SEASON_END_TOO_FAR' };
      else result = room.scheduleEnd(msg.endsAt, next);
      ctx.send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result });
      if (!result.ok) return;
      const nextText = next === null ? '' : `, nächste Season ab ${new Date(next).toISOString()}`;
      ctx.log(`Season-Ende ${msg.endsAt === null ? 'aufgehoben' : `angekündigt für ${new Date(msg.endsAt).toISOString()}${nextText}`} von ${conn.account?.username ?? conn.empireId}`);
      ctx.changed();
      ctx.seasonScheduleChanged();
    },
  },

  /**
   * Eröffnung der Welt setzen, verschieben oder aufheben (Phase 153). Der Termin muss in der Zukunft liegen und höchstens
   * SEASON_END_MAX_DAYS entfernt sein; danach plant der Server neu (keine Ticks bis dahin) und schickt allen SEASON_UPDATE.
   * Phase 166: Auf einer Welt mit laufender Season lehnt der Raum eine Eröffnung ab.
   * Phase 175: `OPENING_TO_BE_ANNOUNCED` („Termin folgt“) ist als einziger Zeitpunkt jenseits der Grenze erlaubt.
   */
  ADMIN_WORLD_OPENING: {
    needs: 'admin',
    handle(ctx, socket, conn, msg) {
      const now = ctx.now();
      const unannounced = isOpeningUnannounced(msg.opensAt);
      let result: ValidationResult;
      if (msg.opensAt !== null && msg.opensAt <= now) result = { ok: false, reason: 'WORLD_OPENING_IN_PAST' };
      else if (msg.opensAt !== null && !unannounced && msg.opensAt > now + SEASON_END_MAX_DAYS * DAY_MS) result = { ok: false, reason: 'WORLD_OPENING_TOO_FAR' };
      else result = ctx.room.setOpening(msg.opensAt, ctx.adminEmpires());
      ctx.send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result });
      if (!result.ok) return;
      ctx.log(`Eröffnung der Welt ${msg.opensAt === null ? 'aufgehoben' : unannounced ? 'ohne Termin („Termin folgt“)' : `geplant für ${new Date(msg.opensAt).toISOString()}`} von ${conn.account?.username ?? conn.empireId}`);
      ctx.changed();
      ctx.seasonScheduleChanged();
    },
  },

  /** Öffentliche Übersicht für die Startseite: ohne Anmeldung und Beitritt, nur Zahlen und Zeitpunkte (Phase 88). */
  SEASONS_INFO_QUERY: {
    handle(ctx, socket, _conn, msg) {
      const { room } = ctx;
      const tickSeconds = ctx.tickIntervalMs() / 1000;
      const info = (store: Parameters<typeof publicSeasons>[3]) =>
        publicSeasons(room.snapshot(), room.startedAt, room.matchId, store, tickSeconds, room.season);
      let result;
      try {
        result = info(ctx.seasons?.store ?? null);
      } catch (error) {
        // Archiv nicht lesbar: wenigstens die laufende Season zeigen
        ctx.log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
        result = info(null);
      }
      // Phase 153: mit Sitzung das Imperium des Kontos in dieser Welt (Weltauswahl im Spielmenü); meldet nicht an
      const extra = msg.session === undefined ? {} : { empire: accountEmpireName(ctx, msg.session) };
      ctx.send(socket, { type: 'SEASONS_INFO', requestId: msg.requestId, ...result, world: ctx.world, worlds: ctx.worlds, serverVersion: ctx.version, protocol: PROTOCOL_VERSION, ...extra });
    },
  },

  /** Laufende Partie und archivierte Seasons. */
  ADMIN_SEASONS_QUERY: {
    needs: 'admin',
    handle(ctx, socket, _conn, msg) {
      const { room } = ctx;
      const store = ctx.seasons?.store ?? null;
      const tickSeconds = ctx.tickIntervalMs() / 1000;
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
          season = archiveCurrent(seasons, room.snapshot(), room.matchId, ctx.now(), ctx.tickIntervalMs() / 1000, ctx.version);
          ctx.log(`Season-Zwischenstand archiviert von ${conn.account?.username ?? conn.empireId}: ${room.matchId} (Tick ${season.tick}, ${season.empires} Imperien)`);
        } catch (error) {
          ctx.log(`FEHLER beim Archivieren des Season-Zwischenstands: ${String(error)}`);
        }
      }
      ctx.send(socket, { type: 'ADMIN_SEASON_ARCHIVED', requestId: msg.requestId, season });
    },
  },
};
