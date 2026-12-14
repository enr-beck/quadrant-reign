/**
 * Allianzen (Phase 91): Bündnisse menschlicher Spieler. Mitglieder greifen sich nicht an und spionieren sich nicht aus.
 * Rollen: Gründer (lädt ein, zieht Einladungen zurück, entfernt Mitglieder) und Mitglied (kann gehen).
 * Verlässt der Gründer die Allianz, übernimmt das am längsten dabei gebliebene Mitglied; geht das letzte, ist sie aufgelöst.
 * Offene Einladungen zählen zur Obergrenze ALLIANCE_MAX_MEMBERS.
 */
import {
  ALLIANCE_EXIT_PROTECTION_TICKS,
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_NAME_MAX_LENGTH,
  ALLIANCE_NAME_MIN_LENGTH,
  ALLIANCE_REJOIN_COOLDOWN_TICKS,
  ALLIANCE_SHARED_REPORTS_MAX,
  ALLIANCE_TAG_MAX_LENGTH,
  ALLIANCE_TAG_MIN_LENGTH,
} from './constants';
import { appendEvents, type EventEntry } from './events';
import { fail, OK, REASONS } from './reasons';
import type { Alliance, AllianceChange, AllianceExit, AllianceId, Empire, EmpireId, GameEvent, GameState, PlayerAction, PublicEmpire, ValidationResult } from './types';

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

/** Laufende Sperren eines Spielstands (Phase 124; ältere Stände haben keine). */
export function getAllianceExits(state: { allianceExits?: AllianceExit[] }): AllianceExit[] {
  return state.allianceExits ?? [];
}

/** Sperren, an denen ein Spieler beteiligt ist und die zum Tick noch wirken – für die Spielersicht. */
export function allianceExitsForView(exits: readonly AllianceExit[], playerId: EmpireId, tick: number): AllianceExit[] {
  return exits.filter((x) => isExitActive(x, tick) && (x.empireId === playerId || x.formerAllies.includes(playerId)));
}

const isExitActive = (exit: AllianceExit, tick: number) => tick < exit.protectedUntil || tick < exit.rejoinFrom;

/** Phase 124: Schützt eine Sperre nach Austritt bzw. Rauswurf die beiden Imperien gerade voreinander? */
export function isFormerAllyProtected(exits: readonly AllianceExit[], tick: number, a: EmpireId, b: EmpireId): boolean {
  return exits.some(
    (x) => tick < x.protectedUntil && ((x.empireId === a && x.formerAllies.includes(b)) || (x.empireId === b && x.formerAllies.includes(a))),
  );
}

/** Phase 124: Ab welchem Tick darf `empireId` wieder in `allianceId`? null = sofort. */
export function getRejoinTick(exits: readonly AllianceExit[], tick: number, empireId: EmpireId, allianceId: AllianceId): number | null {
  let until: number | null = null;
  for (const x of exits) if (x.empireId === empireId && x.allianceId === allianceId && tick < x.rejoinFrom) until = Math.max(until ?? 0, x.rejoinFrom);
  return until;
}

/**
 * Phase 124: Spionageberichte der übrigen Mitglieder der eigenen Allianz (höchstens ALLIANCE_SHARED_REPORTS_MAX,
 * die neuesten), älteste zuerst; nur Berichte seit Gründung der Allianz und nur von aktuellen Mitgliedern.
 */
export function getAllianceReports(state: GameState, playerId: EmpireId): GameEvent[] {
  const own = findAllianceOf(getAlliances(state), playerId);
  if (!own || own.members.length < 2) return [];
  const others = new Set(own.members.filter((id) => id !== playerId));
  const reports: GameEvent[] = [];
  for (let i = state.events.length - 1; i >= 0 && reports.length < ALLIANCE_SHARED_REPORTS_MAX; i--) {
    const e = state.events[i]!;
    if (e.type === 'SPY_REPORT' && others.has(e.empireId) && e.tick >= own.foundedTick) reports.push(e);
  }
  return reports.reverse();
}

/** Was die Allianzregeln wissen müssen; aus vollem Stand wie aus der Spielersicht. */
export interface AllianceRuleContext {
  tick: number;
  actor: Empire;
  alliances: readonly Alliance[];
  target: (id: EmpireId) => PublicEmpire | undefined;
  /** Phase 124: laufende Sperren nach Austritt (aus der Spielersicht nur die eigenen) */
  allianceExits: readonly AllianceExit[];
  /**
   * Phase 124: Fliegt gerade eine Flotte eines der Imperien auf `targetId` zu? Nur auf dem vollen Stand bekannt;
   * aus der Spielersicht fehlt die Prüfung (dort entscheidet der Server).
   */
  hasIncomingFleet?: (fromIds: readonly EmpireId[], targetId: EmpireId) => boolean;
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
      // Phase 127 (Variante A): KI-Imperien verbünden sich nur untereinander, Menschen nur mit Menschen
      if (target.isAI !== actor.isAI) return fail(REASONS.ALLIANCE_AI_EXCLUDED);
      if (target.allianceId !== undefined) return fail(REASONS.ALREADY_IN_ALLIANCE);
      if (alliance.invites.includes(action.targetId)) return fail(REASONS.ALREADY_INVITED);
      if (alliance.members.length + alliance.invites.length >= ALLIANCE_MAX_MEMBERS) return fail(REASONS.ALLIANCE_FULL);
      if (getRejoinTick(ctx.allianceExits, ctx.tick, action.targetId, alliance.id) !== null) return fail(REASONS.ALLIANCE_REJOIN_BLOCKED);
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
      if (alliance.members.some((id) => (ctx.target(id)?.isAI ?? actor.isAI) !== actor.isAI)) return fail(REASONS.ALLIANCE_AI_EXCLUDED);
      if (alliance.members.length >= ALLIANCE_MAX_MEMBERS) return fail(REASONS.ALLIANCE_FULL);
      if (getRejoinTick(ctx.allianceExits, ctx.tick, actor.id, alliance.id) !== null) return fail(REASONS.ALLIANCE_REJOIN_BLOCKED);
      // Kein Beitritt, solange ein Mitglied dieser Allianz eine Flotte auf dich zufliegen hat (Phase 124)
      if (ctx.hasIncomingFleet?.(alliance.members, actor.id)) return fail(REASONS.ALLIANCE_ATTACK_PENDING);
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

/** Phase 124: Sperre nach Austritt bzw. Rauswurf anlegen; abgelaufene Sperren fallen dabei weg. */
function withExit(state: GameState, alliance: Alliance, memberId: EmpireId): GameState {
  const formerAllies = alliance.members.filter((id) => id !== memberId);
  const kept = getAllianceExits(state).filter((x) => isExitActive(x, state.tick));
  const exit: AllianceExit = {
    empireId: memberId,
    allianceId: alliance.id,
    formerAllies,
    tick: state.tick,
    protectedUntil: state.tick + ALLIANCE_EXIT_PROTECTION_TICKS,
    rejoinFrom: state.tick + ALLIANCE_REJOIN_COOLDOWN_TICKS,
  };
  return { ...state, allianceExits: [...kept, exit] };
}

/** Ein Mitglied verlässt die Allianz (gegangen oder entfernt); Gründerwechsel bzw. Auflösung inklusive. */
function removeMember(stateBefore: GameState, alliance: Alliance, memberId: EmpireId, change: 'left' | 'kicked', byId?: EmpireId): GameState {
  const state = withExit(stateBefore, alliance, memberId);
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

/**
 * Phase 124: Angriffswarnung an alle Mitglieder der Allianz des Ziels (auch an das Ziel), wenn eine Angriffsflotte
 * startet. Ohne Allianz des Ziels keine Ereignisse.
 */
export function allyAttackWarnings(state: GameState, targetId: EmpireId, arrivalTick: number): EventEntry[] {
  const alliance = findAllianceOf(getAlliances(state), targetId);
  if (!alliance) return [];
  return alliance.members.map((id) => ({
    empireId: id,
    payload: { type: 'ALLY_ATTACKED' as const, targetId, arrivalTick, allianceId: alliance.id, tag: alliance.tag },
  }));
}

/** Ein Imperium scheidet aus (Konto gelöscht, die KI übernimmt): raus aus Einladungen und der eigenen Allianz. */
export function removeFromAlliances(state: GameState, empireId: EmpireId): GameState {
  const alliances = getAlliances(state);
  if (alliances.length === 0) return state;
  const cleaned = withAlliances(state, withoutInvites(alliances, empireId));
  const own = findAllianceOf(getAlliances(cleaned), empireId);
  return own ? removeMember(cleaned, own, empireId, 'left') : cleaned;
}
