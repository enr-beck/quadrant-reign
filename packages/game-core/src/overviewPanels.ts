/**
 * Auswertungen für optionale Panels der Kommandozentrale (Phase 120): Schutz & Bedrohung, Ressourcen-Prognose,
 * Ranglisten-Ausschnitt; Markt-Ticker seit Phase 121. Reine Auswertung der Spielersicht – keine Spielregel, ändert nichts. Texte liegen im Web.
 */
import { OVERVIEW_HISTORY_TREND_TICKS, OVERVIEW_MARKET_FLAT_SHARE, TRADE_GOODS, type OverviewPanelOptions } from './constants';
import { getBookLevels, getMarketPriceSeries } from './market';
import { getOverviewPanelOptions } from './overviewLayout';
import { getAnnexCost, getBuildingCost, getBuildingUpgradeCost, getResourceDeltaPerTick, getShipCost } from './modifiers';
import { checkAttackRules, checkQuadrantCorridor, contextFromView, getQuadrantCorridor, getSiegeStatus, isNewbieProtected } from './protection';
import { getAllianceRanking, getRanking, type AllianceRankingEntry, type RankingEntry } from './ranking';
import { getResearchCost, getResearchNexiumCost } from './research';
import { getPlannedResearchLevels, queueOf } from './queues';
import { isIncomingHostile } from './summary';
import type { EmpireId, Empire, Fleet, GameEvent, MarketOrder, PlayerView, QueueKind, QueuedOrder, Resources, SiegeStatus, TradeGood } from './types';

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
  /** Phase 128: per Aufklärung entdeckte Flotten im Anflug, die nächste Ankunft zuerst (immer gezeigt) */
  incoming: ThreatSpottedEvent[];
}

export type ThreatSpottedEvent = Extract<GameEvent, { type: 'THREAT_SPOTTED' }>;

/** Phase 128: entdeckte feindliche Flotten, die noch nicht angekommen sind, die nächste Ankunft zuerst. */
export function getIncomingThreats(view: Pick<PlayerView, 'events' | 'tick'>): ThreatSpottedEvent[] {
  return view.events
    .filter((e): e is ThreatSpottedEvent => e.type === 'THREAT_SPOTTED' && e.arrivalTick > view.tick)
    .sort((a, b) => a.arrivalTick - b.arrivalTick || a.id - b.id);
}

/** Einstellungen (Phase 123): Anzahl der feindlichen Aktionen, bemerkte Spionage mitzählen. */
export function getThreatOverview(view: PlayerView, options: OverviewPanelOptions['threats'] = getOverviewPanelOptions(null, 'threats')): ThreatOverview {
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
    .filter((e) => isIncomingHostile(e) && (options.spy || e.type !== 'SPY_INCIDENT'))
    .sort((a, b) => b.id - a.id)
    .slice(0, options.hostileCount);
  return {
    protectionTicksLeft: Math.max(0, self.protectedUntilTick - view.tick),
    siege: getSiegeStatus(view, self),
    corridor: getQuadrantCorridor(self.quadrants),
    attackableTargets,
    possibleAttackers,
    revenge,
    recentHostile,
    incoming: getIncomingThreats(view),
  };
}

/**
 * „Nur bei Gefahr zeigen“ (Phase 123): feindliche Aktionen stehen an, oder der Anfängerschutz ist vorbei und es gibt
 * Imperien, die angreifen dürften.
 */
export function isThreatened(overview: ThreatOverview): boolean {
  return overview.incoming.length > 0 || overview.recentHostile.length > 0 || (overview.protectionTicksLeft === 0 && overview.possibleAttackers > 0);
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
  /** nur bei „ganze Warteschlange“ (Phase 123): Anzahl der zusammengerechneten Einträge */
  entries?: number;
}

export interface ResourceForecast {
  perTick: Resources;
  /** je Warteschlange mit Einträgen der erste, in der Reihenfolge Quadranten, Einrichtungen, Schiffe, Forschung */
  queues: QueueForecastEntry[];
}

const FORECAST_KINDS: readonly QueueKind[] = ['annex', 'building', 'ship', 'research', 'upgrade'];
const RESOURCE_KEYS: readonly (keyof Resources)[] = ['credits', 'titanium', 'nexium'];

/** Kosten eines geplanten Auftrags beim Start (Forschung auf der Stufe nach laufender Forschung und den `index` Einträgen davor). */
function orderCost(empire: Empire, order: QueuedOrder, index = 0): Resources {
  switch (order.kind) {
    case 'building':
      return getBuildingCost(empire, order.building, order.count);
    case 'ship':
      return getShipCost(empire, order.shipType, order.count);
    case 'annex':
      return { credits: getAnnexCost(empire, order.count), titanium: 0, nexium: 0 };
    case 'research': {
      const planned = { ...empire, research: getPlannedResearchLevels(empire, index) };
      return { credits: getResearchCost(planned, order.research), titanium: 0, nexium: getResearchNexiumCost(planned, order.research) };
    }
    case 'upgrade':
      return { credits: 0, titanium: 0, nexium: getBuildingUpgradeCost(empire, order.building) };
  }
}

/**
 * Je Warteschlange der nächste Auftrag: Kosten und frühester Zeitpunkt, zu dem der heutige Vorrat plus die heutige
 * Änderung je Tick reicht. Jeder Auftrag wird für sich betrachtet; zusammen konkurrieren sie um dieselben Ressourcen.
 * Einstellungen (Phase 123): nur gewählte Warteschlangen; „ganze Warteschlange“ summiert die Kosten aller Einträge
 * (jeder zum heutigen Stand, Forschung Stufe für Stufe); „nur Fehlendes“ lässt bezahlbare Aufträge weg.
 */
export function getQueueForecast(empire: Empire, options: OverviewPanelOptions['forecast'] = getOverviewPanelOptions(null, 'forecast')): ResourceForecast {
  const perTick = getResourceDeltaPerTick(empire);
  const queues: QueueForecastEntry[] = [];
  for (const kind of FORECAST_KINDS) {
    if (!options.queues.includes(kind)) continue;
    const entries = queueOf(empire, kind);
    const entry = entries[0];
    if (!entry) continue;
    const { id: _id, ...order } = entry;
    const cost = options.wholeQueue
      ? entries.reduce<Resources>((sum, { id: _e, ...o }, i) => {
          const c = orderCost(empire, o, i);
          return { credits: sum.credits + c.credits, titanium: sum.titanium + c.titanium, nexium: sum.nexium + c.nexium };
        }, { credits: 0, titanium: 0, nexium: 0 })
      : orderCost(empire, order);
    const missing = { credits: 0, titanium: 0, nexium: 0 };
    let ticks: number | null = 0;
    for (const key of RESOURCE_KEYS) {
      missing[key] = Math.max(0, cost[key] - empire.resources[key]);
      if (missing[key] === 0) continue;
      if (perTick[key] <= 0) ticks = null;
      else if (ticks !== null) ticks = Math.max(ticks, Math.ceil(missing[key] / perTick[key]));
    }
    if (options.onlyMissing && ticks === 0) continue;
    queues.push({ kind, order, cost, missing, ticks, ...(options.wholeQueue ? { entries: entries.length } : {}) });
  }
  return { perTick, queues };
}

// ---------------------------------------------------------------------------
// Ranglisten-Ausschnitt
// ---------------------------------------------------------------------------

/** Ausschnitt um den eigenen Platz: `neighbours` je Seite, am Rand entsprechend mehr auf der anderen. */
function window<T>(list: readonly T[], own: number, neighbours: number): T[] {
  const size = 2 * neighbours + 1;
  const start = Math.max(0, Math.min(own - neighbours, list.length - size));
  return list.slice(start, start + size);
}

/** Plätze nach einem Wert (absteigend, bei Gleichstand nach ID); gleiche Werte teilen sich den Platz. */
function rankBy<T>(list: readonly T[], value: (x: T) => number, id: (x: T) => string | number): { item: T; rank: number }[] {
  const sorted = [...list].sort((a, b) => value(b) - value(a) || (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0));
  const result: { item: T; rank: number }[] = [];
  sorted.forEach((item, i) => {
    const prev = result[i - 1];
    result.push({ item, rank: prev && value(prev.item) === value(item) ? prev.rank : i + 1 });
  });
  return result;
}

/**
 * Eigener Platz mit Nachbarn (Phase 120). Einstellungen (Phase 123): Anzahl der Nachbarn, Wertung nach Punkten oder
 * Quadranten, nur Imperien, die ich jetzt angreifen darf (Plätze bleiben die der ganzen Rangliste).
 */
export function getRankingExcerpt(view: PlayerView, options: OverviewPanelOptions['ranking'] = getOverviewPanelOptions(null, 'ranking')): { entries: RankingEntry[]; total: number } {
  const byPoints = getRanking(view.empires);
  let ranking: RankingEntry[] = byPoints;
  if (options.by === 'quadrants') {
    ranking = rankBy(byPoints, (r) => r.empire.quadrants, (r) => r.empire.id).map(({ item, rank }, i, all) => ({
      ...item,
      rank,
      // Rückstand in Quadranten auf den Platz davor (0 an der Spitze und bei Gleichstand)
      behind: i === 0 ? 0 : all[i - 1]!.item.empire.quadrants - item.empire.quadrants,
    }));
  }
  const total = ranking.length;
  if (options.onlyAttackable) {
    const ctx = contextFromView(view);
    ranking = ranking.filter((r) => r.empire.id === view.playerId || checkAttackRules(ctx, r.empire.id).ok);
  }
  const own = Math.max(0, ranking.findIndex((r) => r.empire.id === view.playerId));
  return { entries: window(ranking, own, options.neighbours), total };
}

/**
 * Allianz-Rangliste im Panel (Phase 123): eigene Allianz mit Nachbarn, nach Punkten oder Quadranten; ohne Allianz
 * die Spitze. `ownId` ist die eigene Allianz (null ohne).
 */
export function getAllianceRankingExcerpt(
  view: PlayerView,
  options: OverviewPanelOptions['ranking'] = getOverviewPanelOptions(null, 'ranking'),
): { entries: AllianceRankingEntry[]; total: number; ownId: number | null } {
  let ranking = getAllianceRanking(view.alliances, view.empires);
  if (options.by === 'quadrants') ranking = rankBy(ranking, (r) => r.quadrants, (r) => r.alliance.id).map(({ item, rank }) => ({ ...item, rank }));
  const ownId = view.alliances.find((a) => a.members.includes(view.playerId))?.id ?? null;
  const own = Math.max(0, ranking.findIndex((r) => r.alliance.id === ownId));
  return { entries: window(ranking, own, options.neighbours), total: ranking.length, ownId };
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

/**
 * Je Ware Durchschnittspreis, Trend über den Kursverlauf, beste fremde Angebote und die eigenen offenen Angebote.
 * Einstellungen (Phase 123): gewählte Waren, Kursänderung über die letzten `changeTicks` Ticks oder den ganzen Verlauf.
 */
export function getMarketTicker(view: PlayerView, options: OverviewPanelOptions['market'] = getOverviewPanelOptions(null, 'market')): MarketTickerEntry[] {
  return TRADE_GOODS.filter((good) => (options.goods as readonly string[]).includes(good)).map((good) => {
    const market = view.markets[good];
    const series = getMarketPriceSeries(market);
    const from = options.changeTicks === 'all' ? 0 : Math.max(0, series.length - 1 - options.changeTicks);
    const first = series[from] ?? market.referencePrice;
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

// ---------------------------------------------------------------------------
// Flottenbewegungen und Verlauf (Phase 123)
// ---------------------------------------------------------------------------

/** Eigene Flotten nach den Einstellungen: Angriffe und/oder Spione, Rückflüge, sortiert nach Start (ID) oder Ankunft. */
export function filterFleets(fleets: readonly Fleet[], options: OverviewPanelOptions['fleets']): Fleet[] {
  const shown = fleets.filter((f) => options.missions.includes(f.mission ? 'spy' : 'attack') && (options.returning || f.phase === 'outbound'));
  return options.sort === 'arrival' ? [...shown].sort((a, b) => a.ticksLeft - b.ticksLeft || a.id - b.id) : shown;
}

/** Werte des Verlaufs im gewählten Zeitraum (die letzten `period` Ticks oder alle). */
export function getHistoryWindow<T>(values: readonly T[], period: number | 'all'): T[] {
  return period === 'all' ? [...values] : values.slice(-period);
}

/** Mittlere Änderung je Tick über die letzten OVERVIEW_HISTORY_TREND_TICKS Ticks (weniger, wenn der Verlauf kürzer ist); null unter zwei Werten. */
export function getHistoryTrend(values: readonly number[]): { perTick: number; ticks: number } | null {
  const ticks = Math.min(OVERVIEW_HISTORY_TREND_TICKS, values.length - 1);
  if (ticks < 1) return null;
  return { perTick: (values[values.length - 1]! - values[values.length - 1 - ticks]!) / ticks, ticks };
}
