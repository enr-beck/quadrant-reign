import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  applyAction,
  getAvailableSpies,
  NEWBIE_PROTECTION_TICKS,
  updateEmpire,
  validateAction,
  type PlayerAction,
} from '@star-attack/game-core';
import { createSession } from '../src/game/setup';
import { nextTurnState, type GameApi } from '../src/game/useGame';
import type { Session } from '../src/game/persistence';
import { Galaxy } from '../src/views/Galaxy';
import { NewGame } from '../src/views/NewGame';
import { Overview } from '../src/views/Overview';
import { Quadrants } from '../src/views/Quadrants';
import { Reports } from '../src/views/Reports';
import { Research } from '../src/views/Research';
import { Shipyard } from '../src/views/Shipyard';
import { StatusBar } from '../src/components/StatusBar';

/** Spielstand mitten in der Partie: Spieler hat gebaut, spioniert und angegriffen. */
function midGame(): Session {
  let s = createSession({ playerName: 'Testimperium', race: 'drakonid', opponents: 3, seed: 7 });
  const P = s.playerId;
  s = { ...s, state: updateEmpire(s.state, P, (e) => ({ ...e, ships: { drakonidFlameCruiser: 40, drakonidMistStalker: 20 } })) };
  for (let t = 0; t < NEWBIE_PROTECTION_TICKS; t++) s = nextTurnState(s);
  const act = (a: PlayerAction) => {
    if (validateAction(s.state, a).ok) s = { ...s, state: applyAction(s.state, a) };
  };
  const targets = Object.keys(s.state.empires).filter((id) => id !== P);
  for (const t of targets) {
    act({ type: 'SPY', empireId: P, targetId: t, mission: 'recon', spies: Math.min(5, getAvailableSpies(s.state.empires[P]!)) });
    act({ type: 'LAUNCH_ATTACK', empireId: P, targetId: t, ships: { drakonidFlameCruiser: 10 } });
  }
  act({ type: 'BUILD', empireId: P, building: 'dock', count: 1 });
  for (let t = 0; t < 8; t++) s = nextTurnState(s);
  return s;
}

function api(session: Session): GameApi {
  return {
    session,
    check: (a) => validateAction(session.state, a),
    dispatch: (a) => validateAction(session.state, a),
    nextTurn: () => {},
    setAutoTick: () => {},
  };
}

describe('Ansichten rendern ohne Fehler', () => {
  const session = midGame();
  const game = api(session);

  it('Spielstand enthält Kampf- und Spionageberichte des Spielers', () => {
    const types = new Set(session.state.events.filter((e) => e.empireId === session.playerId).map((e) => e.type));
    expect(types).toContain('COMBAT');
    expect(types).toContain('SPY_REPORT');
  });

  it.each([
    ['StatusBar', StatusBar],
    ['Overview', Overview],
    ['Quadrants', Quadrants],
    ['Shipyard', Shipyard],
    ['Research', Research],
    ['Galaxy', Galaxy],
    ['Reports', Reports],
  ] as const)('%s', (_name, View) => {
    const html = renderToStaticMarkup(<View game={game} />);
    expect(html.length).toBeGreaterThan(100);
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('NewGame', () => {
    const html = renderToStaticMarkup(<NewGame onStart={() => {}} loadStatus="incompatible" />);
    expect(html).toContain('Terraner');
    expect(html).toContain('älteren Version');
  });
});
