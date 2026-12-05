/**
 * Nachrichtenprotokoll zwischen Client und Server (JSON über WebSocket).
 * Reine Typen und Strukturprüfung – keine Netzwerkbibliothek.
 */
import { MAX_EMPIRE_NAME_LENGTH } from './constants';
import type { EmpireId, PlayerAction, PlayerView, RaceId, ShipCounts, ValidationResult } from './types';

/** Wird bei inkompatiblen Änderungen am Protokoll oder an der PlayerView erhöht. */
export const PROTOCOL_VERSION = 1;

/** WebSocket-Close-Code: dasselbe Imperium wurde in einer anderen Verbindung übernommen. */
export const CLOSE_CODE_REPLACED = 4000;

// ---------------------------------------------------------------------------
// Client → Server
// ---------------------------------------------------------------------------

export type ClientMessage =
  /** Beitreten; mit `token` wird ein bestehendes Imperium übernommen (Name/Rasse werden dann ignoriert). */
  | { type: 'JOIN'; protocol: number; name: string; race: RaceId; token?: string }
  /** `action.empireId` wird vom Server durch das Imperium der Verbindung ersetzt. */
  | { type: 'ACTION'; requestId: number; action: PlayerAction };

// ---------------------------------------------------------------------------
// Server → Client
// ---------------------------------------------------------------------------

export type ProtocolErrorCode =
  | 'INVALID_MESSAGE'
  | 'PROTOCOL_MISMATCH'
  | 'NOT_JOINED'
  | 'ALREADY_JOINED'
  | 'UNKNOWN_TOKEN'
  | 'INVALID_NAME'
  | 'GAME_FULL'
  /** zu viele Nachrichten in kurzer Zeit; die Nachricht wurde verworfen */
  | 'RATE_LIMITED'
  /** von dieser Adresse wurden zuletzt zu viele neue Imperien angelegt */
  | 'TOO_MANY_EMPIRES';

export type ServerMessage =
  | {
      type: 'WELCOME';
      playerId: EmpireId;
      /** Geheimnis zum Wiederverbinden – nur dieser Client kennt es */
      token: string;
      view: PlayerView;
      tickIntervalMs: number;
      /** Millisekunden bis zum nächsten Tick (relativ, damit Uhrabweichungen keine Rolle spielen) */
      msUntilNextTick: number;
    }
  | { type: 'TICK_UPDATE'; view: PlayerView; msUntilNextTick: number }
  | { type: 'STATE_UPDATE'; view: PlayerView }
  | { type: 'ACTION_RESULT'; requestId: number; result: ValidationResult }
  | { type: 'ERROR'; code: ProtocolErrorCode };

// ---------------------------------------------------------------------------
// Prüfung eingehender Nachrichten
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Schiffsliste: Objekt aus Zahlen. Ob Typen und Anzahlen gültig sind, prüft validateAction. */
function parseShips(value: unknown): ShipCounts | null {
  if (!isRecord(value)) return null;
  const ships: Record<string, number> = {};
  for (const [key, count] of Object.entries(value)) {
    if (!isFiniteNumber(count)) return null;
    // defineProperty statt Zuweisung: ein Schlüssel "__proto__" bleibt eine harmlose eigene Eigenschaft
    Object.defineProperty(ships, key, { value: count, enumerable: true, writable: true, configurable: true });
  }
  return ships as ShipCounts;
}

/**
 * Prüft die Struktur einer Aktion (Feldtypen) und baut sie neu auf; unbekannte Felder fallen weg.
 * Die Spielregeln selbst prüft anschließend validateAction.
 */
export function parseAction(value: unknown): PlayerAction | null {
  if (!isRecord(value) || !isString(value.type) || !isString(value.empireId)) return null;
  const empireId = value.empireId;
  switch (value.type) {
    case 'ANNEX_QUADRANTS':
      return isFiniteNumber(value.count) ? { type: 'ANNEX_QUADRANTS', empireId, count: value.count } : null;
    case 'BUILD':
    case 'DEMOLISH': {
      if (!isString(value.building) || !isFiniteNumber(value.count)) return null;
      const type = value.type === 'BUILD' ? 'BUILD' : 'DEMOLISH';
      return { type, empireId, building: value.building as never, count: value.count };
    }
    case 'BUILD_SHIPS':
      return isString(value.shipType) && isFiniteNumber(value.count)
        ? { type: 'BUILD_SHIPS', empireId, shipType: value.shipType as never, count: value.count }
        : null;
    case 'START_RESEARCH':
      return isString(value.research) ? { type: 'START_RESEARCH', empireId, research: value.research as never } : null;
    case 'LAUNCH_ATTACK': {
      const ships = parseShips(value.ships);
      return isString(value.targetId) && ships ? { type: 'LAUNCH_ATTACK', empireId, targetId: value.targetId, ships } : null;
    }
    case 'SPY':
      return isString(value.targetId) && isString(value.mission) && isFiniteNumber(value.spies)
        ? { type: 'SPY', empireId, targetId: value.targetId, mission: value.mission as never, spies: value.spies }
        : null;
    case 'TRADE':
      return isString(value.side) && isFiniteNumber(value.count)
        ? { type: 'TRADE', empireId, side: value.side as never, count: value.count }
        : null;
    default:
      return null;
  }
}

/** Bereinigt einen Imperiumsnamen; null, wenn er leer oder zu lang ist. */
export function normalizeEmpireName(name: string): string | null {
  // Steuerzeichen entfernen, Leerraum zusammenfassen
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0 || cleaned.length > MAX_EMPIRE_NAME_LENGTH) return null;
  return cleaned;
}

/**
 * Prüft eine eingehende Client-Nachricht (bereits per JSON.parse gelesen).
 * Gibt eine sauber aufgebaute Nachricht zurück oder null bei ungültiger Struktur.
 * Ob Rasse oder Name gültig sind, entscheidet der Server (eigene Fehlercodes).
 */
export function parseClientMessage(value: unknown): ClientMessage | null {
  if (!isRecord(value) || !isString(value.type)) return null;
  switch (value.type) {
    case 'JOIN': {
      if (!isFiniteNumber(value.protocol) || !isString(value.name) || !isString(value.race)) return null;
      if (value.token !== undefined && !isString(value.token)) return null;
      const msg: ClientMessage = { type: 'JOIN', protocol: value.protocol, name: value.name, race: value.race as RaceId };
      if (value.token !== undefined) msg.token = value.token;
      return msg;
    }
    case 'ACTION': {
      if (!isFiniteNumber(value.requestId)) return null;
      const action = parseAction(value.action);
      return action ? { type: 'ACTION', requestId: value.requestId, action } : null;
    }
    default:
      return null;
  }
}

/** Liest eine Server-Nachricht (Client-Seite); prüft nur den Typ, der Server gilt als vertrauenswürdig. */
export function parseServerMessage(value: unknown): ServerMessage | null {
  if (!isRecord(value) || !isString(value.type)) return null;
  const known = ['WELCOME', 'TICK_UPDATE', 'STATE_UPDATE', 'ACTION_RESULT', 'ERROR'];
  return known.includes(value.type) ? (value as unknown as ServerMessage) : null;
}
