import { describe, expect, it } from 'vitest';
import { NEWBIE_PROTECTION_TICKS, OVERVIEW_HOSTILE_EVENTS, OVERVIEW_MARKET_FLAT_SHARE, OVERVIEW_RANKING_NEIGHBOURS, SHIP_TYPE_IDS, TRADE_GOODS, SIZE_CORRIDOR_MAX, SIZE_CORRIDOR_MIN } from '../src/constants';
import { getBuildingCost, getResourceDeltaPerTick, getShipCost } from '../src/modifiers';
import { getMarketTicker, getQueueForecast, getRankingExcerpt, getThreatOverview } from '../src/overviewPanels';
import { getResearchCost } from '../src/research';
import { getPlayerView } from '../src/view';
import type { Empire, GameEvent, PlayerView } from '../src/types';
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
    const queues = { ...base.queues, building: [{ id: 1, kind: 'building' as const, building: 'spaceport' as const, count: 10 }] };
    const rich: Empire = { ...base, queues, resources: { ...base.resources, credits: cost.credits } };
    expect(getQueueForecast(rich).queues).toEqual([{ kind: 'building', order: { kind: 'building', building: 'spaceport', count: 10 }, cost, missing: { credits: 0, titanium: 0, nexium: 0 }, ticks: 0 }]);
    const poor: Empire = { ...rich, resources: { ...rich.resources, credits: cost.credits - perTick.credits * 2 - 1 } };
    expect(getQueueForecast(poor).queues[0]!.ticks).toBe(3);
  });

  it('fehlender Rohstoff, der nicht zunimmt: nicht absehbar', () => {
    // Ohne Titanium-Minen wächst Titanium nicht; das erste Schiff kostet Titanium
    const base = makeEmpire('terran', { buildings: { ...makeEmpire().buildings, titaniumMine: 0 } });
    expect(getResourceDeltaPerTick(base).titanium).toBeLessThanOrEqual(0);
    const ship = SHIP_TYPE_IDS.find((id) => getShipCost(base, id, 1).titanium > 0)!;
    const empire: Empire = { ...base, resources: { ...base.resources, titanium: 0 }, queues: { ...base.queues, ship: [{ id: 1, kind: 'ship', shipType: ship, count: 1 }] } };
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
      queues: { ...base.queues, research: [{ id: 1, kind: 'research', research }] },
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
