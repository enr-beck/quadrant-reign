/**
 * Nachrichtenprotokoll zwischen Client und Server (JSON über WebSocket).
 * Reine Typen und Strukturprüfung – keine Netzwerkbibliothek.
 */
import { MAX_EMPIRE_NAME_LENGTH } from './constants';
import type { AdminAction, AdminEmpireChanges, AdminLogEntry, AdminView, EmpireId, PlayerAction, PlayerView, RaceId, ShipCounts, ValidationResult } from './types';

/** Wird bei inkompatiblen Änderungen am Protokoll oder an der PlayerView erhöht. */
export const PROTOCOL_VERSION = 4;

/** Längste Chatnachricht in Zeichen (nach dem Bereinigen). */
export const MAX_CHAT_MESSAGE_LENGTH = 300;

/** Eine Chatnachricht der Partie. Der Name kommt vom Server aus dem Spielstand. */
export interface ChatMessage {
  /** fortlaufend steigend je Partie */
  id: number;
  empireId: EmpireId;
  name: string;
  text: string;
  /** Serverzeit in ms seit Epoche */
  sentAt: number;
}

/** WebSocket-Close-Code: dasselbe Imperium wurde in einer anderen Verbindung übernommen. */
export const CLOSE_CODE_REPLACED = 4000;

// ---------------------------------------------------------------------------
// Client → Server
// ---------------------------------------------------------------------------

export type ClientMessage =
  /** Beitreten; mit `token` wird ein bestehendes Imperium übernommen (Name/Rasse werden dann ignoriert). */
  | { type: 'JOIN'; protocol: number; name: string; race: RaceId; token?: string }
  /** `action.empireId` wird vom Server durch das Imperium der Verbindung ersetzt. */
  | { type: 'ACTION'; requestId: number; action: PlayerAction }
  /** Chatnachricht an alle Spieler der Partie; der Server bereinigt den Text. */
  | { type: 'CHAT_SEND'; text: string }
  /** Eingriff der Spielleitung; der Server prüft, ob die Verbindung Admin-Rechte hat. */
  | { type: 'ADMIN_ACTION'; requestId: number; action: AdminAction };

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
  | 'TOO_MANY_EMPIRES'
  /** zu viele Chatnachrichten in kurzer Zeit; die Nachricht wurde verworfen */
  | 'CHAT_RATE_LIMITED'
  /** Chatnachricht leer oder zu lang */
  | 'INVALID_CHAT'
  /** Admin-Nachricht ohne Admin-Recht */
  | 'NOT_ADMIN';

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
      /** Verbindung hat Admin-Rechte (Serverkonfiguration ADMIN_EMPIRES) */
      admin: boolean;
    }
  | { type: 'TICK_UPDATE'; view: PlayerView; msUntilNextTick: number }
  | { type: 'STATE_UPDATE'; view: PlayerView }
  | { type: 'ACTION_RESULT'; requestId: number; result: ValidationResult }
  | { type: 'ERROR'; code: ProtocolErrorCode }
  /** die letzten Nachrichten, direkt nach WELCOME (auch beim Wiederverbinden) */
  | { type: 'CHAT_HISTORY'; messages: ChatMessage[] }
  | { type: 'CHAT_MESSAGE'; message: ChatMessage }
  /** nur an Admins: alle Imperien mit ihren Werten und das Änderungsprotokoll, älteste zuerst (nach dem Beitritt, jedem Tick und jeder Änderung) */
  | { type: 'ADMIN_STATE'; admin: AdminView; log: AdminLogEntry[] }
  | { type: 'ADMIN_RESULT'; requestId: number; result: ValidationResult };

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

/** Zählliste (Schiffe, bei Admin-Aktionen auch Einrichtungen): Objekt aus Zahlen. Ob Schlüssel und Anzahlen gültig sind, prüfen validateAction bzw. validateAdminAction. */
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

/** Optionale Zahl: fehlt (undefined) oder ist eine endliche Zahl; sonst ungültig. */
function optionalNumber(value: unknown): { ok: true; value: number | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, value: undefined };
  return isFiniteNumber(value) ? { ok: true, value } : { ok: false };
}

/**
 * Prüft die Struktur einer Admin-Aktion und baut sie neu auf; unbekannte Felder fallen weg.
 * Ob die Werte erlaubt sind, prüft validateAdminAction, ob die Verbindung Admin ist, der Server.
 */
export function parseAdminAction(value: unknown): AdminAction | null {
  if (!isRecord(value) || value.type !== 'ADMIN_SET_EMPIRE' || !isString(value.targetId) || !isRecord(value.changes)) return null;
  const changes = parseAdminChanges(value.changes);
  if (!changes) return null;
  if (value.deltas === undefined) return { type: 'ADMIN_SET_EMPIRE', targetId: value.targetId, changes };
  const deltas = isRecord(value.deltas) ? parseAdminChanges(value.deltas) : null;
  return deltas ? { type: 'ADMIN_SET_EMPIRE', targetId: value.targetId, changes, deltas } : null;
}

function parseAdminChanges(raw: Record<string, unknown>): AdminEmpireChanges | null {
  const changes: AdminEmpireChanges = {};
  for (const key of ['credits', 'titanium', 'quadrants'] as const) {
    const parsed = optionalNumber(raw[key]);
    if (!parsed.ok) return null;
    if (parsed.value !== undefined) changes[key] = parsed.value;
  }
  for (const key of ['buildings', 'ships'] as const) {
    if (raw[key] === undefined) continue;
    const counts = parseShips(raw[key]);
    if (!counts) return null;
    changes[key] = counts as never;
  }
  return changes;
}

/** Bereinigt einen Imperiumsnamen; null, wenn er leer oder zu lang ist. */
export function normalizeEmpireName(name: string): string | null {
  // Steuerzeichen entfernen, Leerraum zusammenfassen
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0 || cleaned.length > MAX_EMPIRE_NAME_LENGTH) return null;
  return cleaned;
}

/**
 * Bereinigt eine Chatnachricht: ohne Steuerzeichen und Steuerzeichen der Schreibrichtung (die sonst
 * folgenden Text umdrehen könnten), Leerraum zusammengefasst, eine Zeile. null, wenn leer oder zu lang.
 */
export function normalizeChatText(text: string): string | null {
  const cleaned = text
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length === 0 || [...cleaned].length > MAX_CHAT_MESSAGE_LENGTH) return null;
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
    case 'CHAT_SEND':
      return isString(value.text) ? { type: 'CHAT_SEND', text: value.text } : null;
    case 'ADMIN_ACTION': {
      if (!isFiniteNumber(value.requestId)) return null;
      const action = parseAdminAction(value.action);
      return action ? { type: 'ADMIN_ACTION', requestId: value.requestId, action } : null;
    }
    default:
      return null;
  }
}

/** Liest eine Server-Nachricht (Client-Seite); prüft nur den Typ, der Server gilt als vertrauenswürdig. */
export function parseServerMessage(value: unknown): ServerMessage | null {
  if (!isRecord(value) || !isString(value.type)) return null;
  const known = ['WELCOME', 'TICK_UPDATE', 'STATE_UPDATE', 'ACTION_RESULT', 'ERROR', 'CHAT_HISTORY', 'CHAT_MESSAGE', 'ADMIN_STATE', 'ADMIN_RESULT'];
  return known.includes(value.type) ? (value as unknown as ServerMessage) : null;
}
