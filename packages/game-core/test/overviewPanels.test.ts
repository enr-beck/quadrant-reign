import { describe, expect, it } from 'vitest';
import { NEWBIE_PROTECTION_TICKS, OVERVIEW_HISTORY_TREND_TICKS, OVERVIEW_HOSTILE_EVENTS, OVERVIEW_MARKET_FLAT_SHARE, OVERVIEW_RANKING_NEIGHBOURS, SHIP_TYPE_IDS, TRADE_GOODS, SIZE_CORRIDOR_MAX, SIZE_CORRIDOR_MIN } from '../src/constants';
import { getBuildingCost, getResourceDeltaPerTick, getShipCost } from '../src/modifiers';
import { filterFleets, getAllianceRankingExcerpt, getHistoryTrend, getHistoryWindow, getMarketTicker, getQueueForecast, getRankingExcerpt, getThreatOverview, isThreatened } from '../src/overviewPanels';
import { getOverviewPanelOptions } from '../src/overviewLayout';
import { getResearchCost } from '../src/research';
import { getPlayerView } from '../src/view';
import type { Empire, Fleet, GameEvent, PlayerView } from '../src/types';
import { deepFreeze, makeEmpire, testGame, type TestPlayer } from './helpers';

const ME = 'empire-01';

function view(players: TestPlayer[], opts: Parameters<typeof testGame>[0] = {}): PlayerView {
  return deepFreeze(getPlayerView(testGame({ players, ...opts }), ME));
}

describe('Schutz & Bedrohung (Phase 120)', () => {
  it('Start: Anfängerschutz läuft, niemand angreifbar', () => {
    const v = view(['terran', 'drakonid', 'terran:ai']);
    const t = getThreatOverview(v);
    expect(t.protectionTicksLeft).toBe(v.self.protectedUntilTick);
    expect(t.siege).toBe('white');
    expect(t.corridor).toEqual({ min: v.self.quadrants * SIZE_CORRIDOR_MIN, max: v.self.quadrants * SIZE_CORRIDOR_MAX });
    expect(t.attackableTargets).toBe(0);
    expect(t.possibleAttackers).toBe(0);
    expect(t.revenge).toEqual([]);
  });

  it('nach dem Schutz: kleinere Imperien unter der Korridorgrenze sind kein Ziel, dürfen mich aber angreifen', () => {
    const v = view(['terran', 'drakonid', 'terran:ai'], { protectionOver: true, empires: { 'empire-03': { quadrants: 1 } } });
    const t = getThreatOverview(v);
    expect(t.protectionTicksLeft).toBe(0);
    // empire-03 mit einem Quadranten liegt unter meiner Korridorgrenze; nach oben ist der Korridor offen
    expect(t.attackableTargets).toBe(1);
    expect(t.possibleAttackers).toBe(2);
  });

  it('Racherechte und letzte feindliche Aktionen, neueste zuerst', () => {
    const tick = NEWBIE_PROTECTION_TICKS + 10;
    const combat = (id: number, role: 'attacker' | 'defender') => ({ id, tick, empireId: ME, type: 'COMBAT', role }) as unknown as GameEvent;
    const events = [combat(1, 'defender'), combat(2, 'attacker'), combat(3, 'defender'), combat(4, 'defender'), combat(5, 'defender')];
    const state = testGame({
      players: ['terran', 'drakonid', 'terran:ai'],
      tick,
      empires: { [ME]: { revengeUntilByTarget: { 'empire-02': tick + 30, 'empire-03': tick + 5, 'empire-04': tick - 1 } } },
    });
    const v = deepFreeze({ ...getPlayerView(state, ME), events });
    const t = getThreatOverview(v);
    expect(t.revenge).toEqual([{ targetId: 'empire-03', ticksLeft: 5 }, { targetId: 'empire-02', ticksLeft: 30 }]);
    expect(t.recentHostile.map((e) => e.id)).toEqual([5, 4, 3].slice(0, OVERVIEW_HOSTILE_EVENTS));
  });
});

describe('Ressourcen-Prognose (Phase 120)', () => {
  it('ohne Warteschlange: nur die Änderung je Tick', () => {
    const empire = deepFreeze(makeEmpire());
    expect(getQueueForecast(empire)).toEqual({ perTick: getResourceDeltaPerTick(empire), queues: [] });
  });

  it('bezahlbar jetzt, in n Ticks oder nicht absehbar', () => {
    const base = makeEmpire();
    const perTick = getResourceDeltaPerTick(base);
    const cost = getBuildingCost(base, 'spaceport', 10);
    const rich: Empire = { ...base, queue: [{ id: 1, kind: 'building', building: 'spaceport', count: 10 }], resources: { ...base.resources, credits: cost.credits } };
    expect(getQueueForecast(rich).queues).toEqual([{ kind: 'building', order: { kind: 'building', building: 'spaceport', count: 10 }, cost, missing: { credits: 0, titanium: 0, nexium: 0 }, ticks: 0 }]);
    const poor: Empire = { ...rich, resources: { ...rich.resources, credits: cost.credits - perTick.credits * 2 - 1 } };
    expect(getQueueForecast(poor).queues[0]!.ticks).toBe(3);
  });

  it('fehlender Rohstoff, der nicht zunimmt: nicht absehbar', () => {
    // Ohne Titanium-Minen wächst Titanium nicht; das erste Schiff kostet Titanium
    const base = makeEmpire('terran', { buildings: { ...makeEmpire().buildings, titaniumMine: 0 } });
    expect(getResourceDeltaPerTick(base).titanium).toBeLessThanOrEqual(0);
    const ship = SHIP_TYPE_IDS.find((id) => getShipCost(base, id, 1).titanium > 0)!;
    const empire: Empire = { ...base, resources: { ...base.resources, titanium: 0 }, queue: [{ id: 1, kind: 'ship', shipType: ship, count: 1 }] };
    const [entry] = getQueueForecast(empire).queues;
    expect(entry!.missing.titanium).toBe(getShipCost(base, ship, 1).titanium);
    expect(entry!.ticks).toBeNull();
  });

  it('Forschung kostet die Stufe nach der laufenden Forschung', () => {
    const base = makeEmpire();
    const research = 'extendedCapacity' as const;
    const empire: Empire = {
      ...base,
      activeResearch: { research, ticksLeft: 3 },
      queue: [{ id: 1, kind: 'research', research }],
    };
    const next = getResearchCost({ ...base, research: { ...base.research, [research]: base.research[research] + 1 } }, research);
    expect(getQueueForecast(empire).queues[0]!.cost.credits).toBe(next);
    expect(next).toBeGreaterThan(getResearchCost(base, research));
  });
});

describe('Ranglisten-Ausschnitt (Phase 120)', () => {
  const players: TestPlayer[] = ['terran', 'drakonid', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai'];
  const scores = (own: number) => Object.fromEntries(players.map((_, i) => [`empire-0${i + 1}`, { quadrants: i === 0 ? own : 10 + i * 5 }]));

  it('eigener Platz in der Mitte mit Nachbarn auf beiden Seiten', () => {
    const v = view(players, { empires: scores(27) });
    const { entries, total } = getRankingExcerpt(v);
    expect(total).toBe(players.length);
    expect(entries).toHaveLength(2 * OVERVIEW_RANKING_NEIGHBOURS + 1);
    expect(entries[OVERVIEW_RANKING_NEIGHBOURS]!.empire.id).toBe(ME);
  });

  it('an der Spitze: mehr Nachbarn darunter', () => {
    const v = view(players, { empires: scores(500) });
    const { entries } = getRankingExcerpt(v);
    expect(entries[0]!.empire.id).toBe(ME);
    expect(entries).toHaveLength(2 * OVERVIEW_RANKING_NEIGHBOURS + 1);
  });

  it('wenige Imperien: alle', () => {
    const v = view(['terran', 'drakonid']);
    expect(getRankingExcerpt(v).entries).toHaveLength(2);
  });
});

describe('Markt-Ticker (Phase 121)', () => {
  it('ohne Handel: gleichbleibend, keine Angebote', () => {
    const v = view(['terran', 'drakonid']);
    const ticker = getMarketTicker(v);
    expect(ticker.map((t) => t.good)).toEqual([...TRADE_GOODS]);
    for (const t of ticker) {
      expect(t.trend).toBe('flat');
      expect(t.bestBuyCents).toBeNull();
      expect(t.bestSellCents).toBeNull();
      expect(t.ownOrders).toEqual([]);
    }
  });

  it('Trend über den Verlauf, beste fremde Angebote und eigene Angebote', () => {
    const base = getPlayerView(testGame({ players: ['terran', 'drakonid'] }), ME);
    const own = { id: 7, empireId: ME, side: 'sell' as const, priceCents: 600, remaining: 20, createdTick: 0 };
    const v: PlayerView = deepFreeze({
      ...base,
      markets: {
        ...base.markets,
        titanium: {
          ...base.markets.titanium,
          history: { amount: [10, 0, 10], credits: [40, 0, 50] },
          current: { amount: 0, credits: 0 },
          offers: [
            { side: 'buy', priceCents: 450, remaining: 5 },
            { side: 'buy', priceCents: 400, remaining: 5 },
            { side: 'sell', priceCents: 520, remaining: 3 },
          ],
          ownOrders: [own],
        },
      },
    });
    const titanium = getMarketTicker(v).find((t) => t.good === 'titanium')!;
    expect(titanium.change).toBeCloseTo(0.25);
    expect(titanium.trend).toBe('up');
    expect(titanium.bestBuyCents).toBe(450);
    expect(titanium.bestSellCents).toBe(520);
    expect(titanium.ownOrders).toEqual([own]);
    const falling = { ...v, markets: { ...v.markets, titanium: { ...v.markets.titanium, history: { amount: [10, 10], credits: [50, 40] } } } };
    expect(getMarketTicker(falling).find((t) => t.good === 'titanium')!.trend).toBe('down');
    expect(OVERVIEW_MARKET_FLAT_SHARE).toBeLessThan(0.2);
  });
});

describe('Einstellungen der Panels (Phase 123)', () => {
  const opts = <P extends Parameters<typeof getOverviewPanelOptions>[1]>(id: P) => getOverviewPanelOptions(null, id);

  it('Bedrohung: Anzahl, Spionage, Gefahr', () => {
    const tick = NEWBIE_PROTECTION_TICKS + 10;
    const ev = (id: number, type: string, extra: object = {}) => ({ id, tick, empireId: ME, type, ...extra }) as unknown as GameEvent;
    const events = [ev(1, 'COMBAT', { role: 'defender' }), ev(2, 'SPY_INCIDENT'), ev(3, 'COMBAT', { role: 'defender' }), ev(4, 'SPY_INCIDENT')];
    const v = deepFreeze({ ...getPlayerView(testGame({ players: ['terran', 'drakonid'], tick }), ME), events });
    expect(getThreatOverview(v).recentHostile.map((e) => e.id)).toEqual([4, 3, 2]);
    expect(getThreatOverview(v, { ...opts('threats'), spy: false }).recentHostile.map((e) => e.id)).toEqual([3, 1]);
    expect(getThreatOverview(v, { ...opts('threats'), hostileCount: 10 }).recentHostile).toHaveLength(4);
    expect(isThreatened(getThreatOverview(v))).toBe(true);
    expect(isThreatened(getThreatOverview(view(['terran', 'drakonid', 'terran:ai'])))).toBe(false);
    expect(isThreatened(getThreatOverview(view(['terran', 'drakonid', 'terran:ai'], { protectionOver: true })))).toBe(true);
  });

  it('Bedrohung: entdeckte Flotten im Anflug, nächste Ankunft zuerst, angekommene nicht mehr (Phase 128)', () => {
    const tick = 20;
    const spotted = (id: number, arrivalTick: number) =>
      ({ id, tick, empireId: ME, type: 'THREAT_SPOTTED', attackerId: 'empire-02', targetId: ME, fleetId: id, ships: {}, arrivalTick, spotterId: ME }) as GameEvent;
    const base = getPlayerView(testGame({ players: ['terran', 'drakonid'], tick }), ME);
    const v = deepFreeze({ ...base, events: [spotted(1, 30), spotted(2, 25), spotted(3, 20)] });
    expect(getThreatOverview(v).incoming.map((e) => e.id)).toEqual([2, 1]);
    // Anfängerschutz läuft, keine feindlichen Aktionen: gefährdet nur wegen der Flotten im Anflug
    expect(isThreatened(getThreatOverview(v))).toBe(true);
    expect(getThreatOverview({ ...v, tick: 30 }).incoming).toEqual([]);
  });

  it('Prognose: Warteschlangen, ganze Schlange, nur Fehlendes', () => {
    const base = makeEmpire();
    const queue: Empire['queue'] = [
      { id: 1, kind: 'building', building: 'spaceport', count: 1 },
      { id: 2, kind: 'building', building: 'spaceport', count: 2 },
      { id: 3, kind: 'annex', count: 1 },
    ];
    const empire: Empire = { ...base, queue, resources: { ...base.resources, credits: 1_000_000 } };
    expect(getQueueForecast(empire).queues.map((q) => q.kind)).toEqual(['annex', 'building']);
    expect(getQueueForecast(empire, { ...opts('forecast'), queues: ['building'] }).queues.map((q) => q.kind)).toEqual(['building']);
    const whole = getQueueForecast(empire, { ...opts('forecast'), wholeQueue: true }).queues.find((q) => q.kind === 'building')!;
    expect(whole.cost.credits).toBe(getBuildingCost(base, 'spaceport', 1).credits + getBuildingCost(base, 'spaceport', 2).credits);
    expect(whole.entries).toBe(2);
    expect(getQueueForecast(empire, { ...opts('forecast'), onlyMissing: true }).queues).toEqual([]);
  });

  it('Rangliste: mehr Nachbarn, nach Quadranten, nur angreifbare', () => {
    const players: TestPlayer[] = ['terran', 'drakonid', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai', 'terran:ai'];
    const v = view(players, { protectionOver: true, empires: Object.fromEntries(players.map((_, i) => [`empire-${String(i + 1).padStart(2, '0')}`, { quadrants: 20 + i * 5 }])) });
    expect(getRankingExcerpt(v, { ...opts('ranking'), neighbours: 5 }).entries).toHaveLength(11);
    const byQuadrants = getRankingExcerpt(v, { ...opts('ranking'), by: 'quadrants', neighbours: 5 }).entries;
    expect(byQuadrants.map((e) => e.empire.quadrants)).toEqual([...byQuadrants.map((e) => e.empire.quadrants)].sort((a, b) => b - a));
    expect(byQuadrants.at(-1)!.empire.id).toBe(ME);
    const attackable = getRankingExcerpt(v, { ...opts('ranking'), onlyAttackable: true, neighbours: 5 }).entries;
    expect(attackable.some((e) => e.empire.id === ME)).toBe(true);
    expect(attackable.length).toBeLessThan(players.length);
  });

  it('Allianz-Rangliste: eigene Allianz, ohne Allianz die Spitze', () => {
    const base = view(['terran', 'drakonid', 'terran:ai']);
    expect(getAllianceRankingExcerpt(base)).toEqual({ entries: [], total: 0, ownId: null });
    const alliance = { id: 4, name: 'Nord', tag: 'N', founderId: ME, members: [ME, 'empire-02'], invites: [] } as unknown as PlayerView['alliances'][number];
    const v = deepFreeze({ ...base, alliances: [alliance] });
    const excerpt = getAllianceRankingExcerpt(v);
    expect(excerpt.ownId).toBe(4);
    expect(excerpt.entries[0]!.members).toBe(2);
  });

  it('Markt: Waren und Zeitraum der Änderung', () => {
    const v = view(['terran', 'drakonid']);
    expect(getMarketTicker(v, { ...opts('market'), goods: ['nexium'] }).map((g) => g.good)).toEqual(['nexium']);
    expect(getMarketTicker(v, { ...opts('market'), changeTicks: 1 })[0]!.change).toBe(0);
  });

  it('Flotten: Auftrag, Rückflug, Sortierung', () => {
    const fleet = (id: number, ticksLeft: number, phase: 'outbound' | 'returning', mission?: 'intel') =>
      ({ id, targetId: 'empire-02', ships: {}, phase, ticksLeft, ...(mission ? { mission } : {}) }) as unknown as Fleet;
    const fleets = [fleet(1, 9, 'outbound'), fleet(2, 3, 'returning'), fleet(3, 5, 'outbound', 'intel')];
    const all = opts('fleets');
    expect(filterFleets(fleets, all).map((f) => f.id)).toEqual([1, 2, 3]);
    expect(filterFleets(fleets, { ...all, sort: 'arrival' }).map((f) => f.id)).toEqual([2, 3, 1]);
    expect(filterFleets(fleets, { ...all, missions: ['spy'] }).map((f) => f.id)).toEqual([3]);
    expect(filterFleets(fleets, { ...all, returning: false }).map((f) => f.id)).toEqual([1, 3]);
  });

  it('Verlauf: Zeitraum und Trend je Tick', () => {
    const values = Array.from({ length: 30 }, (_, i) => i * 2);
    expect(getHistoryWindow(values, 'all')).toHaveLength(30);
    expect(getHistoryWindow(values, 50)).toHaveLength(30);
    expect(getHistoryWindow([1, 2, 3], 2)).toEqual([2, 3]);
    expect(getHistoryTrend(values)).toEqual({ perTick: 2, ticks: OVERVIEW_HISTORY_TREND_TICKS });
    expect(getHistoryTrend([5, 8])).toEqual({ perTick: 3, ticks: 1 });
    expect(getHistoryTrend([5])).toBeNull();
  });
});
