import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getEmpireScore, getRankingPoints, getResearchScore } from '@quadrant-reign/game-core';
import { HostilityStore } from '../src/hostility';
import { lockFileFor } from '../src/lock';
import { GameRoom } from '../src/room';
import { anonymizeArchivedAccount, publicSeasons } from '../src/seasonAdmin';
import { rawDirFor, runSeasonCommand } from '../src/seasonCli';
import { SeasonStore, samplesFromHistory, standingsFrom, summarizeRaces, thinSamples } from '../src/seasons';
import { loadSnapshot, saveSnapshot } from '../src/storage';

/** Konto-Verweis für Tests */
const account = (id: number, createdAt = id) => ({ id, createdAt });

const T0 = Date.UTC(2026, 11, 11, 12, 0, 0);
const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qr-seasons-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Partie mit 3 KI-Imperien und einem Konto-Spieler, `ticks` Ticks gespielt. */
function room(ticks = 0): GameRoom {
  const r = GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => 't' });
  const joined = r.joinAccount(account(7), 'Mensch', 'terran');
  if (!joined.ok) throw new Error('join');
  for (let i = 0; i < ticks; i++) r.tick();
  return r;
}

function setup(ticks = 0) {
  const dir = tempDir();
  const r = room(ticks);
  const config = { dataFile: join(dir, 'game.json'), seasonsFile: join(dir, 'seasons.db'), tickSeconds: 60, seasonSampleTicks: 10 };
  saveSnapshot(config.dataFile, r.snapshot());
  return { dir, room: r, config };
}

function run(args: string[], config: ReturnType<typeof setup>['config'] & { hostilityFile?: string }, now = T0, deps = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const code = runSeasonCommand(args, config, now, (l) => out.push(l), (l) => err.push(l), { version: '0.69.0', ...deps });
  return { code, out, err };
}

describe('standingsFrom', () => {
  it('übernimmt Platz, Punkte, Aufteilung, Konto und Statistik je Imperium', () => {
    const r = room(5);
    const standings = standingsFrom(r.snapshot());
    expect(standings).toHaveLength(4);
    expect(standings.map((s) => s.rank)).toEqual([...standings.map((s) => s.rank)].sort((a, b) => a - b));
    const human = standings.find((s) => !s.isAI)!;
    expect(human.accountId).toBe(7);
    expect(human.race).toBe('terran');
    expect(standings.filter((s) => s.isAI).every((s) => s.accountId === null)).toBe(true);
    for (const s of standings) {
      const empire = r.state.empires[s.empireId]!;
      expect(s.points).toBe(getRankingPoints(getEmpireScore(empire)));
      expect(Math.abs(s.quadrantPoints + s.buildingPoints + s.shipPoints + s.researchPoints - s.points)).toBeLessThanOrEqual(3);
      expect(s.researchPoints).toBe(Math.round(getResearchScore(empire.research)));
      expect(s.stats).toEqual(empire.stats);
      expect(s.researchLevels).toBe(Object.values(empire.research).reduce((a, b) => a + b, 0));
    }
  });
});

describe('samplesFromHistory', () => {
  it('nimmt jeden n-ten Tick und den aktuellen Tick aus dem Verlauf', () => {
    const r = room(25);
    const rows = samplesFromHistory(r.snapshot(), 10);
    const ticks = [...new Set(rows.map((row) => row.tick))].sort((a, b) => a - b);
    expect(ticks).toEqual([0, 10, 20, 25]);
    const last = rows.find((row) => row.tick === 25)!;
    expect(last.sample).toEqual(r.state.empires[last.empireId]!.history.at(-1));
  });
});

describe('SeasonStore', () => {
  it('archiviert wiederholbar und behält den Abschluss', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(3);
    const input = { snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: false, tickSeconds: 60, version: '0.69.0', rawFile: null };
    expect(store.archive(input, 10).standings).toBe(4);
    expect(store.get(r.matchId)).toMatchObject({ tick: 3, endedAt: null, empires: 4, humans: 1, tickSeconds: 60 });
    expect(store.endedMatchIds()).toEqual([]);
    store.archive({ ...input, now: T0 + 1, ended: true }, 10);
    store.archive({ ...input, now: T0 + 2 }, 10);
    expect(store.get(r.matchId)).toMatchObject({ endedAt: T0 + 1, archivedAt: T0 + 2 });
    expect(store.standings(r.matchId)).toHaveLength(4);
    expect(store.endedMatchIds()).toEqual([r.matchId]);
  });

  it('Phase 100: merkt sich, dass die Tickdauer in der Season geändert wurde; ein späteres Archivieren nimmt es nicht zurück', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(3);
    const input = { snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: false, tickSeconds: 60, version: '0.88.0', rawFile: null };
    store.archive(input, 10);
    expect(store.get(r.matchId)?.tickChanged).toBe(false);
    r.markTickChanged();
    expect(r.snapshot().tickChanged).toBe(true);
    store.archive({ ...input, snapshot: r.snapshot(), tickSeconds: 120, now: T0 + 1 }, 10);
    expect(store.get(r.matchId)).toMatchObject({ tickSeconds: 120, tickChanged: true });
    store.archive({ ...input, now: T0 + 2 }, 10);
    expect(store.get(r.matchId)?.tickChanged).toBe(true);
    expect(publicSeasons(r.snapshot(), r.startedAt, r.matchId, store, 120, { endsAt: null, endedAt: null }).current.tickChanged).toBe(true);
  });

  it('Phase 88: speichert den Start der Partie; öffentliche Übersicht ohne Kennung, nur beendete, neueste zuerst', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(3);
    const input = { snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: true, tickSeconds: 60, version: '0.84.0', rawFile: null };
    store.archive(input, 10);
    expect(store.get(r.matchId)?.startedAt).toBe(r.startedAt);
    // Archiv ohne Start (vor Phase 88): bleibt beim erneuten Archivieren mit Start nicht leer, ohne Start geschätzt
    const old = room(2);
    const { startedAt: _gone, ...oldSnapshot } = old.snapshot();
    store.archive({ ...input, snapshot: oldSnapshot, matchId: old.matchId, now: T0 + 10_000 }, 10);
    expect(store.get(old.matchId)?.startedAt).toBeNull();
    // Zwischenstand der laufenden Partie zählt nicht als beendet
    const live = room(1);
    store.archive({ ...input, snapshot: live.snapshot(), matchId: live.matchId, ended: false, now: T0 + 20_000 }, 10);

    const overview = publicSeasons(live.snapshot(), live.startedAt, live.matchId, store, 30, { endsAt: T0 + 86_400_000, endedAt: null });
    expect(overview.current).toEqual({ startedAt: live.startedAt, endedAt: null, plannedEndAt: T0 + 86_400_000, tick: 1, tickSeconds: 30, tickChanged: false, humans: 1, empires: 4, standings: [] });
    expect(overview.past.map(({ standings: _s, ...rest }) => rest)).toEqual([
      { startedAt: T0 + 10_000 - 2 * 60_000, endedAt: T0 + 10_000, plannedEndAt: null, tick: 2, tickSeconds: 60, tickChanged: false, humans: 1, empires: 4 },
      { startedAt: r.startedAt, endedAt: T0, plannedEndAt: null, tick: 3, tickSeconds: 60, tickChanged: false, humans: 1, empires: 4 },
    ]);
    expect(JSON.stringify(overview)).not.toContain(r.matchId);
    // ohne Archiv nur die laufende Season
    expect(publicSeasons(live.snapshot(), live.startedAt, live.matchId, null, 30, { endsAt: null, endedAt: null }).past).toEqual([]);
    // beendete laufende Partie (Phase 90): Ende statt geplantem Ende
    expect(publicSeasons(live.snapshot(), live.startedAt, live.matchId, null, 30, { endsAt: T0, endedAt: T0 + 5 }).current).toMatchObject({ endedAt: T0 + 5, plannedEndAt: null });
    // erneut als beendet archiviert (z. B. `season end` nach dem automatischen Ende): das frühere Ende bleibt
    store.archive({ ...input, snapshot: live.snapshot(), matchId: live.matchId, ended: true, endedAt: T0 + 30_000, now: T0 + 90_000 }, 10);
    expect(store.get(live.matchId)).toMatchObject({ endedAt: T0 + 30_000, archivedAt: T0 + 90_000 });
  });

  it('Phase 104: komplette Endrangliste beendeter Seasons, ohne Kennungen; laufende erst nach dem Ende', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(3);
    store.archive({ snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: true, tickSeconds: 60, version: '0.89.0', rawFile: null }, 10);
    const live = room(1);
    const running = publicSeasons(live.snapshot(), live.startedAt, live.matchId, store, 30, { endsAt: null, endedAt: null });
    expect(running.current.standings).toEqual([]);
    const [past] = running.past;
    const standings = standingsFrom(r.snapshot());
    expect(past!.standings).toHaveLength(standings.length);
    expect(past!.standings.map((s) => s.rank)).toEqual(standings.map((s) => s.rank));
    expect(past!.standings[0]).toEqual({
      rank: standings[0]!.rank,
      points: standings[0]!.points,
      name: standings[0]!.name,
      race: standings[0]!.race,
      emblem: standings[0]!.emblem,
      isAI: standings[0]!.isAI,
      quadrants: standings[0]!.quadrants,
    });
    const json = JSON.stringify(running);
    expect(json).not.toContain(r.matchId);
    expect(json).not.toContain('empire-0');
    // beendete laufende Partie: Endstand aus dem Spielstand
    const ended = publicSeasons(live.snapshot(), live.startedAt, live.matchId, null, 30, { endsAt: T0, endedAt: T0 + 5 });
    expect(ended.current.standings.map((s) => s.name)).toEqual(standingsFrom(live.snapshot()).map((s) => s.name));
  });

  it('archiviert das Wappen je Imperium (Phase 71)', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(1);
    const snapshot = r.snapshot();
    store.archive({ snapshot, matchId: r.matchId, now: T0, ended: false, tickSeconds: 60, version: '0.71.0', rawFile: null }, 10);
    const standings = store.standings(r.matchId);
    expect(standings).toHaveLength(4);
    for (const s of standings) expect(s.emblem).toEqual(snapshot.state.empires[s.empireId]!.emblem);
  });

  it('migriert eine Datenbank mit Schema 1: alte Zeilen ohne Wappen, neues Archivieren mit Wappen (Phase 71)', () => {
    const file = join(tempDir(), 'seasons.db');
    const r = room(1);
    const input = { snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: false, tickSeconds: 60, version: '0.70.0', rawFile: null };
    const first = SeasonStore.open(file);
    first.archive(input, 10);
    first.close();
    // Stand vor Phase 71 nachstellen: Spalte entfernen, Schema-Version 1
    const raw = new DatabaseSync(file);
    raw.exec('ALTER TABLE standings DROP COLUMN emblem; ALTER TABLE standings DROP COLUMN research_points; ALTER TABLE seasons DROP COLUMN started_at; ALTER TABLE seasons DROP COLUMN tick_changed; PRAGMA user_version = 1;');
    raw.close();
    const store = SeasonStore.open(file);
    expect(store.standings(r.matchId).map((s) => s.emblem)).toEqual([null, null, null, null]);
    store.archive({ ...input, now: T0 + 1 }, 10);
    expect(store.standings(r.matchId).every((s) => s.emblem !== null)).toBe(true);
    store.close();
    const check = new DatabaseSync(file);
    expect((check.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(5);
    check.close();
  });

  it('migriert eine Datenbank mit Schema 2: alte Zeilen mit 0 Forschungspunkten, neues Archivieren mit Forschungspunkten (Phase 85)', () => {
    const file = join(tempDir(), 'seasons.db');
    const r = room(1);
    const researched = { ...r.snapshot() };
    const [id, empire] = Object.entries(researched.state.empires)[0]!;
    researched.state = { ...researched.state, empires: { ...researched.state.empires, [id]: { ...empire, research: { ...empire.research, weaponTech: 2 } } } };
    const input = { snapshot: researched, matchId: r.matchId, now: T0, ended: false, tickSeconds: 60, version: '0.80.0', rawFile: null };
    const first = SeasonStore.open(file);
    first.archive(input, 10);
    first.close();
    // Stand vor Phase 85 nachstellen: Spalte entfernen, Schema-Version 2
    const raw = new DatabaseSync(file);
    raw.exec('ALTER TABLE standings DROP COLUMN research_points; ALTER TABLE seasons DROP COLUMN started_at; ALTER TABLE seasons DROP COLUMN tick_changed; PRAGMA user_version = 2;');
    raw.close();
    const store = SeasonStore.open(file);
    expect(store.standings(r.matchId).every((s) => s.researchPoints === 0)).toBe(true);
    store.archive({ ...input, now: T0 + 1 }, 10);
    const row = store.standings(r.matchId).find((s) => s.empireId === id)!;
    expect(row.researchPoints).toBe(Math.round(getResearchScore({ weaponTech: 2 })));
    expect(row.researchPoints).toBeGreaterThan(0);
    store.close();
  });

  it('schreibt Messpunkte nur einmal je Tick und Imperium', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(2);
    expect(store.addCurrentSamples(r.matchId, r)).toBe(4);
    expect(store.addCurrentSamples(r.matchId, r)).toBe(0);
    expect(store.sampleCount(r.matchId)).toBe(4);
    expect(store.sampleCount('andere')).toBe(0);
  });

  it('wertet je Rasse aus, KI und Menschen getrennt', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(3);
    store.archive({ snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: true, tickSeconds: 60, version: 'x', rawFile: null }, 10);
    const summary = store.raceSummary(r.matchId);
    expect(summary.reduce((sum, row) => sum + row.count, 0)).toBe(4);
    const humans = summary.filter((row) => !row.isAI);
    expect(humans).toEqual([expect.objectContaining({ race: 'terran', count: 1 })]);
    expect(summary.at(-1)!.isAI).toBe(true);
    expect(summarizeRaces(standingsFrom(r.snapshot()))).toEqual(summary);
  });

  it('nennt die Ø Forschungspunkte je Rasse (Phase 105)', () => {
    const r = room(3);
    const standings = standingsFrom(r.snapshot());
    const human = standings.find((s) => !s.isAI)!;
    const changed = standings.map((s) => (s === human ? { ...s, researchPoints: 123 } : s));
    const row = summarizeRaces(changed).find((row) => !row.isAI)!;
    expect(row.avgResearchPoints).toBe(123);
    const ai = summarizeRaces(changed).filter((row) => row.isAI);
    for (const group of ai) {
      const list = standings.filter((s) => s.isAI && s.race === group.race);
      expect(group.avgResearchPoints).toBeCloseTo(list.reduce((sum, s) => sum + s.researchPoints, 0) / list.length, 1);
    }
  });

  it('liefert den neuesten Messpunkt und den ausgedünnten Verlauf je Imperium (Phase 70)', () => {
    const store = SeasonStore.open(':memory:');
    const r = room(0);
    expect(store.lastSampleTick(r.matchId)).toBeNull();
    const id = Object.keys(r.state.empires)[0]!;
    const sample = { points: 1, rank: 1, quadrants: 1, credits: 0, titanium: 0 };
    store.addSamples(r.matchId, Array.from({ length: 25 }, (_, i) => ({ tick: i * 10, empireId: id, sample: { ...sample, points: i } })));
    expect(store.lastSampleTick(r.matchId)).toBe(240);
    const series = store.series(r.matchId, [id, 'fehlt'], 10).get(id)!;
    expect(series.length).toBeLessThanOrEqual(10);
    expect(series.at(-1)).toEqual({ tick: 240, points: 24, rank: 1 });
    expect(series.map((p) => p.tick)).toEqual([...series.map((p) => p.tick)].sort((a, b) => a - b));
    expect(store.series(r.matchId, ['fehlt'], 10).get('fehlt')).toEqual([]);
  });
});

describe('anonymizeArchivedAccount (Phase 138)', () => {
  it('entfernt das gelöschte Konto aus Rangliste und archiviertem Spielstand, Name und Werte bleiben', () => {
    const dir = tempDir();
    const store = SeasonStore.open(':memory:');
    const r = room(2);
    const other = r.joinAccount(account(8), 'Andere', 'terran');
    if (!other.ok) throw new Error('join');
    const rawFile = join(dir, 'raw', `${r.matchId}.json`);
    saveSnapshot(rawFile, r.snapshot());
    store.archive({ snapshot: r.snapshot(), matchId: r.matchId, now: T0, ended: true, tickSeconds: 60, version: '0.100.0', rawFile }, 10);
    const options = { store, rawDir: join(dir, 'raw'), sampleEvery: 10 };
    expect(store.accountSeasons(7)).toHaveLength(1);

    expect(anonymizeArchivedAccount(options, 7)).toBe(1);
    expect(store.accountSeasons(7)).toEqual([]);
    expect(store.accountSeasons(8)).toHaveLength(1);
    const mensch = store.standings(r.matchId).find((s) => s.name === 'Mensch');
    expect(mensch).toMatchObject({ accountId: null, isAI: false });
    const loaded = loadSnapshot(rawFile);
    if (loaded.status !== 'ok') throw new Error(`raw ${loaded.status}`);
    expect(loaded.snapshot.players.map((p) => p.accountId).filter((id) => id !== undefined)).toEqual([8]);

    // zweites Löschen findet nichts mehr; eine fehlende Datei stört nicht
    expect(anonymizeArchivedAccount(options, 7)).toBe(0);
    rmSync(rawFile);
    expect(anonymizeArchivedAccount(options, 8)).toBe(0);
    expect(store.accountSeasons(8)).toEqual([]);
  });
});

describe('thinSamples', () => {
  it('lässt kurze Listen unverändert und behält sonst gleichmäßig verteilte Werte samt dem neuesten', () => {
    expect(thinSamples([1, 2, 3], 5)).toEqual([1, 2, 3]);
    expect(thinSamples([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5)).toEqual([1, 3, 5, 7, 9]);
    expect(thinSamples([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)).toEqual([1, 4, 7, 10]);
  });
});

describe('npm run season', () => {
  it('archive: legt Season, Abschlussrangliste und rohe game.json ab, der Spielstand bleibt', () => {
    const { room: r, config } = setup(12);
    const result = run(['archive'], config);
    expect(result.code).toBe(0);
    const raw = join(rawDirFor(config), `${r.matchId}.json`);
    expect(readFileSync(raw, 'utf8')).toBe(readFileSync(config.dataFile, 'utf8'));
    expect(existsSync(config.dataFile)).toBe(true);
    const store = SeasonStore.open(config.seasonsFile);
    expect(store.get(r.matchId)).toMatchObject({ tick: 12, endedAt: null, version: '0.69.0', rawFile: raw });
    expect(store.sampleCount(r.matchId)).toBe(4 * 3); // Ticks 0, 10, 12
    store.close();
  });

  it('end: archiviert als beendet und legt den Spielstand beiseite', () => {
    const { dir, room: r, config } = setup(3);
    const result = run(['end'], config);
    expect(result.code).toBe(0);
    expect(existsSync(config.dataFile)).toBe(false);
    expect(readdirSync(dir).some((f) => f.startsWith('game.json.') && f.endsWith('.bak'))).toBe(true);
    expect(existsSync(lockFileFor(config.dataFile))).toBe(false);
    const store = SeasonStore.open(config.seasonsFile);
    expect(store.endedMatchIds()).toEqual([r.matchId]);
    store.close();
  });

  it('discard: nur für einen unlesbaren Spielstand und bei gestopptem Server', () => {
    const { dir, config } = setup(3);
    const readable = run(['discard'], config);
    expect(readable.code).toBe(1);
    expect(readable.err.join()).toContain('season -- end');
    expect(existsSync(config.dataFile)).toBe(true);
    writeFileSync(config.dataFile, '{kaputt');
    const lockFile = lockFileFor(config.dataFile);
    writeFileSync(lockFile, JSON.stringify({ pid: 4711, role: 'server', startedAt: 0 }));
    expect(run(['discard'], config, T0, { alive: () => true }).code).toBe(1);
    expect(readFileSync(config.dataFile, 'utf8')).toBe('{kaputt');
    rmSync(lockFile);
    expect(run(['discard'], config).code).toBe(0);
    expect(readdirSync(dir).filter((f) => f.startsWith('game.json'))).toEqual([`game.json.${T0}.bak`]);
    expect(run(['discard'], config).code).toBe(1); // nichts mehr da
  });

  it('end: bricht ab, solange der Server läuft', () => {
    const { config } = setup();
    const lockFile = lockFileFor(config.dataFile);
    saveSnapshot(config.dataFile, room().snapshot());
    // laufender Server mit fremder PID
    writeFileSync(lockFile, JSON.stringify({ pid: 4242, role: 'server', startedAt: T0 }));
    const result = run(['end'], config, T0, { alive: () => true });
    expect(result.code).toBe(1);
    expect(result.err.join('\n')).toContain('Server');
    expect(existsSync(config.dataFile)).toBe(true);
  });

  it('races und list zeigen das Archiv; Fehler bei leerem Archiv und falschem Aufruf', () => {
    const { config } = setup(3);
    expect(run(['races'], config).code).toBe(1);
    expect(run(['list'], config).out).toEqual(['Noch keine Season archiviert.']);
    run(['archive'], config);
    const races = run(['races'], config);
    expect(races.code).toBe(0);
    expect(races.out[1]).toContain('Rasse');
    expect(races.out.some((l) => l.startsWith('terran') && l.includes('Mensch'))).toBe(true);
    expect(run(['list'], config).out[0]).toContain('Zwischenstand');
    expect(run(['races', 'unbekannt'], config).code).toBe(1);
    expect(run([], config).code).toBe(2);
    expect(run(['archive', 'x'], config).code).toBe(2);
  });

  /** Berichtsarchiv mit `n` Berichten je Partie und einem Eintrag im Angriffsprotokoll je Partie (direkt in die Tabellen). */
  function fillHostility(file: string, matches: Record<string, number>): void {
    HostilityStore.open(file).close();
    const db = new DatabaseSync(file);
    const payload = 'x'.repeat(2000);
    for (const [matchId, n] of Object.entries(matches)) {
      for (let i = 1; i <= n; i++) {
        db.prepare("INSERT INTO reports (match_id, event_id, empire_id, opponent_id, created_at, tick, type, event) VALUES (?, ?, 'e1', NULL, ?, ?, 'combat', ?)").run(matchId, i, T0, i, payload);
      }
      db.prepare("INSERT INTO hostility (match_id, event_id, created_at, tick, kind, actor_id, actor_name, target_id, target_name, success, details) VALUES (?, 1, ?, 1, 'attack', 'e1', 'A', 'e2', 'B', 1, '{}')").run(matchId, T0);
    }
    db.close();
  }

  function counts(file: string) {
    const store = HostilityStore.open(file);
    try {
      return { reports: store.reportCounts(), log: store.count() };
    } finally {
      store.close();
    }
  }

  it('end (Phase 97): löscht das Berichtsarchiv der Season, Angriffsprotokoll und andere Partien bleiben', () => {
    const { dir, room: r, config } = setup(3);
    const hostilityFile = join(dir, 'hostility.db');
    fillHostility(hostilityFile, { [r.matchId]: 500, andere: 2 });
    const before = readFileSync(hostilityFile).length;
    const result = run(['end'], { ...config, hostilityFile });
    expect(result.err).toEqual([]);
    expect(result.code).toBe(0);
    expect(result.out).toContain(`Berichtsarchiv der Season ${r.matchId} gelöscht: 500 Berichte`);
    expect(result.out.some((l) => /hostility\.db: \d+\.\d MB → \d+\.\d MB$/.test(l))).toBe(true);
    expect(counts(hostilityFile)).toEqual({ reports: [{ matchId: 'andere', reports: 2 }], log: 2 });
    expect(readFileSync(hostilityFile).length).toBeLessThan(before);
  });

  it('end --keep-reports: Berichtsarchiv bleibt', () => {
    const { dir, room: r, config } = setup(3);
    const hostilityFile = join(dir, 'hostility.db');
    fillHostility(hostilityFile, { [r.matchId]: 3 });
    const result = run(['end', '--keep-reports'], { ...config, hostilityFile });
    expect(result.code).toBe(0);
    expect(result.out).toContain('Berichtsarchiv der Season bleibt (--keep-reports).');
    expect(counts(hostilityFile).reports).toEqual([{ matchId: r.matchId, reports: 3 }]);
    expect(run(['end', '--other'], { ...config, hostilityFile }).code).toBe(2);
  });

  it('drop-reports: nur beendete Seasons, nur bei gestopptem Server', () => {
    const { dir, room: r, config } = setup(3);
    const hostilityFile = join(dir, 'hostility.db');
    const cfg = { ...config, hostilityFile };
    fillHostility(hostilityFile, { [r.matchId]: 4, laufend: 1 });
    expect(run(['end', '--keep-reports'], cfg).code).toBe(0);

    // nicht beendete Partie wird abgelehnt
    const notEnded = run(['drop-reports', 'laufend'], cfg);
    expect(notEnded.code).toBe(1);
    expect(notEnded.err[0]).toContain('nicht als beendet archiviert');

    // laufender Server
    writeFileSync(lockFileFor(config.dataFile), JSON.stringify({ pid: 4242, role: 'server', startedAt: T0 }));
    const locked = run(['drop-reports'], cfg, T0, { alive: () => true });
    expect(locked.code).toBe(1);
    expect(locked.err[0]).toMatch(/^Löschen der Berichte abgebrochen: .*Erst den Server beenden\.$/);
    rmSync(lockFileFor(config.dataFile));

    // ohne matchId: alle beendeten
    const all = run(['drop-reports'], cfg);
    expect(all.code).toBe(0);
    expect(all.out[0]).toBe(`Berichtsarchiv der Season ${r.matchId} gelöscht: 4 Berichte`);
    expect(counts(hostilityFile).reports).toEqual([{ matchId: 'laufend', reports: 1 }]);
    expect(run(['drop-reports', r.matchId], cfg).out).toEqual(['Keine Berichte beendeter Seasons im Archiv.']);
  });

  it('archive: meldet fehlenden Spielstand', () => {
    const dir = tempDir();
    const config = { dataFile: join(dir, 'game.json'), seasonsFile: join(dir, 'seasons.db'), tickSeconds: 60, seasonSampleTicks: 10 };
    const result = run(['archive'], config);
    expect(result.code).toBe(1);
    expect(result.err[0]).toContain('Kein Spielstand');
  });
});
