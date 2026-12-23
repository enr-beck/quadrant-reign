// Grenzen des Durchschnittspreises (Phase 166): Spanne um den Startpreis, Änderung je Tick, Kurse des System-Händlers
import { describe, expect, it } from 'vitest';
import {
  advanceTick,
  applyAction,
  computeReferencePrice,
  getPriceBand,
  getSystemTradeQuote,
  limitReferencePrice,
  MARKET_REFERENCE_MAX_CHANGE,
  MARKET_REFERENCE_MAX_FACTOR,
  MARKET_REFERENCE_MIN_FACTOR,
  MARKET_START_PRICE,
  TRADE_GOODS,
  validateAction,
  type GameState,
  type PlayerAction,
  type TradeGood,
} from '../src/index';
import { testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
/** genug Ticks, um jede Grenze trotz der begrenzten Änderung je Tick zu erreichen */
const TICKS = 150;
const RICH = { credits: 1e12, titanium: 1e9, nexium: 1e9 };

function game(): GameState {
  return testGame({ seed: 5, players: ['terran', 'terran'], empires: { [A]: { resources: RICH }, [B]: { resources: RICH } } });
}

function act(s: GameState, action: PlayerAction): GameState {
  expect(validateAction(s, action)).toEqual({ ok: true });
  return applyAction(s, action);
}

/** Zwei Imperien handeln jeden Tick zum Rand des Preisbands, mit wachsender Menge (`growth` je Tick). */
function tradeAtEdge(start: GameState, good: TradeGood, edge: 'minCents' | 'maxCents', growth: number, ticks = TICKS): { state: GameState; prices: number[] } {
  let s = start;
  const prices = [s.markets[good].referencePrice];
  for (let i = 0; i < ticks; i++) {
    const priceCents = getPriceBand(s.markets[good].referencePrice)[edge];
    const count = Math.min(1_000_000, Math.ceil(100 * growth ** i));
    const [seller, buyer] = i % 2 === 0 ? [A, B] : [B, A];
    s = act(s, { type: 'PLACE_ORDER', empireId: seller, good, side: 'sell', count, priceCents, keepRest: true });
    s = act(s, { type: 'PLACE_ORDER', empireId: buyer, good, side: 'buy', count, priceCents, keepRest: false });
    s = advanceTick(s);
    prices.push(s.markets[good].referencePrice);
  }
  return { state: s, prices };
}

describe.each(TRADE_GOODS)('Durchschnittspreis in Grenzen: %s', (good) => {
  const start = MARKET_START_PRICE[good];
  const min = start * MARKET_REFERENCE_MIN_FACTOR;
  const max = start * MARKET_REFERENCE_MAX_FACTOR;

  it.each([1, 1.2, 2])('bleibt bei Handel am Rand des Preisbands in der Spanne um den Startpreis (Menge × %s je Tick)', (growth) => {
    const up = tradeAtEdge(game(), good, 'maxCents', growth).prices;
    const down = tradeAtEdge(game(), good, 'minCents', growth).prices;
    for (const p of [...up, ...down]) {
      expect(p).toBeLessThanOrEqual(max);
      expect(p).toBeGreaterThanOrEqual(min);
    }
    for (const prices of [up, down]) {
      for (let i = 1; i < prices.length; i++) expect(Math.abs(prices[i]! / prices[i - 1]! - 1)).toBeLessThanOrEqual(MARKET_REFERENCE_MAX_CHANGE + 1e-9);
    }
  });

  it('das System zahlt nie mehr, als es an anderer Stelle der Spanne verlangt', () => {
    const count = 10_000;
    for (const price of [min, start, max]) {
      expect(getSystemTradeQuote(good, price, 'sell', count).credits).toBeLessThan(getSystemTradeQuote(good, min, 'buy', count).credits);
      expect(getSystemTradeQuote(good, price, 'sell', count).credits).toBeLessThanOrEqual(getSystemTradeQuote(good, start, 'sell', count).credits);
    }
  });

  it('ein Preis außerhalb der Spanne (älterer Spielstand) liegt nach dem nächsten Tick wieder darin, auch ohne Handel', () => {
    for (const [price, expected] of [[start * 20, max], [start / 20, min]] as const) {
      const s = game();
      const old = { ...s, markets: { ...s.markets, [good]: { ...s.markets[good], referencePrice: price } } };
      expect(advanceTick(old).markets[good].referencePrice).toBe(expected);
    }
  });

  it('normaler Handel verschiebt den Preis wie bisher zum Durchschnitt der Handel', () => {
    let s = game();
    const priceCents = Math.round(start * 1.1 * 100);
    s = act(s, { type: 'PLACE_ORDER', empireId: A, good, side: 'sell', count: 1_000, priceCents, keepRest: true });
    s = act(s, { type: 'PLACE_ORDER', empireId: B, good, side: 'buy', count: 1_000, priceCents, keepRest: false });
    for (let i = 0; i < 30; i++) s = advanceTick(s);
    expect(computeReferencePrice(s.markets[good].history, 0)).toBeCloseTo(start * 1.1);
    expect(s.markets[good].referencePrice).toBeCloseTo(start * 1.1);
  });
});

describe('limitReferencePrice', () => {
  it('erst die Änderung je Tick, dann die Spanne', () => {
    expect(limitReferencePrice('titanium', 4, 4)).toBe(4);
    expect(limitReferencePrice('titanium', 4, 6)).toBeCloseTo(4 * (1 + MARKET_REFERENCE_MAX_CHANGE));
    expect(limitReferencePrice('titanium', 4, 2)).toBeCloseTo(4 * (1 - MARKET_REFERENCE_MAX_CHANGE));
    expect(limitReferencePrice('titanium', 56, 60)).toBe(4 * MARKET_REFERENCE_MAX_FACTOR);
  });
});
