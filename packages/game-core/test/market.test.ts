import { describe, expect, it } from 'vitest';
import { applyAction, validateAction, validateActionInView } from '../src/actions';
import { aiSellDiscount, aiTitaniumTarget, aiTrade, runAiTurns } from '../src/ai';
import {
  AI_MARKET_BARGAIN_FACTOR,
  AI_MARKET_MAX_BUY_FACTOR,
  AI_MARKET_ORDER_MAX_AGE_TICKS,
  AI_PROFILES,
  AI_TITANIUM_SELL_ABOVE,
  AI_TITANIUM_SELL_DOWN_TO,
  AI_TITANIUM_TARGET_PER_QUADRANT,
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_HISTORY_TICKS,
  MARKET_MAX_OPEN_ORDERS,
  MARKET_MIN_ORDER,
  MARKET_ORDER_LIFETIME_TICKS,
  MARKET_REFERENCE_TICKS,
  STATE_VERSION,
} from '../src/constants';
import {
  computeReferencePrice,
  creditsForAmount,
  fillCredits,
  getBookLevels,
  getMarketFee,
  getMarketPriceSeries,
  getOrderExpiryTick,
  getOrderReserve,
  getPriceBand,
  getSystemTradeQuote,
  initialMarket,
} from '../src/market';
import { getMaxCount, type CountedAction } from '../src/maxCount';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction, Resources, TradeSide } from '../src/types';
import { getPlayerView } from '../src/view';
import { deepFreeze, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const RICH: Resources = { credits: 1_000_000, titanium: 1_000_000, nexium: 0 };

function game(isAI = false): GameState {
  const race = isAI ? 'terran:ai' : 'terran';
  const rich = { resources: { ...RICH } };
  return testGame({ seed: 2, players: [race, race, race], protectionOver: isAI, empires: { [A]: rich, [B]: rich, [C]: rich } });
}

function order(empireId: string, side: TradeSide, count: number, priceCents: number, keepRest = true): PlayerAction {
  return { type: 'PLACE_ORDER', empireId, good: 'titanium', side, count, priceCents, keepRest };
}

/** Wendet Aktionen nacheinander an (jede muss gültig sein). */
function run(state: GameState, ...actions: PlayerAction[]): GameState {
  return actions.reduce((s, a) => applyAction(s, a), state);
}

const res = (s: GameState, id: string) => s.empires[id]!.resources;

/** Alle Ressourcen inkl. der in Angeboten reservierten. */
function total(s: GameState): Resources {
  const sum = { credits: 0, titanium: 0, nexium: 0 };
  for (const e of Object.values(s.empires)) {
    sum.credits += e.resources.credits;
    sum.titanium += e.resources.titanium;
  }
  for (const o of s.markets.titanium.orders) {
    const r = getOrderReserve('titanium', o);
    sum.credits += r.credits;
    sum.titanium += r.titanium;
  }
  return sum;
}

describe('System-Händler (Phase 48)', () => {
  const sys = (empireId: string, side: TradeSide, count: number): Extract<PlayerAction, { type: 'SYSTEM_TRADE' }> => ({ type: 'SYSTEM_TRADE', empireId, good: 'titanium', side, count });

  it('kauft zum unteren und verkauft zum oberen Rand des Preisbands, gerundet zugunsten des Systems', () => {
    const band = getPriceBand(MARKET_BASE_PRICE);
    expect(getSystemTradeQuote('titanium', MARKET_BASE_PRICE, 'sell', 1000)).toEqual({ priceCents: band.minCents, credits: Math.floor((1000 * band.minCents) / 100) });
    expect(getSystemTradeQuote('titanium', MARKET_BASE_PRICE, 'buy', 1000)).toEqual({ priceCents: band.maxCents, credits: creditsForAmount(1000, band.maxCents) });
    // Rundung: 1 Titanium zu 2,01 bzw. 5,99 Credits
    expect(getSystemTradeQuote('titanium', 4.02, 'sell', 1).credits).toBe(2);
    expect(getSystemTradeQuote('titanium', 3.993, 'buy', 1).credits).toBe(6);
  });

  it('bucht Ressourcen sofort, meldet den Handel und lässt Umsatz, Verlauf und Durchschnittspreis unberührt', () => {
    const s0 = deepFreeze(game());
    const sell = sys(A, 'sell', 1000);
    expect(validateAction(s0, sell)).toEqual({ ok: true });
    const s1 = applyAction(s0, sell);
    const q = getSystemTradeQuote('titanium', s0.markets.titanium.referencePrice, 'sell', 1000);
    expect(res(s1, A)).toEqual({ credits: RICH.credits + q.credits, titanium: RICH.titanium - 1000, nexium: 0 });
    const s2 = applyAction(s1, sys(A, 'buy', 500));
    const b = getSystemTradeQuote('titanium', s0.markets.titanium.referencePrice, 'buy', 500);
    expect(res(s2, A)).toEqual({ credits: RICH.credits + q.credits - b.credits, titanium: RICH.titanium - 500, nexium: 0 });
    expect(s2.markets.titanium).toEqual(s0.markets.titanium);
    const events = s2.events.filter((e) => e.type === 'SYSTEM_TRADE');
    expect(events.map((e) => e.empireId)).toEqual([A, A]);
    expect(events[0]).toMatchObject({ good: 'titanium', side: 'sell', amount: 1000, credits: q.credits, priceCents: q.priceCents });
    const s3 = advanceTick(s2);
    expect(s3.markets.titanium.referencePrice).toBe(s0.markets.titanium.referencePrice);
    expect(s3.markets.titanium.history.amount.at(-1)).toBe(0);
  });

  it('lehnt ungültige Seite, Menge und fehlende Ressourcen ab – auch in der Spielersicht', () => {
    let s = game();
    s = updateEmpire(s, A, (e) => ({ ...e, resources: { credits: 100, titanium: 50, nexium: 0 } }));
    expect(validateAction(s, { type: 'SYSTEM_TRADE', empireId: A, good: 'titanium', side: 'swap' as TradeSide, count: 10 })).toEqual({ ok: false, reason: REASONS.UNKNOWN_TRADE_SIDE });
    for (const count of [0, -1, 1.5, Number.NaN]) expect(validateAction(s, sys(A, 'sell', count))).toEqual({ ok: false, reason: REASONS.INVALID_COUNT });
    expect(validateAction(s, sys(A, 'sell', 51))).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_TITANIUM });
    expect(validateAction(s, sys(A, 'sell', 50))).toEqual({ ok: true });
    expect(validateAction(s, sys(A, 'buy', 100))).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_CREDITS });
    expect(validateActionInView(getPlayerView(s, A), sys(A, 'buy', 100))).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_CREDITS });
    // größte bezahlbare Menge
    const max = getMaxCount((a) => validateAction(s, a), sys(A, 'buy', 1));
    expect(getSystemTradeQuote('titanium', s.markets.titanium.referencePrice, 'buy', max).credits).toBeLessThanOrEqual(100);
    expect(getSystemTradeQuote('titanium', s.markets.titanium.referencePrice, 'buy', max + 1).credits).toBeGreaterThan(100);
  });
});

describe('Rechenregeln', () => {
  it('Preis in Hundertsteln, Credits aufgerundet', () => {
    expect(creditsForAmount(100, 425)).toBe(425);
    expect(creditsForAmount(333, 401)).toBe(1336); // 1335,33
    expect(creditsForAmount(0, 401)).toBe(0);
  });

  it('Teilerfüllungen ergeben zusammen genau die Reservierung', () => {
    const reserve = creditsForAmount(333, 401);
    const parts = [fillCredits(333, 100, 401), fillCredits(233, 100, 401), fillCredits(133, 133, 401)];
    expect(parts.reduce((a, b) => a + b, 0)).toBe(reserve);
  });

  it('Preisband ±50 % um den Durchschnittspreis', () => {
    expect(getPriceBand(MARKET_BASE_PRICE)).toEqual({ minCents: 200, maxCents: 600 });
    expect(getPriceBand(4.333)).toEqual({ minCents: 217, maxCents: 649 });
    expect(getPriceBand(0.001).minCents).toBe(1);
  });

  it('Gebühr aufgerundet', () => {
    expect(getMarketFee(1_000)).toBe(Math.ceil(1_000 * MARKET_FEE));
    expect(getMarketFee(1)).toBe(1);
    expect(getMarketFee(0)).toBe(0);
  });

  it('Durchschnittspreis mengengewichtet über MARKET_REFERENCE_TICKS, ohne Handel der alte Wert', () => {
    expect(computeReferencePrice({ amount: [100, 300], credits: [400, 1_500] }, 4)).toBeCloseTo(1_900 / 400);
    expect(computeReferencePrice({ amount: [0, 0], credits: [0, 0] }, 4.5)).toBe(4.5);
    const old = Array.from({ length: MARKET_REFERENCE_TICKS }, () => 0);
    expect(computeReferencePrice({ amount: [100, ...old], credits: [900, ...old] }, 4.2)).toBe(4.2);
  });
});

describe('Angebote einstellen', () => {
  it('neue Partien: leerer Markt, Durchschnittspreis = Grundkurs', () => {
    expect(game().markets.titanium).toEqual(initialMarket('titanium'));
    expect(game().markets.titanium.referencePrice).toBe(MARKET_BASE_PRICE);
  });

  it('Verkaufsangebot ohne Gegenseite: Titanium reserviert, Bericht, Angebot steht', () => {
    const s = run(game(), order(A, 'sell', 1_000, 450));
    expect(res(s, A)).toEqual({ credits: RICH.credits, titanium: RICH.titanium - 1_000, nexium: 0 });
    expect(s.markets.titanium.orders).toEqual([{ id: 1, empireId: A, side: 'sell', priceCents: 450, remaining: 1_000, createdTick: 0 }]);
    expect(s.events.at(-1)).toMatchObject({ type: 'MARKET_TRADE', empireId: A, good: 'titanium', side: 'sell', amount: 0, credits: 0, fee: 0, placed: 1_000 });
  });

  it('Kaufgesuch: Credits für die ganze Menge reserviert', () => {
    const s = run(game(), order(A, 'buy', 333, 401));
    expect(res(s, A).credits).toBe(RICH.credits - 1336);
  });

  it('Kaufen bedient die günstigsten Verkäufer zuerst, zu deren Preis; Gebühr nur für den Auslösenden', () => {
    const s0 = run(game(), order(B, 'sell', 500, 420), order(C, 'sell', 500, 400));
    const s = run(s0, order(A, 'buy', 800, 450));
    // 500 von C zu 4,00 und 300 von B zu 4,20
    const credits = 500 * 4 + 300 * 4.2;
    const fee = getMarketFee(credits);
    expect(res(s, A)).toEqual({ credits: RICH.credits - credits - fee, titanium: RICH.titanium + 800, nexium: 0 });
    expect(res(s, C).credits).toBe(RICH.credits + 2_000);
    expect(res(s, B).credits).toBe(RICH.credits + 1_260);
    expect(s.markets.titanium.orders).toEqual([expect.objectContaining({ empireId: B, remaining: 200 })]);
    expect(s.events.at(-1)).toMatchObject({ type: 'MARKET_TRADE', good: 'titanium', amount: 800, credits, fee, placed: 0 });
    expect(s.markets.titanium.current).toEqual({ amount: 800, credits });
  });

  it('Verkaufen bedient die Meistbietenden zuerst', () => {
    const s0 = run(game(), order(B, 'buy', 500, 380), order(C, 'buy', 500, 410));
    const s = run(s0, order(A, 'sell', 600, 350));
    const credits = 500 * 4.1 + 100 * 3.8;
    expect(res(s, A)).toEqual({ credits: RICH.credits + credits - getMarketFee(credits), titanium: RICH.titanium - 600, nexium: 0 });
    // Käufer hatten die Credits reserviert und bekommen jetzt das Titanium
    expect(res(s, C)).toEqual({ credits: RICH.credits - 2_050, titanium: RICH.titanium + 500, nexium: 0 });
    expect(res(s, B).titanium).toBe(RICH.titanium + 100);
  });

  it('bei gleichem Preis kommt das ältere Angebot zuerst', () => {
    const s = run(game(), order(B, 'sell', 500, 400), order(C, 'sell', 500, 400), order(A, 'buy', 600, 400));
    expect(s.markets.titanium.orders).toEqual([expect.objectContaining({ empireId: C, remaining: 400 })]);
  });

  it('Rest wird zum Angebot zur Preisgrenze oder verworfen', () => {
    const s0 = run(game(), order(B, 'sell', 300, 400));
    const kept = run(s0, order(A, 'buy', 1_000, 420));
    expect(kept.markets.titanium.orders).toEqual([expect.objectContaining({ empireId: A, side: 'buy', priceCents: 420, remaining: 700 })]);
    expect(res(kept, A).credits).toBe(RICH.credits - 1_200 - getMarketFee(1_200) - creditsForAmount(700, 420));
    const dropped = run(s0, order(A, 'buy', 1_000, 420, false));
    expect(dropped.markets.titanium.orders).toEqual([]);
    expect(res(dropped, A).credits).toBe(RICH.credits - 1_200 - getMarketFee(1_200));
    expect(dropped.events.at(-1)).toMatchObject({ type: 'MARKET_TRADE', amount: 300, placed: 0 });
  });

  it('eigene Angebote werden übersprungen', () => {
    const s = run(game(), order(A, 'sell', 500, 400), order(A, 'buy', 500, 450));
    expect(s.markets.titanium.orders.map((o) => o.side)).toEqual(['sell', 'buy']);
    expect(validateAction(s, order(A, 'buy', 500, 450, false))).toEqual({ ok: false, reason: REASONS.MARKET_NO_MATCH });
  });

  it('Gesamtmenge an Credits und Titanium bleibt erhalten, bis auf die Gebühren', () => {
    const before = total(game());
    const s = run(game(), order(B, 'sell', 777, 413), order(C, 'buy', 500, 405), order(A, 'buy', 900, 450), order(B, 'sell', 333, 401));
    const fees = s.events.filter((e) => e.type === 'MARKET_TRADE').reduce((sum, e) => sum + (e.type === 'MARKET_TRADE' ? e.fee : 0), 0);
    expect(fees).toBeGreaterThan(0);
    expect(total(s)).toEqual({ credits: before.credits - fees, titanium: before.titanium, nexium: 0 });
  });
});

describe('Prüfung', () => {
  it('lehnt Seite, Menge, Preis und Preisband ab', () => {
    const s = game();
    const reason = (a: PlayerAction) => validateAction(s, a);
    expect(reason({ ...order(A, 'buy', 500, 400), side: 'gift' } as unknown as PlayerAction)).toEqual({ ok: false, reason: REASONS.UNKNOWN_TRADE_SIDE });
    expect(reason(order(A, 'buy', 0, 400))).toEqual({ ok: false, reason: REASONS.INVALID_COUNT });
    expect(reason(order(A, 'buy', 150.5, 400))).toEqual({ ok: false, reason: REASONS.INVALID_COUNT });
    expect(reason(order(A, 'buy', MARKET_MIN_ORDER.titanium - 1, 400))).toEqual({ ok: false, reason: REASONS.MARKET_ORDER_TOO_SMALL });
    expect(reason(order(A, 'buy', 500, 400.5))).toEqual({ ok: false, reason: REASONS.INVALID_PRICE });
    expect(reason(order(A, 'buy', 500, 199))).toEqual({ ok: false, reason: REASONS.MARKET_PRICE_OUT_OF_BAND });
    expect(reason(order(A, 'sell', 500, 601))).toEqual({ ok: false, reason: REASONS.MARKET_PRICE_OUT_OF_BAND });
    expect(reason(order(A, 'buy', 500, 200)).ok).toBe(true);
    expect(reason(order(A, 'sell', 500, 600)).ok).toBe(true);
    expect(reason({ ...order(A, 'buy', 500, 400), keepRest: 'yes' } as unknown as PlayerAction)).toEqual({ ok: false, reason: REASONS.INVALID_VALUE });
  });

  it('ohne passende Angebote und ohne Rest gibt es nichts zu tun', () => {
    const s = run(game(), order(B, 'sell', 500, 450));
    expect(validateAction(s, order(A, 'buy', 500, 440, false))).toEqual({ ok: false, reason: REASONS.MARKET_NO_MATCH });
    expect(validateAction(s, order(A, 'buy', 500, 450, false)).ok).toBe(true);
  });

  it('Deckung: Credits für Handel, Gebühr und Reservierung bzw. Titanium für alles', () => {
    let s = run(game(), order(B, 'sell', 100, 400));
    s = updateEmpire(s, A, (e) => ({ ...e, resources: { credits: 400 + getMarketFee(400) + 400 - 1, titanium: 199, nexium: 0 } }));
    expect(validateAction(s, order(A, 'buy', 200, 400))).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_CREDITS });
    expect(validateAction(s, order(A, 'buy', 200, 400, false)).ok).toBe(true);
    expect(validateAction(s, order(A, 'sell', 200, 400))).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_TITANIUM });
  });

  it(`höchstens ${MARKET_MAX_OPEN_ORDERS} offene Angebote; sofortiger Handel geht weiter`, () => {
    let s = game();
    for (let i = 0; i < MARKET_MAX_OPEN_ORDERS; i++) s = run(s, order(A, 'sell', 100, 500 + i));
    expect(validateAction(s, order(A, 'sell', 100, 550))).toEqual({ ok: false, reason: REASONS.MARKET_TOO_MANY_ORDERS });
    s = run(s, order(B, 'buy', 100, 300));
    expect(validateAction(s, order(A, 'sell', 100, 300)).ok).toBe(true);
    expect(validateAction(s, order(A, 'sell', 200, 300))).toEqual({ ok: false, reason: REASONS.MARKET_TOO_MANY_ORDERS });
  });

  it('nach Handel verschiebt sich das Preisband mit dem Durchschnittspreis', () => {
    let s = run(game(), order(B, 'sell', 1_000, 600), order(A, 'buy', 1_000, 600));
    // Phase 166: höchstens 1 % je Tick, bis der Durchschnitt der Handel (6) erreicht ist
    s = advanceTick(s);
    expect(s.markets.titanium.referencePrice).toBeCloseTo(4.04);
    for (let i = 0; i < 50; i++) s = advanceTick(s);
    expect(s.markets.titanium.referencePrice).toBe(6);
    expect(validateAction(s, order(A, 'sell', 500, 900)).ok).toBe(true);
    expect(validateAction(s, order(A, 'buy', 500, 299))).toEqual({ ok: false, reason: REASONS.MARKET_PRICE_OUT_OF_BAND });
  });

  it('Spielersicht prüft gleich wie der volle Stand', () => {
    const s = run(game(), order(B, 'sell', 500, 420), order(C, 'buy', 300, 380), order(A, 'sell', 200, 500));
    const view = getPlayerView(s, A);
    const actions: PlayerAction[] = [
      order(A, 'buy', 400, 430),
      order(A, 'buy', 600, 430, false),
      order(A, 'sell', 400, 390, false),
      order(A, 'sell', 400, 600),
      order(A, 'buy', 500, 100),
      { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 3 },
      { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 1 },
    ];
    for (const action of actions) expect(validateActionInView(view, action)).toEqual(validateAction(s, action));
  });
});

describe('Zurückziehen und Ablauf', () => {
  it('Zurückziehen gibt die Reservierung zurück und meldet sie', () => {
    let s = run(game(), order(A, 'buy', 333, 401), order(A, 'sell', 500, 450));
    s = run(s, { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 1 });
    expect(res(s, A)).toEqual({ credits: RICH.credits, titanium: RICH.titanium - 500, nexium: 0 });
    expect(s.markets.titanium.orders.map((o) => o.id)).toEqual([2]);
    expect(s.events.at(-1)).toMatchObject({ type: 'MARKET_CANCELLED', orderId: 1, remaining: 333, refund: { credits: 1336, titanium: 0, nexium: 0 } });
  });

  it('nur eigene, vorhandene Angebote lassen sich zurückziehen', () => {
    const s = run(game(), order(B, 'sell', 500, 450));
    expect(validateAction(s, { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 1 })).toEqual({ ok: false, reason: REASONS.MARKET_ORDER_NOT_FOUND });
    expect(validateAction(s, { type: 'CANCEL_ORDER', empireId: B, good: 'titanium', orderId: 2 })).toEqual({ ok: false, reason: REASONS.MARKET_ORDER_NOT_FOUND });
    expect(validateAction(s, { type: 'CANCEL_ORDER', empireId: B, good: 'titanium', orderId: 1 }).ok).toBe(true);
  });

  it(`nach ${MARKET_ORDER_LIFETIME_TICKS} Ticks läuft ein Angebot ab, der Rest kommt zurück`, () => {
    let s = run(game(), order(A, 'sell', 500, 450), order(B, 'buy', 200, 450));
    s = { ...s, tick: MARKET_ORDER_LIFETIME_TICKS - 2 };
    s = advanceTick(s);
    expect(s.markets.titanium.orders).toHaveLength(1);
    s = advanceTick(s);
    expect(s.markets.titanium.orders).toEqual([]);
    expect(s.events.filter((e) => e.type === 'MARKET_EXPIRED')).toEqual([
      expect.objectContaining({ empireId: A, orderId: 1, remaining: 300, refund: { credits: 0, titanium: 300, nexium: 0 } }),
    ]);
    expect(res(s, A).titanium).toBeGreaterThanOrEqual(RICH.titanium - 200);
  });
});

describe('Tickende', () => {
  it('alle Erfüllungen eines Angebots im Tick werden zu einem Bericht', () => {
    let s = run(game(), order(A, 'sell', 1_000, 400), order(B, 'buy', 200, 400), order(C, 'buy', 300, 400));
    expect(s.events.some((e) => e.type === 'MARKET_FILL')).toBe(false);
    s = advanceTick(s);
    const fills = s.events.filter((e) => e.type === 'MARKET_FILL');
    expect(fills).toEqual([
      expect.objectContaining({ empireId: A, orderId: 1, side: 'sell', priceCents: 400, amount: 500, credits: 2_000, remaining: 500, tick: 1 }),
    ]);
    expect(s.markets.titanium.pendingFills).toEqual([]);
  });

  it('Verlauf: Menge und Credits je Tick, Durchschnittspreis neu', () => {
    let s = run(game(), order(A, 'sell', 1_000, 400), order(B, 'buy', 500, 400));
    s = advanceTick(s);
    expect(s.markets.titanium.history).toEqual({ amount: [500], credits: [2_000] });
    expect(s.markets.titanium.current).toEqual({ amount: 0, credits: 0 });
    s = advanceTick(run(s, order(A, 'sell', 500, 500), order(C, 'buy', 1_000, 500, false)));
    expect(s.markets.titanium.history).toEqual({ amount: [500, 1_000], credits: [2_000, 2_000 + 2_500] });
    expect(s.markets.titanium.referencePrice).toBeCloseTo(4.04);
    for (let i = 0; i < 10; i++) s = advanceTick(s);
    expect(s.markets.titanium.history.amount.at(-1)).toBe(0);
    expect(s.markets.titanium.referencePrice).toBeCloseTo(6_500 / 1_500);
  });

  it('Spielersicht: fremde Angebote ohne Herkunft, eigene vollständig, Verlauf gekürzt', () => {
    let s = run(game(), order(B, 'sell', 500, 420), order(C, 'sell', 300, 420), order(B, 'buy', 100, 300), order(A, 'sell', 200, 500));
    const filler = Array.from({ length: MARKET_HISTORY_TICKS + 5 }, () => 0);
    s = { ...s, markets: { ...s.markets, titanium: { ...s.markets.titanium, history: { amount: filler, credits: filler } } } };
    const view = getPlayerView(s, A).markets.titanium;
    expect(view.offers).toEqual([
      { side: 'sell', priceCents: 420, remaining: 500 },
      { side: 'sell', priceCents: 420, remaining: 300 },
      { side: 'buy', priceCents: 300, remaining: 100 },
    ]);
    expect(view.ownOrders).toEqual([expect.objectContaining({ id: 4, empireId: A })]);
    expect(view.history.amount).toHaveLength(MARKET_HISTORY_TICKS);
    expect(JSON.stringify(view.offers)).not.toContain(B);
    expect(getBookLevels(view.offers, 'sell')).toEqual([{ priceCents: 420, amount: 800, offers: 2 }]);
    expect(getBookLevels(view.offers, 'buy')).toEqual([{ priceCents: 300, amount: 100, offers: 1 }]);
  });

  it('verändert den Eingabe-State nicht', () => {
    const s = deepFreeze(run(game(), order(A, 'sell', 1_000, 400), order(B, 'buy', 300, 400)));
    expect(() => run(s, order(C, 'buy', 500, 400), { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 1 })).not.toThrow();
    expect(() => advanceTick({ ...s, tick: MARKET_ORDER_LIFETIME_TICKS })).not.toThrow();
  });
});

describe('Protokoll und Spielstand', () => {
  it('PLACE_ORDER und CANCEL_ORDER werden gelesen, falsche Felder abgelehnt', () => {
    expect(parseAction({ ...order(A, 'sell', 500, 420), extra: 1 })).toEqual(order(A, 'sell', 500, 420));
    expect(parseAction({ ...order(A, 'sell', 500, 420), keepRest: 1 })).toBeNull();
    expect(parseAction({ ...order(A, 'sell', 500, 420), priceCents: '420' })).toBeNull();
    expect(parseAction({ type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 3 })).toEqual({ type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: 3 });
    expect(parseAction({ type: 'CANCEL_ORDER', empireId: A })).toBeNull();
    expect(parseAction({ type: 'TRADE', empireId: A, side: 'sell', count: 5 })).toBeNull();
  });

  it('Version 11: Markt startet leer, alte Handelsberichte entfallen, sonst bleibt alles', () => {
    const s = advanceTick(game());
    const old = {
      ...s,
      version: 11,
      market: { price: 5, history: [4, 5] },
      events: [...s.events, { id: 99, tick: 1, empireId: A, type: 'TRADE', side: 'buy', titanium: 1, credits: 4, price: 4 }],
    };
    const migrated = migrateState(JSON.parse(JSON.stringify(old)))!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.markets.titanium).toEqual(initialMarket('titanium'));
    expect(migrated.events).toEqual(s.events);
    expect(migrated.empires).toEqual(s.empires);
    expect(migrateState({ ...old, version: 10 })).toBeNull();
  });
});

describe('KI am Markt', () => {
  const profile = AI_PROFILES.terran;
  const ai = (credits: number, titanium: number): GameState =>
    updateEmpire(game(true), A, (e) => ({ ...e, resources: { credits, titanium, nexium: 0 } }));
  // Terraner ohne Forschung: Gleichgewichtspreis = Grundkurs, also Lagerziel ohne Preisfaktor
  const target = (s: GameState) => aiTitaniumTarget(s.empires[A]!, s.markets.titanium.referencePrice);

  it('stellt bei Mangel ein Kaufgesuch nahe am Durchschnittspreis, höchstens bis zum Ziel', () => {
    const s = ai(1_000_000, 0);
    const next = aiTrade(s, A, profile);
    const [o] = next.markets.titanium.orders;
    expect(o).toMatchObject({ empireId: A, side: 'buy', priceCents: Math.floor(MARKET_BASE_PRICE * (1 + profile.marketMargin) * 100) });
    expect(o!.remaining).toBeLessThanOrEqual(target(s));
    // kein zweites Kaufgesuch
    expect(aiTrade(next, A, profile)).toBe(next);
  });

  it('kauft bei Mangel sofort passende Angebote', () => {
    const s = run(ai(1_000_000, 0), order(B, 'sell', 300, 400));
    const next = aiTrade(s, A, profile);
    expect(res(next, A).titanium).toBe(300);
    expect(next.markets.titanium.orders).toEqual([expect.objectContaining({ empireId: A, side: 'buy' })]);
  });

  it('kauft nie teurer als AI_MARKET_MAX_BUY_FACTOR × eigener Gleichgewichtspreis', () => {
    let s = ai(1_000_000, 0);
    s = { ...s, markets: { ...s.markets, titanium: { ...s.markets.titanium, referencePrice: MARKET_BASE_PRICE * 2 } } };
    const [o] = aiTrade(s, A, profile).markets.titanium.orders;
    expect(o!.priceCents).toBeLessThanOrEqual(MARKET_BASE_PRICE * AI_MARKET_MAX_BUY_FACTOR * 100);
  });

  it('stellt großen Überschuss als Verkaufsangebot ein, bis hinunter aufs Verkaufsziel', () => {
    const t = target(ai(0, 0));
    const surplus = t * (AI_TITANIUM_SELL_ABOVE + 1);
    const next = aiTrade(ai(0, surplus), A, profile);
    const discount = aiSellDiscount(profile, surplus, t);
    expect(discount).toBeGreaterThan(profile.marketMargin);
    expect(next.markets.titanium.orders).toEqual([
      expect.objectContaining({ side: 'sell', remaining: surplus - t * AI_TITANIUM_SELL_DOWN_TO, priceCents: Math.ceil(MARKET_BASE_PRICE * (1 - discount) * 100) }),
    ]);
  });

  it('kauft Schnäppchen ohne Mangel, aber ohne eigenes Angebot', () => {
    const cheap = Math.floor(MARKET_BASE_PRICE * AI_MARKET_BARGAIN_FACTOR * 100);
    const t = target(ai(0, 0));
    const s = run(ai(1_000_000, t), order(B, 'sell', 500, cheap), order(C, 'sell', 500, cheap + 50));
    const next = aiTrade(s, A, profile);
    expect(res(next, A).titanium).toBe(t + 500);
    expect(next.markets.titanium.orders.filter((o) => o.empireId === A)).toEqual([]);
  });

  it('handelt nicht bei normalem Vorrat ohne Schnäppchen', () => {
    const s = ai(100_000, target(ai(0, 0)) * 2);
    expect(aiTrade(s, A, profile)).toBe(s);
  });

  it('zieht alte Angebote zurück und stellt sie neu ein', () => {
    let s = aiTrade(ai(1_000_000, 0), A, profile);
    const aged = s.tick + AI_MARKET_ORDER_MAX_AGE_TICKS;
    s = { ...s, tick: aged };
    const next = aiTrade(s, A, profile);
    expect(next.events.some((e) => e.type === 'MARKET_CANCELLED')).toBe(true);
    expect(next.markets.titanium.orders).toEqual([expect.objectContaining({ empireId: A, side: 'buy', createdTick: aged })]);
  });

  it('in einer reinen KI-Partie kommt Handel zustande', () => {
    const t = target(ai(0, 0));
    let s = game(true);
    s = updateEmpire(s, A, (e) => ({ ...e, resources: { credits: 1_000_000, titanium: 0, nexium: 0 } }));
    s = updateEmpire(s, B, (e) => ({ ...e, resources: { credits: 0, titanium: t * (AI_TITANIUM_SELL_ABOVE + 2), nexium: 0 } }));
    for (let i = 0; i < 3; i++) s = advanceTick(runAiTurns(s));
    expect(s.markets.titanium.history.amount.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(s.markets.titanium.referencePrice).not.toBe(MARKET_BASE_PRICE);
  });
});

describe('Anzeigehilfen', () => {
  it('Kursreihe: Durchschnitt je Tick, ohne Handel der vorige Wert, laufender Tick zuletzt', () => {
    expect(getMarketPriceSeries({ referencePrice: 4, history: { amount: [], credits: [] }, current: { amount: 0, credits: 0 } })).toEqual([4]);
    expect(
      getMarketPriceSeries({ referencePrice: 4, history: { amount: [0, 100, 0], credits: [0, 450, 0] }, current: { amount: 200, credits: 1_000 } }),
    ).toEqual([4.5, 4.5, 4.5, 5]);
  });

  it('Ablauf-Tick eines Angebots', () => {
    expect(getOrderExpiryTick({ createdTick: 7 })).toBe(7 + MARKET_ORDER_LIFETIME_TICKS);
  });

  it('Max mit Mindestmenge: größte bezahlbare Kaufmenge', () => {
    const s = updateEmpire(game(), A, (e) => ({ ...e, resources: { credits: 4_000, titanium: 0, nexium: 0 } }));
    const max = getMaxCount((a) => validateAction(s, a), order(A, 'buy', 1, 400) as CountedAction, MARKET_MIN_ORDER.titanium);
    expect(max).toBe(1_000);
    expect(getMaxCount((a) => validateAction(s, a), order(A, 'buy', 1, 400) as CountedAction)).toBe(0);
  });
});
