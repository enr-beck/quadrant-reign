import type { Page } from '@playwright/test';
import {
  advanceTick,
  applyAction,
  FLEET_TRAVEL_TICKS,
  NEWBIE_PROTECTION_TICKS,
  SHIP_TYPE_IDS,
  SHIPS,
  updateEmpire,
} from '@quadrant-reign/game-core';
import { SAVE_KEY } from '../src/game/persistence';
import { createSession } from '../src/game/setup';

/**
 * Spielstand, in dem ein KI-Imperium den Spieler angegriffen hat und danach weit über den
 * Punktekorridor hinausgewachsen ist. Ohne Racherecht wäre es nicht erreichbar.
 */
export function attackedSession() {
  const s = createSession({ playerName: 'E2E-Imperium', race: 'terran', opponents: 3, seed: 7 });
  const me = s.playerId;
  const enemy = Object.keys(s.state.empires).find((id) => id !== me)!;
  let state = { ...s.state, tick: NEWBIE_PROTECTION_TICKS };
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranFrigate: 20 } }));
  // Erster Kampfschifftyp der gegnerischen Rasse
  const race = state.empires[enemy]!.race;
  const shipType = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const ships = { [shipType]: 10 };
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: enemy, targetId: me, ships });
  for (let i = 0; i < FLEET_TRAVEL_TICKS; i++) state = advanceTick(state);
  state = updateEmpire(state, enemy, (e) => ({ ...e, quadrants: e.quadrants * 10 }));
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, combatTick: state.tick };
}

/** Lädt eine Sitzung als Spielstand und öffnet das Spiel damit. */
export async function loadSession(page: Page, session: unknown) {
  await page.goto('/');
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key!, value!);
    },
    [SAVE_KEY, JSON.stringify({ format: 1, savedAt: 0, session })],
  );
  await page.reload();
}
