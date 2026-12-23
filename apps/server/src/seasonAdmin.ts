/**
 * Season-Ansicht der Admins im Web (Phase 70): Übersicht der laufenden Partie und des Archivs, Details einer Season
 * und Zwischenstand archivieren aus dem Spielstand im Speicher. Das Archiv selbst liegt in seasons.ts.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { CurrentSeason, PublicSeason, PublicStanding, SeasonSchedule, SeasonSeries, SeasonStanding, SeasonSummary } from '@quadrant-reign/game-core';
import type { RoomSnapshot } from './room';
import { standingsFrom, summarizeRaces, type SeasonInfo, type SeasonStore, type Standing } from './seasons';
import { loadSnapshot, saveSnapshot } from './storage';

/** Verlauf nur für so viele Imperien von der Spitze der Rangliste (Betriebsgrenze der Antwortgröße). */
export const SEASON_SERIES_TOP = 10;
/** Höchstens so viele Messpunkte je Imperium im Verlauf (Betriebsgrenze der Antwortgröße). */
export const SEASON_SERIES_MAX_POINTS = 200;

/** Was der Server für die Season-Ansicht braucht; ohne Archiv-Datenbank bleibt die Ansicht leer. */
export interface SeasonAdminOptions {
  store: SeasonStore;
  /** Ordner der rohen Spielstände (rawDirFor) */
  rawDir: string;
  /** Messpunkte alle so viele Ticks (SEASON_SAMPLE_TICKS; Admins können es zur Laufzeit ändern, Phase 100) */
  sampleEvery: number;
}

export function toSeasonSummary(info: SeasonInfo): SeasonSummary {
  return {
    matchId: info.matchId,
    tick: info.tick,
    endedAt: info.endedAt,
    archivedAt: info.archivedAt,
    tickSeconds: info.tickSeconds,
    tickChanged: info.tickChanged,
    version: info.version,
    empires: info.empires,
    humans: info.humans,
  };
}

function toSeasonStanding(s: Standing): SeasonStanding {
  return {
    rank: s.rank,
    points: s.points,
    empireId: s.empireId,
    name: s.name,
    race: s.race,
    emblem: s.emblem,
    isAI: s.isAI,
    quadrants: s.quadrants,
    quadrantPoints: s.quadrantPoints,
    buildingPoints: s.buildingPoints,
    shipPoints: s.shipPoints,
    researchPoints: s.researchPoints,
    researchLevels: s.researchLevels,
  };
}

function toPublicStanding(s: Standing): PublicStanding {
  return { rank: s.rank, points: s.points, name: s.name, race: s.race, emblem: s.emblem, isAI: s.isAI, quadrants: s.quadrants };
}

/** Endrangliste einer beendeten Season für die Hall of Fame (Phase 104), ohne Kennungen. */
function publicFinal(standings: readonly Standing[]): Pick<PublicSeason, 'standings'> {
  return { standings: standings.map(toPublicStanding) };
}

/** Laufende Partie für die Übersicht. */
export function currentSeason(snapshot: RoomSnapshot, matchId: string, store: SeasonStore | null, tickSeconds: number, version: string): CurrentSeason {
  const empires = Object.values(snapshot.state.empires);
  return {
    matchId,
    tick: snapshot.state.tick,
    tickSeconds,
    tickChanged: snapshot.tickChanged === true,
    version,
    empires: empires.length,
    humans: empires.filter((e) => !e.isAI).length,
    samples: store ? store.sampleCount(matchId) : 0,
    lastSampleTick: store ? store.lastSampleTick(matchId) : null,
    archivedAt: store?.get(matchId)?.archivedAt ?? null,
  };
}


/** So viele beendete Seasons zeigt die öffentliche Übersicht auf der Startseite (Phase 88). */
export const PUBLIC_PAST_SEASONS = 10;

/** Start einer archivierten Season: gespeichert oder geschätzt als Ende (bzw. Archivzeit) − Tick × Tickdauer. */
function archivedStart(info: SeasonInfo): number | null {
  if (info.startedAt !== null) return info.startedAt;
  if (info.tickSeconds === null) return null;
  return (info.endedAt ?? info.archivedAt) - info.tick * info.tickSeconds * 1000;
}

/**
 * Öffentliche Season-Übersicht (Phase 88): laufende Partie und die neuesten beendeten Seasons, ohne Kennung.
 * `plannedEndAt` nur für die laufende, noch nicht beendete Season; ist sie beendet, steht ihr Ende in `endedAt` (Phase 90).
 * Beendete Seasons bringen ihren Endstand mit (Phase 104): die laufende aus dem Spielstand, frühere aus dem Archiv.
 */
export function publicSeasons(
  snapshot: RoomSnapshot,
  startedAt: number,
  matchId: string,
  store: SeasonStore | null,
  tickSeconds: number,
  season: SeasonSchedule,
): { current: PublicSeason; past: PublicSeason[] } {
  const empires = Object.values(snapshot.state.empires);
  const current: PublicSeason = {
    startedAt,
    endedAt: season.endedAt,
    plannedEndAt: season.endedAt === null ? season.endsAt : null,
    tick: snapshot.state.tick,
    tickSeconds,
    tickChanged: snapshot.tickChanged === true,
    humans: empires.filter((e) => !e.isAI).length,
    empires: empires.length,
    ...(season.endedAt !== null ? publicFinal(standingsFrom(snapshot)) : { standings: [] }),
    ...(season.opensAt !== undefined ? { opensAt: season.opensAt } : {}),
  };
  const past = (store ? store.list() : [])
    .filter((info) => info.endedAt !== null && info.matchId !== matchId)
    .sort((a, b) => b.endedAt! - a.endedAt!)
    .slice(0, PUBLIC_PAST_SEASONS)
    .map((info): PublicSeason => ({
      startedAt: archivedStart(info),
      endedAt: info.endedAt,
      plannedEndAt: null,
      tick: info.tick,
      tickSeconds: info.tickSeconds,
      tickChanged: info.tickChanged,
      humans: info.humans,
      empires: info.empires,
      ...publicFinal(store!.standings(info.matchId)),
    }));
  return { current, past };
}

export interface SeasonDetail {
  live: boolean;
  season: SeasonSummary | null;
  standings: SeasonStanding[];
  races: ReturnType<typeof summarizeRaces>;
  series: SeasonSeries[];
}

/**
 * Details einer Season. Die laufende Partie kommt aus dem Spielstand im Speicher (aktuelle Rangliste), eine
 * archivierte aus der Datenbank. Der Verlauf umfasst die besten SEASON_SERIES_TOP Imperien.
 */
export function seasonDetail(snapshot: RoomSnapshot, currentMatchId: string, store: SeasonStore | null, matchId: string): SeasonDetail {
  const live = matchId === currentMatchId;
  const info = store?.get(matchId) ?? null;
  let standings: Standing[] = [];
  if (live) standings = standingsFrom(snapshot);
  else if (store && info) standings = store.standings(matchId);
  const top = standings.slice(0, SEASON_SERIES_TOP);
  const samples = store && top.length > 0 ? store.series(matchId, top.map((s) => s.empireId), SEASON_SERIES_MAX_POINTS) : new Map<string, never[]>();
  return {
    live,
    season: info ? toSeasonSummary(info) : null,
    standings: standings.map(toSeasonStanding),
    races: summarizeRaces(standings),
    series: top.map((s) => ({ empireId: s.empireId, name: s.name, samples: samples.get(s.empireId) ?? [] })),
  };
}

/** Datei, in der der rohe Spielstand einer Partie im Archiv liegt */
export const rawSnapshotFile = (options: Pick<SeasonAdminOptions, 'rawDir'>, matchId: string): string => join(options.rawDir, `${matchId}.json`);

/** Legt den rohen Spielstand unter der Kennung der Partie ab; gibt die Datei zurück. */
export function saveRawSnapshot(options: Pick<SeasonAdminOptions, 'rawDir'>, snapshot: RoomSnapshot, matchId: string): string {
  mkdirSync(options.rawDir, { recursive: true });
  const rawFile = rawSnapshotFile(options, matchId);
  saveSnapshot(rawFile, snapshot);
  return rawFile;
}

/**
 * Zwischenstand der laufenden Partie archivieren (wie `npm run season -- archive`, aber aus dem Spielstand im Speicher):
 * Rangliste ersetzen, fehlende Messpunkte ergänzen, rohen Spielstand nach `<rawDir>/<matchId>.json` schreiben.
 * Ein früherer Abschluss derselben Partie bleibt bestehen. Mit `ended` wird die Season als beendet archiviert (Phase 90).
 */
export function archiveCurrent(
  options: SeasonAdminOptions,
  snapshot: RoomSnapshot,
  matchId: string,
  now: number,
  tickSeconds: number,
  version: string,
  ended = false,
): SeasonSummary {
  const rawFile = saveRawSnapshot(options, snapshot, matchId);
  options.store.archive({ snapshot, matchId, now, ended, tickSeconds, version, rawFile }, Math.max(1, options.sampleEvery));
  return toSeasonSummary(options.store.get(matchId)!);
}

/**
 * Phase 138, Konto gelöscht: Ranglisten und archivierte Spielstände verlieren den Bezug zum Konto
 * (im Spielstand fällt der Spielereintrag weg).
 * Fehlende oder unlesbare Dateien werden übersprungen; gibt die Zahl der neu geschriebenen Spielstände zurück.
 */
export function anonymizeArchivedAccount(options: SeasonAdminOptions, accountId: number): number {
  let rewritten = 0;
  for (const file of options.store.anonymizeAccount(accountId)) {
    const loaded = loadSnapshot(file);
    if (loaded.status !== 'ok') continue;
    const { snapshot } = loaded;
    if (!snapshot.players.some((p) => p.accountId === accountId)) continue;
    // Ohne Konto und Token wäre der Eintrag ungültig; das Imperium bleibt im Spielstand, nur die Zuordnung fällt weg
    const players = snapshot.players.filter((p) => p.accountId !== accountId);
    saveSnapshot(file, { ...snapshot, players });
    rewritten++;
  }
  return rewritten;
}
