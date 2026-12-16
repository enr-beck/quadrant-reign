import { describe, expect, it } from 'vitest';
import { aiOrderAheadAmount, aiOrderOutbid, aiRequotePrice, aiTitaniumTarget, aiTrade, aiTradeNexium } from '../src/ai';
import {
  AI_MARKET_MAX_BUY_FACTOR,
  AI_MARKET_MIN_SELL_FACTOR,
  AI_MARKET_ORDER_MAX_AGE_TICKS,
  AI_MARKET_REQUOTE,
  AI_PROFILES,
  AI_SELL_MAX_DISCOUNT,
} from '../src/constants';
import { getPriceBand } from '../src/market';
import { getTitaniumBreakEvenPrice } from '../src/modifiers';
import type { GameState, MarketOrder, TradeGood, TradeSide } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const profile = AI_PROFILES.terran;
const MIN_AGE = AI_MARKET_REQUOTE.minAgeTicks;

const order = (id: number, empireId: string, side: TradeSide, priceCents: number, remaining: number, createdTick = 0): MarketOrder => ({
  id,
  empireId,
  side,
  priceCents,
  remaining,
  createdTick,
});

/** Zwei Terraner-KIs; A hält `resources`, im Buch liegen `orders` (Reserve nicht abgezogen, reicht für die Regeln). */
function game(good: TradeGood, orders: MarketOrder[], resources: { credits: number; titanium: number; nexium: number }, tick: number): GameState {
  const s = testGame({ seed: 3, players: ['terran:ai', 'terran:ai'], empires: { [A]: { quadrants: 100, resources } } });
  return { ...s, tick, markets: { ...s.markets, [good]: { ...s.markets[good], orders, nextOrderId: 100 } } };
}

const ownOrders = (s: GameState, good: TradeGood, side: TradeSide) => s.markets[good].orders.filter((o) => o.empireId === A && o.side === side);

describe('Überbotene Angebote der KI (Phase 142)', () => {
  it('zählt nur fremde Angebote derselben Seite mit besserem Preis', () => {
    const own = order(1, A, 'sell', 400, 1000);
    const orders = [own, order(2, B, 'sell', 350, 700), order(3, B, 'sell', 400, 5000), order(4, B, 'sell', 450, 5000), order(5, B, 'buy', 500, 5000), order(6, A, 'sell', 300, 9000)];
    expect(aiOrderAheadAmount(orders, own)).toBe(700);
    const buy = order(7, A, 'buy', 300, 1000);
    expect(aiOrderAheadAmount([buy, order(8, B, 'buy', 310, 400), order(9, B, 'buy', 290, 9000)], buy)).toBe(400);
  });

  it('überboten erst ab Mindestalter und mehr als aheadFactor × eigene Menge davor', () => {
    const own = order(1, A, 'sell', 400, 1000);
    const ahead = AI_MARKET_REQUOTE.aheadFactor * 1000;
    const s = (amount: number, tick: number) => game('titanium', [own, order(2, B, 'sell', 350, amount)], { credits: 0, titanium: 0, nexium: 0 }, tick);
    expect(aiOrderOutbid(s(ahead + 1, MIN_AGE), 'titanium', own)).toBe(true);
    expect(aiOrderOutbid(s(ahead, MIN_AGE), 'titanium', own)).toBe(false);
    expect(aiOrderOutbid(s(ahead + 1, MIN_AGE - 1), 'titanium', own)).toBe(false);
  });

  it('neuer Preis einen Cent vor dem besten fremden Angebot, begrenzt; null ohne Verbesserung', () => {
    const sell = order(1, A, 'sell', 400, 1000);
    const sellers = [order(2, B, 'sell', 350, 100), order(3, B, 'sell', 380, 100)];
    expect(aiRequotePrice([sell, ...sellers], sell, 200)).toBe(349);
    expect(aiRequotePrice([sell, ...sellers], sell, 370)).toBe(370);
    expect(aiRequotePrice([sell, ...sellers], sell, 400)).toBeNull();
    expect(aiRequotePrice([sell], sell, 200)).toBeNull();
    const buy = order(4, A, 'buy', 300, 1000);
    const buyers = [order(5, B, 'buy', 320, 100), order(6, B, 'buy', 340, 100)];
    expect(aiRequotePrice([buy, ...buyers], buy, 600)).toBe(341);
    expect(aiRequotePrice([buy, ...buyers], buy, 330)).toBe(330);
    expect(aiRequotePrice([buy, ...buyers], buy, 300)).toBeNull();
  });

  it('Titanium-Verkauf: überboten → zurückgezogen und knapp vor dem besten fremden Angebot neu', () => {
    const probe = game('titanium', [], { credits: 0, titanium: 0, nexium: 0 }, 0);
    const target = aiTitaniumTarget(probe.empires[A]!, probe.markets.titanium.referencePrice);
    const own = order(1, A, 'sell', 400, 1000);
    const s = aiTrade(game('titanium', [own, order(2, B, 'sell', 350, 5000)], { credits: 0, titanium: target * 3, nexium: 0 }, MIN_AGE), A, profile);
    const [next, ...rest] = ownOrders(s, 'titanium', 'sell');
    expect(rest).toEqual([]);
    expect(next!.id).not.toBe(own.id);
    const breakEven = getTitaniumBreakEvenPrice(s.empires[A]!);
    const limit = Math.max(Math.ceil(breakEven * AI_MARKET_MIN_SELL_FACTOR * 100), getPriceBand(s.markets.titanium.referencePrice).minCents);
    expect(next!.priceCents).toBe(Math.max(349, limit));
    expect(next!.createdTick).toBe(MIN_AGE);
  });

  it('Titanium-Verkauf: wenig Menge davor oder zu jung → Angebot bleibt stehen', () => {
    const own = order(1, A, 'sell', 400, 1000);
    const titanium = 1_000_000;
    const few = aiTrade(game('titanium', [own, order(2, B, 'sell', 350, 1500)], { credits: 0, titanium, nexium: 0 }, MIN_AGE), A, profile);
    expect(ownOrders(few, 'titanium', 'sell')).toEqual([own]);
    const young = aiTrade(game('titanium', [own, order(2, B, 'sell', 350, 5000)], { credits: 0, titanium, nexium: 0 }, MIN_AGE - 1), A, profile);
    expect(ownOrders(young, 'titanium', 'sell')).toEqual([own]);
  });

  it('Titanium-Verkauf: nie unter AI_MARKET_MIN_SELL_FACTOR × Gleichgewichtspreis; steht es schon dort, bleibt es', () => {
    const probe = game('titanium', [], { credits: 0, titanium: 0, nexium: 0 }, 0);
    const breakEven = getTitaniumBreakEvenPrice(probe.empires[A]!);
    const band = getPriceBand(probe.markets.titanium.referencePrice);
    const limit = Math.max(Math.ceil(breakEven * AI_MARKET_MIN_SELL_FACTOR * 100), band.minCents);
    const titanium = 1_000_000;
    const own = order(1, A, 'sell', limit + 50, 1000);
    const cheap = order(2, B, 'sell', limit - 20, 5000);
    const s = aiTrade(game('titanium', [own, cheap], { credits: 0, titanium, nexium: 0 }, MIN_AGE), A, profile);
    expect(ownOrders(s, 'titanium', 'sell').map((o) => o.priceCents)).toEqual([limit]);
    const atLimit = order(1, A, 'sell', limit, 1000);
    const same = aiTrade(game('titanium', [atLimit, cheap], { credits: 0, titanium, nexium: 0 }, MIN_AGE), A, profile);
    expect(ownOrders(same, 'titanium', 'sell')).toEqual([atLimit]);
  });

  it('Titanium-Kauf: überboten → knapp über dem besten fremden Gesuch, höchstens AI_MARKET_MAX_BUY_FACTOR × Gleichgewichtspreis', () => {
    const own = order(1, A, 'buy', 300, 1000);
    const s = aiTrade(game('titanium', [own, order(2, B, 'buy', 350, 5000)], { credits: 10_000_000, titanium: 0, nexium: 0 }, MIN_AGE), A, profile);
    const [next, ...rest] = ownOrders(s, 'titanium', 'buy');
    expect(rest).toEqual([]);
    const breakEven = getTitaniumBreakEvenPrice(s.empires[A]!);
    const limit = Math.min(Math.floor(breakEven * AI_MARKET_MAX_BUY_FACTOR * 100), getPriceBand(s.markets.titanium.referencePrice).maxCents);
    expect(next!.priceCents).toBe(Math.min(351, limit));
    expect(next!.id).not.toBe(own.id);
  });

  it('Nexium-Verkauf: überboten → knapp vor dem besten fremden Angebot, höchstens AI_SELL_MAX_DISCOUNT unter dem Durchschnittspreis', () => {
    const ref = 100;
    const own = order(1, A, 'sell', 9500, 100);
    const s = aiTradeNexium(game('nexium', [own, order(2, B, 'sell', 9000, 1000)], { credits: 0, titanium: 0, nexium: 100_000 }, MIN_AGE), A, profile);
    expect(ownOrders(s, 'nexium', 'sell').map((o) => o.priceCents)).toEqual([8999]);
    const dump = aiTradeNexium(game('nexium', [own, order(2, B, 'sell', 5000, 1000)], { credits: 0, titanium: 0, nexium: 100_000 }, MIN_AGE), A, profile);
    expect(ownOrders(dump, 'nexium', 'sell').map((o) => o.priceCents)).toEqual([Math.ceil(ref * (1 - AI_SELL_MAX_DISCOUNT) * 100)]);
  });

  it('das Höchstalter greift weiter, auch ohne Konkurrenz', () => {
    const own = order(1, A, 'sell', 400, 1000);
    const s = aiTrade(game('titanium', [own], { credits: 0, titanium: 1_000_000, nexium: 0 }, AI_MARKET_ORDER_MAX_AGE_TICKS), A, profile);
    const orders = ownOrders(s, 'titanium', 'sell');
    expect(orders.length).toBe(1);
    expect(orders[0]!.id).not.toBe(own.id);
  });
});
