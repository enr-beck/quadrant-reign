import { useState } from 'react';
import {
  advanceTick,
  BUILDINGS,
  BUILDING_IDS,
  createInitialState,
  getCreditsPerTick,
  getEmpireScore,
  getSortedEmpireIds,
  getTitaniumPerTick,
  isNewbieProtected,
  RACES,
  RESEARCH,
  runAiTurns,
  SHIPS,
  type GameEvent,
  type GameState,
  type ShipCounts,
} from '@star-attack/game-core';

/** Minimal-Scaffold (Phase 1/2): zeigt, dass apps/web den Spielkern nutzt. Echte UI folgt in Phase 3. */
const PLAYER_ID = 'empire-01';
const RECENT_EVENT_COUNT = 12;

function newGame(): GameState {
  return createInitialState({
    seed: Date.now(),
    players: [
      { name: 'Kommandant', race: 'terran', isAI: false },
      { name: 'Drakonisches Imperium', race: 'drakonid', isAI: true },
      { name: 'Elonidischer Bund', race: 'elonid', isAI: true },
      { name: 'Das Kollektiv', race: 'collective', isAI: true },
    ],
  });
}

/** Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. */
function nextTurn(state: GameState): GameState {
  return advanceTick(runAiTurns(state));
}

function shipList(ships: ShipCounts): string {
  const parts = Object.entries(ships).map(([id, n]) => `${n}× ${SHIPS[id as keyof typeof SHIPS].name}`);
  return parts.length > 0 ? parts.join(', ') : 'keine';
}

function describeEvent(event: GameEvent): string {
  switch (event.type) {
    case 'QUADRANTS_ANNEXED':
      return `${event.count} Quadrant(en) annektiert`;
    case 'BUILDINGS_DEMOLISHED':
      return `${event.count}× ${BUILDINGS[event.building].name} abgerissen`;
    case 'BUILDING_COMPLETED':
      return `${event.count}× ${BUILDINGS[event.building].name} fertiggestellt`;
    case 'SHIPS_COMPLETED':
      return `${event.count}× ${SHIPS[event.shipType].name} fertiggestellt`;
    case 'RESEARCH_COMPLETED':
      return `Forschung ${RESEARCH[event.research].name} auf Stufe ${event.level}`;
    case 'FLEET_LAUNCHED':
      return `Flotte ${event.fleetId} gestartet (${shipList(event.ships)}), Ankunft Tick ${event.arrivalTick}`;
    case 'FLEET_RETURNED':
      return `Flotte ${event.fleetId} zurückgekehrt (${shipList(event.ships)})`;
    case 'COMBAT': {
      const r = event.report;
      const won = event.role === 'attacker' ? r.attackerWon : !r.attackerWon;
      return `Kampf (${event.role === 'attacker' ? 'Angriff' : 'Verteidigung'}): ${won ? 'Sieg' : 'Niederlage'} – ${r.attackPower} vs. ${r.defensePower}, ${r.quadrantsConquered} Quadranten erobert`;
    }
    case 'SPY_REPORT':
      return `Spionage (${event.report.mission}) ${event.report.success ? 'erfolgreich' : 'gescheitert'}, ${event.report.spiesLost} Spione verloren`;
    case 'SPY_INCIDENT':
      return `Feindliche Spionage (${event.mission}) ${event.success ? 'bemerkt' : 'abgewehrt'}`;
  }
}

export function App() {
  const [state, setState] = useState<GameState>(newGame);
  const empire = state.empires[PLAYER_ID];
  if (!empire) return <p>Kein Spieler-Imperium gefunden.</p>;

  const recentEvents = state.events.filter((e) => e.empireId === PLAYER_ID).slice(-RECENT_EVENT_COUNT).reverse();

  return (
    <main>
      <h1>Star Attack 2 – Prototyp</h1>
      <p>
        {empire.name} ({RACES[empire.race].name}) · Tick {state.tick}
      </p>

      <table>
        <tbody>
          <tr>
            <th>Credits</th>
            <td>{empire.resources.credits.toLocaleString('de-DE')}</td>
            <td>+{getCreditsPerTick(empire).toLocaleString('de-DE')}/Tick</td>
          </tr>
          <tr>
            <th>Titanium</th>
            <td>{empire.resources.titanium.toLocaleString('de-DE')}</td>
            <td>+{getTitaniumPerTick(empire).toLocaleString('de-DE')}/Tick</td>
          </tr>
          <tr>
            <th>Quadranten</th>
            <td colSpan={2}>{empire.quadrants}</td>
          </tr>
          {BUILDING_IDS.map((id) => (
            <tr key={id}>
              <th>{BUILDINGS[id].name}</th>
              <td colSpan={2}>{empire.buildings[id]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="controls">
        <button onClick={() => setState(nextTurn)}>Nächster Tick</button>
        <button onClick={() => setState(newGame())}>Neues Spiel</button>
      </div>

      <h2>Imperien</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Rasse</th>
            <th>Quadranten</th>
            <th>Punkte</th>
            <th>Schutz</th>
          </tr>
        </thead>
        <tbody>
          {getSortedEmpireIds(state).map((id) => {
            const e = state.empires[id]!;
            return (
              <tr key={id}>
                <td>{e.name}</td>
                <td>{RACES[e.race].name}</td>
                <td>{e.quadrants}</td>
                <td>{Math.round(getEmpireScore(e)).toLocaleString('de-DE')}</td>
                <td>{isNewbieProtected(state, e) ? `bis Tick ${e.protectedUntilTick}` : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2>Ereignisse</h2>
      {recentEvents.length === 0 ? (
        <p>Noch keine Ereignisse.</p>
      ) : (
        <ul>
          {recentEvents.map((e) => (
            <li key={e.id}>
              Tick {e.tick}: {describeEvent(e)}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
