import type { GameEvent, QueuedOrder } from '@quadrant-reign/game-core';
import { eventTone } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Icon, type IconName } from './Icon';

/** Icon je Auftragsart einer Warteschlange */
export const ORDER_ICONS: Record<QueuedOrder['kind'], IconName> = { building: 'build', ship: 'ship', annex: 'quadrants', research: 'research', upgrade: 'build' };

/** Icon je Ereignisart (0.63.4); nur Darstellung, der Text daneben beschreibt das Ereignis. */
export function eventIcon(event: GameEvent): IconName {
  switch (event.type) {
    case 'COMBAT':
      return 'attack';
    case 'FLEET_LAUNCHED':
    case 'FLEET_RECALLED':
    case 'FLEET_RETURNED':
      return event.mission ? 'spyAttack' : 'ship';
    case 'SPY_REPORT':
    case 'SPY_INCIDENT':
      return 'spyAttack';
    case 'BUILDING_COMPLETED':
    case 'BUILDING_UPGRADED':
    case 'BUILDINGS_DEMOLISHED':
      return 'build';
    case 'SHIPS_COMPLETED':
    case 'SHIPS_DISMISSED':
    case 'SHIPS_DECAYED':
      return 'ship';
    case 'RESEARCH_COMPLETED':
    case 'RESEARCH_ABANDONED':
      return 'research';
    case 'RUNNING_CANCELLED':
      return event.order.kind === 'building' ? 'build' : event.order.kind === 'ship' ? 'ship' : event.order.kind === 'annex' ? 'quadrants' : 'research';
    case 'QUADRANTS_ANNEXED':
    case 'QUADRANTS_ARRIVED':
      return 'quadrants';
    case 'MISSION_COMPLETED':
    case 'MISSION_UNLOCKED':
      return 'mission';
    case 'MARKET_TRADE':
    case 'SYSTEM_TRADE':
    case 'MARKET_FILL':
    case 'MARKET_EXPIRED':
    case 'MARKET_CANCELLED':
      return 'trade';
    case 'QUEUE_STARTED':
    case 'QUEUE_DROPPED':
      return ORDER_ICONS[event.order.kind];
    case 'ADMIN_ADJUSTED':
      return 'admin';
    case 'PROTECTION_ENDED':
      return 'protection';
    case 'ALLIANCE':
      return 'community';
    case 'ALLY_COMBAT':
    case 'THREAT_SPOTTED':
      return 'attack';
  }
}

/** Ausgang für dich bei Kampf und Spionage: ✓ bzw. ✗, sonst nichts. */
function outcomeOf(event: GameEvent): 'good' | 'bad' | null {
  if (event.type !== 'COMBAT' && event.type !== 'SPY_REPORT' && event.type !== 'SPY_INCIDENT') return null;
  const tone = eventTone(event);
  return tone === 'neutral' ? null : tone;
}

/**
 * Icons vor einem Ereignis: Art (Verzierung, der Text sagt dasselbe) und bei Kampf und Spionage der Ausgang
 * mit zugänglichem Namen („Für dich erfolgreich“/„Für dich verloren“).
 */
export function EventIcon({ event }: { event: GameEvent }) {
  const { m } = useI18n();
  const outcome = outcomeOf(event);
  return (
    <span className="event-icons">
      <Icon name={eventIcon(event)} />
      {outcome && (
        <span className={`event-outcome ${outcome}`}>
          <Icon name={outcome === 'good' ? 'success' : 'failure'} label={m.events.outcome[outcome]} />
        </span>
      )}
    </span>
  );
}
