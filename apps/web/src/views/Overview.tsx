import {
  BUILDING_IDS,
  BUILDINGS,
  getCreditsPerTick,
  getEmpireEvents,
  getTitaniumPerTick,
  RACES,
  RESEARCH,
  SHIPS,
} from '@star-attack/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { describeEvent, empireName, eventTone, fmt, shipList } from '../game/text';

const RECENT_EVENTS = 10;

export function Overview({ game }: { game: GameApi }) {
  const { state, playerId } = game.session;
  const e = state.empires[playerId]!;
  const recent = getEmpireEvents(state, playerId).slice(-RECENT_EVENTS).reverse();

  return (
    <div className="grid two">
      <Panel title={`${e.name} · ${RACES[e.race].name}`}>
        <table className="kv">
          <tbody>
            <tr><th>Credits</th><td>{fmt(e.resources.credits)}</td><td className="dim">+{fmt(getCreditsPerTick(e))} / Tick</td></tr>
            <tr><th>Titanium</th><td>{fmt(e.resources.titanium)}</td><td className="dim">+{fmt(getTitaniumPerTick(e))} / Tick</td></tr>
            <tr><th>Quadranten</th><td colSpan={2}>{fmt(e.quadrants)}</td></tr>
            {BUILDING_IDS.map((b) => (
              <tr key={b}><th>{BUILDINGS[b].name}</th><td colSpan={2}>{fmt(e.buildings[b])}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel title="Laufende Aufträge">
        <ul className="list">
          {e.buildQueue.map((o, i) => (
            <li key={`b${i}`}>{fmt(o.count)}× {BUILDINGS[o.building].name} <span className="dim">– noch {o.ticksLeft} Tick(s)</span></li>
          ))}
          {e.shipQueue.map((o, i) => (
            <li key={`s${i}`}>{fmt(o.count)}× {SHIPS[o.shipType].name} <span className="dim">– noch {o.ticksLeft} Tick(s)</span></li>
          ))}
          {e.activeResearch && (
            <li>Forschung: {RESEARCH[e.activeResearch.research].name} <span className="dim">– noch {e.activeResearch.ticksLeft} Tick(s)</span></li>
          )}
          {e.buildQueue.length === 0 && e.shipQueue.length === 0 && !e.activeResearch && <li className="dim">Keine Aufträge.</li>}
        </ul>
      </Panel>

      <Panel title="Flottenbewegungen">
        <ul className="list">
          {e.fleets.map((f) => (
            <li key={f.id}>
              #{f.id} {f.phase === 'outbound' ? '→' : '←'} {empireName(state, f.targetId)}{' '}
              <span className="dim">
                {f.phase === 'outbound' ? 'Ankunft' : 'Rückkehr'} in {f.ticksLeft} Tick(s) · {shipList(f.ships)}
              </span>
            </li>
          ))}
          {e.fleets.length === 0 && <li className="dim">Keine Flotten unterwegs.</li>}
        </ul>
        <p className="dim">Im Heimatsektor: {shipList(e.ships)}</p>
      </Panel>

      <Panel title="Letzte Ereignisse">
        <ul className="list events">
          {recent.map((ev) => (
            <li key={ev.id} className={eventTone(ev)}>
              <span className="tick">T{ev.tick}</span> {describeEvent(state, ev)}
            </li>
          ))}
          {recent.length === 0 && <li className="dim">Noch keine Ereignisse.</li>}
        </ul>
      </Panel>
    </div>
  );
}
