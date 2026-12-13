/**
 * Chat einer Partie in SQLite (node:sqlite, CHAT_FILE). Kein Teil des Spielstands: jede Zeile kennt ihre Partie (matchId).
 * Schema 2 (Phase 36): Nachrichten mit Kanal (allgemein, Raum, Direktnachricht), Räume mit Mitgliedern,
 * Blockierungen je Imperium und Meldungen an die Spielleitung.
 * Schema 3 (Phase 118): Reaktionen (Nachricht, Imperium, Emoji); sie verschwinden mit ihrer Nachricht.
 * Bis Phase 34 stand der Chat in game.json; dieses Feld wird beim Laden ignoriert (nicht übernommen).
 */
import type { DatabaseSync } from 'node:sqlite';
import { CHAT_GENERAL, dmPartner, roomChannel, type ChatMessage, type ChatReactionId, type ChatReport, type ChatRoomInfo, type EmpireId } from '@quadrant-reign/game-core';
import { openDatabase, SqliteStore } from './sqlite';

/** Standard für die Zahl der Nachrichten je Kanal, die ein Spieler beim Beitritt bekommt (Serverkonfiguration CHAT_HISTORY). */
export const DEFAULT_CHAT_HISTORY = 100;

interface MessageRow {
  id: number;
  channel: string;
  empire_id: string;
  name: string;
  text: string;
  sent_at: number;
}

interface ReportRow {
  id: number;
  created_at: number;
  reporter_id: string;
  reporter_name: string | null;
  reported_id: string;
  reported_name: string;
  reason: string;
  context: string;
  handled_at: number | null;
}

const MESSAGE_COLUMNS = 'id, channel, empire_id, name, text, sent_at';
const REPORT_COLUMNS = 'id, created_at, reporter_id, reporter_name, reported_id, reported_name, reason, context, handled_at';

const toMessage = (r: MessageRow): ChatMessage => ({ id: r.id, channel: r.channel, empireId: r.empire_id, name: r.name, text: r.text, sentAt: r.sent_at });

function toReport(r: ReportRow): ChatReport {
  let context: ChatMessage[] = [];
  try {
    const parsed: unknown = JSON.parse(r.context);
    if (Array.isArray(parsed)) context = parsed as ChatMessage[];
  } catch {
    // unlesbarer Kontext: Meldung trotzdem zeigen
  }
  return {
    id: r.id,
    at: r.created_at,
    reporterId: r.reporter_id,
    reporterName: r.reporter_name,
    reportedId: r.reported_id,
    reportedName: r.reported_name,
    reason: r.reason,
    context,
    handledAt: r.handled_at,
  };
}

export type JoinRoomResult = 'joined' | 'already' | 'not_found';

/** Eine gespeicherte Reaktion (Phase 118). */
export interface ReactionRow {
  messageId: number;
  empireId: EmpireId;
  emoji: ChatReactionId;
}

/** Schema-Migrationen: Eintrag `i` hebt die Datenbank von Version `i` auf `i + 1`. */
const MIGRATIONS = [
  `
  CREATE TABLE IF NOT EXISTS chat (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL,
    empire_id TEXT NOT NULL,
    name TEXT NOT NULL,
    text TEXT NOT NULL,
    sent_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chat_match ON chat(match_id, id);
  CREATE INDEX IF NOT EXISTS chat_empire ON chat(match_id, empire_id);
  CREATE INDEX IF NOT EXISTS chat_sent ON chat(sent_at);
  `,
  // Phase 36: Kanäle, Räume, Blockierungen, Meldungen; bisherige Nachrichten gehören zum allgemeinen Chat
  `
  ALTER TABLE chat ADD COLUMN channel TEXT NOT NULL DEFAULT '${CHAT_GENERAL}';
  CREATE INDEX IF NOT EXISTS chat_channel ON chat(match_id, channel, id);
  CREATE TABLE IF NOT EXISTS chat_rooms (
    match_id TEXT NOT NULL,
    room_key TEXT NOT NULL,
    name TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (match_id, room_key)
  );
  CREATE TABLE IF NOT EXISTS chat_members (
    match_id TEXT NOT NULL,
    room_key TEXT NOT NULL,
    empire_id TEXT NOT NULL,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (match_id, room_key, empire_id)
  );
  CREATE INDEX IF NOT EXISTS chat_members_empire ON chat_members(match_id, empire_id);
  CREATE TABLE IF NOT EXISTS chat_blocks (
    match_id TEXT NOT NULL,
    blocker_id TEXT NOT NULL,
    blocked_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (match_id, blocker_id, blocked_id)
  );
  CREATE TABLE IF NOT EXISTS chat_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    reporter_id TEXT NOT NULL,
    reporter_name TEXT,
    reported_id TEXT NOT NULL,
    reported_name TEXT NOT NULL,
    reason TEXT NOT NULL,
    context TEXT NOT NULL,
    handled_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS chat_reports_match ON chat_reports(match_id, id);
  `,
  // Phase 118: Reaktionen mit Emojis aus dem festen Satz
  `
  CREATE TABLE IF NOT EXISTS chat_reactions (
    match_id TEXT NOT NULL,
    message_id INTEGER NOT NULL,
    empire_id TEXT NOT NULL,
    emoji TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (match_id, message_id, empire_id, emoji)
  );
  CREATE INDEX IF NOT EXISTS chat_reactions_empire ON chat_reactions(match_id, empire_id);
  `,
];

export class ChatStore extends SqliteStore {
  private constructor(db: DatabaseSync) {
    super(db, 'Chat-Datenbank', MIGRATIONS);
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): ChatStore {
    return new ChatStore(openDatabase(file));
  }

  // --- Nachrichten -----------------------------------------------------------

  /** Hängt eine (bereits bereinigte) Nachricht an. */
  add(matchId: string, channel: string, empireId: EmpireId, name: string, text: string, sentAt: number): ChatMessage {
    const result = this.db
      .prepare('INSERT INTO chat (match_id, channel, empire_id, name, text, sent_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(matchId, channel, empireId, name, text, sentAt);
    return { id: Number(result.lastInsertRowid), channel, empireId, name, text, sentAt };
  }

  /** Die letzten `limit` Nachrichten eines Kanals, älteste zuerst. */
  recent(matchId: string, channel: string, limit: number): ChatMessage[] {
    if (limit <= 0) return [];
    const rows = this.db
      .prepare(`SELECT ${MESSAGE_COLUMNS} FROM chat WHERE match_id = ? AND channel = ? ORDER BY id DESC LIMIT ?`)
      .all(matchId, channel, limit) as unknown as MessageRow[];
    return rows.reverse().map(toMessage);
  }

  /** Bis zu `limit` Nachrichten eines Kanals mit kleinerer ID als `beforeId`, älteste zuerst (Phase 108). */
  before(matchId: string, channel: string, beforeId: number, limit: number): ChatMessage[] {
    if (limit <= 0) return [];
    const rows = this.db
      .prepare(`SELECT ${MESSAGE_COLUMNS} FROM chat WHERE match_id = ? AND channel = ? AND id < ? ORDER BY id DESC LIMIT ?`)
      .all(matchId, channel, beforeId, limit) as unknown as MessageRow[];
    return rows.reverse().map(toMessage);
  }

  /** Direktkanäle, an denen das Imperium beteiligt ist (mit mindestens einer Nachricht). */
  dmChannels(matchId: string, empireId: EmpireId): string[] {
    const rows = this.db.prepare("SELECT DISTINCT channel FROM chat WHERE match_id = ? AND channel LIKE 'dm:%'").all(matchId) as { channel: string }[];
    return rows.map((r) => r.channel).filter((c) => dmPartner(c, empireId) !== null);
  }

  /** Alle gespeicherten Nachrichten eines Imperiums in der Partie, älteste zuerst (Datenexport). */
  fromEmpire(matchId: string, empireId: EmpireId): ChatMessage[] {
    const rows = this.db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM chat WHERE match_id = ? AND empire_id = ? ORDER BY id`).all(matchId, empireId) as unknown as MessageRow[];
    return rows.map(toMessage);
  }

  /** Die letzten Nachrichten eines Imperiums in den angegebenen Kanälen, älteste zuerst (Kontext einer Meldung). */
  fromEmpireIn(matchId: string, empireId: EmpireId, channels: readonly string[], limit: number): ChatMessage[] {
    if (channels.length === 0 || limit <= 0) return [];
    const marks = channels.map(() => '?').join(', ');
    const rows = this.db
      .prepare(`SELECT ${MESSAGE_COLUMNS} FROM chat WHERE match_id = ? AND empire_id = ? AND channel IN (${marks}) ORDER BY id DESC LIMIT ?`)
      .all(matchId, empireId, ...channels, limit) as unknown as MessageRow[];
    return rows.reverse().map(toMessage);
  }

  /** Eine Nachricht der Partie, oder null. */
  message(matchId: string, id: number): ChatMessage | null {
    const row = this.db.prepare(`SELECT ${MESSAGE_COLUMNS} FROM chat WHERE match_id = ? AND id = ?`).get(matchId, id) as MessageRow | undefined;
    return row ? toMessage(row) : null;
  }

  // --- Reaktionen (Phase 118) ---------------------------------------------------

  /** Setzt eine Reaktion; false, wenn es sie schon gab. */
  addReaction(matchId: string, messageId: number, empireId: EmpireId, emoji: ChatReactionId, now: number): boolean {
    const result = this.db
      .prepare('INSERT OR IGNORE INTO chat_reactions (match_id, message_id, empire_id, emoji, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(matchId, messageId, empireId, emoji, now);
    return Number(result.changes) > 0;
  }

  /** Entfernt eine Reaktion; false, wenn es sie nicht gab. */
  removeReaction(matchId: string, messageId: number, empireId: EmpireId, emoji: ChatReactionId): boolean {
    const result = this.db.prepare('DELETE FROM chat_reactions WHERE match_id = ? AND message_id = ? AND empire_id = ? AND emoji = ?').run(matchId, messageId, empireId, emoji);
    return Number(result.changes) > 0;
  }

  /** Verschiedene Reaktionen eines Imperiums auf eine Nachricht. */
  reactionCount(matchId: string, messageId: number, empireId: EmpireId): number {
    return (this.db.prepare('SELECT count(*) AS n FROM chat_reactions WHERE match_id = ? AND message_id = ? AND empire_id = ?').get(matchId, messageId, empireId) as { n: number }).n;
  }

  /** Reaktionen auf die angegebenen Nachrichten, in der Reihenfolge, in der sie gesetzt wurden. */
  reactions(matchId: string, messageIds: readonly number[]): ReactionRow[] {
    if (messageIds.length === 0) return [];
    return this.db
      .prepare(
        `SELECT message_id AS messageId, empire_id AS empireId, emoji FROM chat_reactions
         WHERE match_id = ? AND message_id IN (SELECT value FROM json_each(?)) ORDER BY created_at, rowid`,
      )
      .all(matchId, JSON.stringify(messageIds)) as unknown as ReactionRow[];
  }

  /** Eigene Reaktionen für den Datenexport, älteste zuerst. */
  reactionsBy(matchId: string, empireId: EmpireId): { at: number; messageId: number; emoji: ChatReactionId }[] {
    return this.db
      .prepare('SELECT created_at AS at, message_id AS messageId, emoji FROM chat_reactions WHERE match_id = ? AND empire_id = ? ORDER BY created_at, rowid')
      .all(matchId, empireId) as unknown as { at: number; messageId: number; emoji: ChatReactionId }[];
  }

  /** Reaktionen, deren Nachricht es nicht mehr gibt. */
  private dropOrphanReactions(): void {
    this.db.prepare('DELETE FROM chat_reactions WHERE NOT EXISTS (SELECT 1 FROM chat c WHERE c.id = chat_reactions.message_id)').run();
  }

  count(matchId?: string): number {
    const row = (matchId === undefined
      ? this.db.prepare('SELECT count(*) AS n FROM chat').get()
      : this.db.prepare('SELECT count(*) AS n FROM chat WHERE match_id = ?').get(matchId)) as { n: number };
    return row.n;
  }

  // --- Räume -------------------------------------------------------------------

  /** Legt einen Raum an und macht den Ersteller zum Mitglied; false, wenn es ihn schon gibt. */
  createRoom(matchId: string, key: string, name: string, empireId: EmpireId, now: number): boolean {
    return this.transaction(() => {
      if (this.db.prepare('SELECT 1 FROM chat_rooms WHERE match_id = ? AND room_key = ?').get(matchId, key)) return false;
      this.db.prepare('INSERT INTO chat_rooms (match_id, room_key, name, created_by, created_at) VALUES (?, ?, ?, ?, ?)').run(matchId, key, name, empireId, now);
      this.db.prepare('INSERT INTO chat_members (match_id, room_key, empire_id, joined_at) VALUES (?, ?, ?, ?)').run(matchId, key, empireId, now);
      return true;
    });
  }

  joinRoom(matchId: string, key: string, empireId: EmpireId, now: number): JoinRoomResult {
    if (!this.db.prepare('SELECT 1 FROM chat_rooms WHERE match_id = ? AND room_key = ?').get(matchId, key)) return 'not_found';
    const result = this.db.prepare('INSERT OR IGNORE INTO chat_members (match_id, room_key, empire_id, joined_at) VALUES (?, ?, ?, ?)').run(matchId, key, empireId, now);
    return Number(result.changes) > 0 ? 'joined' : 'already';
  }

  /**
   * Verlässt einen Raum; false, wenn das Imperium kein Mitglied war. Ein leerer Raum wird samt Nachrichten
   * gelöscht – sonst läse ein neuer Raum gleichen Namens den alten Verlauf.
   */
  leaveRoom(matchId: string, key: string, empireId: EmpireId): boolean {
    return this.transaction(() => {
      const result = this.db.prepare('DELETE FROM chat_members WHERE match_id = ? AND room_key = ? AND empire_id = ?').run(matchId, key, empireId);
      if (Number(result.changes) === 0) return false;
      this.deleteRoomIfEmpty(matchId, key);
      return true;
    });
  }

  private deleteRoomIfEmpty(matchId: string, key: string): void {
    if (this.db.prepare('SELECT 1 FROM chat_members WHERE match_id = ? AND room_key = ?').get(matchId, key)) return;
    this.db.prepare('DELETE FROM chat_rooms WHERE match_id = ? AND room_key = ?').run(matchId, key);
    this.db.prepare('DELETE FROM chat_reactions WHERE match_id = ? AND message_id IN (SELECT id FROM chat WHERE match_id = ? AND channel = ?)').run(matchId, matchId, roomChannel(key));
    this.db.prepare('DELETE FROM chat WHERE match_id = ? AND channel = ?').run(matchId, roomChannel(key));
  }

  isMember(matchId: string, key: string, empireId: EmpireId): boolean {
    return this.db.prepare('SELECT 1 FROM chat_members WHERE match_id = ? AND room_key = ? AND empire_id = ?').get(matchId, key, empireId) !== undefined;
  }

  /** Räume des Imperiums mit Mitgliederzahl, nach Name. */
  roomsOf(matchId: string, empireId: EmpireId): ChatRoomInfo[] {
    return this.db
      .prepare(
        `SELECT r.room_key AS key, r.name AS name, (SELECT count(*) FROM chat_members c WHERE c.match_id = r.match_id AND c.room_key = r.room_key) AS members
         FROM chat_rooms r JOIN chat_members m ON m.match_id = r.match_id AND m.room_key = r.room_key
         WHERE r.match_id = ? AND m.empire_id = ? ORDER BY r.room_key`,
      )
      .all(matchId, empireId) as unknown as ChatRoomInfo[];
  }

  /** Mitglieder eines Raums. */
  members(matchId: string, key: string): EmpireId[] {
    return (this.db.prepare('SELECT empire_id FROM chat_members WHERE match_id = ? AND room_key = ? ORDER BY joined_at').all(matchId, key) as { empire_id: string }[]).map(
      (r) => r.empire_id,
    );
  }

  // --- Blockieren ----------------------------------------------------------------

  block(matchId: string, blocker: EmpireId, blocked: EmpireId, now: number): boolean {
    const result = this.db.prepare('INSERT OR IGNORE INTO chat_blocks (match_id, blocker_id, blocked_id, created_at) VALUES (?, ?, ?, ?)').run(matchId, blocker, blocked, now);
    return Number(result.changes) > 0;
  }

  unblock(matchId: string, blocker: EmpireId, blocked: EmpireId): boolean {
    return Number(this.db.prepare('DELETE FROM chat_blocks WHERE match_id = ? AND blocker_id = ? AND blocked_id = ?').run(matchId, blocker, blocked).changes) > 0;
  }

  isBlocked(matchId: string, blocker: EmpireId, blocked: EmpireId): boolean {
    return this.db.prepare('SELECT 1 FROM chat_blocks WHERE match_id = ? AND blocker_id = ? AND blocked_id = ?').get(matchId, blocker, blocked) !== undefined;
  }

  /** Von diesem Imperium blockierte Imperien, in der Reihenfolge des Blockierens. */
  blockedBy(matchId: string, blocker: EmpireId): EmpireId[] {
    return (this.db.prepare('SELECT blocked_id FROM chat_blocks WHERE match_id = ? AND blocker_id = ? ORDER BY created_at, blocked_id').all(matchId, blocker) as { blocked_id: string }[]).map(
      (r) => r.blocked_id,
    );
  }

  // --- Meldungen -------------------------------------------------------------------

  addReport(
    matchId: string,
    report: { at: number; reporterId: EmpireId; reporterName: string; reportedId: EmpireId; reportedName: string; reason: string; context: ChatMessage[] },
  ): number {
    const result = this.db
      .prepare(
        'INSERT INTO chat_reports (match_id, created_at, reporter_id, reporter_name, reported_id, reported_name, reason, context) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(matchId, report.at, report.reporterId, report.reporterName, report.reportedId, report.reportedName, report.reason, JSON.stringify(report.context));
    return Number(result.lastInsertRowid);
  }

  /** Meldungen der Partie, neueste zuerst. */
  reports(matchId: string, limit: number): ChatReport[] {
    return (this.db.prepare(`SELECT ${REPORT_COLUMNS} FROM chat_reports WHERE match_id = ? ORDER BY id DESC LIMIT ?`).all(matchId, limit) as unknown as ReportRow[]).map(toReport);
  }

  openReports(matchId: string): number {
    return (this.db.prepare('SELECT count(*) AS n FROM chat_reports WHERE match_id = ? AND handled_at IS NULL').get(matchId) as { n: number }).n;
  }

  /** Meldungen eines Melders seit `since` (Grenze CHAT_REPORTS_PER_HOUR; übersteht ein Neuverbinden). */
  reportsSince(matchId: string, reporterId: EmpireId, since: number): number {
    return (this.db.prepare('SELECT count(*) AS n FROM chat_reports WHERE match_id = ? AND reporter_id = ? AND created_at >= ?').get(matchId, reporterId, since) as { n: number }).n;
  }

  /** Eigene Meldungen für den Datenexport, älteste zuerst. */
  reportsBy(matchId: string, reporterId: EmpireId): { at: number; reportedName: string; reason: string }[] {
    return this.db
      .prepare('SELECT created_at AS at, reported_name AS reportedName, reason FROM chat_reports WHERE match_id = ? AND reporter_id = ? ORDER BY id')
      .all(matchId, reporterId) as unknown as { at: number; reportedName: string; reason: string }[];
  }

  /** Markiert eine offene Meldung der Partie als erledigt; false, wenn es sie nicht gibt oder sie schon erledigt ist. */
  markHandled(matchId: string, id: number, now: number): boolean {
    return Number(this.db.prepare('UPDATE chat_reports SET handled_at = ? WHERE match_id = ? AND id = ? AND handled_at IS NULL').run(now, matchId, id).changes) > 0;
  }

  // --- Aufräumen ------------------------------------------------------------------------

  /**
   * Konto gelöscht: Nachrichten, alle vergebenen und erhaltenen Reaktionen, Raummitgliedschaften (leere Räume verschwinden) und Blockierungen in beide Richtungen
   * entfernen. Meldungen bleiben für die Spielleitung, ohne Namen des Melders.
   */
  removeEmpire(matchId: string, empireId: EmpireId): void {
    this.transaction(() => {
      this.db.prepare('DELETE FROM chat_reactions WHERE match_id = ? AND (empire_id = ? OR message_id IN (SELECT id FROM chat WHERE match_id = ? AND empire_id = ?))').run(matchId, empireId, matchId, empireId);
      this.db.prepare('DELETE FROM chat WHERE match_id = ? AND empire_id = ?').run(matchId, empireId);
      const rooms = this.db.prepare('SELECT room_key FROM chat_members WHERE match_id = ? AND empire_id = ?').all(matchId, empireId) as { room_key: string }[];
      this.db.prepare('DELETE FROM chat_members WHERE match_id = ? AND empire_id = ?').run(matchId, empireId);
      for (const { room_key } of rooms) this.deleteRoomIfEmpty(matchId, room_key);
      this.db.prepare('DELETE FROM chat_blocks WHERE match_id = ? AND (blocker_id = ? OR blocked_id = ?)').run(matchId, empireId, empireId);
      this.db.prepare('UPDATE chat_reports SET reporter_name = NULL WHERE match_id = ? AND reporter_id = ?').run(matchId, empireId);
    });
  }

  /**
   * Löscht Nachrichten (samt ihren Reaktionen) und erledigte Meldungen, die älter als `before` sind; gibt die Zahl der Nachrichten zurück.
   * Partien in `keepMatchIds` (abgeschlossene Seasons, Phase 69) bleiben vollständig erhalten.
   */
  prune(before: number, keepMatchIds: readonly string[] = []): number {
    const keep = JSON.stringify(keepMatchIds);
    const removed = Number(this.db.prepare('DELETE FROM chat WHERE sent_at < ? AND match_id NOT IN (SELECT value FROM json_each(?))').run(before, keep).changes);
    if (removed > 0) this.dropOrphanReactions();
    this.db.prepare('DELETE FROM chat_reports WHERE handled_at IS NOT NULL AND created_at < ? AND match_id NOT IN (SELECT value FROM json_each(?))').run(before, keep);
    return removed;
  }
}
