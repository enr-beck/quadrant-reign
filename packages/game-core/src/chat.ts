/**
 * Chat-Kanäle (Phase 36): allgemeiner Chat der Partie, Räume und Direktnachrichten.
 * Nur Kennungen und Prüfungen, die Server und Web teilen – keine Spielregel und keine Anzeigetexte.
 *   general                      allgemeiner Chat
 *   room:<schlüssel>             Raum; Schlüssel = Raumname klein geschrieben
 *   dm:<imperiumA>:<imperiumB>   Direktnachrichten, Imperium-IDs sortiert
 *   alliance:<id>                Allianz-Kanal (Phase 91), sichtbar für die Mitglieder laut Spielstand
 */
import { CHAT_REACTIONS } from './constants/limits';
import type { AllianceId, EmpireId, SpyMission } from './types';

/** Kennung einer Reaktion aus dem festen Satz (Phase 118). */
export type ChatReactionId = (typeof CHAT_REACTIONS)[number];

export function isChatReaction(value: unknown): value is ChatReactionId {
  return typeof value === 'string' && (CHAT_REACTIONS as readonly string[]).includes(value);
}

export const CHAT_GENERAL = 'general';

/** Raumnamen: Buchstaben, Ziffern, `-` und `_`, so viele Zeichen. */
export const ROOM_NAME_MIN_LENGTH = 2;
export const ROOM_NAME_MAX_LENGTH = 20;
const ROOM_NAME = /^[\p{L}\p{N}_-]+$/u;

/** Längster Grund einer Meldung in Zeichen (nach dem Bereinigen). */
export const MAX_REPORT_REASON_LENGTH = 300;

export type ParsedChannel =
  | { kind: 'general' }
  | { kind: 'room'; key: string }
  | { kind: 'dm'; a: EmpireId; b: EmpireId }
  | { kind: 'alliance'; allianceId: AllianceId };

/** Raumname bereinigen: ohne führendes `#` und Leerraum. Gibt Anzeigename und Schlüssel zurück, null bei ungültigem Namen. */
export function normalizeRoomName(raw: string): { key: string; name: string } | null {
  const name = raw.trim().replace(/^#/, '');
  const length = [...name].length;
  if (length < ROOM_NAME_MIN_LENGTH || length > ROOM_NAME_MAX_LENGTH || !ROOM_NAME.test(name)) return null;
  return { key: name.toLowerCase(), name };
}

export const roomChannel = (key: string): string => `room:${key}`;

/** Kanal einer Allianz (Phase 91). */
export const allianceChannel = (allianceId: AllianceId): string => `alliance:${allianceId}`;

/**
 * Systemnachrichten im Chat (Phase 124): Absender `CHAT_SYSTEM_EMPIRE` (kann kein Imperium sein), der Text ist ein
 * maschinenlesbarer Hinweis, den der Client übersetzt.
 */
export const CHAT_SYSTEM_EMPIRE = '#system';

/**
 * Hinweis einer Systemnachricht: Kampf gegen ein Allianzmitglied (nach dem Kampf; `attackerId` null bei getarnten
 * Angriffen, Phase 83) oder eine per Aufklärung entdeckte Flotte auf dem Weg zu einem Mitglied (Phase 128;
 * `mission` fehlt bei einem Angriff).
 */
export type ChatSystemNotice =
  | { kind: 'allyCombat'; targetId: EmpireId; attackerId: EmpireId | null; tick: number; attackerWon: boolean }
  | { kind: 'allyThreat'; targetId: EmpireId; attackerId: EmpireId; spotterId: EmpireId; arrivalTick: number; mission?: SpyMission };

const THREAT_MISSIONS: readonly string[] = ['recon', 'theft', 'sabotage'] satisfies readonly SpyMission[];

/**
 * Aufbau: `allyCombat:<Ziel>:<Angreifer oder leer>:<Tick>:<1 = Angreifer gewann, sonst 0>` bzw.
 * `allyThreat:<Ziel>:<Angreifer>:<Entdecker>:<Ankunfts-Tick>:<Mission oder leer>`
 */
export function formatSystemNotice(notice: ChatSystemNotice): string {
  if (notice.kind === 'allyThreat') {
    return `allyThreat:${notice.targetId}:${notice.attackerId}:${notice.spotterId}:${notice.arrivalTick}:${notice.mission ?? ''}`;
  }
  return `allyCombat:${notice.targetId}:${notice.attackerId ?? ''}:${notice.tick}:${notice.attackerWon ? 1 : 0}`;
}

/** Hinweis aus dem Text einer Systemnachricht; null bei unbekanntem Aufbau. */
export function parseSystemNotice(text: string): ChatSystemNotice | null {
  const parts = text.split(':');
  if (parts.length === 5 && parts[0] === 'allyCombat' && parts[1] && /^\d+$/.test(parts[3]!) && (parts[4] === '0' || parts[4] === '1')) {
    return { kind: 'allyCombat', targetId: parts[1], attackerId: parts[2] || null, tick: Number(parts[3]), attackerWon: parts[4] === '1' };
  }
  if (parts.length === 6 && parts[0] === 'allyThreat' && parts[1] && parts[2] && parts[3] && /^\d+$/.test(parts[4]!)) {
    const mission = parts[5]!;
    if (mission !== '' && !THREAT_MISSIONS.includes(mission)) return null;
    return {
      kind: 'allyThreat',
      targetId: parts[1],
      attackerId: parts[2],
      spotterId: parts[3],
      arrivalTick: Number(parts[4]),
      ...(mission ? { mission: mission as SpyMission } : {}),
    };
  }
  return null;
}

/** Kanal der Direktnachrichten zweier Imperien (unabhängig von der Reihenfolge). */
export function dmChannel(a: EmpireId, b: EmpireId): string {
  const [first, second] = [a, b].sort();
  return `dm:${first}:${second}`;
}

/** Zerlegt einen Kanal; null bei unbekanntem oder ungültigem Aufbau. */
export function parseChannel(channel: string): ParsedChannel | null {
  if (channel === CHAT_GENERAL) return { kind: 'general' };
  if (channel.startsWith('room:')) {
    const room = normalizeRoomName(channel.slice(5));
    return room && room.key === channel.slice(5) ? { kind: 'room', key: room.key } : null;
  }
  if (channel.startsWith('alliance:')) {
    const id = Number(channel.slice(9));
    return Number.isSafeInteger(id) && id > 0 && allianceChannel(id) === channel ? { kind: 'alliance', allianceId: id } : null;
  }
  if (channel.startsWith('dm:')) {
    const parts = channel.slice(3).split(':');
    if (parts.length !== 2) return null;
    const [a, b] = parts as [string, string];
    if (a === '' || b === '' || a === b || dmChannel(a, b) !== channel) return null;
    return { kind: 'dm', a, b };
  }
  return null;
}

/** Der Gesprächspartner in einem Direktkanal, oder null (kein Direktkanal oder nicht beteiligt). */
export function dmPartner(channel: string, self: EmpireId): EmpireId | null {
  const parsed = parseChannel(channel);
  if (parsed?.kind !== 'dm') return null;
  if (parsed.a === self) return parsed.b;
  if (parsed.b === self) return parsed.a;
  return null;
}
