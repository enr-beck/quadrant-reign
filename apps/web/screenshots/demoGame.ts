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
  NEWBIE_PROTECTION_TICKS,
  runAiTurns,
  updateEmpire,
  validateAction,
  type GameState,
  type PlayerAction,
} from '@quadrant-reign/game-core';
import { createSession } from '../src/game/setup';
import type { Session } from '../src/game/persistence';

/** Ticks, in denen die KI das eigene Imperium steuert: etwas über den Neulingsschutz hinaus, damit Angriffe möglich sind */
const AI_TICKS = NEWBIE_PROTECTION_TICKS + 10;
/**
 * Ticks danach als Mensch – Aufträge holen auf, Verlauf und Berichte bekommen eigene Einträge.
 * Mehr als die Flugzeit (20 Ticks), damit der eigene Angriff einen Kampfbericht hat.
 */
const HUMAN_TICKS = 25;
/** Handelsmenge je Tick der Kurswelle (Titanium) */
const TRADE_AMOUNT = 2_000;
/** Ausschlag der Kurswelle um den Durchschnittspreis (Anteil) */
const TRADE_WAVE = 0.15;

function tryAction(state: GameState, action: PlayerAction): GameState {
  return validateAction(state, action).ok ? applyAction(state, action) : state;
}

export function createDemoSession(): Session {
  const session = createSession({ playerName: 'Nova Dominion', race: 'terran', opponents: 4, seed: 2026 });
  const me = session.playerId;
  let state = updateEmpire(session.state, me, (e) => ({ ...e, isAI: true }));
  const other = Object.keys(state.empires).find((id) => id !== me)!;
  for (let i = 0; i < AI_TICKS; i++) {
    // Wellenförmiger Handel mit einem anderen Imperium, damit der Kursgraph und die Angebotslisten etwas zeigen
    const priceCents = Math.round(state.markets.titanium.referencePrice * (1 + TRADE_WAVE * Math.sin(i / 9)) * 100);
    state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: other, side: 'sell', count: TRADE_AMOUNT, priceCents, keepRest: true });
    state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: me, side: 'buy', count: TRADE_AMOUNT, priceCents, keepRest: false });
    state = advanceTick(runAiTurns(state));
  }
  state = updateEmpire(state, me, (e) => ({ ...e, isAI: false }));

  // Ein Angriff, damit die Berichte einen Kampfbericht enthalten
  const target = Object.keys(state.empires).find((id) => id !== me && checkCanAttack(state, me, id).ok);
  if (!target) throw new Error('Demo-Partie: kein angreifbares Ziel – Kampfbericht fehlt (Schutzregeln geändert?)');
  state = tryAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: target, ships: chooseAttackFleet(state.empires[me]!) });

  for (let i = 0; i < HUMAN_TICKS; i++) {
    // Bauaufträge für „In Arbeit“
    if (i === HUMAN_TICKS - 2) {
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'spaceport', count: 5 });
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'titaniumMine', count: 3 });
      state = tryAction(state, { type: 'START_RESEARCH', empireId: me, research: 'deepDrilling' });
    }
    state = advanceTick(runAiTurns(state));
  }
  // Offene Angebote für die Listen und „Meine Angebote“
  const ref = Math.round(state.markets.titanium.referencePrice * 100);
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: me, side: 'sell', count: 1_500, priceCents: ref + 40, keepRest: true });
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: me, side: 'buy', count: 2_000, priceCents: ref - 30, keepRest: true });
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: other, side: 'sell', count: 3_000, priceCents: ref + 20, keepRest: true });
  return { ...session, state };
}
