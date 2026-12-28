/**
 * Achievements (Phase 170) am Konto: eigene SQLite-Datenbank (`achievements.db`), von allen Welten geteilt wie `push.db`,
 * damit Welten auf älteren Server-Versionen weiterlaufen. Was ein Imperium gerade erreicht, rechnet der Spielkern
 * (`getAchievementValues`); hier bleibt je Konto der beste Wert und jede einmal erreichte Stufe.
 *
 * - Nach jedem Tick und jedem neuen Ereignis werden die Imperien mit Konto geprüft. Nach einem Start beginnt die Prüfung
 *   bei den ältesten Ereignissen im Spielstand; doppelt zählen kann dabei nichts (Bestwerte, Stufen nur einmal).
 * - Plätze am Season-Ende und die Werte früherer Seasons kommen aus dem Season-Archiv, jede Season genau einmal.
 * - Imperien nach einem Eingriff der Spielleitung sammeln in dieser Season nichts.
 */
import type { DatabaseSync } from 'node:sqlite';
import {
  ACHIEVEMENT_IDS,
  getAchievementValues,
  getResearchAchievementValues,
  isAchievementId,
  newAchievementTiers,
  seasonMedal,
  type AchievementId,
  type AchievementTier,
  type AchievementValues,
  type EarnedAchievement,
  type EmpireId,
  type GameState,
} from '@quadrant-reign/game-core';
import type { AccountEmpire } from './push';
import type { SeasonStore, Standing } from './seasons';
import { openDatabase, SqliteStore } from './sqlite';
import { loadSnapshot } from './storage';

/** Neu erreichte Stufe, wie sie an den Client geht. */
export interface EarnedTier {
  id: AchievementId;
  tier: AchievementTier;
}

interface EarnedAt {
  /** ms seit 1970 */
  at: number;
  /** Name der Welt; null ohne Weltkonfiguration */
  world: string | null;
  matchId: string;
}

/** Schema-Migrationen: Eintrag `i` hebt die Datenbank von Version `i` auf `i + 1`. Von allen Welten geteilt: nur ergänzen (`shared` in sqlite.ts). */
const MIGRATIONS = [
  `
  CREATE TABLE IF NOT EXISTS earned (
    account_id INTEGER NOT NULL,
    achievement TEXT NOT NULL,
    tier INTEGER NOT NULL,
    achieved_at INTEGER NOT NULL,
    world TEXT,
    match_id TEXT NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_id, achievement, tier)
  );
  CREATE TABLE IF NOT EXISTS best (
    account_id INTEGER NOT NULL,
    achievement TEXT NOT NULL,
    value INTEGER NOT NULL,
    PRIMARY KEY (account_id, achievement)
  );
  CREATE TABLE IF NOT EXISTS medals (
    account_id INTEGER NOT NULL,
    match_id TEXT NOT NULL,
    rank INTEGER NOT NULL,
    tier INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    world TEXT,
    seen INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_id, match_id)
  );
  CREATE TABLE IF NOT EXISTS imported_seasons (
    match_id TEXT PRIMARY KEY
  );
  `,
];

/** Datenzugriff ohne Logik. */
export class AchievementStore extends SqliteStore {
  private constructor(db: DatabaseSync) {
    super(db, 'Achievement-Datenbank', MIGRATIONS, { shared: true });
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): AchievementStore {
    return new AchievementStore(openDatabase(file));
  }

  best(accountId: number): AchievementValues {
    const rows = this.db.prepare('SELECT achievement, value FROM best WHERE account_id = ?').all(accountId) as { achievement: string; value: number }[];
    // Unbekannte Achievements stammen von einer Welt mit neuerer Version
    return Object.fromEntries(rows.filter((r) => isAchievementId(r.achievement)).map((r) => [r.achievement, r.value]));
  }

  /** Trägt Bestwerte und Stufen ein; liefert nur die Stufen, die das Konto noch nicht hatte (auch nicht aus einer anderen Welt). */
  record(entries: readonly { accountId: number; best: AchievementValues; tiers: readonly EarnedTier[] }[], source: EarnedAt): Map<number, EarnedTier[]> {
    return this.transaction(() => this.write(entries, source));
  }

  private write(entries: Parameters<AchievementStore['record']>[0], source: EarnedAt): Map<number, EarnedTier[]> {
    const upsert = this.db.prepare(
      'INSERT INTO best (account_id, achievement, value) VALUES (?, ?, ?) ON CONFLICT(account_id, achievement) DO UPDATE SET value = MAX(value, excluded.value)',
    );
    const insert = this.db.prepare('INSERT OR IGNORE INTO earned (account_id, achievement, tier, achieved_at, world, match_id) VALUES (?, ?, ?, ?, ?, ?)');
    const earned = new Map<number, EarnedTier[]>();
    for (const { accountId, best, tiers } of entries) {
      for (const [id, value] of Object.entries(best)) upsert.run(accountId, id, value);
      const added = tiers.filter(({ id, tier }) => Number(insert.run(accountId, id, tier, source.at, source.world, source.matchId).changes) > 0);
      if (added.length > 0) earned.set(accountId, added);
    }
    return earned;
  }

  isImported(matchId: string): boolean {
    return this.db.prepare('SELECT 1 FROM imported_seasons WHERE match_id = ?').get(matchId) !== undefined;
  }

  /** Eine beendete Season auf einmal: Werte, Medaillen und der Vermerk, dass sie erledigt ist. */
  importSeason(entries: readonly { accountId: number; best: AchievementValues; tiers: readonly EarnedTier[]; rank: number; medal: AchievementTier | null }[], source: EarnedAt): void {
    this.transaction(() => {
      this.write(entries, source);
      const medal = this.db.prepare('INSERT OR IGNORE INTO medals (account_id, match_id, rank, tier, ended_at, world) VALUES (?, ?, ?, ?, ?, ?)');
      for (const e of entries) if (e.medal !== null) medal.run(e.accountId, source.matchId, e.rank, e.medal, source.at, source.world);
      this.db.prepare('INSERT OR IGNORE INTO imported_seasons (match_id) VALUES (?)').run(source.matchId);
    });
  }

  /** Erreichte Stufen eines Kontos, älteste zuerst; Medaillen je Platz zusammengefasst. */
  earned(accountId: number): EarnedAchievement[] {
    const rows = this.db
      .prepare('SELECT achievement AS id, tier, achieved_at AS at, world FROM earned WHERE account_id = ? ORDER BY achieved_at, achievement, tier')
      .all(accountId) as { id: string; tier: AchievementTier; at: number; world: string | null }[];
    const medals = new Map<AchievementTier, EarnedAchievement>();
    for (const m of this.seasons(accountId)) medals.set(m.tier, { id: 'seasonRank', tier: m.tier, at: m.endedAt, world: m.world, count: (medals.get(m.tier)?.count ?? 0) + 1 });
    const tiers = rows.flatMap(({ id, tier, at, world }) => (isAchievementId(id) ? [{ id, tier, at, world }] : []));
    return [...tiers, ...medals.values()];
  }

  /** Medaillen eines Kontos, älteste Season zuerst. */
  seasons(accountId: number): { rank: number; tier: AchievementTier; endedAt: number; world: string | null }[] {
    const rows = this.db.prepare('SELECT rank, tier, ended_at AS endedAt, world FROM medals WHERE account_id = ? ORDER BY ended_at, match_id').all(accountId);
    return (rows as { rank: number; tier: AchievementTier; endedAt: number; world: string | null }[]).map((r) => ({ ...r }));
  }

  /** Stufen und Medaillen, die das Konto noch nicht gemeldet bekam; danach gelten sie als gemeldet. */
  takeUnseen(accountId: number): EarnedTier[] {
    const earned = this.db.prepare('SELECT achievement AS id, tier FROM earned WHERE account_id = ? AND seen = 0 ORDER BY achieved_at, achievement, tier').all(accountId);
    const medals = this.db.prepare("SELECT 'seasonRank' AS id, tier FROM medals WHERE account_id = ? AND seen = 0 ORDER BY ended_at").all(accountId);
    const all = [...earned, ...medals] as { id: string; tier: AchievementTier }[];
    if (all.length === 0) return [];
    this.transaction(() => {
      this.db.prepare('UPDATE earned SET seen = 1 WHERE account_id = ? AND seen = 0').run(accountId);
      this.db.prepare('UPDATE medals SET seen = 1 WHERE account_id = ? AND seen = 0').run(accountId);
    });
    return all.flatMap(({ id, tier }) => (isAchievementId(id) ? [{ id, tier }] : []));
  }

  removeAccount(accountId: number): void {
    this.transaction(() => {
      for (const table of ['earned', 'best', 'medals']) this.db.prepare(`DELETE FROM ${table} WHERE account_id = ?`).run(accountId);
    });
  }
}

export interface AchievementServiceOptions {
  store: AchievementStore;
  /** Name der Welt (Phase 153); null ohne Weltkonfiguration */
  worldName: string | null;
  now?: () => number;
  log?: (message: string) => void;
}

/** Bestwerte und neue Stufen, die `values` gegenüber `best` bringt. */
function improvements(best: AchievementValues, values: AchievementValues): { best: AchievementValues; tiers: EarnedTier[] } {
  const improved: AchievementValues = {};
  const tiers: EarnedTier[] = [];
  for (const id of ACHIEVEMENT_IDS) {
    const value = values[id] ?? 0;
    const before = best[id] ?? 0;
    if (value <= before) continue;
    improved[id] = value;
    for (const tier of newAchievementTiers(id, before, value)) tiers.push({ id, tier });
  }
  return { best: improved, tiers };
}

/** Werte, die die Endrangliste einer Season hergibt (Kampfkraft, Beute und Ausbau stehen dort nicht). */
function standingValues(s: Standing): AchievementValues {
  return {
    points: s.points,
    quadrants: s.quadrants,
    ...getResearchAchievementValues(s.research),
    attacksWon: s.stats.attacksWon ?? 0,
    defensesWon: s.stats.defensesWon ?? 0,
  };
}

export class AchievementService {
  private readonly now: () => number;
  private readonly log: (message: string) => void;
  /** Bestwerte je Konto, soweit diese Welt sie kennt; andere Welten schreiben in dieselbe Datenbank, dort gilt das Maximum */
  private readonly cache = new Map<number, AchievementValues>();
  /** bis hier ist diese Partie geprüft */
  private checked: { matchId: string; tick: number; nextEventId: number } | null = null;

  constructor(private readonly options: AchievementServiceOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  private get store(): AchievementStore {
    return this.options.store;
  }

  private bestOf(accountId: number): AchievementValues {
    let best = this.cache.get(accountId);
    if (!best) this.cache.set(accountId, (best = this.store.best(accountId)));
    return best;
  }

  /**
   * Nach jeder Änderung am Spielstand; rechnet nur nach einem Tick oder bei neuen Ereignissen. `adjusted`: Imperien mit
   * Eingriff der Spielleitung laut Änderungsprotokoll (vor Phase 170 fehlt die Markierung am Imperium). Liefert die
   * Konten mit neu erreichten Stufen.
   */
  afterChange(matchId: string, state: GameState, empires: readonly AccountEmpire[], adjusted: ReadonlySet<EmpireId> = new Set()): number[] {
    const { checked } = this;
    const same = checked !== null && checked.matchId === matchId && state.nextEventId >= checked.nextEventId;
    if (same && checked.tick === state.tick && checked.nextEventId === state.nextEventId) return [];
    const owned = empires.filter((e) => !adjusted.has(e.empireId));
    const values = getAchievementValues(state, owned.map((e) => e.empireId), same ? checked.nextEventId : 0);
    const entries = owned.flatMap(({ accountId, empireId }) => {
      const reached = values.get(empireId);
      const gain = reached ? improvements(this.bestOf(accountId), reached) : null;
      return gain && Object.keys(gain.best).length > 0 ? [{ accountId, ...gain }] : [];
    });
    let earned = new Map<number, EarnedTier[]>();
    if (entries.length > 0) {
      earned = this.store.record(entries, { at: this.now(), world: this.options.worldName, matchId });
      for (const e of entries) this.cache.set(e.accountId, { ...this.bestOf(e.accountId), ...e.best });
    }
    // erst jetzt: Scheitert das Schreiben, prüft der nächste Aufruf dieselben Ereignisse noch einmal
    this.checked = { matchId, tick: state.tick, nextEventId: state.nextEventId };
    return [...earned.keys()];
  }

  /**
   * Beendete Seasons dieser Welt aus dem Archiv übernehmen, jede genau einmal: Platz am Ende und die Werte der
   * Endrangliste. `accountExists`: gelöschte Konten bekommen nichts mehr.
   */
  importSeasons(seasons: SeasonStore, accountExists: (accountId: number) => boolean): void {
    // älteste zuerst, damit eine Stufe das Datum der Season bekommt, in der sie zuerst erreicht war
    const ended = seasons.list().flatMap((s) => (s.endedAt === null ? [] : [{ ...s, endedAt: s.endedAt }]));
    for (const season of ended.sort((a, b) => a.endedAt - b.endedAt)) {
      if (this.store.isImported(season.matchId)) continue;
      const adjusted = adjustedInArchive(season.rawFile);
      const entries = seasons.standings(season.matchId).flatMap((s) => {
        if (s.accountId === null || !accountExists(s.accountId) || adjusted.has(s.empireId)) return [];
        const gain = improvements({}, standingValues(s));
        return [{ accountId: s.accountId, ...gain, rank: s.rank, medal: seasonMedal(s.rank, season.tick) }];
      });
      this.store.importSeason(entries, { at: season.endedAt, world: this.options.worldName, matchId: season.matchId });
      for (const e of entries) this.cache.delete(e.accountId);
      this.log(`Achievements: Season ${season.matchId} übernommen (${entries.length} Konten)`);
    }
  }

  /** Erreichte Stufen und Bestwerte für die Ansicht „Erfolge“. */
  overview(accountId: number): { earned: EarnedAchievement[]; best: AchievementValues } {
    return { earned: this.store.earned(accountId), best: this.store.best(accountId) };
  }

  takeUnseen(accountId: number): EarnedTier[] {
    return this.store.takeUnseen(accountId);
  }

  /** Für den Datenexport. */
  exportFor(accountId: number): { earned: EarnedAchievement[]; best: AchievementValues; seasons: { rank: number; endedAt: number; world: string | null }[] } {
    return { ...this.overview(accountId), seasons: this.store.seasons(accountId).map(({ rank, endedAt, world }) => ({ rank, endedAt, world })) };
  }

  removeAccount(accountId: number): void {
    this.store.removeAccount(accountId);
    this.cache.delete(accountId);
  }
}

/** Imperien mit Eingriff der Spielleitung im rohen Spielstand einer Season; ohne lesbare Datei keine. */
function adjustedInArchive(rawFile: string | null): ReadonlySet<EmpireId> {
  const loaded = rawFile === null ? null : loadSnapshot(rawFile);
  if (loaded?.status !== 'ok') return new Set();
  const { adminLog = [], state } = loaded.snapshot;
  return new Set([...adminLog.map((e) => e.targetId), ...Object.values(state.empires).flatMap((e) => (e.adminAdjusted ? [e.id] : []))]);
}
