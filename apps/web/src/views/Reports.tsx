import { useState } from 'react';
import { BUILDING_IDS, type GameEvent, type PlayerView } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { describeEvent, empireName, eventCategory, eventTone, shipList, type EventCategory } from '../game/text';
import { useI18n } from '../i18n/I18nContext';

type Filter = 'all' | EventCategory;

const FILTERS: Filter[] = ['all', 'combat', 'espionage', 'economy'];

function Details({ view, event }: { view: PlayerView; event: GameEvent }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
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
              <tr><th>{t.ships}</th><td>{shipList(i18n, r.intel.ships)}</td></tr>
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

function hasDetails(event: GameEvent): boolean {
  return event.type === 'COMBAT' || event.type === 'SPY_REPORT' || (event.type === 'SPY_INCIDENT' && event.success);
}

export function Reports({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const t = i18n.m.reports;
  const { view } = game;
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const events = view.events.filter((e) => filter === 'all' || eventCategory(e) === filter).reverse();

  return (
    <div className="grid">
      <Panel
        title={t.title}
        aside={
          <span className="filters">
            {FILTERS.map((f) => (
              <button key={f} className={f === filter ? 'active' : undefined} onClick={() => setFilter(f)}>
                {t.filters[f]}
              </button>
            ))}
          </span>
        }
      >
        <ul className="list events">
          {events.map((ev) => (
            <li key={ev.id} className={eventTone(ev)}>
              {hasDetails(ev) ? (
                <button className="link" onClick={() => setOpen(open === ev.id ? null : ev.id)} aria-expanded={open === ev.id}>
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
