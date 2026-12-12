import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BUILDING_IDS,
  formatIntel,
  getForceRatio,
  getIntelLevel,
  getReportOpponent,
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
import type { ReportsQuery } from '../game/useGame';
import { stashReconReport } from '../game/reportStash';
import { combatReportText, describeEvent, empireName, eventCategory, eventTone, hasReportDetails, shipList, SHIP_KINDS, type EventCategory } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Emblem } from '../components/Emblem';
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
  if (power.parts) bonus += ` (${t.powerParts(fmtSignedPct(power.parts.research), fmtSignedPct(power.parts.scouts))}${power.parts.command ? t.powerCommand(fmtSignedPct(power.parts.command)) : ''})`;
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

/** Name eines Imperiums mit Wappen (Phase 67); unbekannte IDs nur als Text */
function EmpireTag({ view, id }: { view: PlayerView; id: EmpireId }) {
  const empire = view.empires[id];
  return (
    <span className="empire-tag">
      {empire && <Emblem emblem={empire.emblem} size={24} />} {empireName(view, id)}
    </span>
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
          <tr>
            <th>{t.attacker}</th>
            <td>{r.attackerId === null ? <span className="dim">{t.cloakedAttacker}</span> : <EmpireTag view={view} id={r.attackerId} />}</td>
          </tr>
          {r.cloaked && <tr><th>{t.cloaked}</th><td>{event.role === 'attacker' ? t.cloakedOwn : t.cloakedEnemy}</td></tr>}
          <tr><th>{t.defender}</th><td><EmpireTag view={view} id={r.defenderId} /></td></tr>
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
          {r.defenderSpyActionsDestroyed !== undefined && (
            <tr><th>{t.defenderSpyActionsDestroyed}</th><td>{t.spyActionsValue(fmt(r.defenderSpyActionsDestroyed))}</td></tr>
          )}
          {r.attackerRecycled !== undefined && <tr><th>{t.attackerRecycled}</th><td>{t.creditsValue(fmt(r.attackerRecycled))}</td></tr>}
          {r.defenderRecycled !== undefined && <tr><th>{t.defenderRecycled}</th><td>{t.creditsValue(fmt(r.defenderRecycled))}</td></tr>}
          {r.attackerSalvaged !== undefined && <tr><th>{t.attackerSalvaged}</th><td>{t.titaniumValue(fmt(r.attackerSalvaged))}</td></tr>}
          {r.defenderSalvaged !== undefined && <tr><th>{t.defenderSalvaged}</th><td>{t.titaniumValue(fmt(r.defenderSalvaged))}</td></tr>}
          {r.attackerRecovered && <tr><th>{t.attackerRecovered}</th><td>{shipList(i18n, r.attackerRecovered)}</td></tr>}
          {r.defenderRecovered && <tr><th>{t.defenderRecovered}</th><td>{shipList(i18n, r.defenderRecovered)}</td></tr>}
          {r.attackerAssimilated && <tr><th>{t.attackerAssimilated}</th><td>{shipList(i18n, r.attackerAssimilated)}</td></tr>}
          {r.defenderAssimilated && <tr><th>{t.defenderAssimilated}</th><td>{shipList(i18n, r.defenderAssimilated)}</td></tr>}
          {r.plundered && <tr><th>{t.plundered}</th><td>{t.resourcesValue(fmt(r.plundered.credits), fmt(r.plundered.titanium), r.plundered.nexium ? fmt(r.plundered.nexium) : undefined)}</td></tr>}
          {r.buildingsBurned && (
            <tr><th>{t.buildingsBurned}</th><td>{BUILDING_IDS.filter((b) => (r.buildingsBurned![b] ?? 0) > 0).map((b) => m.common.countOf(fmt(r.buildingsBurned![b]!), m.buildings[b])).join(', ')}</td></tr>
          )}
        </tbody>
      </table>
      {event.breakdown && <p className="dim small">{t.breakdownHint}</p>}
      {r.forceTier && r.defensePower === undefined && <p className="dim small">{t.forceTierHint}</p>}
      <ShareActions
        text={combatReportText(i18n, view, event)}
        title={t.shareCombatTitle(empireName(view, getReportOpponent(event) ?? r.defenderId))}
        copiedNote={t.copiedCombat}
      />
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
          <tr><th>{t.target}</th><td><EmpireTag view={view} id={r.targetId} /></td></tr>
          <tr><th>{t.spies}</th><td>{t.spiesSentLost(fmt(r.spiesSent), fmt(r.spiesLost))}</td></tr>
          {r.intercepted && <tr><th>{t.intercepted}</th><td data-testid="spy-intercepted">{t.interceptedValue}</td></tr>}
          {r.sent && <tr><th>{t.spiesSent}</th><td>{shipList(i18n, r.sent)}</td></tr>}
          {r.lost && r.spiesLost > 0 && <tr><th>{t.spiesLost}</th><td>{shipList(i18n, r.lost)}</td></tr>}
          {r.returnTick !== undefined && (
            <tr><th>{t.spiesReturn}</th><td>{t.spiesReturnValue(fmt(r.spiesSent - r.spiesLost), fmt(r.returnTick))}</td></tr>
          )}
          {r.sent && r.spiesLost === r.spiesSent && <tr><th>{t.spiesReturn}</th><td>{t.spiesNoReturn}</td></tr>}
          {r.stolen && <tr><th>{t.loot}</th><td>{t.resourcesValue(fmt(r.stolen.credits), fmt(r.stolen.titanium), r.stolen.nexium ? fmt(r.stolen.nexium) : undefined)}</td></tr>}
          {r.bunkerBypass ? <tr><th>{t.bunkerBypassRow}</th><td>{t.bunkerBypass(i18n.fmtPct(r.bunkerBypass))}</td></tr> : null}
          {r.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, r.destroyed)}</td></tr>}
          {r.intel && (
            <>
              <tr><th>{t.reconLevel}</th><td>{t.reconLevels[getIntelLevel(r.intel)]}</td></tr>
              <tr><th>{t.resources}</th><td>{t.resourcesValue(fmt(r.intel.resources.credits), fmt(r.intel.resources.titanium), r.intel.resources.nexium === undefined ? undefined : fmt(r.intel.resources.nexium))}</td></tr>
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
      {r.intel && <ReconActions view={view} event={event} archived={archived} />}
      </>
    );
  }
  if (event.type === 'SPY_INCIDENT') {
    return (
      <table className="kv">
        <tbody>
          {event.success && event.attackerId && (
            <tr><th>{t.tracedAttacker}</th><td><EmpireTag view={view} id={event.attackerId} /></td></tr>
          )}
          {event.intercepted && <tr><th>{t.intercepted}</th><td>{t.interceptedOwn}</td></tr>}
          {event.spiesSent !== undefined && event.spiesLost !== undefined && (
            <tr><th>{t.enemySpies}</th><td>{t.enemySpiesValue(fmt(event.spiesSent), fmt(event.spiesLost))}</td></tr>
          )}
          {event.sent && <tr><th>{t.enemySpiesSent}</th><td>{shipList(i18n, event.sent)}</td></tr>}
          {event.lost && (event.spiesLost ?? 0) > 0 && <tr><th>{t.enemySpiesKilled}</th><td>{shipList(i18n, event.lost)}</td></tr>}
          {event.stolen && <tr><th>{t.stolen}</th><td>{t.resourcesValue(fmt(event.stolen.credits), fmt(event.stolen.titanium), event.stolen.nexium ? fmt(event.stolen.nexium) : undefined)}</td></tr>}
          {event.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, event.destroyed)}</td></tr>}
        </tbody>
      </table>
    );
  }
  return null;
}

/**
 * Bericht als Text kopieren oder über das Teilen-Menü des Geräts schicken (Web Share API, nur wo der Browser sie anbietet).
 * Abbrechen des Teilen-Menüs ist kein Fehler; sonst erscheint der Text zum Selbstkopieren. Weitere Aktionen als children.
 */
function ShareActions({ text, title, copiedNote, children }: { text: string; title: string; copiedNote: string; children?: ReactNode }) {
  const t = useI18n().m.reports;
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const copyText = () => {
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clipboard) {
      setCopy('failed');
      return;
    }
    clipboard.writeText(text).then(
      () => setCopy('done'),
      () => setCopy('failed'),
    );
  };
  const share = typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? navigator.share.bind(navigator) : undefined;
  const shareText = () => {
    share?.({ title, text }).catch((err: unknown) => {
      if (!(err instanceof DOMException && err.name === 'AbortError')) setCopy('failed');
    });
  };
  const multiline = text.includes('\n');
  return (
    <div className="report-actions">
      <button type="button" onClick={copyText}>
        {t.copy}
      </button>
      {share && (
        <button type="button" onClick={shareText}>
          {t.share}
        </button>
      )}
      {children}
      {copy === 'done' && (
        <p className="dim small" role="status">
          {copiedNote}
        </p>
      )}
      {copy === 'failed' && (
        <label className="copy-fallback">
          <span className="small">{t.copyFailed}</span>
          {multiline ? (
            <textarea readOnly aria-label={t.copyCode} value={text} rows={text.split('\n').length} onFocus={(e) => e.target.select()} />
          ) : (
            <input readOnly aria-label={t.copyCode} value={text} onFocus={(e) => e.target.select()} />
          )}
        </label>
      )}
    </div>
  );
}

/** Aufklärungsbericht kopieren oder teilen (Austauschformat) und im Kampfrechner öffnen. */
function ReconActions({ view, event, archived }: { view: PlayerView; event: Extract<GameEvent, { type: 'SPY_REPORT' }>; archived: boolean }) {
  const t = useI18n().m.reports;
  const target = view.empires[event.report.targetId];
  if (!target || !event.report.intel) return null;
  const code = formatIntel({ ...event.report.intel, race: target.race, tick: event.tick, targetId: target.id });
  return (
    <ShareActions text={code} title={t.shareTitle(target.name)} copiedNote={t.copied}>
      <a
        className="button"
        href={routeHash('calculator', String(event.id))}
        // Archivierte Berichte stehen nicht mehr in den Ereignissen: dem Rechner direkt übergeben (Phase 66)
        onClick={archived ? () => stashReconReport({ eventId: event.id, tick: event.tick, targetId: target.id, snapshot: { ...event.report.intel!, race: target.race, tick: event.tick, targetId: target.id } }) : undefined}
      >
        {t.openCalculator}
      </a>
    </ShareActions>
  );
}

const matches = (event: GameEvent, filter: Filter) => filter === 'all' || eventCategory(event) === filter;

type ArchiveFilter = Omit<ReportsQuery, 'beforeEventId'>;

/**
 * Berichte aus dem Archiv des Servers (Phase 66), seitenweise nachgeladen und nach `key` getrennt (Imperium, Ziel).
 * Ohne Server (Einzelspiel) ist `enabled` false. Antworten werden über die Anfrage-Nummer zugeordnet.
 */
function useArchive(game: GameApi, key: string, filter: ArchiveFilter) {
  const reports = game.online?.reports ?? null;
  const { view } = game;
  type Archive = { key: string; events: GameEvent[]; hasMore: boolean; available: boolean; pending: number | null; loaded: boolean };
  const fresh = (): Archive => ({ key, events: [], hasMore: true, available: true, pending: null, loaded: false });
  const [archive, setArchive] = useState<Archive>(fresh);
  // Anderes Imperium bzw. Ziel: von vorn
  const current = archive.key === key ? archive : fresh();
  const page = current.pending === null ? undefined : reports?.pages.find((p) => p.requestId === current.pending);
  useEffect(() => {
    if (!page) return;
    setArchive(() => {
      const known = new Set(current.events.map((e) => e.id));
      const added = page.events.filter((e) => e.empireId === view.playerId && !known.has(e.id));
      return { ...current, events: [...current.events, ...added], hasMore: page.hasMore, available: page.available, pending: null, loaded: true };
    });
  }, [page]);
  const load = (beforeEventId?: number) => {
    if (!reports || current.pending !== null) return;
    const requestId = reports.query({ ...filter, ...(beforeEventId !== undefined ? { beforeEventId } : {}) });
    if (requestId !== null) setArchive({ ...current, pending: requestId });
  };
  return { enabled: reports !== null, ...current, load };
}

/** Unterziel für alle Berichte zu einem Imperium (Phase 66): `#reports/with-<Imperium>`. */
export const reportsWithSub = (empireId: EmpireId) => `with-${empireId}`;

export function parseReportsWithSub(sub: string | undefined): EmpireId | null {
  const match = sub === undefined ? null : /^with-([A-Za-z0-9_-]{1,64})$/.exec(sub);
  return match ? match[1]! : null;
}

/** Imperium, um das es in einem Ereignis geht: Gegner eines Berichts oder Ziel einer gestarteten Flotte. */
function eventOpponent(event: GameEvent): EmpireId | null {
  return getReportOpponent(event) ?? (event.type === 'FLEET_LAUNCHED' ? event.targetId : null);
}

/**
 * Ältere Berichte für die Liste: alle archivierten Arten (bzw. nur die zu einem Imperium), unterhalb des ältesten
 * bekannten Ereignisses.
 */
function useReportArchive(game: GameApi, opponent: EmpireId | null) {
  const archive = useArchive(game, `${game.view.playerId}:${opponent ?? '*'}`, opponent ? { opponentId: opponent } : {});
  const oldestId = Math.min(...game.view.events.map((e) => e.id), ...archive.events.map((e) => e.id));
  return { ...archive, load: () => archive.load(Number.isFinite(oldestId) ? oldestId : undefined) };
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
  // Nur Berichte zu einem Imperium (Phase 66); bleibt beim Auf- und Zuklappen, bis der Spieler ihn aufhebt
  const [opponent, setOpponent] = useState<EmpireId | null>(() => parseReportsWithSub(sub));
  const withTarget = parseReportsWithSub(sub);
  useEffect(() => {
    if (withTarget !== null) setOpponent(withTarget);
  }, [withTarget]);
  const archive = useReportArchive(game, opponent);
  // Ereignisse der Spielersicht und nachgeladene ältere Berichte, älteste zuerst
  const all = useMemo(() => {
    const inView = new Set(view.events.map((e) => e.id));
    return [...archive.events.filter((e) => !inView.has(e.id)), ...view.events].sort((a, b) => a.id - b.id);
  }, [view.events, archive.events]);
  const archivedIds = useMemo(() => new Set(archive.events.map((e) => e.id)), [archive.events]);
  const target = sub !== undefined && /^\d+$/.test(sub) ? all.find((e) => e.id === Number(sub)) : undefined;
  const open = target && hasReportDetails(target) ? target.id : null;
  const events = all.filter((e) => matches(e, filter) && (opponent === null || eventOpponent(e) === opponent)).reverse();

  // Verlinkter Bericht passt nicht zum Filter: alle zeigen; dann hinspringen
  const targetId = target?.id;
  useEffect(() => {
    if (target && !matches(target, filter)) setFilter('all');
    if (target && opponent !== null && eventOpponent(target) !== opponent) setOpponent(null);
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
        {opponent !== null && (
          <p className="notice report-opponent" role="status">
            <span>{t.opponent.only(view.empires[opponent]?.name ?? opponent)}</span>
            <button
              type="button"
              onClick={() => {
                setOpponent(null);
                if (withTarget !== null) navigate('reports');
              }}
            >
              {t.opponent.showAll}
            </button>
          </p>
        )}
        {sub !== undefined && withTarget === null && !target && (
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
                <button type="button" onClick={() => archive.load()} disabled={archive.pending !== null}>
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
      <IntelPanel game={game} />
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
function IntelPanel({ game }: { game: GameApi }) {
  const { view } = game;
  const { m, fmt } = useI18n();
  const [historyFor, setHistoryFor] = useState<EmpireId | null>(null);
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
                    <Emblem emblem={target.emblem} size={24} /> {target.name} <span className="dim small">{m.races[target.race].name}</span>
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
                      <a className="button" href={routeHash('reports', reportsWithSub(id))}>
                        {t.allReports}
                      </a>
                      <button type="button" aria-expanded={historyFor === id} onClick={() => setHistoryFor(historyFor === id ? null : id)}>
                        {t.history} {historyFor === id ? '▾' : '▸'}
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {historyFor !== null && view.empires[historyFor] && <IntelHistory game={game} targetId={historyFor} />}
    </Panel>
  );
}

/** Ein erfolgreicher Aufklärungsstand aus einem Bericht. */
interface IntelEntry {
  eventId: number;
  known: KnownIntel;
}

function intelEntries(events: readonly GameEvent[], targetId: EmpireId): IntelEntry[] {
  const result: IntelEntry[] = [];
  for (const e of events) {
    if (e.type === 'SPY_REPORT' && e.report.targetId === targetId && e.report.intel) result.push({ eventId: e.id, known: { tick: e.tick, intel: e.report.intel } });
  }
  return result;
}

/**
 * Verlauf der Aufklärung über ein Ziel (Phase 66): Berichte aus den Ereignissen und – online – aus dem Archiv des Servers,
 * neueste zuerst, jeweils mit der Veränderung zum vorigen Stand.
 */
function IntelHistory({ game, targetId }: { game: GameApi; targetId: EmpireId }) {
  const { view } = game;
  const { m, fmt } = useI18n();
  const t = m.reports.intel;
  const target = view.empires[targetId]!;
  const archive = useArchive(game, `${view.playerId}:${targetId}`, { opponentId: targetId, reportType: 'SPY_REPORT' });
  useEffect(() => {
    if (archive.enabled && !archive.loaded && archive.pending === null) archive.load();
  }, [archive.key, archive.enabled]);
  const entries = useMemo(() => {
    const byId = new Map<number, IntelEntry>();
    for (const entry of [...intelEntries(archive.events, targetId), ...intelEntries(view.events, targetId)]) byId.set(entry.eventId, entry);
    return [...byId.values()].sort((a, b) => b.eventId - a.eventId);
  }, [archive.events, view.events, targetId]);
  const oldestId = Math.min(...archive.events.map((e) => e.id));
  /** Wert mit Veränderung zum vorigen (älteren) Stand */
  const cell = (value: number, previous: number | undefined, prefix = '') => (
    <>
      {prefix}
      {fmt(value)}
      {previous !== undefined && previous !== value && (
        <span className={`small ${value > previous ? 'good' : 'bad'}`}> {value > previous ? '+' : '−'}{fmt(Math.abs(value - previous))}</span>
      )}
    </>
  );
  return (
    <section className="intel-history" aria-label={t.historyTitle(target.name)}>
      <h3>{t.historyTitle(target.name)}</h3>
      {!archive.enabled && <p className="dim small">{t.historyLocal}</p>}
      {entries.length === 0 ? (
        <p className="dim">{archive.pending !== null ? m.reports.archive.loading : t.historyEmpty}</p>
      ) : (
        <table className="data intel-history-table">
          <thead>
            <tr>
              <th>{t.report}</th>
              <th className="num">{t.quadrants}</th>
              <th className="num">{m.common.credits}</th>
              <th className="num">{m.common.titanium}</th>
              <th className="num">{t.defense}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, i) => {
              const prev = entries[i + 1]?.known;
              const { intel } = entry.known;
              const defense = estimateDefense(target, entry.known);
              return (
                <tr key={entry.eventId}>
                  <td data-label={t.report}>{t.tick(fmt(entry.known.tick))}</td>
                  <td className="num" data-label={t.quadrants}>{cell(intel.quadrants, prev?.intel.quadrants)}</td>
                  <td className="num" data-label={m.common.credits}>{cell(intel.resources.credits, prev?.intel.resources.credits)}</td>
                  <td className="num" data-label={m.common.titanium}>{cell(intel.resources.titanium, prev?.intel.resources.titanium)}</td>
                  <td className="num" data-label={t.defense}>
                    {cell(defense, prev ? estimateDefense(target, prev) : undefined, isLowerBound(entry.known) ? `${t.atLeastShort} ` : '≈ ')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {archive.enabled && archive.loaded && archive.hasMore && (
        <button type="button" onClick={() => archive.load(Number.isFinite(oldestId) ? oldestId : undefined)} disabled={archive.pending !== null}>
          {archive.pending !== null ? m.reports.archive.loading : m.reports.archive.load}
        </button>
      )}
    </section>
  );
}
