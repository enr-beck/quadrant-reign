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
  SHIPS,
  updateEmpire,
  validateAction,
  type EmpireId,
  type GameState,
  type PlayerAction,
  type QueuedOrder,
  type RaceId,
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
/** Schiffe je Bauauftrag kurz vor Schluss, damit Werft, „In Arbeit“ und Warteschlange etwas zeigen */
const SHIP_ORDER = 40;
/** Letzte Ticks ohne KI-Steuerung, damit die eigenen Aufträge nicht von der KI überholt werden */
const HUMAN_ONLY_TICKS = 3;

export interface DemoOptions {
  seed?: number;
  race?: RaceId;
}

/** Startwert und Rasse der Doku-Partie; damit gewinnt der eigene Angriff */
export const DEMO_DEFAULTS: Required<DemoOptions> = { seed: 2026, race: 'terran' };

function tryAction(state: GameState, action: PlayerAction): GameState {
  return validateAction(state, action).ok ? applyAction(state, action) : state;
}

/** Kampfschiffe der Rasse ohne Spezialschiffe, billigstes zuerst */
function combatShips(race: RaceId) {
  return Object.values(SHIPS)
    .filter((s) => s.race === race && s.kind === 'combat' && s.costNexium === 0)
    .sort((a, b) => a.costCredits - b.costCredits);
}

/** Menschliche Ticks: Bau-, Forschungs- und Werftaufträge kurz vor Schluss, damit „In Arbeit“ und die Warteschlange gefüllt sind */
function playHuman(state: GameState, me: EmpireId): GameState {
  const ships = combatShips(state.empires[me]!.race);
  for (let i = 0; i < HUMAN_TICKS; i++) {
    // Die KI baut weiter, damit das Reich nicht zurückfällt; die letzten Ticks spielt der Mensch
    const ai = i < HUMAN_TICKS - HUMAN_ONLY_TICKS;
    state = updateEmpire(state, me, (e) => ({ ...e, isAI: ai }));
    if (i === HUMAN_TICKS - 2) {
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'spaceport', count: 5 });
      state = tryAction(state, { type: 'BUILD', empireId: me, building: 'titaniumMine', count: 3 });
      state = tryAction(state, { type: 'START_RESEARCH', empireId: me, research: 'deepDrilling' });
      if (ships[0]) state = tryAction(state, { type: 'BUILD_SHIPS', empireId: me, shipType: ships[0].id, count: SHIP_ORDER });
    }
    state = advanceTick(runAiTurns(state));
  }
  const queue: QueuedOrder[] = [
    { kind: 'building', building: 'titaniumMine', count: 4 },
    { kind: 'annex', count: 5 },
    ...(ships[1] ? [{ kind: 'ship' as const, shipType: ships[1].id, count: SHIP_ORDER / 2 }] : []),
  ];
  for (const order of queue) state = tryAction(state, { type: 'QUEUE_ADD', empireId: me, order });
  return state;
}

/** Hat das eigene Imperium einen Angriff gewonnen? */
const wonAttack = (state: GameState, me: EmpireId) =>
  state.events.some((e) => e.empireId === me && e.type === 'COMBAT' && e.role === 'attacker' && e.report.attackerWon);

export function createDemoSession(options: DemoOptions = {}): Session {
  const { seed, race } = { ...DEMO_DEFAULTS, ...options };
  const session = createSession({ playerName: 'Nova Dominion', race, opponents: 4, seed });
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

  // Ein Angriff, damit die Berichte einen Kampfbericht enthalten. Die Partie ist deterministisch: jedes Ziel
  // durchspielen und das erste nehmen, gegen das der Angriff gewinnt (ein Sieg zeigt eroberte Quadranten).
  const targets = Object.keys(state.empires).filter((id) => id !== me && checkCanAttack(state, me, id).ok);
  if (targets.length === 0) throw new Error('Demo-Partie: kein angreifbares Ziel – Kampfbericht fehlt (Schutzregeln geändert?)');
  const attack = (target: EmpireId) =>
    playHuman(tryAction(state, { type: 'LAUNCH_ATTACK', empireId: me, targetId: target, ships: chooseAttackFleet(state.empires[me]!) }), me);
  let played: GameState | undefined;
  for (const target of targets) {
    played = attack(target);
    if (wonAttack(played, me)) break;
  }
  state = played!;

  // Offene Angebote für die Listen und „Meine Angebote“
  const ref = Math.round(state.markets.titanium.referencePrice * 100);
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: me, side: 'sell', count: 1_500, priceCents: ref + 40, keepRest: true });
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: me, side: 'buy', count: 2_000, priceCents: ref - 30, keepRest: true });
  state = tryAction(state, { type: 'PLACE_ORDER', good: 'titanium', empireId: other, side: 'sell', count: 3_000, priceCents: ref + 20, keepRest: true });
  return { ...session, state };
}
