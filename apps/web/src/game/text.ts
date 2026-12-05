/**
 * Alle Anzeigetexte des Frontends: Ablehnungsgründe, Ereignistexte, Zahlenformate.
 * Reine Darstellung – keine Spielregeln.
 */
import {
  BUILDINGS,
  RACES,
  RESEARCH,
  SHIP_TYPE_IDS,
  SHIPS,
  type GameEvent,
  type GameState,
  type RaceId,
  type RaceModifiers,
  type Reason,
  type ShipCounts,
  type SpyMission,
  type ValidationResult,
} from '@star-attack/game-core';

// ---------------------------------------------------------------------------
// Zahlen
// ---------------------------------------------------------------------------

const intFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const pctFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function fmt(value: number): string {
  return intFormat.format(value);
}

/** Anteil (0.25) als Prozent mit Vorzeichen: "+25 %". */
export function fmtSignedPct(share: number): string {
  const sign = share > 0 ? '+' : share < 0 ? '−' : '±';
  return `${sign}${pctFormat.format(Math.abs(share) * 100)} %`;
}

export function fmtPct(share: number): string {
  return `${pctFormat.format(share * 100)} %`;
}

// ---------------------------------------------------------------------------
// Ablehnungsgründe
// ---------------------------------------------------------------------------

export const REASON_TEXT: Record<Reason, string> = {
  UNKNOWN_EMPIRE: 'Unbekanntes Imperium',
  UNKNOWN_ACTION: 'Unbekannte Aktion',
  INVALID_COUNT: 'Ungültige Anzahl',
  UNKNOWN_BUILDING: 'Unbekannte Einrichtung',
  UNKNOWN_SHIP_TYPE: 'Unbekannter Schiffstyp',
  UNKNOWN_RESEARCH: 'Unbekannte Forschung',
  WRONG_RACE: 'Schiffstyp gehört zu einer anderen Rasse',
  INSUFFICIENT_CREDITS: 'Nicht genug Credits',
  INSUFFICIENT_TITANIUM: 'Nicht genug Titanium',
  NO_FREE_QUADRANTS: 'Nicht genug freie Quadranten',
  NOT_ENOUGH_BUILDINGS: 'Nicht genug Einrichtungen vorhanden',
  INSUFFICIENT_CAPACITY: 'Schiffskapazität reicht nicht',
  RESEARCH_IN_PROGRESS: 'Es läuft bereits eine Forschung',
  UNKNOWN_TARGET: 'Unbekanntes Ziel',
  SELF_TARGET: 'Eigenes Imperium kann nicht Ziel sein',
  ATTACKER_PROTECTED: 'Während des Anfängerschutzes nicht möglich',
  TARGET_PROTECTED: 'Ziel steht unter Anfängerschutz',
  TARGET_TOO_SMALL: 'Ziel ist zu klein (Größenkorridor)',
  TARGET_TOO_LARGE: 'Ziel ist zu groß (Größenkorridor)',
  ATTACK_COOLDOWN: 'Ziel wurde kürzlich angegriffen (Cooldown)',
  EMPTY_FLEET: 'Keine Schiffe ausgewählt',
  NOT_A_COMBAT_SHIP: 'Nur Kampfschiffe können angreifen',
  NOT_ENOUGH_SHIPS: 'Nicht genug Schiffe im Heimatsektor',
  UNKNOWN_SPY_MISSION: 'Unbekannte Mission',
  NOT_ENOUGH_SPIES: 'Nicht genug Spionageschiffe',
  NO_SPY_ACTIONS_LEFT: 'Keine Spionageaktion mehr in diesem Tick',
};

/** Lesbarer Grund für eine Ablehnung (unbekannte Codes werden unverändert angezeigt). */
export function reasonText(result: ValidationResult): string {
  if (result.ok) return '';
  return (REASON_TEXT as Record<string, string>)[result.reason] ?? result.reason;
}

// ---------------------------------------------------------------------------
// Rassen
// ---------------------------------------------------------------------------

const MODIFIER_LABELS: Record<keyof RaceModifiers, string> = {
  attack: 'Angriff',
  defense: 'Verteidigung',
  combatLosses: 'Kampfverluste',
  conqueredQuadrants: 'eroberte Quadranten',
  creditsProduction: 'Credits-Produktion',
  annexCost: 'Quadranten-Kosten',
  shipCapacity: 'Schiffskapazität',
  combatShipCost: 'Kampfschiff-Kosten',
  spyShipCost: 'Spionageschiff-Kosten',
  spyAttack: 'Spionageangriff',
  spyDefense: 'Spionageabwehr',
  spyLosses: 'Spionageverluste',
  extraSpyActionsPerTick: 'Spionageaktion/Tick',
};

/** Alle von 0 verschiedenen Rassenboni als Textzeilen, z. B. "+40 % Angriff". */
export function raceBonusLines(race: RaceId): string[] {
  const mods = RACES[race].modifiers;
  return (Object.keys(MODIFIER_LABELS) as (keyof RaceModifiers)[])
    .filter((k) => mods[k] !== 0)
    .map((k) =>
      k === 'extraSpyActionsPerTick'
        ? `+${mods[k]} ${MODIFIER_LABELS[k]}`
        : `${fmtSignedPct(mods[k])} ${MODIFIER_LABELS[k]}`,
    );
}

/** Namensvorschläge für KI-Imperien je Rasse. */
export const AI_EMPIRE_NAMES: Record<RaceId, string[]> = {
  terran: ['Terranische Allianz', 'Liga von Sol'],
  drakonid: ['Drakonisches Imperium', 'Klan der Glutschwingen'],
  elonid: ['Elonidischer Bund', 'Rat der Schatten'],
  collective: ['Das Kollektiv', 'Knoten Sieben'],
};

// ---------------------------------------------------------------------------
// Spionage
// ---------------------------------------------------------------------------

export const MISSION_TEXT: Record<SpyMission, string> = {
  recon: 'Aufklärung',
  theft: 'Ressourcenraub',
  sabotage: 'Sabotage',
};

// ---------------------------------------------------------------------------
// Ereignisse
// ---------------------------------------------------------------------------

export function shipList(ships: ShipCounts): string {
  const parts = SHIP_TYPE_IDS.filter((id) => (ships[id] ?? 0) > 0).map((id) => `${fmt(ships[id]!)}× ${SHIPS[id].name}`);
  return parts.length > 0 ? parts.join(', ') : 'keine';
}

export function empireName(state: GameState, id: string): string {
  return state.empires[id]?.name ?? id;
}

export type EventCategory = 'economy' | 'combat' | 'espionage';

export function eventCategory(event: GameEvent): EventCategory {
  switch (event.type) {
    case 'COMBAT':
    case 'FLEET_LAUNCHED':
    case 'FLEET_RETURNED':
      return 'combat';
    case 'SPY_REPORT':
    case 'SPY_INCIDENT':
      return 'espionage';
    default:
      return 'economy';
  }
}

/** Einzeilige Zusammenfassung eines Ereignisses aus Sicht des betroffenen Imperiums. */
export function describeEvent(state: GameState, event: GameEvent): string {
  switch (event.type) {
    case 'QUADRANTS_ANNEXED':
      return `${fmt(event.count)} Quadrant(en) für ${fmt(event.cost)} Credits annektiert`;
    case 'BUILDINGS_DEMOLISHED':
      return `${fmt(event.count)}× ${BUILDINGS[event.building].name} abgerissen`;
    case 'BUILDING_COMPLETED':
      return `${fmt(event.count)}× ${BUILDINGS[event.building].name} fertiggestellt`;
    case 'SHIPS_COMPLETED':
      return `${fmt(event.count)}× ${SHIPS[event.shipType].name} fertiggestellt`;
    case 'RESEARCH_COMPLETED':
      return `${RESEARCH[event.research].name} erreicht Stufe ${event.level}`;
    case 'FLEET_LAUNCHED':
      return `Flotte #${event.fleetId} gegen ${empireName(state, event.targetId)} gestartet – Ankunft Tick ${event.arrivalTick}`;
    case 'FLEET_RETURNED':
      return `Flotte #${event.fleetId} zurückgekehrt: ${shipList(event.ships)}`;
    case 'COMBAT': {
      const r = event.report;
      if (event.role === 'attacker') {
        return r.attackerWon
          ? `Angriff auf ${empireName(state, r.defenderId)} erfolgreich – ${fmt(r.quadrantsConquered)} Quadranten erobert`
          : `Angriff auf ${empireName(state, r.defenderId)} abgewehrt`;
      }
      return r.attackerWon
        ? `${empireName(state, r.attackerId)} hat uns besiegt – ${fmt(r.quadrantsConquered)} Quadranten verloren`
        : `Angriff von ${empireName(state, r.attackerId)} abgewehrt`;
    }
    case 'SPY_REPORT': {
      const r = event.report;
      return `${MISSION_TEXT[r.mission]} bei ${empireName(state, r.targetId)} ${r.success ? 'erfolgreich' : 'gescheitert'} – ${fmt(r.spiesLost)} von ${fmt(r.spiesSent)} Spionen verloren`;
    }
    case 'SPY_INCIDENT': {
      const who = event.attackerId ? ` von ${empireName(state, event.attackerId)}` : '';
      return event.success
        ? `Feindliche ${MISSION_TEXT[event.mission]} bemerkt – Täter unbekannt`
        : `${MISSION_TEXT[event.mission]}${who} abgewehrt`;
    }
  }
}

/** Einstufung für die farbliche Hervorhebung. */
export function eventTone(event: GameEvent): 'good' | 'bad' | 'neutral' {
  switch (event.type) {
    case 'COMBAT':
      return (event.role === 'attacker') === event.report.attackerWon ? 'good' : 'bad';
    case 'SPY_REPORT':
      return event.report.success ? 'good' : 'bad';
    case 'SPY_INCIDENT':
      return event.success ? 'bad' : 'good';
    default:
      return 'neutral';
  }
}
