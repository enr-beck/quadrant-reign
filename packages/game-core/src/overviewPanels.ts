/**
 * Auswertungen für optionale Panels der Kommandozentrale (Phase 120): Schutz & Bedrohung, Ressourcen-Prognose,
 * Ranglisten-Ausschnitt; Markt-Ticker seit Phase 121. Reine Auswertung der Spielersicht – keine Spielregel, ändert nichts. Texte liegen im Web.
 */
import { OVERVIEW_HOSTILE_EVENTS, OVERVIEW_MARKET_FLAT_SHARE, OVERVIEW_RANKING_NEIGHBOURS, TRADE_GOODS } from './constants';
import { getBookLevels, getMarketPriceSeries } from './market';
import { getAnnexCost, getBuildingCost, getResourceDeltaPerTick, getShipCost } from './modifiers';
import { checkAttackRules, checkQuadrantCorridor, contextFromView, getQuadrantCorridor, getSiegeStatus, isNewbieProtected } from './protection';
import { getRanking, type RankingEntry } from './ranking';
import { getResearchCost, getResearchNexiumCost } from './research';
import { getPlannedResearchLevels } from './queues';
import { isIncomingHostile } from './summary';
import type { EmpireId, Empire, GameEvent, MarketOrder, PlayerView, QueueKind, QueuedOrder, Resources, SiegeStatus, TradeGood } from './types';

// ---------------------------------------------------------------------------
// Schutz & Bedrohung
// ---------------------------------------------------------------------------

export interface ThreatOverview {
  /** Restliche Ticks des Anfängerschutzes (0 = keiner) */
  protectionTicksLeft: number;
  siege: SiegeStatus;
  /** Quadrantenbereich möglicher Ziele (einschließlich der Grenzen) */
  corridor: { min: number; max: number };
  /** Imperien, die ich jetzt angreifen darf (Schutz, Korridor, Racherecht, Wartezeit) */
  attackableTargets: number;
  /** Imperien ohne Anfängerschutz, in deren Korridor ich liege (mein eigener Schutz zählt nicht mit) */
  possibleAttackers: number;
  /** Offene Racherechte, das kürzeste zuerst */
  revenge: { targetId: EmpireId; ticksLeft: number }[];
  /** Letzte Angriffe und bemerkte Spionage gegen mich, neueste zuerst */
  recentHostile: GameEvent[];
}

export function getThreatOverview(view: PlayerView): ThreatOverview {
  const self = view.self;
  const ctx = contextFromView(view);
  let attackableTargets = 0;
  let possibleAttackers = 0;
  for (const other of Object.values(view.empires)) {
    if (other.id === self.id) continue;
    if (checkAttackRules(ctx, other.id).ok) attackableTargets += 1;
    if (!isNewbieProtected(view, other) && checkQuadrantCorridor(other.quadrants, self.quadrants).ok) possibleAttackers += 1;
  }
  const revenge = Object.entries(self.revengeUntilByTarget)
    .flatMap(([targetId, until]) => (until !== undefined && until > view.tick ? [{ targetId, ticksLeft: until - view.tick }] : []))
    .sort((a, b) => a.ticksLeft - b.ticksLeft || a.targetId.localeCompare(b.targetId));
  const recentHostile = view.events
    .filter(isIncomingHostile)
    .sort((a, b) => b.id - a.id)
    .slice(0, OVERVIEW_HOSTILE_EVENTS);
  return {
    protectionTicksLeft: Math.max(0, self.protectedUntilTick - view.tick),
    siege: getSiegeStatus(view, self),
    corridor: getQuadrantCorridor(self.quadrants),
    attackableTargets,
    possibleAttackers,
    revenge,
    recentHostile,
  };
}

// ---------------------------------------------------------------------------
// Ressourcen-Prognose
// ---------------------------------------------------------------------------

export interface QueueForecastEntry {
  kind: QueueKind;
  /** nächster geplanter Auftrag dieser Warteschlange */
  order: QueuedOrder;
  cost: Resources;
  /** was bis zu den Kosten fehlt (0 je Rohstoff, wenn genug da ist) */
  missing: Resources;
  /** frühestens bezahlbar in n Ticks (0 = jetzt); null, wenn ein fehlender Rohstoff nicht zunimmt */
  ticks: number | null;
}

export interface ResourceForecast {
  perTick: Resources;
  /** je Warteschlange mit Einträgen der erste, in der Reihenfolge Quadranten, Einrichtungen, Schiffe, Forschung */
  queues: QueueForecastEntry[];
}

const FORECAST_KINDS: readonly QueueKind[] = ['annex', 'building', 'ship', 'research'];
const RESOURCE_KEYS: readonly (keyof Resources)[] = ['credits', 'titanium', 'nexium'];

/** Kosten eines geplanten Auftrags beim Start (Forschung auf der Stufe nach laufender Forschung). */
function orderCost(empire: Empire, order: QueuedOrder): Resources {
  switch (order.kind) {
    case 'building':
      return getBuildingCost(empire, order.building, order.count);
    case 'ship':
      return getShipCost(empire, order.shipType, order.count);
    case 'annex':
      return { credits: getAnnexCost(empire, order.count), titanium: 0, nexium: 0 };
    case 'research': {
      const planned = { ...empire, research: getPlannedResearchLevels(empire, 0) };
      return { credits: getResearchCost(planned, order.research), titanium: 0, nexium: getResearchNexiumCost(planned, order.research) };
    }
  }
}

/**
 * Je Warteschlange der nächste Auftrag: Kosten und frühester Zeitpunkt, zu dem der heutige Vorrat plus die heutige
 * Änderung je Tick reicht. Jeder Auftrag wird für sich betrachtet; zusammen konkurrieren sie um dieselben Ressourcen.
 */
export function getQueueForecast(empire: Empire): ResourceForecast {
  const perTick = getResourceDeltaPerTick(empire);
  const queues: QueueForecastEntry[] = [];
  for (const kind of FORECAST_KINDS) {
    const entry = empire.queues[kind][0];
    if (!entry) continue;
    const { id: _id, ...order } = entry;
    const cost = orderCost(empire, order);
    const missing = { credits: 0, titanium: 0, nexium: 0 };
    let ticks: number | null = 0;
    for (const key of RESOURCE_KEYS) {
      missing[key] = Math.max(0, cost[key] - empire.resources[key]);
      if (missing[key] === 0) continue;
      if (perTick[key] <= 0) ticks = null;
      else if (ticks !== null) ticks = Math.max(ticks, Math.ceil(missing[key] / perTick[key]));
    }
    queues.push({ kind, order, cost, missing, ticks });
  }
  return { perTick, queues };
}

// ---------------------------------------------------------------------------
// Ranglisten-Ausschnitt
// ---------------------------------------------------------------------------

/** Eigener Platz mit bis zu OVERVIEW_RANKING_NEIGHBOURS Nachbarn je Seite; am Rand entsprechend mehr auf der anderen. */
export function getRankingExcerpt(view: PlayerView): { entries: RankingEntry[]; total: number } {
  const ranking = getRanking(view.empires);
  const own = ranking.findIndex((r) => r.empire.id === view.playerId);
  const size = 2 * OVERVIEW_RANKING_NEIGHBOURS + 1;
  const start = Math.max(0, Math.min(own - OVERVIEW_RANKING_NEIGHBOURS, ranking.length - size));
  return { entries: ranking.slice(start, start + size), total: ranking.length };
}

// ---------------------------------------------------------------------------
// Markt-Ticker (Phase 121)
// ---------------------------------------------------------------------------

export type MarketTrend = 'up' | 'down' | 'flat';

export interface MarketTickerEntry {
  good: TradeGood;
  /** Durchschnittspreis in Credits je Einheit */
  referencePrice: number;
  /** Kursänderung vom ältesten Wert des Verlaufs bis jetzt (Anteil, z. B. 0.05 = +5 %) */
  change: number;
  trend: MarketTrend;
  /** höchstes fremdes Kaufangebot bzw. niedrigstes fremdes Verkaufsangebot (Hundertstel Credits); null ohne Angebot */
  bestBuyCents: number | null;
  bestSellCents: number | null;
  ownOrders: MarketOrder[];
}

/** Je Ware Durchschnittspreis, Trend über den Kursverlauf, beste fremde Angebote und die eigenen offenen Angebote. */
export function getMarketTicker(view: PlayerView): MarketTickerEntry[] {
  return TRADE_GOODS.map((good) => {
    const market = view.markets[good];
    const series = getMarketPriceSeries(market);
    const first = series[0] ?? market.referencePrice;
    const last = series[series.length - 1] ?? market.referencePrice;
    const change = first > 0 ? (last - first) / first : 0;
    const trend: MarketTrend = Math.abs(change) < OVERVIEW_MARKET_FLAT_SHARE ? 'flat' : change > 0 ? 'up' : 'down';
    return {
      good,
      referencePrice: market.referencePrice,
      change,
      trend,
      bestBuyCents: getBookLevels(market.offers, 'buy')[0]?.priceCents ?? null,
      bestSellCents: getBookLevels(market.offers, 'sell')[0]?.priceCents ?? null,
      ownOrders: market.ownOrders,
    };
  });
}
