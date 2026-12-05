/**
 * Markt für Credits ↔ Titanium. Der Kurs (Credits je Titanium) verschiebt sich linear mit jeder
 * gehandelten Menge: Kaufen hebt ihn, Verkaufen senkt ihn. Bezahlt wird der Durchschnittskurs
 * über die Menge, dazu eine Gebühr. Jeden Tick kehrt der Kurs ein Stück zum Grundkurs zurück.
 * Nur Grundrechenarten, damit Server und Browser exakt dasselbe Ergebnis rechnen.
 */
import {
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_HISTORY_TICKS,
  MARKET_MAX_PRICE,
  MARKET_MIN_PRICE,
  MARKET_PRICE_IMPACT_PER_TITANIUM,
  MARKET_RECOVERY_PER_TICK,
  ROUNDING_EPSILON,
} from './constants';
import { ceilSafe, floorSafe } from './math';
import { fail, isPositiveInteger, OK, REASONS } from './reasons';
import type { Empire, MarketState, TradeSide, ValidationResult } from './types';

export interface TradeQuote {
  /** Kaufen: zu zahlende Credits; Verkaufen: erhaltene Credits (jeweils inkl. Gebühr) */
  credits: number;
  /** Kurs nach dem Handel */
  priceAfter: number;
}

/** Preis für `titanium` Einheiten; null, wenn der Kurs dabei die Grenzen verlassen würde. */
export function getTradeQuote(market: Pick<MarketState, 'price'>, side: TradeSide, titanium: number): TradeQuote | null {
  const shift = MARKET_PRICE_IMPACT_PER_TITANIUM * titanium;
  if (side === 'buy') {
    // Gleitkomma-Toleranz an den Grenzen (z. B. 16.000000000000004)
    if (market.price + shift > MARKET_MAX_PRICE + ROUNDING_EPSILON) return null;
    const priceAfter = Math.min(MARKET_MAX_PRICE, market.price + shift);
    return { credits: ceilSafe(titanium * (market.price + shift / 2) * (1 + MARKET_FEE)), priceAfter };
  }
  if (market.price - shift < MARKET_MIN_PRICE - ROUNDING_EPSILON) return null;
  const priceAfter = Math.max(MARKET_MIN_PRICE, market.price - shift);
  return { credits: floorSafe(titanium * (market.price - shift / 2) * (1 - MARKET_FEE)), priceAfter };
}

/** Regeln für TRADE. */
export function checkTrade(empire: Empire, market: Pick<MarketState, 'price'>, side: string, count: number): ValidationResult {
  if (side !== 'buy' && side !== 'sell') return fail(REASONS.UNKNOWN_TRADE_SIDE);
  if (!isPositiveInteger(count)) return fail(REASONS.INVALID_COUNT);
  const quote = getTradeQuote(market, side, count);
  if (!quote) return fail(REASONS.MARKET_PRICE_LIMIT);
  if (side === 'buy' && empire.resources.credits < quote.credits) return fail(REASONS.INSUFFICIENT_CREDITS);
  if (side === 'sell' && empire.resources.titanium < count) return fail(REASONS.INSUFFICIENT_TITANIUM);
  return OK;
}

/** Kurs nach einem Tick: die Abweichung vom Grundkurs baut sich um MARKET_RECOVERY_PER_TICK ab. */
export function recoverMarket<M extends Pick<MarketState, 'price'>>(market: M): M {
  return { ...market, price: market.price + (MARKET_BASE_PRICE - market.price) * MARKET_RECOVERY_PER_TICK };
}

/** Markt zu Spielbeginn: Grundkurs, Verlauf mit dem Startkurs. */
export function initialMarket(): MarketState {
  return { price: MARKET_BASE_PRICE, history: [MARKET_BASE_PRICE] };
}

/** Kurs nach einem Handel; der Verlauf bleibt, bis der Tick abgeschlossen wird. */
export function withPrice(market: MarketState, price: number): MarketState {
  return { ...market, price };
}

/** Tickende: Kurs erholt sich, der Schlusskurs kommt in den Verlauf (höchstens MARKET_HISTORY_TICKS Werte). */
export function closeMarketTick(market: MarketState): MarketState {
  const recovered = recoverMarket(market);
  return { ...recovered, history: [...market.history, recovered.price].slice(-MARKET_HISTORY_TICKS) };
}
