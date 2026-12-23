import type { TradeGood } from '../types';

// ---------------------------------------------------------------------------
// Markt (Credits ↔ Ware): Angebote der Imperien untereinander (Phase 37, seit Phase 89 je Ware ein Markt)
// ---------------------------------------------------------------------------

/** Anfänglicher Durchschnittspreis (Credits je Titanium), solange noch nicht gehandelt wurde; auch Wert von Titanium in der Kampfbewertung. */
export const MARKET_BASE_PRICE = 4;
/** Neue Angebote und Preisgrenzen nur innerhalb dieses Anteils um den Durchschnittspreis (0,5 = ±50 %). */
export const MARKET_PRICE_BAND = 0.5;
/** Gebühr auf den Credit-Betrag eines Handels; zahlt nur, wer ein wartendes Angebot annimmt. */
export const MARKET_FEE = 0.02;
/** Höchstzahl offener Angebote je Imperium. */
export const MARKET_MAX_OPEN_ORDERS = 10;
/** Anfänglicher Durchschnittspreis je Ware (Phase 89), solange auf diesem Markt noch nicht gehandelt wurde. */
export const MARKET_START_PRICE: Readonly<Record<TradeGood, number>> = { titanium: MARKET_BASE_PRICE, nexium: 100 };
/** Mindestmenge je Angebot bzw. Handel und Ware (≈ 400 Cr-Wert zum Startkurs). */
export const MARKET_MIN_ORDER: Readonly<Record<TradeGood, number>> = { titanium: 100, nexium: 4 };
/** Waren mit eigenem Markt, in Anzeigereihenfolge. */
export const TRADE_GOODS: readonly TradeGood[] = ['titanium', 'nexium'];
/** Laufzeit eines Angebots in Ticks (≈ 7 Tage beim Standardtakt von 30 s); danach kommt der Rest zurück. */
export const MARKET_ORDER_LIFETIME_TICKS = 20_160;
/** Ticks, über die der Durchschnittspreis (mengengewichtet) gebildet wird (≈ 1 Tag beim Standardtakt). */
export const MARKET_REFERENCE_TICKS = 2_880;
/**
 * Spanne des Durchschnittspreises um den Startpreis der Ware (Phase 166): halb bis doppelt. Ohne Eingriffe liegen die
 * Preise der KI in der Simulation darin (Titanium 2,0–4,0, Nexium 95–100).
 */
export const MARKET_REFERENCE_MIN_FACTOR = 0.5;
export const MARKET_REFERENCE_MAX_FACTOR = 2;
/** Höchste Änderung des Durchschnittspreises je Tick (Phase 166); vom Startpreis bis zum Doppelten dauert es damit mindestens 70 Ticks. */
export const MARKET_REFERENCE_MAX_CHANGE = 0.01;
/**
 * Das System kauft höchstens zu dem Kurs, der beim Startpreis × diesem Faktor gilt (Phase 166), auch wenn der
 * Durchschnittspreis höher liegt. Es zahlt damit immer weniger, als es an der unteren Grenze der Spanne verlangt.
 */
export const MARKET_SYSTEM_BUY_MAX_FACTOR = 1;
/** Anzahl Ticks, deren Handel die Spielersicht für den Kursverlauf enthält. */
export const MARKET_HISTORY_TICKS = 1000;
