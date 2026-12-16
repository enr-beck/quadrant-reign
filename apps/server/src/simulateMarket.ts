/**
 * Markt in der Simulation (Phase 142): gehandelte Menge je Ware und wie gut die Angebote der KI im Buch ausgeführt
 * werden (eingestellte Menge, davon von anderen angenommen, zurückgezogene Angebote), dazu der Durchschnittspreis am Ende.
 */
import { TRADE_GOODS, type EmpireId, type GameEvent, type GameState, type TradeGood, type TradeSide } from '@quadrant-reign/game-core';

/** Zähler der KI je Seite: eingestellte Angebote und Menge, davon angenommen, zurückgezogen, abgelaufen. */
export interface MarketSideStats {
  orders: number;
  placed: number;
  filled: number;
  cancelled: number;
  expired: number;
}

/** Kennzahlen eines Laufs je Ware. */
export interface MarketGoodStats {
  /** gehandelte Menge aller Imperien (jeder Handel einmal, beim Auslösenden gezählt) */
  traded: number;
  /** davon sofort von der KI ausgelöst */
  aiImmediate: number;
  ai: Record<TradeSide, MarketSideStats>;
  /** Durchschnittspreis am Ende */
  endPrice: number;
}

export type MarketStats = Record<TradeGood, MarketGoodStats>;

const emptySide = (): MarketSideStats => ({ orders: 0, placed: 0, filled: 0, cancelled: 0, expired: 0 });

export function emptyMarketStats(): MarketStats {
  return Object.fromEntries(TRADE_GOODS.map((g) => [g, { traded: 0, aiImmediate: 0, ai: { buy: emptySide(), sell: emptySide() }, endPrice: 0 }])) as MarketStats;
}

/** Zählt ein Ereignis; `isAi` sagt, ob das betroffene Imperium eine KI ist. */
export function collectMarketEvent(stats: MarketStats, e: GameEvent, isAi: (id: EmpireId) => boolean): void {
  if (e.type === 'MARKET_TRADE') {
    const m = stats[e.good];
    m.traded += e.amount;
    if (!isAi(e.empireId)) return;
    m.aiImmediate += e.amount;
    if (e.placed > 0) {
      m.ai[e.side].orders++;
      m.ai[e.side].placed += e.placed;
    }
  } else if (e.type === 'MARKET_FILL') {
    if (isAi(e.empireId)) stats[e.good].ai[e.side].filled += e.amount;
  } else if (e.type === 'MARKET_CANCELLED' || e.type === 'MARKET_EXPIRED') {
    if (isAi(e.empireId)) stats[e.good].ai[e.side][e.type === 'MARKET_CANCELLED' ? 'cancelled' : 'expired']++;
  }
}

export function collectMarketFinal(stats: MarketStats, state: GameState): void {
  for (const g of TRADE_GOODS) stats[g].endPrice = state.markets[g].referencePrice;
}

/** Durchschnitt je Seed, Ausführungsanteil = angenommene ÷ eingestellte Menge. */
export interface MarketSummary {
  traded: number;
  aiImmediate: number;
  ai: Record<TradeSide, MarketSideStats & { fillRate: number | null }>;
  endPrice: number;
}

export function summarizeMarket(runs: readonly MarketStats[]): Record<TradeGood, MarketSummary> {
  const avg = (f: (m: MarketStats) => number) => (runs.length ? runs.reduce((sum, r) => sum + f(r), 0) / runs.length : 0);
  const side = (g: TradeGood, s: TradeSide) => {
    const pick = (k: keyof MarketSideStats) => avg((m) => m[g].ai[s][k]);
    const placed = pick('placed');
    const filled = pick('filled');
    return { orders: pick('orders'), placed, filled, cancelled: pick('cancelled'), expired: pick('expired'), fillRate: placed > 0 ? filled / placed : null };
  };
  return Object.fromEntries(
    TRADE_GOODS.map((g) => [g, { traded: avg((m) => m[g].traded), aiImmediate: avg((m) => m[g].aiImmediate), ai: { buy: side(g, 'buy'), sell: side(g, 'sell') }, endPrice: avg((m) => m[g].endPrice) }]),
  ) as Record<TradeGood, MarketSummary>;
}

const num = (n: number) => Math.round(n).toLocaleString('de-DE');
const pct = (n: number | null) => (n === null ? '–' : `${(n * 100).toFixed(0)} %`);

export function formatMarketSummary(market: Record<TradeGood, MarketSummary>): string[] {
  const out = ['Markt (Durchschnitt je Seed): gehandelte Menge, davon sofort durch KI; KI-Angebote im Buch je Seite: Anzahl, Menge, angenommen, zurückgezogen, abgelaufen'];
  for (const g of TRADE_GOODS) {
    const m = market[g];
    out.push(`  ${g.padEnd(9)} gehandelt ${num(m.traded).padStart(10)}   sofort KI ${num(m.aiImmediate).padStart(10)}   Preis am Ende ${m.endPrice.toFixed(2)}`);
    for (const s of ['buy', 'sell'] as const) {
      const a = m.ai[s];
      out.push(
        `    ${(s === 'buy' ? 'Kauf' : 'Verkauf').padEnd(8)} ${num(a.orders).padStart(6)} Angebote ${num(a.placed).padStart(10)} eingestellt ${num(a.filled).padStart(10)} angenommen (${pct(a.fillRate)})   ` +
          `${num(a.cancelled).padStart(5)} zurückgezogen ${num(a.expired).padStart(4)} abgelaufen`,
      );
    }
  }
  return out;
}
