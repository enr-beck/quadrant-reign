/**
 * Angriffe und Spionagemissionen aus dem Ereignislog lesen – Grundlage des Protokolls,
 * das der Server für die Spielleitung führt. Rein lesend, ändert den GameState nicht.
 */
import type { EmpireId, GameEvent, GameState, HostileAction, HostileFilter, HostileKind } from './types';

export const HOSTILE_KINDS: readonly HostileKind[] = ['attack', 'recon', 'theft', 'sabotage'];

export function isHostileKind(value: unknown): value is HostileKind {
  return typeof value === 'string' && (HOSTILE_KINDS as readonly string[]).includes(value);
}

/**
 * Ereignisse, die der Server dauerhaft im Berichtsarchiv des Empfängers ablegt (Phase 66): Kampfberichte beider
 * Seiten, eigene Spionageberichte und bemerkte feindliche Spionage.
 */
export function isArchivedReport(event: GameEvent): boolean {
  return event.type === 'COMBAT' || event.type === 'SPY_REPORT' || event.type === 'SPY_INCIDENT';
}

function nameOf(state: GameState, id: EmpireId): string {
  return state.empires[id]?.name ?? id;
}

/**
 * Eine Aktion aus einem Ereignis, oder null. Gezählt wird nur das Ereignis des Täters
 * (COMBAT mit role 'attacker', SPY_REPORT), damit jede Aktion genau einmal vorkommt;
 * nur dort steht bei gelungener Spionage, wer es war.
 */
function toHostileAction(state: GameState, event: GameEvent): HostileAction | null {
  if (event.type === 'COMBAT' && event.role === 'attacker') {
    const r = event.report;
    return {
      eventId: event.id,
      tick: event.tick,
      actorId: r.attackerId,
      actorName: nameOf(state, r.attackerId),
      targetId: r.defenderId,
      targetName: nameOf(state, r.defenderId),
      success: r.attackerWon,
      kind: 'attack',
      attackerLosses: { ...r.attackerLosses },
      defenderLosses: { ...r.defenderLosses },
      quadrantsConquered: r.quadrantsConquered,
    };
  }
  if (event.type === 'SPY_REPORT') {
    const r = event.report;
    return {
      eventId: event.id,
      tick: event.tick,
      actorId: r.attackerId,
      actorName: nameOf(state, r.attackerId),
      targetId: r.targetId,
      targetName: nameOf(state, r.targetId),
      success: r.success,
      kind: r.mission,
      spiesSent: r.spiesSent,
      spiesLost: r.spiesLost,
      // Der volle Aufklärungsbericht bleibt bewusst draußen (Größe des Protokolls).
      ...(r.stolen ? { stolen: { ...r.stolen } } : {}),
      ...(r.destroyed ? { destroyed: { ...r.destroyed } } : {}),
    };
  }
  return null;
}

/**
 * Alle Angriffe und Spionagemissionen mit Ereignis-ID > `afterEventId`, nach Ereignis-ID aufsteigend.
 * Der Server ruft das nach jeder Aktion und jedem Tick mit der zuletzt erfassten ID auf.
 */
export function getHostileActions(state: GameState, afterEventId = 0): HostileAction[] {
  const actions: HostileAction[] = [];
  for (const event of state.events) {
    if (event.id <= afterEventId) continue;
    const action = toHostileAction(state, event);
    if (action) actions.push(action);
  }
  return actions.sort((a, b) => a.eventId - b.eventId);
}

/** Passt die Aktion zum Filter? (Für Tests und Speicher ohne Datenbank; der Server filtert in SQL.) */
export function matchesHostileFilter(action: HostileAction, filter: HostileFilter): boolean {
  if (filter.targetId !== undefined && action.targetId !== filter.targetId) return false;
  if (filter.actorId !== undefined && action.actorId !== filter.actorId) return false;
  if (filter.involvedId !== undefined && action.actorId !== filter.involvedId && action.targetId !== filter.involvedId) return false;
  if (filter.kind !== undefined && action.kind !== filter.kind) return false;
  return true;
}
