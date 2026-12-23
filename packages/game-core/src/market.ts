/**
 * Märkte für Credits ↔ Ware (Phase 37, seit Phase 89 je Ware ein Markt: Titanium und Nexium): Die Imperien stellen
 * Kauf- und Verkaufsangebote mit eigenem Preis ein. Eine Order handelt sofort mit den besten fremden Angeboten
 * (Kaufen: günstigste zuerst, Verkaufen: höchste zuerst, bei gleichem Preis das ältere), zum Preis des wartenden
 * Angebots; der Rest wird auf Wunsch zum eigenen Angebot.
 * Angebote sind gedeckt: Die Ware wird beim Einstellen reserviert und beim Zurückziehen/Ablaufen zurückgegeben.
 * Preise in Hundertsteln (ganze Zahlen), damit Server und Browser exakt gleich rechnen.
 */
import {
  MARKET_FEE,
  MARKET_HISTORY_TICKS,
  MARKET_MAX_OPEN_ORDERS,
  MARKET_MIN_ORDER,
  MARKET_ORDER_LIFETIME_TICKS,
  MARKET_PRICE_BAND,
  MARKET_REFERENCE_MAX_CHANGE,
  MARKET_REFERENCE_MAX_FACTOR,
  MARKET_REFERENCE_MIN_FACTOR,
  MARKET_REFERENCE_TICKS,
  MARKET_START_PRICE,
  MARKET_SYSTEM_BUY_MAX_FACTOR,
  TRADE_GOODS,
} from './constants';
import { appendEvents, type EventEntry } from './events';
import { ceilSafe, floorSafe } from './math';
import { fail, isPositiveInteger, OK, REASONS } from './reasons';
import type {
  Empire,
  EmpireId,
  GameState,
  MarketHistory,
  MarketOffer,
  MarketOrder,
  MarketPendingFill,
  MarketState,
  MarketView,
  Resources,
  TradeGood,
  TradeSide,
  ValidationResult,
} from './types';

/** Länge des gespeicherten Verlaufs: reicht für den Durchschnittspreis und den Kursgraphen. */
const STORED_HISTORY_TICKS = Math.max(MARKET_REFERENCE_TICKS, MARKET_HISTORY_TICKS);

const NO_RESOURCES: Resources = { credits: 0, titanium: 0, nexium: 0 };

/** Ist das eine handelbare Ware (Eingaben vom Netz prüfen)? */
export function isTradeGood(value: unknown): value is TradeGood {
  return typeof value === 'string' && (TRADE_GOODS as readonly string[]).includes(value);
}

/** Ressourcen mit `credits` Credits und `amount` Einheiten der Ware (sonst 0). */
function goods(good: TradeGood, amount: number, credits = 0): Resources {
  return { ...NO_RESOURCES, credits, [good]: amount };
}

/** Gegenseite einer Order. */
export function oppositeSide(side: TradeSide): TradeSide {
  return side === 'buy' ? 'sell' : 'buy';
}

/** Credits für `amount` Einheiten zum Preis priceCents (Hundertstel), aufgerundet. */
export function creditsForAmount(amount: number, priceCents: number): number {
  return Math.ceil((amount * priceCents) / 100);
}

/**
 * Credits für die Erfüllung von `amount` aus einem Angebot mit `remaining` Rest. Als Differenz zweier
 * Reservierungen gerechnet, damit die Summe aller Teilerfüllungen genau der ursprünglichen Reservierung entspricht.
 */
export function fillCredits(remaining: number, amount: number, priceCents: number): number {
  return creditsForAmount(remaining, priceCents) - creditsForAmount(remaining - amount, priceCents);
}

/** Was ein offenes Angebot reserviert hält: die Ware (Verkauf) bzw. Credits für den Rest (Kauf). */
export function getOrderReserve(good: TradeGood, order: Pick<MarketOrder, 'side' | 'priceCents' | 'remaining'>): Resources {
  return order.side === 'sell' ? goods(good, order.remaining) : goods(good, 0, creditsForAmount(order.remaining, order.priceCents));
}

/** Gebühr für den Auslösenden auf den gehandelten Credit-Betrag. */
export function getMarketFee(credits: number): number {
  return ceilSafe(credits * MARKET_FEE);
}

/** Erlaubte Preise (Hundertstel, einschließlich) für neue Angebote und Preisgrenzen. */
export function getPriceBand(referencePrice: number): { minCents: number; maxCents: number } {
  return {
    minCents: Math.max(1, ceilSafe(referencePrice * (1 - MARKET_PRICE_BAND) * 100)),
    maxCents: floorSafe(referencePrice * (1 + MARKET_PRICE_BAND) * 100),
  };
}

/** Vorrang innerhalb einer Seite: Verkauf aufsteigend, Kauf absteigend nach Preis, dann ältestes (kleinste ID) zuerst. */
function compareOrders(a: MarketOrder, b: MarketOrder): number {
  if (a.side !== b.side) return a.side === 'sell' ? -1 : 1;
  if (a.priceCents !== b.priceCents) return a.side === 'sell' ? a.priceCents - b.priceCents : b.priceCents - a.priceCents;
  return a.id - b.id;
}

/** Angebote in Vorrangfolge: erst alle Verkaufsangebote, dann alle Kaufgesuche. */
export function sortOrders(orders: readonly MarketOrder[]): MarketOrder[] {
  return [...orders].sort(compareOrders);
}

/** Markt aus Sicht eines Imperiums: fremde Angebote ohne Herkunft, eigene vollständig, Verlauf gekürzt. */
export function getMarketView(market: MarketState, empireId: EmpireId): MarketView {
  return {
    referencePrice: market.referencePrice,
    history: {
      amount: market.history.amount.slice(-MARKET_HISTORY_TICKS),
      credits: market.history.credits.slice(-MARKET_HISTORY_TICKS),
    },
    current: market.current,
    offers: sortOrders(market.orders.filter((o) => o.empireId !== empireId)).map(({ side, priceCents, remaining }) => ({
      side,
      priceCents,
      remaining,
    })),
    ownOrders: market.orders.filter((o) => o.empireId === empireId),
  };
}

/** Alle Märkte aus Sicht eines Imperiums. */
export function getMarketViews(markets: Record<TradeGood, MarketState>, empireId: EmpireId): Record<TradeGood, MarketView> {
  return { titanium: getMarketView(markets.titanium, empireId), nexium: getMarketView(markets.nexium, empireId) };
}

/** Preiszeile der Angebotsliste: gleiche Preise zusammengefasst. */
export interface MarketBookLevel {
  priceCents: number;
  amount: number;
  /** Anzahl der Angebote zu diesem Preis */
  offers: number;
}

/** Fasst die Angebote einer Seite je Preis zusammen, in Vorrangfolge (bester Preis zuerst). */
export function getBookLevels(offers: readonly MarketOffer[], side: TradeSide): MarketBookLevel[] {
  const levels: MarketBookLevel[] = [];
  for (const offer of offers) {
    if (offer.side !== side) continue;
    const last = levels[levels.length - 1];
    if (last && last.priceCents === offer.priceCents) {
      last.amount += offer.remaining;
      last.offers += 1;
    } else {
      levels.push({ priceCents: offer.priceCents, amount: offer.remaining, offers: 1 });
    }
  }
  return levels;
}

/** Ergebnis des sofortigen Handels einer Order gegen die wartenden Angebote. */
export interface OrderPlan {
  /** index = Position im übergebenen Angebots-Array */
  fills: { index: number; amount: number; credits: number }[];
  /** sofort gehandelte Menge */
  amount: number;
  /** Credits dafür ohne Gebühr */
  credits: number;
  /** Gebühr des Auslösenden */
  fee: number;
  /** nicht sofort erfüllbare Menge */
  rest: number;
}

/**
 * Rechnet aus, was eine Order sofort handeln würde. `offers` müssen in Vorrangfolge sein (sortOrders bzw.
 * MarketView.offers) und dürfen keine eigenen Angebote enthalten. Ändert nichts.
 */
export function planOrder(offers: readonly MarketOffer[], side: TradeSide, count: number, limitCents: number): OrderPlan {
  const against = oppositeSide(side);
  const fills: OrderPlan['fills'] = [];
  let left = count;
  let credits = 0;
  for (let index = 0; index < offers.length && left > 0; index++) {
    const offer = offers[index]!;
    if (offer.side !== against) continue;
    if (side === 'buy' ? offer.priceCents > limitCents : offer.priceCents < limitCents) break;
    const amount = Math.min(left, offer.remaining);
    const value = fillCredits(offer.remaining, amount, offer.priceCents);
    fills.push({ index, amount, credits: value });
    credits += value;
    left -= amount;
  }
  return { fills, amount: count - left, credits, fee: getMarketFee(credits), rest: left };
}

/** Grund, wenn die Ware fehlt. */
function insufficient(good: TradeGood): ValidationResult {
  return fail(good === 'nexium' ? REASONS.INSUFFICIENT_NEXIUM : REASONS.INSUFFICIENT_TITANIUM);
}

/** Regeln für PLACE_ORDER (auf voller Sicht wie auf der Spielersicht gleich). `market` = Markt der Ware. */
export function checkPlaceOrder(
  empire: Empire,
  good: TradeGood,
  market: MarketView,
  side: string,
  count: number,
  priceCents: number,
  keepRest: boolean,
): ValidationResult {
  if (side !== 'buy' && side !== 'sell') return fail(REASONS.UNKNOWN_TRADE_SIDE);
  if (!isPositiveInteger(count)) return fail(REASONS.INVALID_COUNT);
  if (count < MARKET_MIN_ORDER[good]) return fail(REASONS.MARKET_ORDER_TOO_SMALL);
  if (!isPositiveInteger(priceCents)) return fail(REASONS.INVALID_PRICE);
  const band = getPriceBand(market.referencePrice);
  if (priceCents < band.minCents || priceCents > band.maxCents) return fail(REASONS.MARKET_PRICE_OUT_OF_BAND);
  const plan = planOrder(market.offers, side, count, priceCents);
  const placed = keepRest ? plan.rest : 0;
  if (plan.amount === 0 && placed === 0) return fail(REASONS.MARKET_NO_MATCH);
  if (placed > 0 && market.ownOrders.length >= MARKET_MAX_OPEN_ORDERS) return fail(REASONS.MARKET_TOO_MANY_ORDERS);
  if (side === 'buy') {
    const reserve = getOrderReserve(good, { side, priceCents, remaining: placed }).credits;
    if (empire.resources.credits < plan.credits + plan.fee + reserve) return fail(REASONS.INSUFFICIENT_CREDITS);
  } else if (empire.resources[good] < plan.amount + placed) {
    return insufficient(good);
  }
  return OK;
}

/** Regeln für CANCEL_ORDER. */
export function checkCancelOrder(market: MarketView, orderId: number): ValidationResult {
  return market.ownOrders.some((o) => o.id === orderId) ? OK : fail(REASONS.MARKET_ORDER_NOT_FOUND);
}

/** Bucht Ressourcen auf ein Imperium (in einer bereits kopierten Imperiums-Tabelle). */
function credit(empires: Record<EmpireId, Empire>, id: EmpireId, delta: Resources): void {
  const e = empires[id]!;
  empires[id] = {
    ...e,
    resources: {
      credits: e.resources.credits + delta.credits,
      titanium: e.resources.titanium + delta.titanium,
      nexium: e.resources.nexium + delta.nexium,
    },
  };
}

function negate(r: Resources): Resources {
  return { credits: -r.credits, titanium: -r.titanium, nexium: -r.nexium };
}

/** Ersetzt den Markt einer Ware. */
function withMarket(state: GameState, good: TradeGood, market: MarketState): GameState {
  return { ...state, markets: { ...state.markets, [good]: market } };
}

/** Wendet eine (gültige) Order an: sofortiger Handel, Rest als Angebot, Bericht für den Auslösenden. */
export function applyPlaceOrder(
  state: GameState,
  empireId: EmpireId,
  good: TradeGood,
  side: TradeSide,
  count: number,
  priceCents: number,
  keepRest: boolean,
): GameState {
  const market = state.markets[good];
  const book = sortOrders(market.orders.filter((o) => o.empireId !== empireId));
  const plan = planOrder(book, side, count, priceCents);
  const empires = { ...state.empires };
  const remainingAfter = new Map<number, number>();
  const pendingFills: MarketPendingFill[] = [...market.pendingFills];

  for (const fill of plan.fills) {
    const maker = book[fill.index]!;
    remainingAfter.set(maker.id, maker.remaining - fill.amount);
    // Die Ware des Anbieters war reserviert; er bekommt nur die Gegenleistung.
    credit(empires, maker.empireId, maker.side === 'sell' ? goods(good, 0, fill.credits) : goods(good, fill.amount));
    const index = pendingFills.findIndex((p) => p.orderId === maker.id);
    if (index < 0) {
      pendingFills.push({
        orderId: maker.id,
        empireId: maker.empireId,
        side: maker.side,
        priceCents: maker.priceCents,
        amount: fill.amount,
        credits: fill.credits,
      });
    } else {
      const p = pendingFills[index]!;
      pendingFills[index] = { ...p, amount: p.amount + fill.amount, credits: p.credits + fill.credits };
    }
  }

  credit(
    empires,
    empireId,
    side === 'buy' ? goods(good, plan.amount, -(plan.credits + plan.fee)) : goods(good, -plan.amount, plan.credits - plan.fee),
  );

  const orders = market.orders
    .map((o) => (remainingAfter.has(o.id) ? { ...o, remaining: remainingAfter.get(o.id)! } : o))
    .filter((o) => o.remaining > 0);
  let nextOrderId = market.nextOrderId;
  const placed = keepRest ? plan.rest : 0;
  if (placed > 0) {
    const order: MarketOrder = { id: nextOrderId++, empireId, side, priceCents, remaining: placed, createdTick: state.tick };
    credit(empires, empireId, negate(getOrderReserve(good, order)));
    orders.push(order);
  }

  const next = withMarket({ ...state, empires }, good, {
    ...market,
    orders,
    nextOrderId,
    current: { amount: market.current.amount + plan.amount, credits: market.current.credits + plan.credits },
    pendingFills,
  });
  return appendEvents(next, [
    {
      empireId,
      payload: { type: 'MARKET_TRADE', good, side, amount: plan.amount, credits: plan.credits, fee: plan.fee, placed, priceCents },
    },
  ]);
}

/** Entfernt Angebote eines Markts und gibt ihre Reservierung zurück; meldet sie als type. */
function removeOrders(
  state: GameState,
  good: TradeGood,
  remove: readonly MarketOrder[],
  type: 'MARKET_CANCELLED' | 'MARKET_EXPIRED',
): { state: GameState; events: EventEntry[] } {
  if (remove.length === 0) return { state, events: [] };
  const ids = new Set(remove.map((o) => o.id));
  const empires = { ...state.empires };
  const events: EventEntry[] = [];
  for (const order of remove) {
    const refund = getOrderReserve(good, order);
    // Imperien verschwinden nicht (gelöschte Konten übernimmt die KI); zur Sicherheit trotzdem prüfen.
    if (Object.prototype.hasOwnProperty.call(empires, order.empireId)) credit(empires, order.empireId, refund);
    events.push({
      empireId: order.empireId,
      payload: { type, good, orderId: order.id, side: order.side, priceCents: order.priceCents, remaining: order.remaining, refund },
    });
  }
  const market = state.markets[good];
  return {
    state: withMarket({ ...state, empires }, good, { ...market, orders: market.orders.filter((o) => !ids.has(o.id)) }),
    events,
  };
}

// ---------------------------------------------------------------------------
// System-Händler (Phase 48): Notausgang zum Rand des Preisbands
// ---------------------------------------------------------------------------

/**
 * Kurs und Betrag eines Handels mit dem System: Das System kauft die Ware zum unteren und verkauft zum oberen Rand
 * des Preisbands; sein Einkaufspreis ist durch den Startpreis begrenzt (MARKET_SYSTEM_BUY_MAX_FACTOR, Phase 166).
 * Gerundet zugunsten des Systems (Kauf aufgerundet, Verkauf abgerundet). `side` aus Sicht des Imperiums.
 */
export function getSystemTradeQuote(good: TradeGood, referencePrice: number, side: TradeSide, count: number): { priceCents: number; credits: number } {
  const priceCents =
    side === 'buy'
      ? getPriceBand(referencePrice).maxCents
      : getPriceBand(Math.min(referencePrice, MARKET_START_PRICE[good] * MARKET_SYSTEM_BUY_MAX_FACTOR)).minCents;
  const credits = side === 'buy' ? creditsForAmount(count, priceCents) : Math.floor((count * priceCents) / 100);
  return { priceCents, credits };
}

/** Regeln für SYSTEM_TRADE. `market` = Markt der Ware. */
export function checkSystemTrade(
  empire: Empire,
  good: TradeGood,
  market: Pick<MarketView, 'referencePrice'>,
  side: string,
  count: number,
): ValidationResult {
  if (side !== 'buy' && side !== 'sell') return fail(REASONS.UNKNOWN_TRADE_SIDE);
  if (!isPositiveInteger(count)) return fail(REASONS.INVALID_COUNT);
  const quote = getSystemTradeQuote(good, market.referencePrice, side, count);
  if (side === 'buy') return empire.resources.credits < quote.credits ? fail(REASONS.INSUFFICIENT_CREDITS) : OK;
  return empire.resources[good] < count ? insufficient(good) : OK;
}

/** Wendet einen (gültigen) Handel mit dem System an. Zählt nicht in Umsatz, Verlauf und Durchschnittspreis. */
export function applySystemTrade(state: GameState, empireId: EmpireId, good: TradeGood, side: TradeSide, count: number): GameState {
  const { priceCents, credits } = getSystemTradeQuote(good, state.markets[good].referencePrice, side, count);
  const empires = { ...state.empires };
  credit(empires, empireId, side === 'buy' ? goods(good, count, -credits) : goods(good, -count, credits));
  return appendEvents({ ...state, empires }, [
    { empireId, payload: { type: 'SYSTEM_TRADE', good, side, amount: count, credits, priceCents } },
  ]);
}

/** Zieht ein eigenes (gültiges) Angebot zurück. */
export function applyCancelOrder(state: GameState, good: TradeGood, orderId: number): GameState {
  const order = state.markets[good].orders.find((o) => o.id === orderId);
  if (!order) return state;
  const result = removeOrders(state, good, [order], 'MARKET_CANCELLED');
  return appendEvents(result.state, result.events);
}

/** Mengengewichteter Durchschnittspreis der letzten MARKET_REFERENCE_TICKS Ticks; ohne Handel bleibt der alte Wert. */
export function computeReferencePrice(history: MarketHistory, previous: number): number {
  let amount = 0;
  let credits = 0;
  const from = Math.max(0, history.amount.length - MARKET_REFERENCE_TICKS);
  for (let i = from; i < history.amount.length; i++) {
    amount += history.amount[i]!;
    credits += history.credits[i]!;
  }
  return amount > 0 ? credits / amount : previous;
}

/**
 * Neuer Durchschnittspreis am Tickende (Phase 166): vom bisherigen Wert höchstens MARKET_REFERENCE_MAX_CHANGE in
 * Richtung `target` und immer in der Spanne um den Startpreis der Ware.
 */
export function limitReferencePrice(good: TradeGood, previous: number, target: number): number {
  const step = previous * MARKET_REFERENCE_MAX_CHANGE;
  const next = Math.min(previous + step, Math.max(previous - step, target));
  const start = MARKET_START_PRICE[good];
  return Math.min(start * MARKET_REFERENCE_MAX_FACTOR, Math.max(start * MARKET_REFERENCE_MIN_FACTOR, next));
}

/** Tickende eines Markts (siehe closeMarketTick). */
function closeGoodMarket(state: GameState, good: TradeGood, pending: EventEntry[]): GameState {
  const market = state.markets[good];
  const remaining = new Map(market.orders.map((o) => [o.id, o.remaining]));
  for (const fill of market.pendingFills) {
    pending.push({
      empireId: fill.empireId,
      payload: {
        type: 'MARKET_FILL',
        good,
        orderId: fill.orderId,
        side: fill.side,
        priceCents: fill.priceCents,
        amount: fill.amount,
        credits: fill.credits,
        remaining: remaining.get(fill.orderId) ?? 0,
      },
    });
  }
  const history: MarketHistory = {
    amount: [...market.history.amount, market.current.amount].slice(-STORED_HISTORY_TICKS),
    credits: [...market.history.credits, market.current.credits].slice(-STORED_HISTORY_TICKS),
  };
  const closed = withMarket(state, good, {
    ...market,
    history,
    referencePrice: limitReferencePrice(good, market.referencePrice, computeReferencePrice(history, market.referencePrice)),
    current: { amount: 0, credits: 0 },
    pendingFills: [],
  });
  const expired = market.orders.filter((o) => state.tick - o.createdTick >= MARKET_ORDER_LIFETIME_TICKS);
  const result = removeOrders(closed, good, expired, 'MARKET_EXPIRED');
  pending.push(...result.events);
  return result.state;
}

/**
 * Tickende (state.tick ist schon der neue Tick), je Ware: Erfüllungen des Ticks als Berichte (in `pending`),
 * Handel des Ticks in den Verlauf, neuer Durchschnittspreis, abgelaufene Angebote zurückgeben.
 */
export function closeMarketTick(state: GameState, pending: EventEntry[]): GameState {
  let next = state;
  for (const good of TRADE_GOODS) next = closeGoodMarket(next, good, pending);
  return next;
}

/** Tick, mit dessen Beginn ein Angebot abläuft. */
export function getOrderExpiryTick(order: Pick<MarketOrder, 'createdTick'>): number {
  return order.createdTick + MARKET_ORDER_LIFETIME_TICKS;
}

/**
 * Preis je Tick für den Kursgraphen: Durchschnitt der Handel des Ticks, ohne Handel der vorige Wert.
 * Der letzte Wert gehört zum laufenden Tick. Vor dem ersten Handel im Verlauf gilt dessen Preis bzw.
 * ohne jeden Handel der Durchschnittspreis.
 */
export function getMarketPriceSeries(market: Pick<MarketView, 'history' | 'current' | 'referencePrice'>): number[] {
  const amount = [...market.history.amount, market.current.amount];
  const credits = [...market.history.credits, market.current.credits];
  const first = amount.findIndex((t) => t > 0);
  let last = first < 0 ? market.referencePrice : credits[first]! / amount[first]!;
  return amount.map((t, i) => {
    if (t > 0) last = credits[i]! / t;
    return last;
  });
}

/** Markt einer Ware zu Spielbeginn: keine Angebote, Durchschnittspreis = Startkurs der Ware, leerer Verlauf. */
export function initialMarket(good: TradeGood): MarketState {
  return {
    orders: [],
    nextOrderId: 1,
    referencePrice: MARKET_START_PRICE[good],
    history: { amount: [], credits: [] },
    current: { amount: 0, credits: 0 },
    pendingFills: [],
  };
}

/** Alle Märkte zu Spielbeginn. */
export function initialMarkets(): Record<TradeGood, MarketState> {
  return { titanium: initialMarket('titanium'), nexium: initialMarket('nexium') };
}
