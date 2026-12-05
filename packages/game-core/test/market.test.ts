import { describe, expect, it } from 'vitest';
import { applyAction, validateAction, validateActionInView } from '../src/actions';
import { aiTrade } from '../src/ai';
import {
  AI_MARKET_MAX_BUY_FACTOR,
  AI_MARKET_MIN_SELL_FACTOR,
  AI_PROFILES,
  AI_TITANIUM_SELL_ABOVE,
  AI_TITANIUM_SELL_DOWN_TO,
  AI_TITANIUM_TARGET_PER_QUADRANT,
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_HISTORY_TICKS,
  MARKET_MAX_PRICE,
  MARKET_MIN_PRICE,
  MARKET_PRICE_IMPACT_PER_TITANIUM,
  MARKET_RECOVERY_PER_TICK,
  STATE_VERSION,
} from '../src/constants';
import { checkTrade, closeMarketTick, getTradeQuote, recoverMarket } from '../src/market';
import { getMaxCount } from '../src/maxCount';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState } from '../src/types';
import { getPlayerView } from '../src/view';
import { makeEmpire } from './helpers';

const P = 'empire-01';
const base = { price: MARKET_BASE_PRICE };

function game(): GameState {
  return createInitialState({ seed: 2, players: [{ name: 'A', race: 'terran', isAI: false }] });
}

describe('Kurs und Preis', () => {
  it('neue Partien starten beim Grundkurs', () => {
    expect(game().market).toEqual({ price: MARKET_BASE_PRICE, history: [MARKET_BASE_PRICE] });
  });

  it('Kaufen: Durchschnittskurs über die Menge plus Gebühr, Kurs steigt', () => {
    const q = getTradeQuote(base, 'buy', 10_000)!;
    const shift = MARKET_PRICE_IMPACT_PER_TITANIUM * 10_000;
    expect(q.priceAfter).toBeCloseTo(MARKET_BASE_PRICE + shift);
    expect(q.credits).toBe(Math.ceil(10_000 * (MARKET_BASE_PRICE + shift / 2) * (1 + MARKET_FEE)));
  });

  it('Verkaufen: Durchschnittskurs minus Gebühr, Kurs fällt', () => {
    const q = getTradeQuote(base, 'sell', 10_000)!;
    const shift = MARKET_PRICE_IMPACT_PER_TITANIUM * 10_000;
    expect(q.priceAfter).toBeCloseTo(MARKET_BASE_PRICE - shift);
    expect(q.credits).toBe(Math.floor(10_000 * (MARKET_BASE_PRICE - shift / 2) * (1 - MARKET_FEE)));
  });

  it('Hin und zurück kostet: die Gebühr und die Kursbewegung', () => {
    const buy = getTradeQuote(base, 'buy', 5_000)!;
    const sell = getTradeQuote({ price: buy.priceAfter }, 'sell', 5_000)!;
    expect(sell.credits).toBeLessThan(buy.credits);
    expect(sell.priceAfter).toBeCloseTo(MARKET_BASE_PRICE);
  });

  it('kein Handel über die Kursgrenzen hinaus', () => {
    const toMax = (MARKET_MAX_PRICE - MARKET_BASE_PRICE) / MARKET_PRICE_IMPACT_PER_TITANIUM;
    expect(getTradeQuote(base, 'buy', Math.floor(toMax))).not.toBeNull();
    expect(getTradeQuote(base, 'buy', Math.ceil(toMax) + 1)).toBeNull();
    const toMin = (MARKET_BASE_PRICE - MARKET_MIN_PRICE) / MARKET_PRICE_IMPACT_PER_TITANIUM;
    expect(getTradeQuote(base, 'sell', Math.floor(toMin))).not.toBeNull();
    expect(getTradeQuote(base, 'sell', Math.ceil(toMin) + 1)).toBeNull();
  });

  it('der Kurs kehrt jeden Tick ein Stück zum Grundkurs zurück', () => {
    const high = recoverMarket({ price: 6 });
    expect(high.price).toBeCloseTo(6 - 2 * MARKET_RECOVERY_PER_TICK);
    expect(recoverMarket({ price: 2 }).price).toBeGreaterThan(2);
    expect(recoverMarket(base)).toEqual(base);
  });
});

describe('Aktion TRADE', () => {
  it('Kauf: Credits weg, Titanium dazu, Kurs gestiegen, Ereignis', () => {
    const s = game();
    const before = s.empires[P]!.resources;
    const quote = getTradeQuote(s.market, 'buy', 1_000)!;
    const next = applyAction(s, { type: 'TRADE', empireId: P, side: 'buy', count: 1_000 });
    expect(next.empires[P]!.resources).toEqual({ credits: before.credits - quote.credits, titanium: before.titanium + 1_000 });
    expect(next.market.price).toBeCloseTo(quote.priceAfter);
    expect(next.events.at(-1)).toMatchObject({ type: 'TRADE', side: 'buy', titanium: 1_000, credits: quote.credits });
  });

  it('Verkauf: Titanium weg, Credits dazu, Kurs gefallen', () => {
    const s = game();
    const before = s.empires[P]!.resources;
    const quote = getTradeQuote(s.market, 'sell', 2_000)!;
    const next = applyAction(s, { type: 'TRADE', empireId: P, side: 'sell', count: 2_000 });
    expect(next.empires[P]!.resources).toEqual({ credits: before.credits + quote.credits, titanium: before.titanium - 2_000 });
    expect(next.market.price).toBeLessThan(MARKET_BASE_PRICE);
  });

  it('lehnt ungültige Seiten, Mengen und fehlende Mittel ab', () => {
    const e = makeEmpire('terran', { resources: { credits: 1_000, titanium: 100 } });
    expect(checkTrade(e, base, 'gift', 1)).toEqual({ ok: false, reason: REASONS.UNKNOWN_TRADE_SIDE });
    expect(checkTrade(e, base, 'buy', 0)).toEqual({ ok: false, reason: REASONS.INVALID_COUNT });
    expect(checkTrade(e, base, 'buy', 1.5)).toEqual({ ok: false, reason: REASONS.INVALID_COUNT });
    expect(checkTrade(e, base, 'buy', 1_000)).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_CREDITS });
    expect(checkTrade(e, base, 'sell', 101)).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_TITANIUM });
    expect(checkTrade(e, base, 'sell', 10_000_000)).toEqual({ ok: false, reason: REASONS.MARKET_PRICE_LIMIT });
  });

  it('Max über die Validierung: höchste bezahlbare Kaufmenge', () => {
    const s = game();
    const max = getMaxCount((a) => validateAction(s, a), { type: 'TRADE', empireId: P, side: 'buy', count: 1 });
    expect(getTradeQuote(s.market, 'buy', max)!.credits).toBeLessThanOrEqual(s.empires[P]!.resources.credits);
    expect(getTradeQuote(s.market, 'buy', max + 1)!.credits).toBeGreaterThan(s.empires[P]!.resources.credits);
  });

  it('Spielersicht enthält den Kurs und prüft gleich', () => {
    const s = applyAction(game(), { type: 'TRADE', empireId: P, side: 'buy', count: 3_000 });
    const view = getPlayerView(s, P);
    expect(view.market).toEqual(s.market);
    const action = { type: 'TRADE', empireId: P, side: 'buy', count: 5_000 } as const;
    expect(validateActionInView(view, action)).toEqual(validateAction(s, action));
  });

  it('Tick: Kurs erholt sich', () => {
    const s = applyAction(game(), { type: 'TRADE', empireId: P, side: 'buy', count: 10_000 });
    expect(advanceTick(s).market).toEqual(closeMarketTick(s.market));
    expect(advanceTick(s).market.price).toBeCloseTo(recoverMarket(s.market).price);
  });

  it('Protokoll: TRADE wird gelesen, falsche Felder abgelehnt', () => {
    expect(parseAction({ type: 'TRADE', empireId: P, side: 'sell', count: 5, extra: 1 })).toEqual({ type: 'TRADE', empireId: P, side: 'sell', count: 5 });
    expect(parseAction({ type: 'TRADE', empireId: P, side: 'sell', count: '5' })).toBeNull();
    expect(parseAction({ type: 'TRADE', empireId: P, count: 5 })).toBeNull();
  });
});

describe('KI am Markt', () => {
  const profile = AI_PROFILES.terran;
  const ai = (credits: number, titanium: number, price = MARKET_BASE_PRICE): GameState => {
    const s = createInitialState({ seed: 2, players: [{ name: 'KI', race: 'terran', isAI: true }] });
    return updateEmpire({ ...s, market: { price, history: [price] } }, P, (e) => ({ ...e, resources: { credits, titanium } }));
  };
  const target = (s: GameState) => s.empires[P]!.quadrants * AI_TITANIUM_TARGET_PER_QUADRANT;

  it('kauft bei Titanium-Mangel, höchstens bis zum Ziel', () => {
    const s = ai(1_000_000, 0);
    const after = aiTrade(s, P, profile).empires[P]!;
    expect(after.resources.titanium).toBeGreaterThan(0);
    expect(after.resources.titanium).toBeLessThanOrEqual(target(s));
  });

  it('kauft nicht, wenn der Kurs schon hoch ist', () => {
    const s = ai(1_000_000, 0, MARKET_BASE_PRICE * AI_MARKET_MAX_BUY_FACTOR + 0.01);
    expect(aiTrade(s, P, profile)).toBe(s);
  });

  it('verkauft großen Überschuss, aber nicht unter die Kursgrenze', () => {
    const s0 = ai(0, 0);
    const surplus = target(s0) * (AI_TITANIUM_SELL_ABOVE + 1);
    const s = ai(0, surplus);
    const next = aiTrade(s, P, profile);
    const sold = surplus - next.empires[P]!.resources.titanium;
    expect(sold).toBeGreaterThan(0);
    expect(next.empires[P]!.resources.titanium).toBeGreaterThanOrEqual(target(s) * AI_TITANIUM_SELL_DOWN_TO);
    expect(next.market.price).toBeGreaterThanOrEqual(MARKET_BASE_PRICE * AI_MARKET_MIN_SELL_FACTOR);
  });

  it('handelt nicht bei normalem Vorrat', () => {
    const s0 = ai(0, 0);
    const s = ai(100_000, target(s0) * 2);
    expect(aiTrade(s, P, profile)).toBe(s);
  });
});

describe('migrateState 4 → 6', () => {
  it('ergänzt den Markt mit Grundkurs', () => {
    const { market: _m, ...old } = game();
    const migrated = migrateState({ ...old, version: 4 })!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.market).toEqual({ price: MARKET_BASE_PRICE, history: [MARKET_BASE_PRICE] });
  });
});

describe('Kursverlauf', () => {
  it('jeder Tick hängt den Schlusskurs an, ein Handel ändert nur den aktuellen Kurs', () => {
    const s = applyAction(game(), { type: 'TRADE', empireId: P, side: 'buy', count: 10_000 });
    expect(s.market.history).toEqual([MARKET_BASE_PRICE]);
    const next = advanceTick(s);
    expect(next.market.history).toEqual([MARKET_BASE_PRICE, next.market.price]);
    expect(next.market.price).toBeLessThan(s.market.price);
  });

  it('hält höchstens MARKET_HISTORY_TICKS Werte, die ältesten fallen weg', () => {
    let m = { price: 6, history: Array.from({ length: MARKET_HISTORY_TICKS }, (_, i) => i) };
    m = closeMarketTick(m);
    expect(m.history).toHaveLength(MARKET_HISTORY_TICKS);
    expect(m.history[0]).toBe(1);
    expect(m.history.at(-1)).toBe(m.price);
  });

  it('verändert den Eingabe-Markt nicht', () => {
    const m = Object.freeze({ price: 5, history: Object.freeze([5]) as number[] });
    expect(() => closeMarketTick(m)).not.toThrow();
    expect(m.history).toEqual([5]);
  });

  it('steht in der Spielersicht', () => {
    const s = advanceTick(advanceTick(game()));
    expect(getPlayerView(s, P).market.history).toHaveLength(3);
  });

  it('migrateState 5 → 6: Verlauf beginnt mit dem gespeicherten Kurs', () => {
    const { market: _m, ...old } = game();
    const migrated = migrateState({ ...old, version: 5, market: { price: 5.5 } } as never)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.market).toEqual({ price: 5.5, history: [5.5] });
  });
});
