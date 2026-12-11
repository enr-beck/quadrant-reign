/**
 * Protokoll der Angriffe und Spionage für die Spielleitung, in SQLite (node:sqlite, HOSTILITY_FILE).
 * Gespeist aus den Ereignissen des Spielstands (getHostileActions aus game-core); jede Zeile kennt
 * ihre Partie (matchId) und die Ereignis-ID, damit nichts doppelt erfasst wird und ein Zurückfallen
 * des Spielstands (Absturz vor dem Speichern) nicht zu Einträgen führt, die es nie gab.
 * Enthält nur Imperium-IDs und -Namen, keine Konten oder IP-Adressen.
 *
 * Seit Phase 66 (Schema 2) zusätzlich das Berichtsarchiv der Spieler (Tabelle `reports`): jeder Kampf- und
 * Spionagebericht vollständig beim Empfänger, in der Fassung seiner Spielersicht, damit er nicht mit dem Limit
 * der Ereignisse im Spielstand verloren geht.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  getHostileActions,
  HOSTILE_QUERY_MAX_LIMIT,
  getReportOpponent,
  isArchivedReport,
  isHostileKind,
  REPORT_QUERY_MAX_LIMIT,
  toViewEvent,
  type EmpireId,
  type ArchivedReportType,
  type GameEvent,
  type GameState,
  type HostileAction,
  type HostileFilter,
  type HostileLogEntry,
  type HostileOutcome,
} from '@quadrant-reign/game-core';

const SCHEMA_VERSION = 2;

export const DAY_MS = 24 * 60 * 60 * 1000;

interface Row {
  id: number;
  event_id: number;
  created_at: number;
  tick: number;
  kind: string;
  actor_id: string;
  actor_name: string;
  target_id: string;
  target_name: string;
  success: number;
  details: string;
}

const COLUMNS = 'id, event_id, created_at, tick, kind, actor_id, actor_name, target_id, target_name, success, details';

/** Ergebnis ohne `kind` – steht als JSON in der Spalte `details`. */
type Details = Omit<HostileOutcome, 'kind'>;

function detailsOf(action: HostileAction): string {
  if (action.kind === 'attack') {
    const { attackerLosses, defenderLosses, quadrantsConquered } = action;
    return JSON.stringify({ attackerLosses, defenderLosses, quadrantsConquered });
  }
  const { spiesSent, spiesLost, stolen, destroyed } = action;
  return JSON.stringify({ spiesSent, spiesLost, ...(stolen ? { stolen } : {}), ...(destroyed ? { destroyed } : {}) });
}

function toEntry(row: Row): HostileLogEntry | null {
  if (!isHostileKind(row.kind)) return null;
  let details: Details;
  try {
    details = JSON.parse(row.details) as Details;
  } catch {
    return null;
  }
  const base = {
    id: row.id,
    at: row.created_at,
    eventId: row.event_id,
    tick: row.tick,
    actorId: row.actor_id,
    actorName: row.actor_name,
    targetId: row.target_id,
    targetName: row.target_name,
    success: row.success === 1,
  };
  if (row.kind === 'attack') {
    const d = details as Extract<HostileOutcome, { kind: 'attack' }>;
    return { ...base, kind: 'attack', attackerLosses: d.attackerLosses ?? {}, defenderLosses: d.defenderLosses ?? {}, quadrantsConquered: d.quadrantsConquered ?? 0 };
  }
  const d = details as Exclude<HostileOutcome, { kind: 'attack' }>;
  return {
    ...base,
    kind: row.kind,
    spiesSent: d.spiesSent ?? 0,
    spiesLost: d.spiesLost ?? 0,
    ...(d.stolen ? { stolen: d.stolen } : {}),
    ...(d.destroyed ? { destroyed: d.destroyed } : {}),
  };
}

export interface HostileQuery {
  filter: HostileFilter;
  /** nur Einträge mit kleinerer ID (ältere Seite) */
  beforeId?: number;
  /** höchstens HOSTILE_QUERY_MAX_LIMIT */
  limit?: number;
}

export interface HostilePage {
  /** neueste zuerst */
  entries: HostileLogEntry[];
  /** es gibt ältere passende Einträge */
  hasMore: boolean;
}

export class HostilityStore {
  private constructor(private readonly db: DatabaseSync) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > SCHEMA_VERSION) throw new Error(`Protokolldatenbank ist neuer als dieser Server (Version ${version})`);
    if (version < 1) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS hostility (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          match_id TEXT NOT NULL,
          event_id INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          tick INTEGER NOT NULL,
          kind TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          actor_name TEXT NOT NULL,
          target_id TEXT NOT NULL,
          target_name TEXT NOT NULL,
          success INTEGER NOT NULL,
          details TEXT NOT NULL,
          UNIQUE (match_id, event_id)
        );
        CREATE INDEX IF NOT EXISTS hostility_target ON hostility(match_id, target_id, id);
        CREATE INDEX IF NOT EXISTS hostility_actor ON hostility(match_id, actor_id, id);
        CREATE INDEX IF NOT EXISTS hostility_created ON hostility(created_at);
        -- zuletzt erfasste Ereignis-ID je Partie; bleibt, auch wenn alte Einträge gelöscht werden
        CREATE TABLE IF NOT EXISTS hostility_progress (
          match_id TEXT PRIMARY KEY,
          last_event_id INTEGER NOT NULL
        );
      `);
    }
    if (version < 2) {
      db.exec(`
        -- Berichtsarchiv der Spieler (Phase 66): das Ereignis als JSON, wie es der Empfänger sieht
        CREATE TABLE IF NOT EXISTS reports (
          match_id TEXT NOT NULL,
          event_id INTEGER NOT NULL,
          empire_id TEXT NOT NULL,
          -- Gegner aus Sicht des Empfängers (getReportOpponent), NULL wenn unbekannt; für den Verlauf je Ziel
          opponent_id TEXT,
          created_at INTEGER NOT NULL,
          tick INTEGER NOT NULL,
          type TEXT NOT NULL,
          event TEXT NOT NULL,
          PRIMARY KEY (match_id, event_id)
        );
        CREATE INDEX IF NOT EXISTS reports_empire ON reports(match_id, empire_id, event_id);
        CREATE INDEX IF NOT EXISTS reports_opponent ON reports(match_id, empire_id, opponent_id, event_id);
        CREATE INDEX IF NOT EXISTS reports_created ON reports(created_at);
        -- eigener Fortschritt: beim Umstieg auf Schema 2 werden die noch im Spielstand vorhandenen Berichte nachgetragen
        CREATE TABLE IF NOT EXISTS reports_progress (
          match_id TEXT PRIMARY KEY,
          last_event_id INTEGER NOT NULL
        );
      `);
    }
    if (version < SCHEMA_VERSION) db.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): HostilityStore {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(file);
    if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
    return new HostilityStore(db);
  }

  close(): void {
    this.db.close();
  }

  /** Zuletzt erfasste Ereignis-ID der Partie (0 = noch nichts erfasst). */
  lastEventId(matchId: string): number {
    const row = this.db.prepare('SELECT last_event_id AS n FROM hostility_progress WHERE match_id = ?').get(matchId) as { n: number } | undefined;
    return row?.n ?? 0;
  }

  private setLastEventId(matchId: string, eventId: number): void {
    this.db
      .prepare('INSERT INTO hostility_progress (match_id, last_event_id) VALUES (?, ?) ON CONFLICT(match_id) DO UPDATE SET last_event_id = excluded.last_event_id')
      .run(matchId, eventId);
  }

  /**
   * Beim Start: Einträge der Partie, deren Ereignis im geladenen Spielstand nie stattgefunden hat
   * (Ereignis-ID ≥ nextEventId, z. B. nach einem Absturz vor dem Speichern), löschen und
   * fehlende aus den Ereignissen nachtragen. Gibt die Zahl gelöschter und neuer Einträge zurück.
   */
  reconcile(matchId: string, state: GameState, now: number): { removed: number; added: number } {
    const removed = Number(this.db.prepare('DELETE FROM hostility WHERE match_id = ? AND event_id >= ?').run(matchId, state.nextEventId).changes);
    if (this.lastEventId(matchId) >= state.nextEventId) this.setLastEventId(matchId, state.nextEventId - 1);
    this.db.prepare('DELETE FROM reports WHERE match_id = ? AND event_id >= ?').run(matchId, state.nextEventId);
    if (this.lastReportEventId(matchId) >= state.nextEventId) this.setLastReportEventId(matchId, state.nextEventId - 1);
    return { removed, added: this.record(matchId, state, now) };
  }

  /** Zuletzt ins Berichtsarchiv übernommene Ereignis-ID der Partie (0 = noch nichts). */
  lastReportEventId(matchId: string): number {
    const row = this.db.prepare('SELECT last_event_id AS n FROM reports_progress WHERE match_id = ?').get(matchId) as { n: number } | undefined;
    return row?.n ?? 0;
  }

  private setLastReportEventId(matchId: string, eventId: number): void {
    this.db
      .prepare('INSERT INTO reports_progress (match_id, last_event_id) VALUES (?, ?) ON CONFLICT(match_id) DO UPDATE SET last_event_id = excluded.last_event_id')
      .run(matchId, eventId);
  }

  /** Neue Kampf- und Spionageberichte ins Archiv; gibt die Anzahl zurück. */
  private recordReports(matchId: string, state: GameState, now: number): number {
    const after = this.lastReportEventId(matchId);
    const events = state.events.filter((e) => e.id > after && isArchivedReport(e));
    const last = state.nextEventId - 1;
    if (events.length === 0) {
      if (last > after) this.setLastReportEventId(matchId, last);
      return 0;
    }
    const insert = this.db.prepare('INSERT OR IGNORE INTO reports (match_id, event_id, empire_id, opponent_id, created_at, tick, type, event) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    this.db.exec('BEGIN');
    try {
      for (const e of events) insert.run(matchId, e.id, e.empireId, getReportOpponent(e), now, e.tick, e.type, JSON.stringify(toViewEvent(e)));
      this.setLastReportEventId(matchId, Math.max(last, after));
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return events.length;
  }

  /**
   * Archivierte Berichte eines Imperiums, neueste zuerst, seitenweise über `beforeEventId`. Nur Zeilen des Empfängers –
   * damit gelten dieselben Sichtregeln wie für die Ereignisse der Spielersicht. Optional nur über einen Gegner bzw. einer Art.
   */
  queryReports(
    matchId: string,
    empireId: EmpireId,
    q: { beforeEventId?: number; limit?: number; opponentId?: EmpireId; reportType?: ArchivedReportType },
  ): { events: GameEvent[]; hasMore: boolean } {
    const limit = Math.min(Math.max(1, Math.floor(q.limit ?? REPORT_QUERY_MAX_LIMIT)), REPORT_QUERY_MAX_LIMIT);
    const params: (string | number)[] = [matchId, empireId];
    let where = 'match_id = ? AND empire_id = ?';
    if (q.beforeEventId !== undefined) {
      where += ' AND event_id < ?';
      params.push(q.beforeEventId);
    }
    if (q.opponentId !== undefined) {
      where += ' AND opponent_id = ?';
      params.push(q.opponentId);
    }
    if (q.reportType !== undefined) {
      where += ' AND type = ?';
      params.push(q.reportType);
    }
    const rows = this.db
      .prepare(`SELECT event FROM reports WHERE ${where} ORDER BY event_id DESC LIMIT ?`)
      .all(...params, limit + 1) as unknown as { event: string }[];
    const events: GameEvent[] = [];
    for (const row of rows.slice(0, limit)) {
      try {
        events.push(JSON.parse(row.event) as GameEvent);
      } catch {
        // beschädigte Zeile überspringen
      }
    }
    return { events, hasMore: rows.length > limit };
  }

  /** Alle archivierten Berichte eines Imperiums in dieser Partie, älteste zuerst (Datenexport des Kontos). */
  allReports(matchId: string, empireId: EmpireId): GameEvent[] {
    const rows = this.db.prepare('SELECT event FROM reports WHERE match_id = ? AND empire_id = ? ORDER BY event_id').all(matchId, empireId) as unknown as { event: string }[];
    const events: GameEvent[] = [];
    for (const row of rows) {
      try {
        events.push(JSON.parse(row.event) as GameEvent);
      } catch {
        // beschädigte Zeile überspringen
      }
    }
    return events;
  }

  /** Anzahl archivierter Berichte (für das Startprotokoll). */
  countReports(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM reports').get() as { n: number }).n;
  }

  /** Trägt alle Angriffe und Spionagemissionen ein, die seit dem letzten Aufruf dazugekommen sind. */
  record(matchId: string, state: GameState, now: number): number {
    this.recordReports(matchId, state, now);
    const actions = getHostileActions(state, this.lastEventId(matchId));
    if (actions.length === 0) return 0;
    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO hostility (match_id, event_id, created_at, tick, kind, actor_id, actor_name, target_id, target_name, success, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    this.db.exec('BEGIN');
    try {
      for (const a of actions) {
        insert.run(matchId, a.eventId, now, a.tick, a.kind, a.actorId, a.actorName, a.targetId, a.targetName, a.success ? 1 : 0, detailsOf(a));
      }
      this.setLastEventId(matchId, actions[actions.length - 1]!.eventId);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return actions.length;
  }

  /** Passende Einträge der Partie, neueste zuerst, seitenweise über `beforeId`. */
  query(matchId: string, q: HostileQuery): HostilePage {
    const limit = Math.min(Math.max(1, Math.floor(q.limit ?? HOSTILE_QUERY_MAX_LIMIT)), HOSTILE_QUERY_MAX_LIMIT);
    const where: string[] = ['match_id = ?'];
    const params: (string | number)[] = [matchId];
    const { filter } = q;
    if (filter.targetId !== undefined) {
      where.push('target_id = ?');
      params.push(filter.targetId);
    }
    if (filter.actorId !== undefined) {
      where.push('actor_id = ?');
      params.push(filter.actorId);
    }
    if (filter.involvedId !== undefined) {
      where.push('(actor_id = ? OR target_id = ?)');
      params.push(filter.involvedId, filter.involvedId);
    }
    if (filter.kind !== undefined) {
      where.push('kind = ?');
      params.push(filter.kind);
    }
    if (q.beforeId !== undefined) {
      where.push('id < ?');
      params.push(q.beforeId);
    }
    const rows = this.db
      .prepare(`SELECT ${COLUMNS} FROM hostility WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`)
      .all(...params, limit + 1) as unknown as Row[];
    const entries: HostileLogEntry[] = [];
    for (const row of rows.slice(0, limit)) {
      const entry = toEntry(row);
      if (entry) entries.push(entry);
    }
    return { entries, hasMore: rows.length > limit };
  }

  /**
   * Löscht Einträge, die vor `before` (ms seit Epoche) erfasst wurden; gibt die Anzahl zurück.
   * Partien in `keepMatchIds` (abgeschlossene Seasons, Phase 69) bleiben vollständig erhalten.
   */
  prune(before: number, keepMatchIds: readonly string[] = []): number {
    const keep = JSON.stringify(keepMatchIds);
    this.db.prepare('DELETE FROM reports WHERE created_at < ? AND match_id NOT IN (SELECT value FROM json_each(?))').run(before, keep);
    return Number(this.db.prepare('DELETE FROM hostility WHERE created_at < ? AND match_id NOT IN (SELECT value FROM json_each(?))').run(before, keep).changes);
  }

  /** Anzahl aller Einträge (für das Startprotokoll). */
  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM hostility').get() as { n: number }).n;
  }
}
