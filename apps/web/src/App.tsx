import { useState } from 'react';
import {
  advanceTick,
  BUILDINGS,
  BUILDING_IDS,
  createInitialState,
  getCreditsPerTick,
  getTitaniumPerTick,
  RACES,
  type GameEvent,
  type GameState,
} from '@star-attack/game-core';

/** Minimal-Scaffold für Phase 1: zeigt, dass apps/web den Spielkern nutzt. Echte UI folgt in Phase 3. */
const PLAYER_ID = 'empire-01';
const RECENT_EVENT_COUNT = 10;

function newGame(): GameState {
  return createInitialState({
    seed: Date.now(),
    players: [{ name: 'Kommandant', race: 'terran', isAI: false }],
  });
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
      return `${event.count}× ${event.shipType} fertiggestellt`;
    case 'RESEARCH_COMPLETED':
      return `Forschung ${event.research} auf Stufe ${event.level}`;
  }
}

export function App() {
  const [state, setState] = useState<GameState>(newGame);
  const empire = state.empires[PLAYER_ID];
  if (!empire) return <p>Kein Spieler-Imperium gefunden.</p>;

  const recentEvents = state.events.slice(-RECENT_EVENT_COUNT).reverse();

  return (
    <main>
      <h1>Star Attack 2 – Phase-1-Prototyp</h1>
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
        <button onClick={() => setState((s) => advanceTick(s))}>Nächster Tick</button>
        <button onClick={() => setState(newGame())}>Neues Spiel</button>
      </div>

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
