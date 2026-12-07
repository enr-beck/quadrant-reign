/**
 * Partie für die Doku-Screenshots: Das eigene Imperium spielt zunächst mit der KI-Logik, damit es nach
 * einigen Dutzend Ticks wie eine echte Partie aussieht (Gebäude, Flotte, Forschung, Markt, Kämpfe).
 * Danach übernimmt der Mensch; erfüllte Aufträge werden in den folgenden Ticks gutgeschrieben.
 */
import {
  advanceTick,
  applyAction,
  checkCanAttack,
  chooseAttackFleet,
  runAiTurns,
  updateEmpire,
  validateAction,
  type GameState,
  type PlayerAction,
} from '@quadrant-reign/game-core';
import { createSession } from '../src/game/setup';
import type { Session } from '../src/game/persistence';

/** Ticks, in denen die KI das eigene Imperium steuert */
const AI_TICKS = 75;
/**
 * Ticks danach als Mensch – Aufträge holen auf, Verlauf und Berichte bekommen eigene Einträge.
 * Mehr als die Flugzeit (20 Ticks), damit der eigene Angriff einen Kampfbericht hat.
 */
const HUMAN_TICKS = 25;
/** Größte Handelsmenge der Kurswelle (Titanium) */
const TRADE_WAVE = 12_000;

function tryAction(state: GameState, action: PlayerAction): GameState {
  return validateAction(state, action).ok ? applyAction(state, action) : state;
}

export function createDemoSession(): Session {
  const session = createSession({ playerName: 'Nova Dominion', race: 'terran', opponents: 4, seed: 2026 });
  const me = session.playerId;
  let state = updateEmpire(session.state, me, (e) => ({ ...e, isAI: true }));
  for (let i = 0; i < AI_TICKS; i++) {
    // Wellenförmiger Handel, damit der Kursgraph etwas zeigt
    const wave = Math.sin(i / 9);
    const side = wave > 0 ? 'buy' : 'sell';
    state = tryAction(state, { type: 'TRADE', empireId: me, side, count: Math.round(Math.abs(wave) * TRADE_WAVE) + 1_000 });
    state = advanceTick(runAiTurns(state));
  }
  state = updateEmpire(state, me, (e) => ({ ...e, isAI: false }));

  // Ein Angriff, damit die Berichte einen Kampfbericht enthalten
  const target = Object.keys(state.empires).find((id) => id !== me && checkCanAttack(state, me, id).ok);
  if (target) {
    state = tryAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: target, ships: chooseAttackFleet(state.empires[me]!) });
  }

  for (let i = 0; i < HUMAN_TICKS; i++) {
    // Bauaufträge für „In Arbeit“
    if (i === HUMAN_TICKS - 2) {
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'spaceport', count: 5 });
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'titaniumMine', count: 3 });
      state = tryAction(state, { type: 'START_RESEARCH', empireId: me, research: 'deepDrilling' });
    }
    state = advanceTick(runAiTurns(state));
  }
  return { ...session, state };
}
