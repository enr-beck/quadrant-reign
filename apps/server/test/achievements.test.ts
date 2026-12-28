import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appendEvents, updateEmpire, type Empire, type EmpireId, type GameState } from '@quadrant-reign/game-core';
import { AchievementService, AchievementStore } from '../src/achievements';
import { readConfig } from '../src/config';
import { GameRoom, type RoomSnapshot } from '../src/room';
import { archiveCurrent } from '../src/seasonAdmin';
import { SeasonStore } from '../src/seasons';

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0).reverse()) stop();
});

function setup(worldName: string | null = 'Vega', store = AchievementStore.open(':memory:')) {
  let now = 1_000;
  const service = new AchievementService({ store, worldName, now: () => now });
  return { store, service, at: (t: number) => (now = t) };
}

function game(): GameState {
  return GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => 't' }).state;
}

const ids = (state: GameState): EmpireId[] => Object.keys(state.empires).sort();
const patch = (state: GameState, id: EmpireId, p: Partial<Empire>): GameState => updateEmpire(state, id, (e) => ({ ...e, ...p }));
const nextTick = (state: GameState): GameState => ({ ...state, tick: state.tick + 1 });

describe('Achievements am Konto', () => {
  it('hält jede Stufe einmal fest, mit Zeitpunkt und Welt; ein Rückgang nimmt nichts weg', () => {
    const { service, at } = setup();
    let state = game();
    const [id] = ids(state) as [EmpireId];
    const own = [{ accountId: 7, empireId: id }];
    state = patch(state, id, { quadrants: 6_000 });
    expect(service.afterChange('m1', state, own)).toEqual([7]);
    const earned = () => service.overview(7).earned.filter((e) => e.id === 'quadrants');
    expect(earned()).toEqual([
      { id: 'quadrants', tier: 1, at: 1_000, world: 'Vega' },
      { id: 'quadrants', tier: 2, at: 1_000, world: 'Vega' },
    ]);
    at(2_000);
    state = nextTick(patch(state, id, { quadrants: 100 }));
    expect(service.afterChange('m1', state, own)).toEqual([]);
    expect(service.overview(7).best.quadrants).toBe(6_000);
    state = nextTick(patch(state, id, { quadrants: 10_000 }));
    expect(service.afterChange('m1', state, own)).toEqual([7]);
    expect(earned().at(-1)).toEqual({ id: 'quadrants', tier: 3, at: 2_000, world: 'Vega' });
  });

  it('eine neue Partie zählt Ereignisse von vorn, ohne neuen Tick oder neues Ereignis passiert nichts', () => {
    const { service } = setup();
    const start = game();
    const [id] = ids(start) as [EmpireId];
    const own = [{ accountId: 7, empireId: id }];
    const report = { attackerId: id, defenderId: 'x', attackPower: 1, attackerWon: true, attackerLosses: {}, defenderLosses: {}, quadrantsConquered: 12 };
    const fight = (state: GameState, quadrantsConquered: number) =>
      appendEvents(state, [{ empireId: id, payload: { type: 'COMBAT', role: 'attacker', report: { ...report, quadrantsConquered } } }]);
    service.afterChange('m1', { ...start, nextEventId: 500 }, own);
    expect(service.afterChange('m1', { ...patch(start, id, { quadrants: 9_999 }), nextEventId: 500 }, own)).toEqual([]);
    expect(service.afterChange('m2', fight(start, 12), own)).toEqual([7]);
    expect(service.overview(7).best.conquest).toBe(12);
  });

  it('Imperien mit Eingriff der Spielleitung sammeln nichts', () => {
    const { service } = setup();
    let state = game();
    const [a, b] = ids(state) as [EmpireId, EmpireId];
    state = patch(patch(state, a, { quadrants: 5_000 }), b, { quadrants: 5_000, adminAdjusted: true });
    const own = [{ accountId: 1, empireId: a }, { accountId: 2, empireId: b }];
    expect(service.afterChange('m1', state, own, new Set([a]))).toEqual([]);
    expect(service.overview(1)).toEqual({ earned: [], best: {} });
    expect(service.overview(2)).toEqual({ earned: [], best: {} });
  });

  it('zwei Welten mit derselben Datenbank: dieselbe Stufe zählt nur einmal, der Bestwert ist das Maximum', () => {
    const vega = setup('Vega');
    const altair = setup('Altair', vega.store);
    const state = game();
    const [id] = ids(state) as [EmpireId];
    const own = [{ accountId: 7, empireId: id }];
    altair.service.afterChange('b', state, own); // kennt den alten Bestwert
    vega.service.afterChange('a', patch(state, id, { quadrants: 6_000 }), own);
    expect(altair.service.afterChange('b', nextTick(patch(state, id, { quadrants: 2_000 })), own)).toEqual([]);
    expect(vega.store.best(7).quadrants).toBe(6_000);
    expect(vega.store.earned(7).filter((e) => e.id === 'quadrants').every((e) => e.world === 'Vega')).toBe(true);
  });

  it('ungemeldete Stufen kommen genau einmal; Löschen entfernt alles', () => {
    const { service, store } = setup();
    const state = game();
    const [id] = ids(state) as [EmpireId];
    service.afterChange('m1', patch(state, id, { quadrants: 1_000 }), [{ accountId: 7, empireId: id }]);
    expect(service.takeUnseen(7)).toContainEqual({ id: 'quadrants', tier: 1 });
    expect(service.takeUnseen(7)).toEqual([]);
    service.removeAccount(7);
    expect(service.exportFor(7)).toEqual({ earned: [], best: {}, seasons: [] });
    expect(store.best(7)).toEqual({});
  });
});

describe('Achievements aus dem Season-Archiv', () => {
  function archiveSetup() {
    const dir = mkdtempSync(join(tmpdir(), 'qr-ach-'));
    const seasons = SeasonStore.open(':memory:');
    stops.push(() => rmSync(dir, { recursive: true, force: true }), () => seasons.close());
    /** Season mit den angegebenen Konten in der Reihenfolge ihrer Plätze */
    const season = (matchId: string, accountIds: number[], { tick = 600, endedAt = 5_000, ended = true, adjusted = false } = {}) => {
      const room = GameRoom.create(1, 5, { maxPlayers: 9, createToken: () => 't' });
      let state: GameState = { ...room.state, tick };
      const empires = ids(state);
      const players = accountIds.map((accountId, i) => {
        state = patch(state, empires[i]!, { quadrants: 9_000 - i * 1_000, isAI: false, ...(adjusted ? { adminAdjusted: true as const } : {}) });
        return { tokenHash: null, empireId: empires[i]!, accountId };
      });
      const snapshot: RoomSnapshot = { ...room.snapshot(), state, players, matchId };
      archiveCurrent({ store: seasons, rawDir: dir, sampleEvery: 0 }, snapshot, matchId, endedAt, 60, 'test', ended);
    };
    return { seasons, season };
  }

  it('Medaillen je Platz, mehrfach gezählt, und Werte der Endrangliste mit dem Datum des Season-Endes', () => {
    const { service } = setup();
    const { seasons, season } = archiveSetup();
    season('s1', [1, 2, 3, 4], { endedAt: 5_000 });
    season('s2', [1, 4], { endedAt: 9_000 });
    season('zwischenstand', [2], { ended: false });
    service.importSeasons(seasons, () => true);
    const medals = (id: number) => service.overview(id).earned.filter((e) => e.id === 'seasonRank');
    expect(medals(1)).toEqual([{ id: 'seasonRank', tier: 3, at: 9_000, world: 'Vega', count: 2 }]);
    expect(medals(2)).toEqual([{ id: 'seasonRank', tier: 2, at: 5_000, world: 'Vega', count: 1 }]);
    expect(medals(3)).toEqual([{ id: 'seasonRank', tier: 1, at: 5_000, world: 'Vega', count: 1 }]);
    expect(medals(4)).toEqual([{ id: 'seasonRank', tier: 2, at: 9_000, world: 'Vega', count: 1 }]);
    expect(service.overview(1).earned).toContainEqual({ id: 'quadrants', tier: 2, at: 5_000, world: 'Vega' });
    expect(service.takeUnseen(1).filter((e) => e.id === 'seasonRank')).toHaveLength(2);
    // ein zweiter Aufruf ändert nichts
    service.importSeasons(seasons, () => true);
    expect(medals(1)[0]!.count).toBe(2);
    expect(service.takeUnseen(1)).toEqual([]);
  });

  it('keine Medaille bei kurzen Seasons, nichts nach Eingriffen oder für gelöschte Konten', () => {
    const { service } = setup();
    const { seasons, season } = archiveSetup();
    season('kurz', [1], { tick: 100 });
    season('eingriff', [2], { adjusted: true });
    season('geloescht', [3]);
    service.importSeasons(seasons, (id) => id !== 3);
    expect(service.overview(1).earned.some((e) => e.id === 'seasonRank')).toBe(false);
    expect(service.overview(1).best.quadrants).toBe(9_000);
    expect(service.overview(2).earned).toEqual([]);
    expect(service.overview(3).earned).toEqual([]);
  });
});

describe('Achievements: Konfiguration', () => {
  it('achievements.db neben der Kontendatenbank oder nach ACHIEVEMENTS_FILE', () => {
    expect(readConfig({ ACCOUNTS_FILE: '/srv/data/accounts.db' }).achievementsFile.replaceAll('\\', '/')).toBe('/srv/data/achievements.db');
    expect(readConfig({ ACHIEVEMENTS_FILE: '/x/a.db' }).achievementsFile).toBe('/x/a.db');
  });
});
