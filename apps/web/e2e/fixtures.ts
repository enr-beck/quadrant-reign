import type { Page } from '@playwright/test';
import {
  advanceTick,
  applyAction,
  getFleetTravelTicks,
  NEWBIE_PROTECTION_TICKS,
  SHIP_TYPE_IDS,
  SHIPS,
  updateEmpire,
} from '@quadrant-reign/game-core';
import { AWAY_KEY } from '../src/game/away';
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
  state = updateEmpire(state, me, (e) => ({ ...e, ships: { terranEscortFrigate: 20 } }));
  // Erster Kampfschifftyp der gegnerischen Rasse
  const race = state.empires[enemy]!.race;
  const shipType = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat')!;
  const ships = { [shipType]: 10 };
  state = updateEmpire(state, enemy, (e) => ({ ...e, ships }));
  state = applyAction(state, { type: 'LAUNCH_ATTACK', empireId: enemy, targetId: me, ships });
  const travel = getFleetTravelTicks(state.empires[enemy]!);
  for (let i = 0; i < travel; i++) state = advanceTick(state);
  state = updateEmpire(state, enemy, (e) => ({ ...e, quadrants: e.quadrants * 10 }));
  return { session: { ...s, state }, enemyName: state.empires[enemy]!.name, combatTick: state.tick };
}

/**
 * Lädt eine Sitzung als Spielstand und öffnet das Spiel damit. `extra` legt weitere localStorage-Einträge
 * vor dem Start der App ab (z. B. eine Lesemarke), damit die App sie nicht vorher überschreibt.
 */
export async function loadSession(page: Page, session: unknown, extra: Record<string, string> = {}) {
  await page.goto('/');
  // Erst schreiben, wenn die Seite fertig geladen hat (Startbildschirm oder Spiel): sonst liest ihr noch laufender Ladevorgang den
  // neuen Spielstand, startet ihn und überschreibt dabei die Einträge aus `extra` (z. B. die Lesemarke)
  await page.getByRole('button', { name: 'Spiel starten' }).or(page.getByRole('navigation', { name: 'Ansichten' })).waitFor();
  await page.evaluate(
    (entries) => {
      localStorage.clear();
      for (const [key, value] of entries) localStorage.setItem(key!, value!);
    },
    [[SAVE_KEY, JSON.stringify({ format: 1, savedAt: 0, session })], ...Object.entries(extra)],
  );
  await page.reload();
}

/** Lesemarke am Anfang der Partie: beim Öffnen gilt alles als verpasst („Während du weg warst“). */
export const REWOUND_SEEN_MARKER = { [AWAY_KEY]: JSON.stringify({ local: { tick: 0, eventId: -1 } }) };
