/**
 * Season-Archiv in SQLite (SEASONS_FILE, Phase 69): Abschlussrangliste je Partie, Verlauf je Imperium und
 * archivierte Partien, deren Protokoll der Angriffe nicht mehr nach Ablauf der Frist gelöscht wird (der Chat seit Phase 138 schon).
 * Der volle Spielstand liegt nur als rohe JSON-Datei neben der Datenbank (siehe seasonCli.ts).
 */
import { dirname, join, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  getEmpireScoreParts,
  getEmpireSamples,
  getRanking,
  isValidEmblem,
  parseEmblem,
  toPublicEmpire,
  type AccountSeason,
  type Emblem,
  type EmpireId,
  type EmpireSample,
  type PublicEmpire,
  type SeasonRaceSummary,
} from '@quadrant-reign/game-core';
import type { RoomSnapshot } from './room';
import { openDatabase, SqliteStore } from './sqlite';

export interface SeasonInfo {
  matchId: string;
  /** Tick beim Archivieren */
  tick: number;
  /** Zeitpunkt des Abschlusses (`season end`); null bei einem Zwischenstand */
  endedAt: number | null;
  archivedAt: number;
  /** Start der Partie aus dem Spielstand; null bei Archiven vor Phase 88 */
  startedAt: number | null;
  tickSeconds: number | null;
  /** Tickdauer wurde während der Season geändert (Phase 100); `tickSeconds` ist die zuletzt gültige */
  tickChanged: boolean;
  version: string;
  empires: number;
  humans: number;
  /** Pfad der rohen Spielstand-Datei; null, wenn keine abgelegt wurde */
  rawFile: string | null;
}

export interface Standing {
  rank: number;
  points: number;
  empireId: EmpireId;
  name: string;
  race: string;
  /** Wappen (Phase 71); null bei Ranglisten, die vor Phase 71 archiviert wurden */
  emblem: Emblem | null;
  isAI: boolean;
  accountId: number | null;
  quadrants: number;
  quadrantPoints: number;
  buildingPoints: number;
  shipPoints: number;
  /** Phase 85; 0 bei Ranglisten, die vorher archiviert wurden */
  researchPoints: number;
  /** Summe aller Forschungsstufen */
  researchLevels: number;
  research: Record<string, number>;
  stats: Record<string, number>;
}

export type RaceSummary = SeasonRaceSummary;

/** Ordner der rohen Spielstände archivierter Seasons: `seasons/` neben SEASONS_FILE. */
export function rawDirFor(config: { seasonsFile: string }): string {
  return join(dirname(resolve(config.seasonsFile)), 'seasons');
}

/** Rassen-Auswertung einer Rangliste: je Rasse, KI und Menschen getrennt, Menschen zuerst, dann nach Ø Platz. */
export function summarizeRaces(standings: readonly Standing[]): RaceSummary[] {
  const groups = new Map<string, Standing[]>();
  for (const s of standings) {
    const key = `${s.race}|${s.isAI ? 1 : 0}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const avg = (list: Standing[], pick: (s: Standing) => number) => Math.round((list.reduce((sum, s) => sum + pick(s), 0) / list.length) * 10) / 10;
  const total = (list: Standing[], stat: string) => list.reduce((sum, s) => sum + (s.stats[stat] ?? 0), 0);
  return [...groups.values()]
    .map((list) => ({
      race: list[0]!.race,
      isAI: list[0]!.isAI,
      count: list.length,
      avgRank: avg(list, (s) => s.rank),
      bestRank: Math.min(...list.map((s) => s.rank)),
      avgPoints: avg(list, (s) => s.points),
      avgQuadrantPoints: avg(list, (s) => s.quadrantPoints),
      avgBuildingPoints: avg(list, (s) => s.buildingPoints),
      avgShipPoints: avg(list, (s) => s.shipPoints),
      avgResearchPoints: avg(list, (s) => s.researchPoints),
      attacksWon: total(list, 'attacksWon'),
      attacksLost: total(list, 'attacksLost'),
      defensesWon: total(list, 'defensesWon'),
      defensesLost: total(list, 'defensesLost'),
    }))
    .sort((a, b) => Number(a.isAI) - Number(b.isAI) || a.avgRank - b.avgRank || a.race.localeCompare(b.race));
}

/** Messpunkte ausdünnen: höchstens `max` Werte in gleichem Abstand, der neueste bleibt immer. */
export function thinSamples<T>(list: readonly T[], max: number): T[] {
  if (list.length <= max) return [...list];
  const step = Math.ceil(list.length / Math.max(1, max));
  return list.filter((_, index) => (list.length - 1 - index) % step === 0);
}

export interface ArchiveInput {
  snapshot: RoomSnapshot;
  /** matchId der Partie; Spielstände vor Phase 33 haben keine */
  matchId: string;
  now: number;
  ended: boolean;
  /** Ende der Season, falls es vor `now` lag (z. B. automatisches Ende, später per `season end` erneut archiviert; Phase 90) */
  endedAt?: number;
  tickSeconds: number | null;
  version: string;
  rawFile: string | null;
}

/** Abschlussrangliste aus dem Spielstand: Platz wie in der Rangliste, Punkte aufgeteilt aus game-core. */
export function standingsFrom(snapshot: RoomSnapshot): Standing[] {
  const { state } = snapshot;
  const accounts = new Map<EmpireId, number>();
  for (const p of snapshot.players) if (p.accountId !== undefined) accounts.set(p.empireId, p.accountId);
  const pub: Record<EmpireId, PublicEmpire> = {};
  for (const [id, empire] of Object.entries(state.empires)) pub[id] = toPublicEmpire(empire, state.tick);
  return getRanking(pub).map((entry) => {
    const empire = state.empires[entry.empire.id]!;
    const parts = getEmpireScoreParts(empire);
    const research: Record<string, number> = { ...empire.research };
    return {
      rank: entry.rank,
      points: entry.points,
      empireId: empire.id,
      name: empire.name,
      race: empire.race,
      emblem: empire.emblem ?? null,
      isAI: empire.isAI,
      accountId: accounts.get(empire.id) ?? null,
      quadrants: empire.quadrants,
      quadrantPoints: Math.round(parts.quadrants),
      buildingPoints: Math.round(parts.buildings),
      shipPoints: Math.round(parts.ships),
      researchPoints: Math.round(parts.research),
      researchLevels: Object.values(research).reduce((sum, level) => sum + level, 0),
      research,
      stats: { ...empire.stats },
    };
  });
}

/**
 * Messpunkte aus dem Verlauf im Spielstand (`history`, höchstens EMPIRE_HISTORY_TICKS Werte): jeder
 * `every`-te Tick und der aktuelle Tick. Der letzte Wert im Verlauf gehört zum aktuellen Tick.
 */
export function samplesFromHistory(snapshot: RoomSnapshot, every: number): { tick: number; empireId: EmpireId; sample: EmpireSample }[] {
  const { state } = snapshot;
  const result: { tick: number; empireId: EmpireId; sample: EmpireSample }[] = [];
  for (const empire of Object.values(state.empires)) {
    const history = empire.history;
    history.forEach((sample, index) => {
      const tick = state.tick - (history.length - 1 - index);
      if (tick >= 0 && (tick % every === 0 || tick === state.tick)) result.push({ tick, empireId: empire.id, sample });
    });
  }
  return result;
}

interface SeasonRow {
  match_id: string;
  tick: number;
  ended_at: number | null;
  archived_at: number;
  started_at: number | null;
  tick_seconds: number | null;
  tick_changed: number;
  version: string;
  empires: number;
  humans: number;
  raw_file: string | null;
}

function toSeason(row: SeasonRow): SeasonInfo {
  return {
    matchId: row.match_id,
    tick: row.tick,
    endedAt: row.ended_at,
    archivedAt: row.archived_at,
    startedAt: row.started_at,
    tickSeconds: row.tick_seconds,
    tickChanged: row.tick_changed === 1,
    version: row.version,
    empires: row.empires,
    humans: row.humans,
    rawFile: row.raw_file,
  };
}

function parseNumbers(json: string): Record<string, number> {
  try {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null) return {};
    const result: Record<string, number> = {};
    for (const [key, n] of Object.entries(value)) if (typeof n === 'number') result[key] = n;
    return result;
  } catch {
    return {};
  }
}

/** Wappen aus der Spalte `emblem`; null bei fehlendem oder ungültigem Wert. */
function readEmblem(json: unknown): Emblem | null {
  if (typeof json !== 'string') return null;
  try {
    const emblem = parseEmblem(JSON.parse(json));
    return emblem && isValidEmblem(emblem) ? emblem : null;
  } catch {
    return null;
  }
}

/** Schema-Migrationen: Eintrag `i` hebt die Datenbank von Version `i` auf `i + 1` (1 = Phase 69, 2 = Phase 71 Wappen in standings, 3 = Phase 85, 4 = Phase 88 Start der Partie). */
const MIGRATIONS = [
  `
  CREATE TABLE IF NOT EXISTS seasons (
    match_id TEXT PRIMARY KEY,
    tick INTEGER NOT NULL,
    ended_at INTEGER,
    archived_at INTEGER NOT NULL,
    tick_seconds INTEGER,
    version TEXT NOT NULL,
    empires INTEGER NOT NULL,
    humans INTEGER NOT NULL,
    raw_file TEXT
  );
  CREATE TABLE IF NOT EXISTS standings (
    match_id TEXT NOT NULL,
    empire_id TEXT NOT NULL,
    rank INTEGER NOT NULL,
    points INTEGER NOT NULL,
    name TEXT NOT NULL,
    race TEXT NOT NULL,
    is_ai INTEGER NOT NULL,
    account_id INTEGER,
    quadrants INTEGER NOT NULL,
    quadrant_points INTEGER NOT NULL,
    building_points INTEGER NOT NULL,
    ship_points INTEGER NOT NULL,
    research_levels INTEGER NOT NULL,
    research TEXT NOT NULL,
    stats TEXT NOT NULL,
    PRIMARY KEY (match_id, empire_id)
  );
  CREATE INDEX IF NOT EXISTS standings_account ON standings(account_id);
  CREATE TABLE IF NOT EXISTS samples (
    match_id TEXT NOT NULL,
    tick INTEGER NOT NULL,
    empire_id TEXT NOT NULL,
    points INTEGER NOT NULL,
    rank INTEGER NOT NULL,
    quadrants INTEGER NOT NULL,
    credits INTEGER NOT NULL,
    titanium INTEGER NOT NULL,
    PRIMARY KEY (match_id, empire_id, tick)
  );
  `,
  `
  ALTER TABLE standings ADD COLUMN emblem TEXT;
  `,
  // Phase 85: Forschung zählt zu den Punkten; ältere Ranglisten hatten keine Forschungspunkte
  `
  ALTER TABLE standings ADD COLUMN research_points INTEGER NOT NULL DEFAULT 0;
  `,
  // Phase 88: Start der Partie für die öffentliche Season-Übersicht; ältere Archive bleiben ohne (null)
  `
  ALTER TABLE seasons ADD COLUMN started_at INTEGER;
  `,
  // Phase 100: Tickdauer während der Season geändert (Admin-Einstellungen)
  `
  ALTER TABLE seasons ADD COLUMN tick_changed INTEGER NOT NULL DEFAULT 0;
  `,
];

export class SeasonStore extends SqliteStore {
  private constructor(db: DatabaseSync) {
    super(db, 'Season-Datenbank', MIGRATIONS);
  }

  static open(file: string): SeasonStore {
    return new SeasonStore(openDatabase(file));
  }

  /** Messpunkte eines Ticks; ein schon vorhandener Messpunkt bleibt unverändert. Gibt die Zahl neuer Zeilen zurück. */
  addSamples(matchId: string, rows: readonly { tick: number; empireId: EmpireId; sample: EmpireSample }[]): number {
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO samples (match_id, tick, empire_id, points, rank, quadrants, credits, titanium) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    let added = 0;
    this.transaction(() => {
      for (const { tick, empireId, sample } of rows) {
        added += Number(insert.run(matchId, tick, empireId, sample.points, sample.rank, sample.quadrants, sample.credits, sample.titanium).changes);
      }
    });
    return added;
  }

  /** Messpunkte aller Imperien für den aktuellen Tick des Spielstands. */
  addCurrentSamples(matchId: string, snapshot: Pick<RoomSnapshot, 'state'>): number {
    const { state } = snapshot;
    const samples = getEmpireSamples(state.empires, state.tick);
    return this.addSamples(
      matchId,
      Object.entries(samples).map(([empireId, sample]) => ({ tick: state.tick, empireId, sample })),
    );
  }

  /**
   * Archiviert eine Partie: Season-Zeile und Abschlussrangliste werden ersetzt (wiederholbar), fehlende Messpunkte
   * aus dem Verlauf im Spielstand ergänzt. Ein früherer Abschluss bleibt bestehen.
   */
  archive(input: ArchiveInput, sampleEvery: number): { standings: number; samplesAdded: number } {
    const { snapshot, matchId } = input;
    const standings = standingsFrom(snapshot);
    const humans = standings.filter((s) => !s.isAI).length;
    let samplesAdded = 0;
    this.transaction(() => {
      const previous = this.db.prepare('SELECT ended_at FROM seasons WHERE match_id = ?').get(matchId) as { ended_at: number | null } | undefined;
      const endedAt = input.ended ? (input.endedAt ?? input.now) : (previous?.ended_at ?? null);
      this.db
        .prepare(
          `INSERT INTO seasons (match_id, tick, ended_at, archived_at, tick_seconds, version, empires, humans, raw_file, started_at, tick_changed)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(match_id) DO UPDATE SET tick = excluded.tick, ended_at = excluded.ended_at, archived_at = excluded.archived_at,
             tick_seconds = excluded.tick_seconds, version = excluded.version, empires = excluded.empires, humans = excluded.humans,
             raw_file = COALESCE(excluded.raw_file, seasons.raw_file), started_at = COALESCE(excluded.started_at, seasons.started_at),
             tick_changed = MAX(excluded.tick_changed, seasons.tick_changed)`,
        )
        .run(matchId, snapshot.state.tick, endedAt, input.now, input.tickSeconds, input.version, standings.length, humans, input.rawFile, snapshot.startedAt ?? null, snapshot.tickChanged ? 1 : 0);
      this.db.prepare('DELETE FROM standings WHERE match_id = ?').run(matchId);
      const insert = this.db.prepare(
        `INSERT INTO standings (match_id, empire_id, rank, points, name, race, is_ai, account_id, quadrants, quadrant_points,
           building_points, ship_points, research_levels, research, stats, emblem, research_points) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const s of standings) {
        insert.run(
          matchId, s.empireId, s.rank, s.points, s.name, s.race, s.isAI ? 1 : 0, s.accountId, s.quadrants, s.quadrantPoints,
          s.buildingPoints, s.shipPoints, s.researchLevels, JSON.stringify(s.research), JSON.stringify(s.stats),
          s.emblem ? JSON.stringify(s.emblem) : null, s.researchPoints,
        );
      }
    });
    samplesAdded = this.addSamples(matchId, samplesFromHistory(snapshot, sampleEvery));
    return { standings: standings.length, samplesAdded };
  }

  list(): SeasonInfo[] {
    return (this.db.prepare('SELECT * FROM seasons ORDER BY archived_at DESC').all() as unknown as SeasonRow[]).map(toSeason);
  }

  get(matchId: string): SeasonInfo | null {
    const row = this.db.prepare('SELECT * FROM seasons WHERE match_id = ?').get(matchId) as SeasonRow | undefined;
    return row ? toSeason(row) : null;
  }

  /** Partien mit Abschluss: ihr Chat und Protokoll werden nicht mehr nach Ablauf der Frist gelöscht. */
  endedMatchIds(): string[] {
    return (this.db.prepare('SELECT match_id FROM seasons WHERE ended_at IS NOT NULL').all() as { match_id: string }[]).map((r) => r.match_id);
  }

  standings(matchId: string): Standing[] {
    const rows = this.db.prepare('SELECT * FROM standings WHERE match_id = ? ORDER BY rank, empire_id').all(matchId) as Record<string, unknown>[];
    return rows.map((r) => ({
      rank: Number(r.rank),
      points: Number(r.points),
      empireId: String(r.empire_id),
      name: String(r.name),
      race: String(r.race),
      emblem: readEmblem(r.emblem),
      isAI: Number(r.is_ai) === 1,
      accountId: r.account_id === null ? null : Number(r.account_id),
      quadrants: Number(r.quadrants),
      quadrantPoints: Number(r.quadrant_points),
      buildingPoints: Number(r.building_points),
      shipPoints: Number(r.ship_points),
      researchPoints: Number(r.research_points ?? 0),
      researchLevels: Number(r.research_levels),
      research: parseNumbers(String(r.research)),
      stats: parseNumbers(String(r.stats)),
    }));
  }

  /**
   * Phase 138, Konto gelöscht: Die Ranglisten verlieren den Bezug zum Konto (Name und Werte bleiben als Spielergebnis).
   * Gibt die rohen Spielstände der betroffenen Seasons zurück; die bereinigt `anonymizeArchivedAccount`.
   */
  anonymizeAccount(accountId: number): string[] {
    return this.transaction(() => {
      const rows = this.db
        .prepare('SELECT DISTINCT s.raw_file FROM standings st JOIN seasons s ON s.match_id = st.match_id WHERE st.account_id = ? AND s.raw_file IS NOT NULL')
        .all(accountId) as { raw_file: string }[];
      this.db.prepare('UPDATE standings SET account_id = NULL WHERE account_id = ?').run(accountId);
      return rows.map((r) => r.raw_file);
    });
  }

  /** Imperien eines Kontos in allen archivierten Seasons (Phase 167: ihr Chat verschwindet mit dem Konto). */
  accountEmpires(accountId: number): { matchId: string; empireId: string }[] {
    return this.db.prepare('SELECT match_id AS matchId, empire_id AS empireId FROM standings WHERE account_id = ?').all(accountId) as {
      matchId: string;
      empireId: string;
    }[];
  }

  /** Phase 125: beendete Seasons, in denen das Konto ein Imperium hatte, neueste zuerst („meine Seasons“). */
  accountSeasons(accountId: number): AccountSeason[] {
    const rows = this.db
      .prepare(
        `SELECT s.ended_at, s.started_at, s.empires, st.name, st.race, st.rank, st.points FROM standings st
         JOIN seasons s ON s.match_id = st.match_id
         WHERE st.account_id = ? AND s.ended_at IS NOT NULL ORDER BY s.ended_at DESC`,
      )
      .all(accountId) as Record<string, unknown>[];
    return rows.map((r) => ({
      endedAt: Number(r.ended_at),
      startedAt: r.started_at === null ? null : Number(r.started_at),
      empires: Number(r.empires),
      name: String(r.name),
      race: String(r.race),
      rank: Number(r.rank),
      points: Number(r.points),
    }));
  }

  /** Zahl der Messpunkte einer Partie. */
  sampleCount(matchId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM samples WHERE match_id = ?').get(matchId) as { n: number }).n;
  }

  /** Rassen-Auswertung einer archivierten Partie: je Rasse, KI und Menschen getrennt, nach Ø Platz sortiert. */
  raceSummary(matchId: string): RaceSummary[] {
    return summarizeRaces(this.standings(matchId));
  }

  /** Tick des neuesten Messpunkts einer Partie; null ohne Messpunkt. */
  lastSampleTick(matchId: string): number | null {
    const row = this.db.prepare('SELECT MAX(tick) AS t FROM samples WHERE match_id = ?').get(matchId) as { t: number | null };
    return row.t === null ? null : Number(row.t);
  }

  /** Verlauf (Tick, Punkte, Platz) der genannten Imperien, älteste zuerst, je Imperium auf höchstens `maxPoints` ausgedünnt. */
  series(matchId: string, empireIds: readonly EmpireId[], maxPoints: number): Map<EmpireId, { tick: number; points: number; rank: number }[]> {
    const result = new Map<EmpireId, { tick: number; points: number; rank: number }[]>();
    const select = this.db.prepare('SELECT tick, points, rank FROM samples WHERE match_id = ? AND empire_id = ? ORDER BY tick');
    for (const id of empireIds) {
      const rows = (select.all(matchId, id) as { tick: number; points: number; rank: number }[]).map((r) => ({ tick: Number(r.tick), points: Number(r.points), rank: Number(r.rank) }));
      result.set(id, thinSamples(rows, maxPoints));
    }
    return result;
  }
}
