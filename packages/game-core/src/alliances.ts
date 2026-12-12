/**
 * Allianzen (Phase 91): Bündnisse menschlicher Spieler. Mitglieder greifen sich nicht an und spionieren sich nicht aus.
 * Rollen: Gründer (lädt ein, zieht Einladungen zurück, entfernt Mitglieder) und Mitglied (kann gehen).
 * Verlässt der Gründer die Allianz, übernimmt das am längsten dabei gebliebene Mitglied; geht das letzte, ist sie aufgelöst.
 * Offene Einladungen zählen zur Obergrenze ALLIANCE_MAX_MEMBERS.
 */
import {
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_NAME_MAX_LENGTH,
  ALLIANCE_NAME_MIN_LENGTH,
  ALLIANCE_TAG_MAX_LENGTH,
  ALLIANCE_TAG_MIN_LENGTH,
} from './constants';
import { appendEvents, type EventEntry } from './events';
import { fail, OK, REASONS } from './reasons';
import type { Alliance, AllianceChange, AllianceId, Empire, EmpireId, GameState, PlayerAction, PublicEmpire, ValidationResult } from './types';

export type AllianceAction = Extract<PlayerAction, { type: `ALLIANCE_${string}` }>;

const TAG_PATTERN = /^[\p{L}\p{N}]+$/u;
/** Steuerzeichen und Zeichen, die die Schreibrichtung umdrehen */
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;

export function isAllianceAction(action: PlayerAction): action is AllianceAction {
  return action.type.startsWith('ALLIANCE_');
}

/** Allianzen eines Spielstands (ältere Stände haben keine). */
export function getAlliances(state: { alliances?: Alliance[] }): Alliance[] {
  return state.alliances ?? [];
}

export function findAllianceOf(alliances: readonly Alliance[], empireId: EmpireId): Alliance | undefined {
  return alliances.find((a) => a.members.includes(empireId));
}

/** Allianz je Mitglied – für die öffentlichen Imperiumsdaten. */
export function allianceIdsByMember(alliances: readonly Alliance[]): Map<EmpireId, AllianceId> {
  const map = new Map<EmpireId, AllianceId>();
  for (const alliance of alliances) for (const member of alliance.members) map.set(member, alliance.id);
  return map;
}

/** Sind beide Imperien in derselben Allianz? */
export function areAllied(state: { alliances?: Alliance[] }, a: EmpireId, b: EmpireId): boolean {
  const alliance = findAllianceOf(getAlliances(state), a);
  return alliance !== undefined && alliance.members.includes(b);
}

/** Allianzname bereinigt (eine Zeile, ohne Steuerzeichen); null, wenn zu kurz oder zu lang. */
export function normalizeAllianceName(raw: string): string | null {
  const cleaned = raw.replace(UNSAFE_CHARS, ' ').replace(/\s+/g, ' ').trim();
  const length = [...cleaned].length;
  return length >= ALLIANCE_NAME_MIN_LENGTH && length <= ALLIANCE_NAME_MAX_LENGTH ? cleaned : null;
}

/** Kürzel bereinigt (ohne Leerraum, nur Buchstaben und Ziffern); null bei ungültigem Kürzel. */
export function normalizeAllianceTag(raw: string): string | null {
  const cleaned = raw.trim();
  const length = [...cleaned].length;
  return length >= ALLIANCE_TAG_MIN_LENGTH && length <= ALLIANCE_TAG_MAX_LENGTH && TAG_PATTERN.test(cleaned) ? cleaned : null;
}

/** Allianzen aus Sicht eines Spielers: fremde Einladungen sieht nur die eigene Allianz, sonst nur die an ihn selbst. */
export function alliancesForView(alliances: readonly Alliance[], playerId: EmpireId): Alliance[] {
  return alliances.map((a) => (a.members.includes(playerId) ? a : { ...a, invites: a.invites.filter((id) => id === playerId) }));
}

/** Was die Allianzregeln wissen müssen; aus vollem Stand wie aus der Spielersicht. */
export interface AllianceRuleContext {
  actor: Empire;
  alliances: readonly Alliance[];
  target: (id: EmpireId) => PublicEmpire | undefined;
}

/** Gründer der eigenen Allianz? Gibt die Allianz zurück oder den Ablehnungsgrund. */
function founderAlliance(ctx: AllianceRuleContext): Alliance | ValidationResult {
  const own = findAllianceOf(ctx.alliances, ctx.actor.id);
  if (!own) return fail(REASONS.NOT_IN_ALLIANCE);
  if (own.founderId !== ctx.actor.id) return fail(REASONS.NOT_ALLIANCE_FOUNDER);
  return own;
}

const isResult = (value: Alliance | ValidationResult): value is ValidationResult => 'ok' in value;
const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function checkAllianceAction(ctx: AllianceRuleContext, action: AllianceAction): ValidationResult {
  const { actor, alliances } = ctx;
  if (actor.isAI) return fail(REASONS.ALLIANCE_AI_EXCLUDED);
  const own = findAllianceOf(alliances, actor.id);
  switch (action.type) {
    case 'ALLIANCE_FOUND': {
      if (own) return fail(REASONS.ALREADY_IN_ALLIANCE);
      if (typeof action.name !== 'string' || typeof action.tag !== 'string') return fail(REASONS.INVALID_ALLIANCE_NAME);
      const name = normalizeAllianceName(action.name);
      if (name === null) return fail(REASONS.INVALID_ALLIANCE_NAME);
      const tag = normalizeAllianceTag(action.tag);
      if (tag === null) return fail(REASONS.INVALID_ALLIANCE_TAG);
      if (alliances.some((a) => sameText(a.name, name))) return fail(REASONS.ALLIANCE_NAME_TAKEN);
      if (alliances.some((a) => sameText(a.tag, tag))) return fail(REASONS.ALLIANCE_TAG_TAKEN);
      return OK;
    }
    case 'ALLIANCE_INVITE': {
      const alliance = founderAlliance(ctx);
      if (isResult(alliance)) return alliance;
      if (action.targetId === actor.id) return fail(REASONS.SELF_TARGET);
      const target = ctx.target(action.targetId);
      if (!target) return fail(REASONS.UNKNOWN_TARGET);
      if (target.isAI) return fail(REASONS.ALLIANCE_AI_EXCLUDED);
      if (target.allianceId !== undefined) return fail(REASONS.ALREADY_IN_ALLIANCE);
      if (alliance.invites.includes(action.targetId)) return fail(REASONS.ALREADY_INVITED);
      if (alliance.members.length + alliance.invites.length >= ALLIANCE_MAX_MEMBERS) return fail(REASONS.ALLIANCE_FULL);
      return OK;
    }
    case 'ALLIANCE_CANCEL_INVITE': {
      const alliance = founderAlliance(ctx);
      if (isResult(alliance)) return alliance;
      return alliance.invites.includes(action.targetId) ? OK : fail(REASONS.NOT_INVITED);
    }
    case 'ALLIANCE_KICK': {
      const alliance = founderAlliance(ctx);
      if (isResult(alliance)) return alliance;
      if (action.targetId === actor.id) return fail(REASONS.SELF_TARGET);
      return alliance.members.includes(action.targetId) ? OK : fail(REASONS.NOT_ALLIANCE_MEMBER);
    }
    case 'ALLIANCE_ACCEPT':
    case 'ALLIANCE_DECLINE': {
      const alliance = alliances.find((a) => a.id === action.allianceId);
      if (!alliance) return fail(REASONS.ALLIANCE_NOT_FOUND);
      if (!alliance.invites.includes(actor.id)) return fail(REASONS.NOT_INVITED);
      if (action.type === 'ALLIANCE_DECLINE') return OK;
      if (own) return fail(REASONS.ALREADY_IN_ALLIANCE);
      if (alliance.members.length >= ALLIANCE_MAX_MEMBERS) return fail(REASONS.ALLIANCE_FULL);
      return OK;
    }
    case 'ALLIANCE_LEAVE':
      return own ? OK : fail(REASONS.NOT_IN_ALLIANCE);
    default: {
      const unknown: never = action;
      void unknown;
      return fail(REASONS.UNKNOWN_ACTION);
    }
  }
}

function event(alliance: Alliance, recipient: EmpireId, change: AllianceChange, subjectId: EmpireId, byId?: EmpireId): EventEntry {
  return {
    empireId: recipient,
    payload: { type: 'ALLIANCE', change, allianceId: alliance.id, name: alliance.name, tag: alliance.tag, subjectId, ...(byId !== undefined ? { byId } : {}) },
  };
}

function withAlliances(state: GameState, alliances: Alliance[]): GameState {
  return { ...state, alliances };
}

/** Ein Mitglied verlässt die Allianz (gegangen oder entfernt); Gründerwechsel bzw. Auflösung inklusive. */
function removeMember(state: GameState, alliance: Alliance, memberId: EmpireId, change: 'left' | 'kicked', byId?: EmpireId): GameState {
  const members = alliance.members.filter((id) => id !== memberId);
  const others = getAlliances(state).filter((a) => a.id !== alliance.id);
  if (members.length === 0) {
    return appendEvents(withAlliances(state, others), [event(alliance, memberId, 'dissolved', memberId)]);
  }
  const founderId = alliance.founderId === memberId ? members[0]! : alliance.founderId;
  const updated: Alliance = { ...alliance, members, founderId };
  const events = [memberId, ...members].map((id) => event(updated, id, change, memberId, byId));
  if (founderId !== alliance.founderId) events.push(...members.map((id) => event(updated, id, 'founderChanged', founderId)));
  return appendEvents(withAlliances(state, [...others, updated].sort((a, b) => a.id - b.id)), events);
}

/** Entfernt ein Imperium aus allen Einladungen. */
function withoutInvites(alliances: readonly Alliance[], empireId: EmpireId): Alliance[] {
  return alliances.map((a) => (a.invites.includes(empireId) ? { ...a, invites: a.invites.filter((id) => id !== empireId) } : a));
}

function replaceAlliance(alliances: readonly Alliance[], updated: Alliance): Alliance[] {
  return alliances.map((a) => (a.id === updated.id ? updated : a));
}

/** Wendet eine bereits geprüfte Allianzaktion an. */
export function applyAllianceAction(state: GameState, action: AllianceAction): GameState {
  const alliances = getAlliances(state);
  const actorId = action.empireId;
  const own = findAllianceOf(alliances, actorId);
  switch (action.type) {
    case 'ALLIANCE_FOUND': {
      const id = state.nextAllianceId ?? 1;
      const alliance: Alliance = {
        id,
        name: normalizeAllianceName(action.name)!,
        tag: normalizeAllianceTag(action.tag)!,
        founderId: actorId,
        members: [actorId],
        invites: [],
        foundedTick: state.tick,
      };
      const next = { ...state, alliances: [...withoutInvites(alliances, actorId), alliance], nextAllianceId: id + 1 };
      return appendEvents(next, [event(alliance, actorId, 'founded', actorId)]);
    }
    case 'ALLIANCE_INVITE': {
      const updated = { ...own!, invites: [...own!.invites, action.targetId] };
      return appendEvents(withAlliances(state, replaceAlliance(alliances, updated)), [event(updated, action.targetId, 'invited', action.targetId, actorId)]);
    }
    case 'ALLIANCE_CANCEL_INVITE': {
      const updated = { ...own!, invites: own!.invites.filter((id) => id !== action.targetId) };
      return withAlliances(state, replaceAlliance(alliances, updated));
    }
    case 'ALLIANCE_KICK':
      return removeMember(state, own!, action.targetId, 'kicked', actorId);
    case 'ALLIANCE_ACCEPT': {
      const rest = withoutInvites(alliances, actorId);
      const alliance = rest.find((a) => a.id === action.allianceId)!;
      const updated = { ...alliance, members: [...alliance.members, actorId] };
      return appendEvents(withAlliances(state, replaceAlliance(rest, updated)), updated.members.map((id) => event(updated, id, 'joined', actorId)));
    }
    case 'ALLIANCE_DECLINE': {
      const alliance = alliances.find((a) => a.id === action.allianceId)!;
      const updated = { ...alliance, invites: alliance.invites.filter((id) => id !== actorId) };
      return appendEvents(withAlliances(state, replaceAlliance(alliances, updated)), [event(updated, updated.founderId, 'declined', actorId)]);
    }
    case 'ALLIANCE_LEAVE':
      return removeMember(state, own!, actorId, 'left');
  }
}

/** Ein Imperium scheidet aus (Konto gelöscht, die KI übernimmt): raus aus Einladungen und der eigenen Allianz. */
export function removeFromAlliances(state: GameState, empireId: EmpireId): GameState {
  const alliances = getAlliances(state);
  if (alliances.length === 0) return state;
  const cleaned = withAlliances(state, withoutInvites(alliances, empireId));
  const own = findAllianceOf(getAlliances(cleaned), empireId);
  return own ? removeMember(cleaned, own, empireId, 'left') : cleaned;
}
