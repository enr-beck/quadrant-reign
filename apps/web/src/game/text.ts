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
  type RaceId,
  type RaceModifiers,
  type Reason,
  type ShipCounts,
  type SpyMission,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import type { OnlineError } from './online';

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

/** Online-Modus: Verbindungs- und Protokollfehler. */
export const ONLINE_TEXT: Record<OnlineError | 'NOT_CONNECTED', string> = {
  NOT_CONNECTED: 'Keine Verbindung zum Server',
  CONNECTION_FAILED: 'Server nicht erreichbar',
  REPLACED: 'Dein Imperium wurde in einem anderen Fenster geöffnet',
  INVALID_MESSAGE: 'Der Server hat eine Nachricht nicht verstanden',
  PROTOCOL_MISMATCH: 'Server und Spiel haben unterschiedliche Versionen',
  NOT_JOINED: 'Noch nicht beigetreten',
  ALREADY_JOINED: 'Bereits beigetreten',
  UNKNOWN_TOKEN: 'Dein Imperium ist auf diesem Server nicht bekannt',
  INVALID_NAME: 'Ungültiger Name oder Rasse',
  GAME_FULL: 'Die Partie ist voll',
};

/** Text zu einem Ablehnungs- oder Fehlercode (unbekannte Codes werden unverändert angezeigt). */
export function codeText(code: string): string {
  if (Object.prototype.hasOwnProperty.call(REASON_TEXT, code)) return REASON_TEXT[code as Reason];
  if (Object.prototype.hasOwnProperty.call(ONLINE_TEXT, code)) return ONLINE_TEXT[code as keyof typeof ONLINE_TEXT];
  return code;
}

/** Lesbarer Grund für eine Ablehnung. */
export function reasonText(result: ValidationResult): string {
  return result.ok ? '' : codeText(result.reason);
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

/** Alles mit Imperiumsnamen: Spielersicht oder voller Spielstand. */
export interface NameSource {
  empires: Record<string, { name: string } | undefined>;
}

export function empireName(names: NameSource, id: string): string {
  return Object.prototype.hasOwnProperty.call(names.empires, id) ? (names.empires[id]?.name ?? id) : id;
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
export function describeEvent(names: NameSource, event: GameEvent): string {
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
      return `Flotte #${event.fleetId} gegen ${empireName(names, event.targetId)} gestartet – Ankunft Tick ${event.arrivalTick}`;
    case 'FLEET_RETURNED':
      return `Flotte #${event.fleetId} zurückgekehrt: ${shipList(event.ships)}`;
    case 'COMBAT': {
      const r = event.report;
      if (event.role === 'attacker') {
        return r.attackerWon
          ? `Angriff auf ${empireName(names, r.defenderId)} erfolgreich – ${fmt(r.quadrantsConquered)} Quadranten erobert`
          : `Angriff auf ${empireName(names, r.defenderId)} abgewehrt`;
      }
      return r.attackerWon
        ? `${empireName(names, r.attackerId)} hat uns besiegt – ${fmt(r.quadrantsConquered)} Quadranten verloren`
        : `Angriff von ${empireName(names, r.attackerId)} abgewehrt`;
    }
    case 'SPY_REPORT': {
      const r = event.report;
      return `${MISSION_TEXT[r.mission]} bei ${empireName(names, r.targetId)} ${r.success ? 'erfolgreich' : 'gescheitert'} – ${fmt(r.spiesLost)} von ${fmt(r.spiesSent)} Spionen verloren`;
    }
    case 'SPY_INCIDENT': {
      const who = event.attackerId ? ` von ${empireName(names, event.attackerId)}` : '';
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
