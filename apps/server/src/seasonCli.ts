/**
 * Season-Archiv auf der Kommandozeile (Phase 69).
 *   npm run season -- archive          Zwischenstand archivieren (auch bei laufendem Server): Abschlussrangliste, fehlende
 *                                      Messpunkte aus dem Verlauf und die rohe game.json nach <Ordner von SEASONS_FILE>/seasons/
 *   npm run season -- end              Runde beenden (nur bei gestopptem Server): archivieren, als beendet markieren (ein vom
 *                                      Server erreichtes Ende bleibt der Zeitpunkt, Phase 90) und
 *                                      game.json beiseitelegen; der nächste Serverstart legt eine neue Partie an
 *   npm run season -- end --keep-reports   wie end, aber das Berichtsarchiv der Spieler dieser Season bleibt; sonst wird es
 *                                      aus HOSTILITY_FILE gelöscht (Phase 97; das Angriffsprotokoll bleibt immer)
 *   npm run season -- drop-reports [matchId]   Berichtsarchiv beendeter Seasons nachträglich löschen (ohne matchId: alle
 *                                      beendeten), nur bei gestopptem Server
 *   npm run season -- discard          unlesbaren Spielstand beiseitelegen (nur bei gestopptem Server, Phase 166); der nächste
 *                                      Serverstart legt eine neue Partie an. Einen lesbaren beendet `end`
 *   npm run season -- races [matchId]  Rassen-Auswertung (ohne matchId: zuletzt archivierte Season)
 *   npm run season -- list             archivierte Seasons
 * Dateien kommen aus DATA_FILE, SEASONS_FILE, HOSTILITY_FILE, TICK_SECONDS und SEASON_SAMPLE_TICKS, wie beim Server.
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readConfig, type ServerConfig } from './config';
import { withStoredSettings } from './settings';
import { HostilityStore } from './hostility';
import { acquireLock, describeHolder, lockFileFor, processAlive } from './lock';
import { rawDirFor, SeasonStore, type RaceSummary } from './seasons';
import { loadSnapshot, setAsideSnapshot, unreadableText } from './storage';
import { serverVersion } from './version';

const USAGE = 'Aufruf: npm run season -- archive | end [--keep-reports] | discard | drop-reports [matchId] | races [matchId] | list';

/** `hostilityFile` fehlt nur in Tests, die das Berichtsarchiv nicht betreffen. */
type SeasonConfig = Pick<ServerConfig, 'dataFile' | 'seasonsFile' | 'tickSeconds' | 'seasonSampleTicks'> & Partial<Pick<ServerConfig, 'hostilityFile'>>;

/** Für Tests: eigene PID, Prüfung laufender Prozesse und Version. */
export interface SeasonDeps {
  pid?: number;
  alive?: (pid: number) => boolean;
  version?: string;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export { rawDirFor };

/** Archiviert die Partie aus DATA_FILE; gibt ihre Kennung zurück oder null bei einem Fehler. */
function archive(store: SeasonStore, config: SeasonConfig, now: number, ended: boolean, out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): string | null {
  const dataFile = resolve(config.dataFile);
  const loaded = loadSnapshot(dataFile);
  if (loaded.status !== 'ok') {
    err(loaded.status === 'none' ? `Kein Spielstand in ${dataFile}.` : `Spielstand ${dataFile} ist ${unreadableText(loaded)}`);
    return null;
  }
  const { snapshot } = loaded;
  if (snapshot.matchId === undefined) {
    err('Der Spielstand hat noch keine Kennung der Partie (matchId). Den Server einmal starten, dann erneut archivieren.');
    return null;
  }
  const rawDir = rawDirFor(config);
  mkdirSync(rawDir, { recursive: true });
  const rawFile = join(rawDir, `${snapshot.matchId}.json`);
  copyFileSync(dataFile, rawFile);
  const result = store.archive(
    { snapshot, matchId: snapshot.matchId, now, ended, ...(snapshot.endedAt !== undefined ? { endedAt: snapshot.endedAt } : {}), tickSeconds: config.tickSeconds, version: deps.version ?? serverVersion(), rawFile },
    Math.max(1, config.seasonSampleTicks),
  );
  out(`${ended ? 'Season abgeschlossen' : 'Zwischenstand archiviert'}: ${snapshot.matchId} (Tick ${snapshot.state.tick}, ${result.standings} Imperien, ${result.samplesAdded} Messpunkte ergänzt)`);
  out(`Spielstand abgelegt: ${rawFile}`);
  return snapshot.matchId;
}

const MB = 1024 * 1024;
const mb = (bytes: number) => (bytes / MB).toFixed(1);

/**
 * Löscht das Berichtsarchiv der Spieler für diese Partien aus HOSTILITY_FILE und verkleinert die Datei.
 * Der Aufrufer hält die Sperrdatei (kein Server läuft). Gibt false bei einem Fehler zurück.
 */
function dropReports(config: SeasonConfig, matchIds: readonly string[], out: (line: string) => void, err: (line: string) => void): boolean {
  if (config.hostilityFile === undefined) return true;
  const file = resolve(config.hostilityFile);
  if (!existsSync(file)) return true;
  const sizeBefore = statSync(file).size;
  try {
    const store = HostilityStore.open(file);
    try {
      let removed = 0;
      for (const matchId of matchIds) {
        const n = store.dropReports(matchId);
        if (n > 0) out(`Berichtsarchiv der Season ${matchId} gelöscht: ${n} Berichte`);
        removed += n;
      }
      if (removed === 0) {
        out('Keine Berichte beendeter Seasons im Archiv.');
        return true;
      }
      store.compact();
    } finally {
      store.close();
    }
  } catch (error) {
    err(`Berichtsarchiv nicht gelöscht: ${message(error)}`);
    return false;
  }
  out(`${file}: ${mb(sizeBefore)} MB → ${mb(statSync(file).size)} MB`);
  return true;
}

/** Führt `work` mit der Sperrdatei aus; läuft ein Server, bricht es mit Meldung ab. */
function withLock(config: SeasonConfig, now: number, what: string, err: (line: string) => void, deps: SeasonDeps, work: () => number): number {
  const dataFile = resolve(config.dataFile);
  const lock = acquireLock(lockFileFor(dataFile), { pid: deps.pid ?? process.pid, role: 'season', startedAt: now }, deps.alive ?? processAlive);
  if (!lock.ok) {
    err(`${what} abgebrochen: ${describeHolder(lock.holder)} nutzt ${dataFile}. Erst den Server beenden.`);
    return 1;
  }
  try {
    return work();
  } finally {
    lock.release();
  }
}

function endCommand(store: SeasonStore, config: SeasonConfig, now: number, keepReports: boolean, out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): number {
  return withLock(config, now, 'Season-Abschluss', err, deps, () => {
    const matchId = archive(store, config, now, true, out, err, deps);
    if (matchId === null) return 1;
    const aside = setAsideSnapshot(resolve(config.dataFile), now);
    out(`Spielstand beiseitegelegt: ${aside}`);
    if (keepReports) out('Berichtsarchiv der Season bleibt (--keep-reports).');
    else if (!dropReports(config, [matchId], out, err)) {
      err(`Die Season ist trotzdem beendet. Nachholen mit: npm run season -- drop-reports ${matchId}`);
      return 1;
    }
    out('Konten, Chat, Angriffsprotokoll und Feedback bleiben. Der nächste Serverstart legt eine neue Partie an.');
    return 0;
  });
}

/** Ausdrücklicher Wunsch nach einer neuen Partie anstelle eines unlesbaren Spielstands (Phase 166); die Datei bleibt als .bak. */
function discardCommand(config: SeasonConfig, now: number, out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): number {
  return withLock(config, now, 'Beiseitelegen', err, deps, () => {
    const dataFile = resolve(config.dataFile);
    const loaded = loadSnapshot(dataFile);
    if (loaded.status === 'none') {
      err(`Kein Spielstand in ${dataFile}.`);
      return 1;
    }
    if (loaded.status === 'ok') {
      err('Der Spielstand ist lesbar. Diese Season beenden und archivieren: npm run season -- end');
      return 1;
    }
    out(`Spielstand ist ${unreadableText(loaded)}`);
    out(`Beiseitegelegt: ${setAsideSnapshot(dataFile, now)}. Der nächste Serverstart legt eine neue Partie an.`);
    return 0;
  });
}

/** Berichtsarchiv beendeter Seasons nachträglich löschen; die laufende Partie ist nie dabei, da sie nicht beendet ist. */
function dropReportsCommand(store: SeasonStore, config: SeasonConfig, now: number, args: readonly string[], out: (line: string) => void, err: (line: string) => void, deps: SeasonDeps): number {
  const ended = store.endedMatchIds();
  const matchId = args[0];
  if (matchId !== undefined && !ended.includes(matchId)) {
    err(`Season ${matchId} ist nicht als beendet archiviert. Beendete zeigt: npm run season -- list`);
    return 1;
  }
  if (config.hostilityFile === undefined) {
    err('HOSTILITY_FILE fehlt in der Konfiguration.');
    return 1;
  }
  return withLock(config, now, 'Löschen der Berichte', err, deps, () => (dropReports(config, matchId !== undefined ? [matchId] : ended, out, err) ? 0 : 1));
}

const RACE_HEADER = ['Rasse', 'Art', 'Anz.', 'Ø Platz', 'Bester', 'Ø Punkte', 'Ø Quadr.', 'Ø Geb.', 'Ø Schiffe', 'Ø Forsch.', 'Angr. +/−', 'Vert. +/−'];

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
    String(r.avgResearchPoints),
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
  const valid =
    command === 'archive' || command === 'list' || command === 'discard'
      ? rest.length === 0
      : command === 'end'
        ? rest.length === 0 || (rest.length === 1 && rest[0] === '--keep-reports')
        : (command === 'races' || command === 'drop-reports') && rest.length <= 1;
  if (!valid) {
    err(USAGE);
    return 2;
  }
  const store = SeasonStore.open(resolve(config.seasonsFile));
  try {
    if (command === 'archive') return archive(store, config, now, false, out, err, deps) !== null ? 0 : 1;
    if (command === 'end') return endCommand(store, config, now, rest[0] === '--keep-reports', out, err, deps);
    if (command === 'discard') return discardCommand(config, now, out, err, deps);
    if (command === 'drop-reports') return dropReportsCommand(store, config, now, rest, out, err, deps);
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
    process.exitCode = runSeasonCommand(process.argv.slice(2), withStoredSettings(readConfig(process.env), console.error), Date.now(), console.log, console.error);
  } catch (error: unknown) {
    console.error(error);
    process.exit(1);
  }
}
