import { useState } from 'react';
import { BUILDING_IDS, BUILDINGS, getEmpireEvents, type GameEvent, type GameState } from '@star-attack/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { describeEvent, empireName, eventCategory, eventTone, fmt, shipList, type EventCategory } from '../game/text';

type Filter = 'all' | EventCategory;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'combat', label: 'Kampf' },
  { id: 'espionage', label: 'Spionage' },
  { id: 'economy', label: 'Wirtschaft' },
];

function Details({ state, event }: { state: GameState; event: GameEvent }) {
  if (event.type === 'COMBAT') {
    const r = event.report;
    return (
      <table className="kv">
        <tbody>
          <tr><th>Angreifer</th><td>{empireName(state, r.attackerId)}</td></tr>
          <tr><th>Verteidiger</th><td>{empireName(state, r.defenderId)}</td></tr>
          <tr><th>Kampfkraft</th><td>{fmt(r.attackPower)} gegen {fmt(r.defensePower)}</td></tr>
          <tr><th>Verluste Angreifer</th><td>{shipList(r.attackerLosses)}</td></tr>
          <tr><th>Verluste Verteidiger</th><td>{shipList(r.defenderLosses)}</td></tr>
          <tr><th>Eroberte Quadranten</th><td>{fmt(r.quadrantsConquered)}</td></tr>
        </tbody>
      </table>
    );
  }
  if (event.type === 'SPY_REPORT') {
    const r = event.report;
    return (
      <table className="kv">
        <tbody>
          <tr><th>Spione</th><td>{fmt(r.spiesSent)} entsandt, {fmt(r.spiesLost)} verloren</td></tr>
          {r.stolen && <tr><th>Erbeutet</th><td>{fmt(r.stolen.credits)} Credits, {fmt(r.stolen.titanium)} Titanium</td></tr>}
          {r.destroyed && <tr><th>Zerstört</th><td>{shipList(r.destroyed)}</td></tr>}
          {r.intel && (
            <>
              <tr><th>Ressourcen</th><td>{fmt(r.intel.resources.credits)} Credits, {fmt(r.intel.resources.titanium)} Titanium</td></tr>
              <tr><th>Quadranten</th><td>{fmt(r.intel.quadrants)}</td></tr>
              <tr>
                <th>Einrichtungen</th>
                <td>{BUILDING_IDS.map((b) => `${fmt(r.intel!.buildings[b])}× ${BUILDINGS[b].name}`).join(', ')}</td>
              </tr>
              <tr><th>Schiffe</th><td>{shipList(r.intel.ships)}</td></tr>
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
          {event.stolen && <tr><th>Gestohlen</th><td>{fmt(event.stolen.credits)} Credits, {fmt(event.stolen.titanium)} Titanium</td></tr>}
          {event.destroyed && <tr><th>Zerstört</th><td>{shipList(event.destroyed)}</td></tr>}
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
  const { state, playerId } = game.session;
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const events = getEmpireEvents(state, playerId)
    .filter((e) => filter === 'all' || eventCategory(e) === filter)
    .reverse();

  return (
    <div className="grid">
      <Panel
        title="Berichte"
        aside={
          <span className="filters">
            {FILTERS.map((f) => (
              <button key={f.id} className={f.id === filter ? 'active' : undefined} onClick={() => setFilter(f.id)}>
                {f.label}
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
                  <span className="tick">T{ev.tick}</span> {describeEvent(state, ev)} {open === ev.id ? '▾' : '▸'}
                </button>
              ) : (
                <>
                  <span className="tick">T{ev.tick}</span> {describeEvent(state, ev)}
                </>
              )}
              {open === ev.id && <Details state={state} event={ev} />}
            </li>
          ))}
          {events.length === 0 && <li className="dim">Keine Berichte.</li>}
        </ul>
      </Panel>
    </div>
  );
}
