/**
 * Arten von Benachrichtigungen (0.57.1, nach game-core verschoben mit Phase 158): Welche Ereignisse der Spielersicht
 * zu welcher Art gehören. Client (Hinweise im Spiel) und Server (Web-Push) nutzen dieselbe Zuordnung. Nur IDs, keine Texte.
 */
import { isIncomingHostile } from './summary';
import type { GameEvent } from './types';

export const NOTIFY_KINDS = ['attacked', 'combat', 'espionage', 'construction', 'missions', 'market', 'messages', 'reactions'] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

/** Arten, die auch als Web-Push kommen können (Phase 158); Reaktionen auf Chatnachrichten nicht. */
export const PUSH_KINDS = ['attacked', 'combat', 'espionage', 'construction', 'missions', 'market', 'messages'] as const satisfies readonly NotifyKind[];
export type PushKind = (typeof PUSH_KINDS)[number];

export function isPushKind(value: unknown): value is PushKind {
  return typeof value === 'string' && (PUSH_KINDS as readonly string[]).includes(value);
}

/** Art eines Ereignisses für die Benachrichtigung; null = nie melden (z. B. eigene Aufträge, Flottenstart). */
export function notifyKindOf(event: GameEvent): NotifyKind | null {
  // Phase 128: entdeckte Flotte im Anflug meldet sich wie ein Angriff
  if (isIncomingHostile(event) || event.type === 'THREAT_SPOTTED') return 'attacked';
  switch (event.type) {
    case 'COMBAT':
      return 'combat';
    case 'SPY_REPORT':
      return 'espionage';
    case 'BUILDING_COMPLETED':
    case 'BUILDING_UPGRADED':
    case 'SHIPS_COMPLETED':
    case 'RESEARCH_COMPLETED':
    case 'QUADRANTS_ARRIVED':
      return 'construction';
    case 'MISSION_COMPLETED':
    case 'MISSION_UNLOCKED':
      return 'missions';
    case 'MARKET_FILL':
    case 'MARKET_EXPIRED':
      return 'market';
    default:
      return null;
  }
}
