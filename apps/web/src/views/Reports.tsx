import { useEffect, useState } from 'react';
import { BUILDING_IDS, SIEGE_LOSS_FACTOR, type GameEvent, type PlayerView } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { describeEvent, empireName, eventCategory, eventTone, hasReportDetails, shipList, SHIP_KINDS, type EventCategory } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

type Filter = 'all' | EventCategory;

const FILTERS: Filter[] = ['all', 'combat', 'espionage', 'economy'];

function Details({ view, event }: { view: PlayerView; event: GameEvent }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct } = i18n;
  const t = m.reports;
  if (event.type === 'COMBAT') {
    const r = event.report;
    return (
      <table className="kv">
        <tbody>
          <tr><th>{t.attacker}</th><td>{empireName(view, r.attackerId)}</td></tr>
          <tr><th>{t.defender}</th><td>{empireName(view, r.defenderId)}</td></tr>
          <tr><th>{t.power}</th><td>{t.powerVs(fmt(r.attackPower), fmt(r.defensePower))}</td></tr>
          <tr><th>{t.attackerLosses}</th><td>{shipList(i18n, r.attackerLosses)}</td></tr>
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
          {r.defenderSheltered !== undefined && <tr><th>{t.defenderSheltered}</th><td>{t.shelteredValue(fmt(r.defenderSheltered))}</td></tr>}
          {r.attackerRecycled !== undefined && <tr><th>{t.attackerRecycled}</th><td>{t.creditsValue(fmt(r.attackerRecycled))}</td></tr>}
          {r.defenderRecycled !== undefined && <tr><th>{t.defenderRecycled}</th><td>{t.creditsValue(fmt(r.defenderRecycled))}</td></tr>}
        </tbody>
      </table>
    );
  }
  if (event.type === 'SPY_REPORT') {
    const r = event.report;
    return (
      <table className="kv">
        <tbody>
          <tr><th>{t.spies}</th><td>{t.spiesSentLost(fmt(r.spiesSent), fmt(r.spiesLost))}</td></tr>
          {r.stolen && <tr><th>{t.loot}</th><td>{t.resourcesValue(fmt(r.stolen.credits), fmt(r.stolen.titanium))}</td></tr>}
          {r.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, r.destroyed)}</td></tr>}
          {r.intel && (
            <>
              <tr><th>{t.resources}</th><td>{t.resourcesValue(fmt(r.intel.resources.credits), fmt(r.intel.resources.titanium))}</td></tr>
              <tr><th>{t.quadrants}</th><td>{fmt(r.intel.quadrants)}</td></tr>
              <tr>
                <th>{t.buildings}</th>
                <td>{BUILDING_IDS.map((b) => m.common.countOf(fmt(r.intel!.buildings[b]), m.buildings[b])).join(', ')}</td>
              </tr>
              {SHIP_KINDS.map((kind) => (
                <tr key={kind}><th>{m.common.shipKinds[kind]}</th><td>{shipList(i18n, r.intel!.ships, kind)}</td></tr>
              ))}
            </>
          )}
        </tbody>
      </table>
    );
  }
  if (event.type === 'SPY_INCIDENT') {
    return (
      <table className="kv">
        <tbody>
          {event.stolen && <tr><th>{t.stolen}</th><td>{t.resourcesValue(fmt(event.stolen.credits), fmt(event.stolen.titanium))}</td></tr>}
          {event.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, event.destroyed)}</td></tr>}
        </tbody>
      </table>
    );
  }
  return null;
}

const matches = (event: GameEvent, filter: Filter) => filter === 'all' || eventCategory(event) === filter;

/**
 * Berichte; `sub` ist die Ereignis-ID aus der Adresse (`#reports/<id>`): Der Bericht ist aufgeklappt und angesprungen.
 * Auf- und Zuklappen ändert die Adresse, die Zurück-Taste klappt also wieder zu.
 */
export function Reports({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const t = i18n.m.reports;
  const { view } = game;
  const [filter, setFilter] = useState<Filter>('all');
  const target = sub !== undefined && /^\d+$/.test(sub) ? view.events.find((e) => e.id === Number(sub)) : undefined;
  const open = target && hasReportDetails(target) ? target.id : null;
  const events = view.events.filter((e) => matches(e, filter)).reverse();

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
              <button key={f} className={f === filter ? 'active' : undefined} onClick={() => chooseFilter(f)}>
                {t.filters[f]}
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
                  <span className="tick">T{ev.tick}</span> {describeEvent(i18n, view, ev)} {open === ev.id ? '▾' : '▸'}
                </button>
              ) : (
                <>
                  <span className="tick">T{ev.tick}</span> {describeEvent(i18n, view, ev)}
                </>
              )}
              {open === ev.id && <Details view={view} event={ev} />}
            </li>
          ))}
          {events.length === 0 && <li className="dim">{t.empty}</li>}
        </ul>
      </Panel>
    </div>
  );
}
