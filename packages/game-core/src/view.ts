/**
 * Gefilterte Spielersicht: was ein einzelner Spieler vom Spielstand sehen darf.
 */
import { getEmpireEvents } from './events';
import { getMarketView } from './market';
import { toPublicEmpire } from './protection';
import { getSortedEmpireIds } from './state';
import type { EmpireId, GameState, PlayerView, PublicEmpire } from './types';

export function getPlayerView(state: GameState, playerId: EmpireId): PlayerView {
  const self = Object.prototype.hasOwnProperty.call(state.empires, playerId) ? state.empires[playerId] : undefined;
  if (!self) throw new Error(`getPlayerView: unbekanntes Imperium ${playerId}`);
  const empires: Record<EmpireId, PublicEmpire> = {};
  for (const id of getSortedEmpireIds(state)) empires[id] = toPublicEmpire(state.empires[id]!, state.tick);
  return { tick: state.tick, playerId, self, empires, events: getEmpireEvents(state, playerId), market: getMarketView(state.market, playerId) };
}

/** Sortierte Imperiums-IDs der Sicht. */
export function getViewEmpireIds(view: PlayerView): EmpireId[] {
  return Object.keys(view.empires).sort();
}
