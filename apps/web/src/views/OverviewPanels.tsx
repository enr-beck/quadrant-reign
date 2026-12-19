/**
 * Optionale Panels der Kommandozentrale (Phase 120), anfangs ausgeblendet und unter „Anordnen“ einzublenden:
 * Leerlauf, Schutz & Bedrohung, Ressourcen-Prognose, Ranglisten-Ausschnitt, Notizen.
 * Die Auswertungen kommen aus game-core; hier nur Anzeige.
 */
import {
  BUILDING_UPGRADE_TICKS,
  EMPIRE_NOTES_MAX_LENGTH,
  areAllied,
  getAllianceRankingExcerpt,
  getAnnexTicks,
  getOrderExpiryTick,
  getBuildingTicks,
  getMarketTicker,
  getRecentEvents,
  getResearchDuration,
  getShipBuildTicks,
  getVisibleIdleWarnings,
  type OverviewPanelOptions,
  getQueueForecast,
  getRankingExcerpt,
  getThreatOverview,
  type Empire,
  type IdleWarning,
  type MarketTrend,
  type PlayerView,
  type QueuedOrder,
  type Resources,
} from '@quadrant-reign/game-core';
import { useEffect, useRef, useState } from 'react';
import { Meter, Num, Panel } from '../components/ui';
import { workSummary } from '../components/InProgress';
import { Emblem } from '../components/Emblem';
import { AllianceTag } from '../components/AllianceTag';
import { EventIcon } from '../components/EventIcon';
import { Amount, IconText } from '../components/Icon';
import { rankingRowClass } from '../components/rankingRow';
import { SiegeBadge, siegeNameClass } from '../components/SiegeBadge';
import { describeEvent, eventTone, hasReportDetails, reasonText } from '../game/text';
import { clearLegacyNotes, loadLegacyNotes, NOTES_SAVE_DELAY_MS, parseNoteChecklist, toggleNoteChecklist } from '../game/overviewNotes';
import { finishEstimate, tickTimeEstimate } from '../game/progress';
import { browserStorage, type GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { I18n } from '../i18n/i18n';
import { routeHash } from '../route';
import type { Navigate, TabId } from '../tabs';

/** Ansicht, in der sich eine Leerlauf-Warnung beheben lässt. */
const IDLE_TAB: Record<IdleWarning['kind'], TabId> = {
  overCapacity: 'shipyard',
  buildIdle: 'quadrants',
  noFreeSlots: 'quadrants',
  researchIdle: 'research',
  shipyardIdle: 'shipyard',
};

/**
 * Leerlauf-Warnungen: was gerade brachliegt, je Zeile mit Sprung in die passende Ansicht.
 * Einstellungen (Phase 122): Warnungen einzeln abschaltbar, Werft erst ab freier Kapazität, kompakt als Zeile von Knöpfen.
 */
export function IdlePanel({ empire, options, navigate }: { empire: Empire; options: OverviewPanelOptions['idle']; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.overview.idle;
  const short = m.overview.settings.values.warnings;
  const text = (w: IdleWarning): string => {
    switch (w.kind) {
      case 'overCapacity':
        return t.overCapacity(fmt(w.excess));
      case 'buildIdle':
        return t.buildIdle(fmt(w.freeSlots));
      case 'noFreeSlots':
        return t.noFreeSlots;
      case 'researchIdle':
        return t.researchIdle;
      case 'shipyardIdle':
        return t.shipyardIdle(fmt(w.freeCapacity));
    }
  };
  const count = (w: IdleWarning): number | null => (w.kind === 'overCapacity' ? w.excess : w.kind === 'buildIdle' ? w.freeSlots : w.kind === 'shipyardIdle' ? w.freeCapacity : null);
  const warnings = getVisibleIdleWarnings(empire, options);
  return (
    <Panel title={t.title} className="idle-panel">
      {options.compact && warnings.length > 0 ? (
        <ul className="idle-chips" aria-label={t.title}>
          {warnings.map((w) => {
            const n = count(w);
            return (
              <li key={w.kind} data-warning={w.kind}>
                <button type="button" className={w.kind === 'overCapacity' ? 'bad' : undefined} title={text(w)} aria-label={t.goLabel(text(w))} onClick={() => navigate(IDLE_TAB[w.kind])}>
                  {short[w.kind]}
                  {n !== null && <span className="dim"> {fmt(n)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="list idle-list">
          {warnings.map((w) => (
            <li key={w.kind} className={w.kind === 'overCapacity' ? 'bad' : undefined} data-warning={w.kind}>
              <span>{text(w)}</span>
              <button type="button" aria-label={t.goLabel(text(w))} onClick={() => navigate(IDLE_TAB[w.kind])}>
                {t.go}
              </button>
            </li>
          ))}
          {warnings.length === 0 && <li className="dim">{t.empty}</li>}
        </ul>
      )}
    </Panel>
  );
}

/**
 * Letzte Ereignisse (Einstellungen seit Phase 122): Anzahl, Arten, Zeitangabe (Tick, „vor X Ticks“, online Uhrzeit)
 * und die Markierung der Ereignisse seit dem letzten Besuch (`seenTick`).
 */
export function RecentPanel({ game, options, seenTick }: { game: GameApi; options: OverviewPanelOptions['recent']; seenTick: number | null }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.overview;
  const { view, online } = game;
  const events = getRecentEvents(view.events, options);
  const time = (tick: number) => {
    const ago = Math.max(0, view.tick - tick);
    const at = options.time === 'clock' && online ? tickTimeEstimate(tick, view.tick, online.nextTickAt, online.tickIntervalMs) : null;
    if (at !== null) return <span className="tick" title={t.settings.agoTitle(fmt(ago), fmt(tick))}>{fmtTime(at)}</span>;
    if (options.time === 'tick') return <span className="tick">T{tick}</span>;
    return <span className="tick" title={t.settings.agoTitle(fmt(ago), fmt(tick))}>{t.settings.ago(fmt(ago))}</span>;
  };
  return (
    <Panel title={t.recent}>
      <ul className="list events">
        {events.map((ev) => {
          const fresh = options.highlightNew && seenTick !== null && ev.tick > seenTick;
          return (
            <li key={ev.id} className={[eventTone(ev), fresh ? 'event-new' : undefined].filter(Boolean).join(' ') || undefined}>
              {time(ev.tick)} <EventIcon event={ev} />{' '}
              {hasReportDetails(ev) ? <a href={routeHash('reports', String(ev.id))}>{describeEvent(i18n, view, ev)}</a> : describeEvent(i18n, view, ev)}
              {fresh && <span className="new-mark">{t.settings.newMark}</span>}
            </li>
          );
        })}
        {events.length === 0 && <li className="dim">{options.kinds.length === 0 ? t.settings.noneSelected : t.noEvents}</li>}
      </ul>
    </Panel>
  );
}

interface QueueItem {
  label: string;
  ticksLeft: number;
  totalTicks: number;
}

/**
 * Laufende Aufträge nach Art gruppiert (Feedback #25); leere Gruppen entfallen; in breiten Plätzen nebeneinander.
 * Einstellungen (Phase 122): Gruppen, kompakt (nur der erste Auftrag je Gruppe), Ende als Uhrzeit (online), Fortschrittsbalken.
 */
export function QueueOverviewPanel({ game, options }: { game: GameApi; options: OverviewPanelOptions['queue'] }) {
  const i18n = useI18n();
  const { m, fmt, fmtTime } = i18n;
  const t = m.overview;
  const e = game.view.self;
  const online = game.online;
  const all: readonly (readonly [OverviewPanelOptions['queue']['groups'][number], QueueItem[]])[] = [
    ['quadrants', e.annexQueue.map((o) => ({ label: m.queue.annexEntry(fmt(o.count)), ticksLeft: o.ticksLeft, totalTicks: Math.max(getAnnexTicks(e), o.ticksLeft) }))],
    [
      'buildings',
      [
        ...e.buildQueue.map((o) => ({ label: m.common.countOf(fmt(o.count), m.buildings[o.building]), ticksLeft: o.ticksLeft, totalTicks: Math.max(getBuildingTicks(e, o.building), o.ticksLeft) })),
        // Ausbauten (Phase 146) gehören zu den Einrichtungen
        ...(e.upgradeQueue ?? []).map((o) => ({ label: m.quadrants.upgrades.entry(m.buildings[o.building], fmt(o.level)), ticksLeft: o.ticksLeft, totalTicks: Math.max(BUILDING_UPGRADE_TICKS, o.ticksLeft) })),
      ],
    ],
    ['ships', e.shipQueue.map((o) => ({ label: m.common.countOf(fmt(o.count), m.ships[o.shipType]), ticksLeft: o.ticksLeft, totalTicks: Math.max(getShipBuildTicks(e, o.shipType), o.ticksLeft) }))],
    ['research', e.activeResearch ? [{ label: m.research[e.activeResearch.research].name, ticksLeft: e.activeResearch.ticksLeft, totalTicks: Math.max(getResearchDuration(e, e.activeResearch.research), e.activeResearch.ticksLeft) }] : []],
  ];
  const groups = all.filter(([group, items]) => options.groups.includes(group) && items.length > 0);
  const time = (item: QueueItem) => {
    const eta = options.endTime === 'clock' && online ? finishEstimate(item.ticksLeft, online.nextTickAt, online.tickIntervalMs) : null;
    return eta !== null ? m.inProgress.finishAt(fmtTime(eta)) : m.common.ticksLeft(fmt(item.ticksLeft));
  };
  return (
    <Panel title={t.queue} summary={workSummary(i18n, groups.flatMap(([, items]) => items))}>
      <div className="queue-groups">
        {groups.map(([group, items]) => {
          const shown = options.compact ? items.slice(0, 1) : items;
          return (
            <div className="queue-group" key={group}>
              <h3 className="kv-group">{t.queueGroups[group]}</h3>
              <ul className="list" aria-label={t.queueGroups[group]}>
                {shown.map((item, i) => (
                  <li key={i}>
                    {item.label} <span className="dim">– {time(item)}</span>
                    {options.progress && <Meter value={Math.max(0, item.totalTicks - item.ticksLeft)} max={item.totalTicks} label={m.inProgress.progress(item.label)} />}
                  </li>
                ))}
                {shown.length < items.length && <li className="dim">{t.settings.more(fmt(items.length - shown.length))}</li>}
              </ul>
            </div>
          );
        })}
      </div>
      {groups.length === 0 && (
        <ul className="list">
          <li className="dim">{t.noQueue}</li>
        </ul>
      )}
    </Panel>
  );
}

/** Schutz, Angriffs-Status, Größenkorridor, Racherechte und die letzten feindlichen Aktionen. */
export function ThreatsPanel({ view, options, navigate }: { view: PlayerView; options: OverviewPanelOptions['threats']; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.overview.threats;
  const o = getThreatOverview(view, options);
  const name = (id: string) => view.empires[id]?.name ?? id;
  const show = (section: OverviewPanelOptions['threats']['sections'][number]) => options.sections.includes(section);
  return (
    <Panel title={t.title} className="threats-panel">
      {o.incoming.length > 0 && (
        <>
          <h3 className="kv-group threat-incoming-title">⚠ {t.incoming}</h3>
          <ul className="list threat-incoming" data-testid="threats-incoming">
            {o.incoming.map((e) => {
              const ticks = e.arrivalTick - view.tick;
              return (
                <li key={e.id} className="bad">
                  <strong>{e.mission ? m.threatNotice.spies(name(e.attackerId), m.missions[e.mission]) : m.threatNotice.attack(name(e.attackerId))}</strong>{' '}
                  <span className="dim">{ticks <= 1 ? m.threatNotice.arrivalNext(fmt(e.arrivalTick)) : m.threatNotice.arrival(fmt(e.arrivalTick), fmt(ticks))}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {show('status') && (
      <ul className="list">
        <li className={o.protectionTicksLeft > 0 ? 'good' : undefined}>{o.protectionTicksLeft > 0 ? t.protection(fmt(o.protectionTicksLeft)) : t.noProtection}</li>
        <li>
          <span className="dim">{m.galaxy.siege}:</span> <SiegeBadge status={o.siege} />
        </li>
        <li>{Number.isFinite(o.corridor.max) ? t.corridor(fmt(o.corridor.min), fmt(o.corridor.max)) : t.corridorOpen(fmt(o.corridor.min))}</li>
        <li>{t.attackable(fmt(o.attackableTargets))}</li>
        <li>{t.attackers(fmt(o.possibleAttackers))}</li>
      </ul>
      )}
      {show('revenge') && o.revenge.length > 0 && (
        <>
          <h3 className="kv-group">{t.revenge}</h3>
          <ul className="list" title={m.galaxy.revengeTitle}>
            {o.revenge.map((r) => (
              <li key={r.targetId}>
                {name(r.targetId)} <span className="dim">{m.galaxy.revenge(fmt(r.ticksLeft))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {show('hostile') && (
      <>
      <h3 className="kv-group">{t.hostile}</h3>
      <ul className="list events">
        {o.recentHostile.map((ev) => (
          <li key={ev.id} className={eventTone(ev)}>
            <span className="tick">T{ev.tick}</span> <EventIcon event={ev} />{' '}
            {hasReportDetails(ev) ? <a href={routeHash('reports', String(ev.id))}>{describeEvent(i18n, view, ev)}</a> : describeEvent(i18n, view, ev)}
          </li>
        ))}
        {o.recentHostile.length === 0 && <li className="dim">{t.noHostile}</li>}
      </ul>
      </>
      )}
      <button type="button" onClick={() => navigate('galaxy')}>{t.open}</button>
    </Panel>
  );
}

function orderLabel({ m, fmt }: I18n, order: QueuedOrder): string {
  switch (order.kind) {
    case 'building':
      return m.common.countOf(fmt(order.count), m.buildings[order.building]);
    case 'ship':
      return m.common.countOf(fmt(order.count), m.ships[order.shipType]);
    case 'annex':
      return m.queue.annexEntry(fmt(order.count));
    case 'research':
      return m.research[order.research].name;
    case 'upgrade':
      return m.queue.upgradeEntry(m.buildings[order.building]);
  }
}

const RESOURCES: readonly (keyof Resources)[] = ['credits', 'titanium', 'nexium'];

/** Änderung je Tick und je Warteschlange, wann der nächste geplante Auftrag frühestens bezahlbar ist. */
export function ForecastPanel({ empire, options }: { empire: Empire; options: OverviewPanelOptions['forecast'] }) {
  const i18n = useI18n();
  const { m, fmt, fmtShort } = i18n;
  const t = m.overview.forecast;
  const { perTick, queues } = getQueueForecast(empire, options);
  const showNexium = empire.resources.nexium > 0 || empire.buildings.refinery > 0 || perTick.nexium !== 0;
  // Einstellungen (Phase 123): nur gewählte Rohstoffe in Tabelle und Kosten
  const shown = RESOURCES.filter((r) => (r !== 'nexium' || showNexium) && options.resources.includes(r));
  const perTickText = (v: number) => (v < 0 ? m.common.perTickLoss : m.common.perTick)(fmtShort(Math.abs(v)));
  return (
    <Panel title={t.title} className="forecast-panel">
      <table className="kv" aria-label={t.title}>
        <tbody>
          {shown.map((r) => (
            <tr key={r}>
              <th><IconText name={r}>{m.common[r]}</IconText></th>
              <td><Num value={empire.resources[r]} /></td>
              <td className={perTick[r] < 0 ? 'bad' : 'dim'}>{perTickText(perTick[r])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="kv-group">{t.next}</h3>
      <ul className="list forecast-list">
        {queues.map((q) => (
          <li key={q.kind} data-queue={q.kind}>
            <span className="dim">{m.overview.queueGroups[q.kind === 'building' ? 'buildings' : q.kind === 'ship' ? 'ships' : q.kind === 'annex' ? 'quadrants' : 'research']}:</span>{' '}
            <strong>{orderLabel(i18n, q.order)}</strong>
            {q.entries !== undefined && q.entries > 1 && <span className="dim"> {t.wholeQueue(fmt(q.entries - 1))}</span>}{' '}
            <span className="forecast-cost">
              {RESOURCES.filter((r) => q.cost[r] > 0 && options.resources.includes(r)).map((r) => (
                <span key={r} className={q.missing[r] > 0 ? 'bad' : undefined}>
                  <Amount resource={r} value={q.cost[r]} />{' '}
                </span>
              ))}
            </span>
            <span className={q.ticks === 0 ? 'good' : q.ticks === null ? 'bad' : 'dim'}>
              {q.ticks === 0 ? t.now : q.ticks === null ? t.never : t.inTicks(fmt(q.ticks))}
            </span>
          </li>
        ))}
        {queues.length === 0 && <li className="dim">{t.noQueue}</li>}
      </ul>
      {queues.length > 1 && <p className="dim small">{t.hint}</p>}
    </Panel>
  );
}

/**
 * Eigener Platz mit Nachbarn und Sprung zur Rangliste. Einstellungen (Phase 123): Anzahl der Nachbarn, Wertung nach
 * Punkten oder Quadranten, nur angreifbare Imperien, Imperien oder Allianzen.
 */
export function RankingPanel({ view, options, navigate }: { view: PlayerView; options: OverviewPanelOptions['ranking']; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.overview.rankingExcerpt;
  const byQuadrants = options.by === 'quadrants';
  const valueHeader = byQuadrants ? t.quadrants : t.points;
  if (options.scope === 'alliances') {
    const { entries, total, ownId } = getAllianceRankingExcerpt(view, options);
    return (
      <Panel title={t.title} className="ranking-panel">
        <p className="dim small">{t.captionAlliances(fmt(total))}</p>
        {entries.length === 0 ? (
          <p className="dim">{t.noAlliances}</p>
        ) : (
          <table className="ranking-excerpt" aria-label={t.title}>
            <thead>
              <tr>
                <th className="num">{t.rank}</th>
                <th>{t.alliance}</th>
                <th className="num">{valueHeader}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((a) => {
                const own = a.alliance.id === ownId;
                return (
                  <tr key={a.alliance.id} className={own ? 'highlight' : undefined} aria-current={own ? 'true' : undefined}>
                    <td className="num rank">{fmt(a.rank)}.</td>
                    <td>
                      [{a.alliance.tag}] {a.alliance.name} <span className="dim small">{t.members(fmt(a.members))}</span>
                      {own && <span className="tag">{t.ownAlliance}</span>}
                    </td>
                    <td className="num"><Num value={byQuadrants ? a.quadrants : a.points} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <button type="button" onClick={() => navigate('ranking')}>{t.open}</button>
      </Panel>
    );
  }
  const { entries, total } = getRankingExcerpt(view, options);
  return (
    <Panel title={t.title} className="ranking-panel">
      {/* Kleine Tabelle ohne Kartenansicht: drei kurze Spalten passen auch auf schmale Bildschirme */}
      <p className="dim small">{options.onlyAttackable ? t.captionAttackable(fmt(total)) : t.caption(fmt(total))}</p>
      <table className="ranking-excerpt" aria-label={t.title}>
        <thead>
          <tr>
            <th className="num">{t.rank}</th>
            <th>{t.empire}</th>
            <th className="num">{valueHeader}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ rank, empire: e, points }) => {
            const own = e.id === view.playerId;
            const ally = !own && areAllied(view, view.playerId, e.id);
            return (
              <tr key={e.id} className={rankingRowClass(own, ally)} aria-current={own ? 'true' : undefined}>
                <td className="num rank">{fmt(rank)}.</td>
                <td>
                  <Emblem emblem={e.emblem} size={20} /> <span className={siegeNameClass(e.siege)}>{e.name}</span>
                  <AllianceTag view={view} empireId={e.id} />
                  {own && <span className="tag">{t.you}</span>}
                  {ally && <span className="tag">{m.ranking.ally}</span>}
                </td>
                <td className="num"><Num value={byQuadrants ? e.quadrants : points} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" onClick={() => navigate('ranking')}>{t.open}</button>
    </Panel>
  );
}

const TREND_ARROW: Record<MarketTrend, string> = { up: '▲', down: '▼', flat: '▶' };

/** Markt-Ticker (Phase 121): je Ware Kurs mit Trend, beste fremde Angebote und eigene offene Angebote. */
export function MarketPanel({ view, options, navigate }: { view: PlayerView; options: OverviewPanelOptions['market']; navigate: Navigate }) {
  const { m, fmt, fmtPrice, fmtPct } = useI18n();
  const t = m.overview.marketTicker;
  const cents = (v: number | null) => (v === null ? t.none : `${fmtPrice(v / 100)} Cr`);
  const ticker = getMarketTicker(view, options);
  return (
    <Panel title={t.title} className="market-panel">
      {ticker.map((g) => {
        const change = `${g.change > 0 ? '+' : ''}${fmtPct(g.change)}`;
        return (
          <section key={g.good} className="market-ticker" data-good={g.good}>
            <h3 className="kv-group"><IconText name={g.good}>{m.common[g.good]}</IconText></h3>
            <table className="kv" aria-label={m.common[g.good]}>
              <tbody>
                <tr>
                  <th>{t.average}</th>
                  <td>{fmtPrice(g.referencePrice)} Cr</td>
                  <td className={g.trend === 'up' ? 'good' : g.trend === 'down' ? 'bad' : 'dim'} title={t.trendLabel(t.trend[g.trend], change)} aria-label={t.trendLabel(t.trend[g.trend], change)}>
                    {TREND_ARROW[g.trend]} {change}
                  </td>
                </tr>
                <tr><th title={t.bestBuyTitle}>{t.bestBuy}</th><td colSpan={2}>{cents(g.bestBuyCents)}</td></tr>
                <tr><th title={t.bestSellTitle}>{t.bestSell}</th><td colSpan={2}>{cents(g.bestSellCents)}</td></tr>
              </tbody>
            </table>
            {options.ownOrders && g.ownOrders.length > 0 && (
              <ul className="list" aria-label={t.own}>
                {g.ownOrders.map((o) => (
                  <li key={o.id}>
                    {t.ownEntry(m.market.ownSide[o.side], fmt(o.remaining), fmtPrice(o.priceCents / 100))} <span className="dim">· {t.expires(fmt(getOrderExpiryTick(o)))}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {options.ownOrders && ticker.every((g) => g.ownOrders.length === 0) && <p className="dim">{t.noOwn}</p>}
      <button type="button" onClick={() => navigate('market')}>{t.open}</button>
    </Panel>
  );
}

/**
 * Notizen am Imperium (Phase 121, Aktion SET_NOTES): Entwurf im Feld, gespeichert nach einer kurzen Pause, beim
 * Verlassen des Felds und beim Schließen des Panels. Notizen aus 0.93.0 im Browser werden einmalig übernommen.
 */
/** Zeilen des Notizfelds je Einstellung „Höhe“ (Phase 123) */
const NOTES_ROWS: Record<OverviewPanelOptions['notes']['height'], number> = { small: 3, medium: 6, large: 12 };

export function NotesPanel({ game, options }: { game: GameApi; options: OverviewPanelOptions['notes'] }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.overview.notes;
  const saved = game.view.self.notes ?? '';
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editing = useRef(false);
  const pending = useRef<string | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = pending.current;
    pending.current = null;
    if (text === null || text === (gameRef.current.view.self.notes ?? '')) return;
    const result = gameRef.current.dispatch({ type: 'SET_NOTES', empireId: gameRef.current.view.playerId, text });
    setError(result.ok ? null : reasonText(i18n, result));
  };

  // Gespeicherter Stand (z. B. aus einem anderen Tab oder Gerät) ersetzt den Entwurf, solange nicht getippt wird
  useEffect(() => {
    if (!editing.current && pending.current === null) setDraft(saved);
  }, [saved]);

  // Einmalig: Notizen aus dem Browser (0.93.0) ins Imperium übernehmen, solange es noch keine hat
  useEffect(() => {
    const legacy = loadLegacyNotes(browserStorage());
    if (legacy === '') return;
    if ((gameRef.current.view.self.notes ?? '') === '') {
      const text = legacy.slice(0, EMPIRE_NOTES_MAX_LENGTH);
      if (!gameRef.current.dispatch({ type: 'SET_NOTES', empireId: gameRef.current.view.playerId, text }).ok) return;
      setDraft(text);
    }
    clearLegacyNotes(browserStorage());
  }, []);

  // Beim Schließen des Panels (Ansicht gewechselt, ausgeblendet) nichts verlieren
  useEffect(() => flush, []);

  const change = (text: string) => {
    setDraft(text);
    pending.current = text;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, NOTES_SAVE_DELAY_MS);
  };

  // Checkliste (0.97.1): Zeilen „- [ ] …“ erscheinen unter dem Feld zum Abhaken; ein Haken ändert die Zeile und speichert sofort
  const checklist = parseNoteChecklist(draft);
  const toggle = (line: number) => {
    const text = toggleNoteChecklist(draft, line);
    setDraft(text);
    pending.current = text;
    flush();
  };

  return (
    <Panel title={t.title} className="notes-panel">
      <textarea
        className="overview-notes"
        aria-label={t.label}
        placeholder={t.placeholder}
        maxLength={EMPIRE_NOTES_MAX_LENGTH}
        rows={NOTES_ROWS[options.height]}
        value={draft}
        onFocus={() => (editing.current = true)}
        onBlur={() => {
          editing.current = false;
          flush();
        }}
        onChange={(e) => change(e.target.value)}
      />
      {checklist.length > 0 && (
        <ul className="notes-checklist" aria-label={t.checklist}>
          {checklist.map((item) => (
            <li key={item.line}>
              {/* Knopf statt <input>: groß genug zum Antippen, im Stil des Themes (wie die Schalter in den Einstellungen) */}
              <button type="button" role="checkbox" aria-checked={item.done} className={item.done ? 'toggle done' : 'toggle'} onClick={() => toggle(item.line)}>
                <span aria-hidden="true">{item.done ? '☑' : '☐'}</span>
                <span className="notes-check-text">{item.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="dim small">{t.count(fmt(draft.length), fmt(EMPIRE_NOTES_MAX_LENGTH))} · {t.checklistHint}</p>
      {error && <p className="bad small" role="alert">{error}</p>}
    </Panel>
  );
}
