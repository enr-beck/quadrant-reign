import { useEffect, useMemo, useState } from 'react';
import {
  BUILDING_IDS,
  formatIntel,
  getForceRatio,
  getIntelLevel,
  RESEARCH_IDS,
  SIEGE_LOSS_FACTOR,
  type CombatBreakdown,
  type CombatReport,
  type EmpireId,
  type GameEvent,
  type PlayerView,
  type PowerBreakdown,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { estimateDefense, estimateSpyDefense, isLowerBound, type KnownIntel } from '../game/intel';
import { attackSub, spySub } from '../game/attackDraft';
import { describeEvent, empireName, eventCategory, eventTone, hasReportDetails, shipList, SHIP_KINDS, type EventCategory } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { EventIcon } from '../components/EventIcon';
import { IconText, type IconName } from '../components/Icon';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

type Filter = 'all' | EventCategory;

const FILTERS: Filter[] = ['all', 'combat', 'espionage', 'economy'];

/** Icons der Filter (0.63.4); „Alle“ bleibt reiner Text. */
const FILTER_ICONS: Record<EventCategory, IconName> = { combat: 'attack', espionage: 'spyAttack', economy: 'credits' };

/** Zusammensetzung einer Kampfkraft: Schiffe (+ Grundverteidigung) · Boni (einzeln nur für die eigene Seite) · Zufall. */
function PowerParts({ power }: { power: PowerBreakdown }) {
  const { m, fmt, fmtDecimal, fmtSignedPct } = useI18n();
  const t = m.reports;
  const parts = [t.powerShips(fmt(power.ships))];
  if (power.base > 0) parts.push(t.powerBase(fmt(power.base)));
  let bonus = t.powerBonus(fmtSignedPct(power.bonus));
  if (power.parts) bonus += ` (${t.powerParts(fmtSignedPct(power.parts.race), fmtSignedPct(power.parts.research), fmtSignedPct(power.parts.scouts))})`;
  parts.push(bonus, t.powerLuck(fmtDecimal(power.luck)));
  return <span className="power-parts">{parts.join(' · ')}</span>;
}

/** Kräfteverhältnis: genau für den Verteidiger, als grobe Stufe für den Angreifer (Phase 65). */
function RatioRow({ report }: { report: CombatReport }) {
  const { m, fmtDecimal } = useI18n();
  const t = m.reports;
  const defense = report.defensePower;
  let value: string;
  if (defense === undefined) value = report.forceTier ? t.forceTier(t.forceTiers[report.forceTier]) : '–';
  else if (report.attackPower === defense) value = t.ratioEqual;
  else {
    const ratio = getForceRatio(report.attackPower, defense);
    value = t.ratioValue(Number.isFinite(ratio) ? fmtDecimal(ratio) : '∞', report.attackPower > defense);
  }
  return (
    <tr>
      <th>{t.ratio}</th>
      <td data-testid="combat-ratio">{value}</td>
    </tr>
  );
}

/** Aufschlüsselung der Kräfte, Kräfteverhältnis und eigene Verlustquote (Phase 49). */
function CombatBreakdownRows({ report, breakdown, role }: { report: CombatReport; breakdown: CombatBreakdown; role: 'attacker' | 'defender' }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.reports;
  const own = role === 'attacker' ? breakdown.attack : breakdown.defense;
  return (
    <>
      <tr>
        <th>{t.attackPower}</th>
        <td>
          <strong>{fmt(report.attackPower)}</strong> = <PowerParts power={breakdown.attack} />
        </td>
      </tr>
      {report.defensePower !== undefined && breakdown.defense && (
        <tr>
          <th>{t.defensePower}</th>
          <td>
            <strong>{fmt(report.defensePower)}</strong> = <PowerParts power={breakdown.defense} />
          </td>
        </tr>
      )}
      <RatioRow report={report} />
      {own?.lossRate !== undefined && (
        <tr>
          <th>{t.ownLossRate}</th>
          <td>{t.ownLossRateValue(fmtPct(own.lossRate))}</td>
        </tr>
      )}
    </>
  );
}

function Details({ view, event, archived = false }: { view: PlayerView; event: GameEvent; archived?: boolean }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct } = i18n;
  const t = m.reports;
  if (event.type === 'COMBAT') {
    const r = event.report;
    return (
      <>
      <table className="kv">
        <tbody>
          <tr><th>{t.attacker}</th><td>{empireName(view, r.attackerId)}</td></tr>
          <tr><th>{t.defender}</th><td>{empireName(view, r.defenderId)}</td></tr>
          {event.breakdown ? (
            <CombatBreakdownRows report={r} breakdown={event.breakdown} role={event.role} />
          ) : (
            r.defensePower !== undefined ? (
              <tr><th>{t.power}</th><td>{t.powerVs(fmt(r.attackPower), fmt(r.defensePower))}</td></tr>
            ) : (
              <>
                <tr><th>{t.attackPower}</th><td>{fmt(r.attackPower)}</td></tr>
                <RatioRow report={r} />
              </>
            )
          )}
          <tr><th>{t.attackerLosses}</th><td>{shipList(i18n, r.attackerLosses)}</td></tr>
          {event.survivors && (
            <tr>
              <th>{t.fleetReturn}</th>
              <td>
                {event.returnTick !== undefined ? t.fleetReturnValue(shipList(i18n, event.survivors), fmt(event.returnTick)) : t.fleetNoReturn}
              </td>
            </tr>
          )}
          <tr><th>{t.defenderLosses}</th><td>{shipList(i18n, r.defenderLosses)}</td></tr>
          <tr><th>{t.conquered}</th><td>{fmt(r.quadrantsConquered)}</td></tr>
          {r.defenderSiege !== undefined && (
            <tr>
              <th>{t.defenderSiege}</th>
              <td>
                <span className={`siege siege-${r.defenderSiege}`}>{m.galaxy.siegeLevels[r.defenderSiege]}</span>{' '}
                {t.siegeValue(fmtPct(SIEGE_LOSS_FACTOR[r.defenderSiege]))}
              </td>
            </tr>
          )}
          {r.defenderSizeFactor !== undefined && (
            <tr>
              <th>{t.defenderSize}</th>
              <td>{t.siegeValue(fmtPct(r.defenderSizeFactor))}</td>
            </tr>
          )}
          {r.defenderSheltered !== undefined && <tr><th>{t.defenderSheltered}</th><td>{t.shelteredValue(fmt(r.defenderSheltered))}</td></tr>}
          {r.attackerRecycled !== undefined && <tr><th>{t.attackerRecycled}</th><td>{t.creditsValue(fmt(r.attackerRecycled))}</td></tr>}
          {r.defenderRecycled !== undefined && <tr><th>{t.defenderRecycled}</th><td>{t.creditsValue(fmt(r.defenderRecycled))}</td></tr>}
          {r.attackerSalvaged !== undefined && <tr><th>{t.attackerSalvaged}</th><td>{t.titaniumValue(fmt(r.attackerSalvaged))}</td></tr>}
          {r.defenderSalvaged !== undefined && <tr><th>{t.defenderSalvaged}</th><td>{t.titaniumValue(fmt(r.defenderSalvaged))}</td></tr>}
        </tbody>
      </table>
      {event.breakdown && <p className="dim small">{t.breakdownHint}</p>}
      {r.forceTier && r.defensePower === undefined && <p className="dim small">{t.forceTierHint}</p>}
      </>
    );
  }
  if (event.type === 'SPY_REPORT') {
    const r = event.report;
    // Geschätzte Kräfte des Ziels aus diesem Bericht (dieselben Formeln wie Angriffsformular und Kampfrechner)
    const target = view.empires[r.targetId];
    const known = r.intel ? { tick: event.tick, intel: r.intel } : null;
    // Fehlen Schiffe oder Forschung (Berichtsstufe, Phase 63), ist die Schätzung nur eine Untergrenze
    const estimate = (n: number) => (known && isLowerBound(known) ? t.estimateAtLeast(fmt(n)) : t.estimateValue(fmt(n)));
    const researchList = (levels: Record<string, number>) => {
      const parts = RESEARCH_IDS.filter((id) => (levels[id] ?? 0) > 0).map((id) => t.researchValue(m.research[id].name, fmt(levels[id]!)));
      return parts.length > 0 ? parts.join(', ') : m.common.none;
    };
    return (
      <>
      <table className="kv">
        <tbody>
          <tr><th>{t.spies}</th><td>{t.spiesSentLost(fmt(r.spiesSent), fmt(r.spiesLost))}</td></tr>
          {r.sent && <tr><th>{t.spiesSent}</th><td>{shipList(i18n, r.sent)}</td></tr>}
          {r.lost && r.spiesLost > 0 && <tr><th>{t.spiesLost}</th><td>{shipList(i18n, r.lost)}</td></tr>}
          {r.returnTick !== undefined && (
            <tr><th>{t.spiesReturn}</th><td>{t.spiesReturnValue(fmt(r.spiesSent - r.spiesLost), fmt(r.returnTick))}</td></tr>
          )}
          {r.sent && r.spiesLost === r.spiesSent && <tr><th>{t.spiesReturn}</th><td>{t.spiesNoReturn}</td></tr>}
          {r.stolen && <tr><th>{t.loot}</th><td>{t.resourcesValue(fmt(r.stolen.credits), fmt(r.stolen.titanium))}</td></tr>}
          {r.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, r.destroyed)}</td></tr>}
          {r.intel && (
            <>
              <tr><th>{t.reconLevel}</th><td>{t.reconLevels[getIntelLevel(r.intel)]}</td></tr>
              <tr><th>{t.resources}</th><td>{t.resourcesValue(fmt(r.intel.resources.credits), fmt(r.intel.resources.titanium))}</td></tr>
              <tr><th>{t.quadrants}</th><td>{fmt(r.intel.quadrants)}</td></tr>
              {target && (
                <>
                  <tr><th>{t.estimatedDefense}</th><td>{estimate(estimateDefense(target, known!))}</td></tr>
                  <tr><th>{t.estimatedSpyDefense}</th><td>{estimate(estimateSpyDefense(target, known!))}</td></tr>
                </>
              )}
              <tr>
                <th>{t.buildings}</th>
                <td>{BUILDING_IDS.map((b) => m.common.countOf(fmt(r.intel!.buildings[b]), m.buildings[b])).join(', ')}</td>
              </tr>
              {r.intel.ships ? (
                SHIP_KINDS.map((kind) => (
                  <tr key={kind}><th>{m.common.shipKinds[kind]}</th><td>{shipList(i18n, r.intel!.ships!, kind)}</td></tr>
                ))
              ) : (
                <tr><th>{t.shipsRow}</th><td className="dim">{t.notRevealed}</td></tr>
              )}
              <tr>
                <th>{t.research}</th>
                {r.intel.research ? <td>{researchList(r.intel.research)}</td> : <td className="dim">{t.notRevealed}</td>}
              </tr>
            </>
          )}
        </tbody>
      </table>
      {r.intel && <ReconActions view={view} event={event} calculator={!archived} />}
      </>
    );
  }
  if (event.type === 'SPY_INCIDENT') {
    return (
      <table className="kv">
        <tbody>
          {event.success && event.attackerId && (
            <tr><th>{t.tracedAttacker}</th><td>{empireName(view, event.attackerId)}</td></tr>
          )}
          {event.spiesSent !== undefined && event.spiesLost !== undefined && (
            <tr><th>{t.enemySpies}</th><td>{t.enemySpiesValue(fmt(event.spiesSent), fmt(event.spiesLost))}</td></tr>
          )}
          {event.sent && <tr><th>{t.enemySpiesSent}</th><td>{shipList(i18n, event.sent)}</td></tr>}
          {event.lost && (event.spiesLost ?? 0) > 0 && <tr><th>{t.enemySpiesKilled}</th><td>{shipList(i18n, event.lost)}</td></tr>}
          {event.stolen && <tr><th>{t.stolen}</th><td>{t.resourcesValue(fmt(event.stolen.credits), fmt(event.stolen.titanium))}</td></tr>}
          {event.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, event.destroyed)}</td></tr>}
        </tbody>
      </table>
    );
  }
  return null;
}

/** Aufklärungsbericht kopieren (Austauschformat) und im Kampfrechner öffnen. */
function ReconActions({ view, event, calculator }: { view: PlayerView; event: Extract<GameEvent, { type: 'SPY_REPORT' }>; calculator: boolean }) {
  const { m } = useI18n();
  const t = m.reports;
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const target = view.empires[event.report.targetId];
  if (!target || !event.report.intel) return null;
  const code = formatIntel({ ...event.report.intel, race: target.race, tick: event.tick, targetId: target.id });
  const copyCode = () => {
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clipboard) {
      setCopy('failed');
      return;
    }
    clipboard.writeText(code).then(
      () => setCopy('done'),
      () => setCopy('failed'),
    );
  };
  return (
    <div className="report-actions">
      <button type="button" onClick={copyCode}>
        {t.copy}
      </button>
      {calculator && (
        <a className="button" href={routeHash('calculator', String(event.id))}>
          {t.openCalculator}
        </a>
      )}
      {copy === 'done' && (
        <p className="dim small" role="status">
          {t.copied}
        </p>
      )}
      {copy === 'failed' && (
        <label className="copy-fallback">
          <span className="small">{t.copyFailed}</span>
          <input readOnly aria-label={t.copyCode} value={code} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}

const matches = (event: GameEvent, filter: Filter) => filter === 'all' || eventCategory(event) === filter;

/**
 * Ältere Kampf- und Spionageberichte aus dem Archiv des Servers (Phase 66), seitenweise nachgeladen. Ohne Server (Einzelspiel)
 * bleibt die Liste leer. Gefragt wird immer nach allen archivierten Arten, unterhalb des ältesten bekannten Ereignisses.
 */
function useReportArchive(game: GameApi) {
  const reports = game.online?.reports ?? null;
  const { view } = game;
  const [archive, setArchive] = useState<{ owner: EmpireId; events: GameEvent[]; hasMore: boolean; available: boolean; pending: number | null }>(() => ({
    owner: view.playerId,
    events: [],
    hasMore: true,
    available: true,
    pending: null,
  }));
  // Anderes Imperium (neu beigetreten): von vorn
  const current = archive.owner === view.playerId ? archive : { owner: view.playerId, events: [], hasMore: true, available: true, pending: null };
  const last = reports?.last ?? null;
  useEffect(() => {
    if (!last || last.requestId !== current.pending) return;
    setArchive((a) => {
      const known = new Set(a.events.map((e) => e.id));
      const added = last.events.filter((e) => e.empireId === view.playerId && !known.has(e.id));
      return { ...a, events: [...a.events, ...added], hasMore: last.hasMore, available: last.available, pending: null };
    });
  }, [last]);
  const oldestId = Math.min(...view.events.map((e) => e.id), ...current.events.map((e) => e.id));
  const load = () => {
    if (!reports || current.pending !== null) return;
    const requestId = reports.query(Number.isFinite(oldestId) ? oldestId : undefined);
    if (requestId !== null) setArchive({ ...current, pending: requestId });
  };
  return { enabled: reports !== null, ...current, load };
}

/**
 * Berichte; `sub` ist die Ereignis-ID aus der Adresse (`#reports/<id>`): Der Bericht ist aufgeklappt und angesprungen.
 * Auf- und Zuklappen ändert die Adresse, die Zurück-Taste klappt also wieder zu.
 */
export function Reports({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const t = i18n.m.reports;
  const { view } = game;
  const [filter, setFilter] = useState<Filter>('all');
  const archive = useReportArchive(game);
  // Ereignisse der Spielersicht und nachgeladene ältere Berichte, älteste zuerst
  const all = useMemo(() => {
    const inView = new Set(view.events.map((e) => e.id));
    return [...archive.events.filter((e) => !inView.has(e.id)), ...view.events].sort((a, b) => a.id - b.id);
  }, [view.events, archive.events]);
  const archivedIds = useMemo(() => new Set(archive.events.map((e) => e.id)), [archive.events]);
  const target = sub !== undefined && /^\d+$/.test(sub) ? all.find((e) => e.id === Number(sub)) : undefined;
  const open = target && hasReportDetails(target) ? target.id : null;
  const events = all.filter((e) => matches(e, filter)).reverse();

  // Verlinkter Bericht passt nicht zum Filter: alle zeigen; dann hinspringen
  const targetId = target?.id;
  useEffect(() => {
    if (target && !matches(target, filter)) setFilter('all');
    // Nur beim Wechsel des Ziels, nicht bei jeder Filteränderung
  }, [targetId]);
  useEffect(() => {
    if (targetId !== undefined) document.getElementById(`report-${targetId}`)?.scrollIntoView({ block: 'nearest' });
  }, [targetId]);

  const chooseFilter = (f: Filter) => {
    setFilter(f);
    // Ein offener Bericht, der im neuen Filter fehlt, wird zugeklappt
    if (target && !matches(target, f)) navigate('reports');
  };

  return (
    <div className="grid">
      <Panel
        title={t.title}
        aside={
          <span className="filters">
            {FILTERS.map((f) => (
              <button key={f} className={f === filter ? 'active' : undefined} title={t.filters[f]} onClick={() => chooseFilter(f)}>
                {f === 'all' ? t.filters[f] : <IconText name={FILTER_ICONS[f]} textClass="filter-label">{t.filters[f]}</IconText>}
              </button>
            ))}
          </span>
        }
      >
        {sub !== undefined && !target && (
          <p className="notice" role="status">
            {t.missing}
          </p>
        )}
        <ul className="list events">
          {events.map((ev) => (
            <li key={ev.id} id={`report-${ev.id}`} className={eventTone(ev)} aria-current={ev.id === targetId ? 'true' : undefined}>
              {hasReportDetails(ev) ? (
                <button
                  className="link"
                  onClick={() => (open === ev.id ? navigate('reports') : navigate('reports', String(ev.id)))}
                  aria-expanded={open === ev.id}
                >
                  <span className="tick">T{ev.tick}</span> <EventIcon event={ev} /> {describeEvent(i18n, view, ev)} {open === ev.id ? '▾' : '▸'}
                </button>
              ) : (
                <>
                  <span className="tick">T{ev.tick}</span> <EventIcon event={ev} /> {describeEvent(i18n, view, ev)}
                </>
              )}
              {open === ev.id && <Details view={view} event={ev} archived={archivedIds.has(ev.id) && !view.events.some((e) => e.id === ev.id)} />}
            </li>
          ))}
          {events.length === 0 && <li className="dim">{t.empty}</li>}
        </ul>
        {archive.enabled && filter !== 'economy' && (
          <div className="report-archive">
            {!archive.available ? (
              <p className="dim small">{t.archive.unavailable}</p>
            ) : archive.hasMore ? (
              <>
                <button type="button" onClick={archive.load} disabled={archive.pending !== null}>
                  {archive.pending !== null ? t.archive.loading : t.archive.load}
                </button>
                <p className="dim small">{t.archive.hint}</p>
              </>
            ) : (
              <p className="dim small" role="status">
                {t.archive.end}
              </p>
            )}
          </div>
        )}
      </Panel>
      <IntelPanel view={view} />
      <StatisticsPanel game={game} />
    </div>
  );
}

/**
 * Statistik der Angriffe und Spionage (Phase 56). Eigene Angriffe und Missionen zählen beim Start, das Ergebnis bei der
 * Ankunft; Spionage gegen den Spieler nur, soweit er sie bemerkt (gleiche Sicht wie die Berichte).
 */
function StatisticsPanel({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.reports.stats;
  const s = game.view.self.stats;
  const rows = [
    { key: 'ownAttacks', label: t.ownAttacks, total: s.attacks, good: s.attacksWon, bad: s.attacksLost },
    { key: 'attacksOnYou', label: t.attacksOnYou, total: s.defensesWon + s.defensesLost, good: s.defensesWon, bad: s.defensesLost },
    { key: 'ownSpy', label: t.ownSpy, total: s.spyMissions, good: s.spySucceeded, bad: s.spyFailed },
    { key: 'spyOnYou', label: t.spyOnYou, total: s.spyRepelled + s.spySuffered, good: s.spyRepelled, bad: s.spySuffered },
  ];
  return (
    <Panel title={t.title}>
      <table className="data statistics">
        <thead>
          <tr>
            <th>{t.category}</th>
            <th className="num">{t.total}</th>
            <th className="num">{t.good}</th>
            <th className="num">{t.bad}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td data-label={t.category}>{row.label}</td>
              <td className="num" data-label={t.total}>{fmt(row.total)}</td>
              <td className="num good" data-label={t.good}>{fmt(row.good)}</td>
              <td className="num bad" data-label={t.bad}>{fmt(row.bad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dim small">{t.note}</p>
    </Panel>
  );
}

/** Letzter Aufklärungsstand je Imperium (Phase 66), neueste Berichte zuerst; aus `knownIntel`, also auch im Einzelspiel. */
function IntelPanel({ view }: { view: PlayerView }) {
  const { m, fmt } = useI18n();
  const t = m.reports.intel;
  const age = m.quadrantIntel;
  const rows = Object.entries(view.self.knownIntel ?? {})
    .filter((entry): entry is [EmpireId, KnownIntel] => entry[1] !== undefined && view.empires[entry[0]] !== undefined && entry[0] !== view.playerId)
    .sort((a, b) => b[1].tick - a[1].tick);
  const estimate = (value: number, known: KnownIntel) => (isLowerBound(known) ? t.atLeast(fmt(value)) : t.approx(fmt(value)));
  return (
    <Panel title={t.title}>
      <p className="dim small">{t.intro}</p>
      {rows.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <table className="data intel-overview">
          <thead>
            <tr>
              <th>{t.empire}</th>
              <th>{t.report}</th>
              <th className="num">{t.quadrants}</th>
              <th className="num">{m.common.credits}</th>
              <th className="num">{m.common.titanium}</th>
              <th className="num">{t.defense}</th>
              <th className="num">{t.spyDefense}</th>
              <th>{t.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, known]) => {
              const target = view.empires[id]!;
              const ticks = Math.max(0, view.tick - known.tick);
              return (
                <tr key={id} data-testid={`intel-${id}`}>
                  <td data-label={t.empire}>
                    {target.name} <span className="dim small">{m.races[target.race].name}</span>
                  </td>
                  <td data-label={t.report}>
                    {t.tick(fmt(known.tick))} <span className="dim small">{ticks === 0 ? age.current : age.age(fmt(ticks))}</span>
                  </td>
                  <td className="num" data-label={t.quadrants}>{fmt(known.intel.quadrants)}</td>
                  <td className="num" data-label={m.common.credits}>{fmt(known.intel.resources.credits)}</td>
                  <td className="num" data-label={m.common.titanium}>{fmt(known.intel.resources.titanium)}</td>
                  <td className="num" data-label={t.defense}>{estimate(estimateDefense(target, known), known)}</td>
                  <td className="num" data-label={t.spyDefense}>{estimate(estimateSpyDefense(target, known), known)}</td>
                  <td data-label={t.actions}>
                    <span className="intel-actions">
                      <a className="button" href={routeHash('galaxy', spySub(id))}>
                        {t.spy}
                      </a>
                      <a className="button" href={routeHash('galaxy', attackSub(id))}>
                        {t.attack}
                      </a>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
