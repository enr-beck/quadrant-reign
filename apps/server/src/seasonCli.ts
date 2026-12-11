/**
 * Season-Archiv auf der Kommandozeile (Phase 69).
 *   npm run season -- archive          Zwischenstand archivieren (auch bei laufendem Server): Abschlussrangliste, fehlende
 *                                      Messpunkte aus dem Verlauf und die rohe game.json nach <Ordner von SEASONS_FILE>/seasons/
 *   npm run season -- end              Runde beenden (nur bei gestopptem Server): archivieren, als beendet markieren und
 *                                      game.json beiseitelegen; der nächste Serverstart legt eine neue Partie an
 *   npm run season -- races [matchId]  Rassen-Auswertung (ohne matchId: zuletzt archivierte Season)
 *   npm run season -- list             archivierte Seasons
 * Dateien kommen aus DATA_FILE, SEASONS_FILE, TICK_SECONDS und SEASON_SAMPLE_TICKS, wie beim Server.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readConfig, type ServerConfig } from './config';
import { acquireLock, describeHolder, lockFileFor, processAlive } from './lock';
import { SeasonStore, type RaceSummary } from './seasons';
import { loadSnapshot, setAsideSnapshot } from './storage';
import { serverVersion } from './version';

const USAGE = 'Aufruf: npm run season -- archive | end | races [matchId] | list';

type SeasonConfig = Pick<ServerConfig, 'dataFile' | 'seasonsFile' | 'tickSeconds' | 'seasonSampleTicks'>;

/** Für Tests: eigene PID, Prüfung laufender Prozesse und Version. */
export interface SeasonDeps {
  pid?: number;
  alive?: (pid: number) => boolean;
  version?: string;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Ordner der rohen Spielstände archivierter Seasons: `seasons/` neben SEASONS_FILE. */
export function rawDirFor(config: Pick<ServerConfig, 'seasonsFile'>): string {
  return join(dirname(resolve(config.seasonsFile)), 'seasons');
}

function archive(store: SeasonStore, config: SeasonConfig, now: number, ended: boolean, out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): boolean {
  const dataFile = resolve(config.dataFile);
  const loaded = loadSnapshot(dataFile);
  if (loaded.status !== 'ok') {
    err(loaded.status === 'none' ? `Kein Spielstand in ${dataFile}.` : `Spielstand ${dataFile} ist ${loaded.status === 'corrupt' ? 'beschädigt' : 'inkompatibel'}.`);
    return false;
  }
  const { snapshot } = loaded;
  if (snapshot.matchId === undefined) {
    err('Der Spielstand hat noch keine Kennung der Partie (matchId). Den Server einmal starten, dann erneut archivieren.');
    return false;
  }
  const rawDir = rawDirFor(config);
  mkdirSync(rawDir, { recursive: true });
  const rawFile = join(rawDir, `${snapshot.matchId}.json`);
  copyFileSync(dataFile, rawFile);
  const result = store.archive(
    { snapshot, matchId: snapshot.matchId, now, ended, tickSeconds: config.tickSeconds, version: deps.version ?? serverVersion(), rawFile },
    Math.max(1, config.seasonSampleTicks),
  );
  out(`${ended ? 'Season abgeschlossen' : 'Zwischenstand archiviert'}: ${snapshot.matchId} (Tick ${snapshot.state.tick}, ${result.standings} Imperien, ${result.samplesAdded} Messpunkte ergänzt)`);
  out(`Spielstand abgelegt: ${rawFile}`);
  return true;
}

function endCommand(store: SeasonStore, config: SeasonConfig, now: number, out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): number {
  const dataFile = resolve(config.dataFile);
  const lockFile = lockFileFor(dataFile);
  const lock = acquireLock(lockFile, { pid: deps.pid ?? process.pid, role: 'season', startedAt: now }, deps.alive ?? processAlive);
  if (!lock.ok) {
    err(`Season-Abschluss abgebrochen: ${describeHolder(lock.holder)} nutzt ${dataFile}. Erst den Server beenden.`);
    return 1;
  }
  try {
    if (!archive(store, config, now, true, out, err, deps)) return 1;
    const aside = setAsideSnapshot(dataFile, now);
    out(`Spielstand beiseitegelegt: ${aside}`);
    out('Konten, Chat, Protokoll und Feedback bleiben. Der nächste Serverstart legt eine neue Partie an.');
    return 0;
  } finally {
    lock.release();
  }
}

const RACE_HEADER = ['Rasse', 'Art', 'Anz.', 'Ø Platz', 'Bester', 'Ø Punkte', 'Ø Quadr.', 'Ø Geb.', 'Ø Schiffe', 'Angr. +/−', 'Vert. +/−'];

function raceRow(r: RaceSummary): string[] {
  return [
    r.race,
    r.isAI ? 'KI' : 'Mensch',
    String(r.count),
    String(r.avgRank),
    String(r.bestRank),
    String(r.avgPoints),
    String(r.avgQuadrantPoints),
    String(r.avgBuildingPoints),
    String(r.avgShipPoints),
    `${r.attacksWon}/${r.attacksLost}`,
    `${r.defensesWon}/${r.defensesLost}`,
  ];
}

/** Einfache Textabelle mit rechtsbündigen Zahlen. */
export function formatTable(rows: readonly (readonly string[])[]): string[] {
  const widths = rows[0]!.map((_, col) => Math.max(...rows.map((row) => row[col]!.length)));
  return rows.map((row) => row.map((cell, col) => (col < 2 ? cell.padEnd(widths[col]!) : cell.padStart(widths[col]!))).join('  ').trimEnd());
}

function racesCommand(store: SeasonStore, args: readonly string[], out: (line: string) => void, err: (line: string) => void): number {
  const matchId = args[0] ?? store.list()[0]?.matchId;
  if (matchId === undefined) {
    err('Noch keine Season archiviert. Erst: npm run season -- archive');
    return 1;
  }
  const season = store.get(matchId);
  if (!season) {
    err(`Season ${matchId} ist nicht archiviert. Vorhandene zeigt: npm run season -- list`);
    return 1;
  }
  out(`Season ${season.matchId}, Tick ${season.tick}, ${season.empires} Imperien (${season.humans} Menschen), Version ${season.version}`);
  for (const line of formatTable([RACE_HEADER, ...store.raceSummary(matchId).map(raceRow)])) out(line);
  return 0;
}

/** Führt einen Befehl aus; gibt den Exit-Code zurück. Ausgaben über `out`/`err`, damit es testbar ist. */
export function runSeasonCommand(
  args: readonly string[],
  config: SeasonConfig,
  now: number,
  out: (line: string) => void,
  err: (line: string) => void,
  deps: SeasonDeps = {},
): number {
  const [command, ...rest] = args;
  const valid = (command === 'archive' || command === 'end' || command === 'list') ? rest.length === 0 : command === 'races' && rest.length <= 1;
  if (!valid) {
    err(USAGE);
    return 2;
  }
  const store = SeasonStore.open(resolve(config.seasonsFile));
  try {
    if (command === 'archive') return archive(store, config, now, false, out, err, deps) ? 0 : 1;
    if (command === 'end') return endCommand(store, config, now, out, err, deps);
    if (command === 'races') return racesCommand(store, rest, out, err);
    const seasons = store.list();
    if (seasons.length === 0) out('Noch keine Season archiviert.');
    for (const s of seasons) {
      const state = s.endedAt !== null ? `beendet ${new Date(s.endedAt).toISOString()}` : `Zwischenstand ${new Date(s.archivedAt).toISOString()}`;
      out(`${s.matchId}  Tick ${s.tick}  ${s.empires} Imperien (${s.humans} Menschen)  ${state}  Version ${s.version}`);
    }
    return 0;
  } catch (error) {
    err(`Season-Archiv fehlgeschlagen: ${message(error)}`);
    return 1;
  } finally {
    store.close();
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = runSeasonCommand(process.argv.slice(2), readConfig(process.env), Date.now(), console.log, console.error);
  } catch (error: unknown) {
    console.error(error);
    process.exit(1);
  }
}
