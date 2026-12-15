/**
 * Allianzen (Phase 91): Bündnisse menschlicher Spieler. Mitglieder greifen sich nicht an und spionieren sich nicht aus.
 * Rollen: Gründer (lädt ein, zieht Einladungen zurück, entfernt Mitglieder) und Mitglied (kann gehen).
 * Verlässt der Gründer die Allianz, übernimmt das am längsten dabei gebliebene Mitglied; geht das letzte, ist sie aufgelöst.
 * Offene Einladungen zählen zur Obergrenze ALLIANCE_MAX_MEMBERS.
 * Phase 134: Profil (Beschreibung, Aufnahme-Status open/apply/closed), direkter Beitritt, Bewerbungen und die
 * Übergabe der Führung, wenn der Gründer lange keine Aktion ausgeführt hat.
 */
import {
  AI_ALLIANCE_MAX_MEMBERS,
  AI_ALLIANCE_MAX_MEMBERS_MAX,
  AI_ALLIANCE_MAX_MEMBERS_MIN,
  AI_ALLIANCE_MAX_SHARE_PERCENT,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MAX,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MIN,
  ALLIANCE_APPLICATIONS_MAX,
  ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX,
  ALLIANCE_DESCRIPTION_MAX_LENGTH,
  ALLIANCE_EXIT_PROTECTION_TICKS,
  ALLIANCE_FOUNDER_INACTIVE_TICKS,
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
import type {
  Alliance,
  AllianceChange,
  AllianceExit,
  AllianceId,
  AllianceRecruiting,
  Empire,
  EmpireId,
  GameEvent,
  GameRules,
  GameState,
  PlayerAction,
  PublicEmpire,
  SharedSpyReport,
  SpyReport,
  SpyReportEvent,
  ValidationResult,
} from './types';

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

/** Beschreibung bereinigt (eine Zeile, ohne Steuerzeichen); leer erlaubt, null wenn zu lang. */
export function normalizeAllianceDescription(raw: string): string | null {
  const cleaned = raw.replace(UNSAFE_CHARS, ' ').replace(/\s+/g, ' ').trim();
  return [...cleaned].length <= ALLIANCE_DESCRIPTION_MAX_LENGTH ? cleaned : null;
}

export const ALLIANCE_RECRUITING: readonly AllianceRecruiting[] = ['open', 'apply', 'closed'];

const isRecruiting = (value: unknown): value is AllianceRecruiting => ALLIANCE_RECRUITING.includes(value as AllianceRecruiting);

/** Aufnahme-Status einer Allianz (fehlt = closed). */
export function getRecruiting(alliance: Alliance): AllianceRecruiting {
  return alliance.recruiting ?? 'closed';
}

/** Offene Bewerbungen einer Allianz (fehlt = keine). */
export function getApplications(alliance: Alliance): EmpireId[] {
  return alliance.applications ?? [];
}

/** Neue Bewerberliste; leer fällt das Feld weg. */
function withApplications(alliance: Alliance, applications: EmpireId[]): Alliance {
  const { applications: _old, ...rest } = alliance;
  return applications.length > 0 ? { ...rest, applications } : rest;
}

/**
 * Allianzen aus Sicht eines Spielers: fremde Einladungen und Bewerbungen sieht nur die eigene Allianz, sonst nur die
 * an bzw. von ihm selbst.
 */
export function alliancesForView(alliances: readonly Alliance[], playerId: EmpireId): Alliance[] {
  return alliances.map((a) =>
    a.members.includes(playerId)
      ? a
      : withApplications({ ...a, invites: a.invites.filter((id) => id === playerId) }, getApplications(a).filter((id) => id === playerId)),
  );
}

/** Phase 134: Tick der letzten Aktion je Mitglied der eigenen Allianz (nur bekannte Werte). */
export function allianceActivityForView(state: GameState, playerId: EmpireId): Record<EmpireId, number> | undefined {
  const own = findAllianceOf(getAlliances(state), playerId);
  if (!own) return undefined;
  const activity: Record<EmpireId, number> = {};
  for (const id of own.members) {
    const tick = state.empires[id]?.lastActionTick;
    if (tick !== undefined) activity[id] = tick;
  }
  return activity;
}

/**
 * Höchstgröße einer KI-Allianz (Phase 127): Regel-Einstellung im Spielstand, sonst AI_ALLIANCE_MAX_MEMBERS; ein Wert
 * außerhalb der Grenzen wird auf AI_ALLIANCE_MAX_MEMBERS_MIN–_MAX begrenzt.
 */
export function aiAllianceMaxMembers(state: Pick<GameState, 'rules'>): number {
  const value = state.rules?.aiAllianceMaxMembers;
  if (value === undefined || !Number.isInteger(value)) return AI_ALLIANCE_MAX_MEMBERS;
  return Math.min(AI_ALLIANCE_MAX_MEMBERS_MAX, Math.max(AI_ALLIANCE_MAX_MEMBERS_MIN, value));
}

/**
 * Höchstanteil verbündeter oder eingeladener KI-Imperien als Bruchteil (Phase 127): Regel-Einstellung in Prozent im
 * Spielstand, sonst AI_ALLIANCE_MAX_SHARE_PERCENT; begrenzt auf AI_ALLIANCE_MAX_SHARE_PERCENT_MIN–_MAX.
 */
export function aiAllianceMaxShare(state: Pick<GameState, 'rules'>): number {
  const value = state.rules?.aiAllianceMaxShare;
  const percent =
    value === undefined || !Number.isInteger(value)
      ? AI_ALLIANCE_MAX_SHARE_PERCENT
      : Math.min(AI_ALLIANCE_MAX_SHARE_PERCENT_MAX, Math.max(AI_ALLIANCE_MAX_SHARE_PERCENT_MIN, value));
  return percent / 100;
}

/**
 * Setzt Regel-Einstellungen im Spielstand (neuer Stand, ohne Mutation). Wird ein Wert verkleinert, verlässt niemand
 * eine bestehende Allianz; es gibt nur keine Einladungen und Beitritte bzw. Gründungen über der neuen Grenze.
 */
export function withRules(state: GameState, rules: GameRules): GameState {
  return { ...state, rules: { ...state.rules, ...rules } };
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

/** Speicher der geteilten Aufklärung (Phase 124; ältere Stände haben keinen). */
export function getAllianceIntel(state: { allianceIntel?: SharedSpyReport[] }): SharedSpyReport[] {
  return state.allianceIntel ?? [];
}

/** Phase 124: Nur erfolgreiche Aufklärung lässt sich teilen (Raub, Sabotage und Fehlschläge verraten nichts über das Ziel). */
export function isShareableReport(report: SpyReport): boolean {
  return report.intel !== undefined;
}

/**
 * Phase 124: geteilte Aufklärung der übrigen Mitglieder der eigenen Allianz als SPY_REPORT (id = Ereignis-ID beim
 * Teilenden, empireId = Teilender), älteste zuerst. Ohne Allianz keine.
 */
export function allianceReportsForView(state: GameState, playerId: EmpireId): SpyReportEvent[] {
  const own = findAllianceOf(getAlliances(state), playerId);
  if (!own) return [];
  return getAllianceIntel(state)
    .filter((x) => x.allianceId === own.id && x.sharedBy !== playerId && own.members.includes(x.sharedBy))
    .sort((a, b) => a.tick - b.tick || a.eventId - b.eventId)
    .map((x) => ({ id: x.eventId, tick: x.tick, empireId: x.sharedBy, type: 'SPY_REPORT', report: x.report, shared: true }));
}

/**
 * Phase 124: Bericht in den Speicher der Allianz des Teilenden; je Ziel bleibt der neuere (ein älterer ändert nichts),
 * höchstens ALLIANCE_SHARED_REPORTS_MAX je Allianz (die ältesten fallen weg). Ohne Allianz unverändert.
 */
export function addSharedReport(state: GameState, sharedBy: EmpireId, eventId: number, tick: number, report: SpyReport): GameState {
  const alliance = findAllianceOf(getAlliances(state), sharedBy);
  if (!alliance || !isShareableReport(report)) return state;
  const all = getAllianceIntel(state);
  const existing = all.find((x) => x.allianceId === alliance.id && x.report.targetId === report.targetId);
  if (existing && existing.tick > tick) return state;
  const entry: SharedSpyReport = { allianceId: alliance.id, sharedBy, eventId, tick, report };
  const rest = all.filter((x) => x !== existing);
  const own = [...rest.filter((x) => x.allianceId === alliance.id), entry].sort((a, b) => a.tick - b.tick || a.eventId - b.eventId);
  const kept = own.slice(-ALLIANCE_SHARED_REPORTS_MAX);
  return { ...state, allianceIntel: [...rest.filter((x) => x.allianceId !== alliance.id), ...kept] };
}

/** Phase 124: neue, zum Teilen markierte Berichte (Ereignis-ID ab `fromEventId`) in den Speicher der Allianz übernehmen. */
export function storeSharedReports(state: GameState, fromEventId: number): GameState {
  let next = state;
  for (const e of state.events) {
    if (e.id >= fromEventId && e.type === 'SPY_REPORT' && e.shared) next = addSharedReport(next, e.empireId, e.id, e.tick, e.report);
  }
  return next;
}

/** Phase 124: Wird gerade geteilt? KI-Imperien in Allianzen teilen immer (Phase 127), Menschen nur auf Wunsch. */
export function sharesReport(state: GameState, empireId: EmpireId, wanted: boolean, report: SpyReport): boolean {
  if (!isShareableReport(report) || !findAllianceOf(getAlliances(state), empireId)) return false;
  return wanted || state.empires[empireId]?.isAI === true;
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
  /** Phase 124: eigenes Ereignis nach ID (voller Stand wie Spielersicht) */
  ownEvent?: (eventId: number) => GameEvent | undefined;
  /**
   * Phase 127: Höchstgröße einer KI-Allianz (`aiAllianceMaxMembers(state)`); nur auf dem vollen Stand gesetzt,
   * die Spielersicht braucht sie nicht (Menschen verbünden sich nicht mit der KI).
   */
  aiMaxMembers?: number;
}

/** Höchstgröße einer Allianz für diesen Handelnden: KI nach Regel-Einstellung, Menschen ALLIANCE_MAX_MEMBERS. */
function maxMembersFor(ctx: AllianceRuleContext): number {
  return ctx.actor.isAI ? (ctx.aiMaxMembers ?? AI_ALLIANCE_MAX_MEMBERS) : ALLIANCE_MAX_MEMBERS;
}

/** Gründer der eigenen Allianz? Gibt die Allianz zurück oder den Ablehnungsgrund. */
function founderAlliance(ctx: AllianceRuleContext): Alliance | ValidationResult {
  const own = findAllianceOf(ctx.alliances, ctx.actor.id);
  if (!own) return fail(REASONS.NOT_IN_ALLIANCE);
  if (own.founderId !== ctx.actor.id) return fail(REASONS.NOT_ALLIANCE_FOUNDER);
  return own;
}

const isResult = (value: Alliance | ValidationResult): value is ValidationResult => 'ok' in value;

/** Offene Plätze: Mitglieder und offene Einladungen zählen. */
const isFull = (ctx: AllianceRuleContext, alliance: Alliance) => alliance.members.length + alliance.invites.length >= maxMembersFor(ctx);

/** Mischt sich ein Mensch mit KI bzw. umgekehrt (Phase 127, Variante A)? */
const mixesAi = (ctx: AllianceRuleContext, alliance: Alliance, isAI: boolean) => alliance.members.some((id) => (ctx.target(id)?.isAI ?? isAI) !== isAI);

/**
 * Phase 134: gemeinsame Regeln für den Eintritt von `joinerId` ohne Einladung (direkt oder per Bewerbung):
 * Obergrenze, nur Menschen bzw. nur KI, Wiedereintrittssperre, keine Flotte der Allianz im Anflug.
 */
function checkEntry(ctx: AllianceRuleContext, alliance: Alliance, joinerId: EmpireId, joinerIsAI: boolean): ValidationResult {
  if (mixesAi(ctx, alliance, joinerIsAI)) return fail(REASONS.ALLIANCE_AI_EXCLUDED);
  if (isFull(ctx, alliance)) return fail(REASONS.ALLIANCE_FULL);
  if (getRejoinTick(ctx.allianceExits, ctx.tick, joinerId, alliance.id) !== null) return fail(REASONS.ALLIANCE_REJOIN_BLOCKED);
  if (ctx.hasIncomingFleet?.(alliance.members, joinerId)) return fail(REASONS.ALLIANCE_ATTACK_PENDING);
  return OK;
}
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
      if (alliance.members.length + alliance.invites.length >= maxMembersFor(ctx)) return fail(REASONS.ALLIANCE_FULL);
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
      if (alliance.members.length >= maxMembersFor(ctx)) return fail(REASONS.ALLIANCE_FULL);
      if (getRejoinTick(ctx.allianceExits, ctx.tick, actor.id, alliance.id) !== null) return fail(REASONS.ALLIANCE_REJOIN_BLOCKED);
      // Kein Beitritt, solange ein Mitglied dieser Allianz eine Flotte auf dich zufliegen hat (Phase 124)
      if (ctx.hasIncomingFleet?.(alliance.members, actor.id)) return fail(REASONS.ALLIANCE_ATTACK_PENDING);
      return OK;
    }
    case 'ALLIANCE_LEAVE':
      return own ? OK : fail(REASONS.NOT_IN_ALLIANCE);
    case 'ALLIANCE_SET_PROFILE': {
      const alliance = founderAlliance(ctx);
      if (isResult(alliance)) return alliance;
      if (typeof action.description !== 'string' || normalizeAllianceDescription(action.description) === null) {
        return fail(REASONS.INVALID_ALLIANCE_DESCRIPTION);
      }
      return isRecruiting(action.recruiting) ? OK : fail(REASONS.INVALID_ALLIANCE_RECRUITING);
    }
    case 'ALLIANCE_JOIN':
    case 'ALLIANCE_APPLY': {
      const alliance = alliances.find((a) => a.id === action.allianceId);
      if (!alliance) return fail(REASONS.ALLIANCE_NOT_FOUND);
      if (own) return fail(REASONS.ALREADY_IN_ALLIANCE);
      if (action.type === 'ALLIANCE_JOIN' && getRecruiting(alliance) !== 'open') return fail(REASONS.ALLIANCE_NOT_OPEN);
      if (action.type === 'ALLIANCE_APPLY') {
        if (getRecruiting(alliance) !== 'apply') return fail(REASONS.ALLIANCE_NOT_ACCEPTING_APPLICATIONS);
        if (alliance.invites.includes(actor.id)) return fail(REASONS.ALREADY_INVITED);
        if (getApplications(alliance).includes(actor.id)) return fail(REASONS.ALREADY_APPLIED);
      }
      const entry = checkEntry(ctx, alliance, actor.id, actor.isAI);
      if (!entry.ok || action.type === 'ALLIANCE_JOIN') return entry;
      if (getApplications(alliance).length >= ALLIANCE_APPLICATIONS_MAX) return fail(REASONS.ALLIANCE_APPLICATIONS_FULL);
      const mine = alliances.filter((a) => getApplications(a).includes(actor.id)).length;
      return mine >= ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX ? fail(REASONS.TOO_MANY_APPLICATIONS) : OK;
    }
    case 'ALLIANCE_WITHDRAW_APPLICATION': {
      const alliance = alliances.find((a) => a.id === action.allianceId);
      if (!alliance) return fail(REASONS.ALLIANCE_NOT_FOUND);
      return getApplications(alliance).includes(actor.id) ? OK : fail(REASONS.NOT_APPLIED);
    }
    case 'ALLIANCE_APPLICATION_ACCEPT':
    case 'ALLIANCE_APPLICATION_REJECT': {
      const alliance = founderAlliance(ctx);
      if (isResult(alliance)) return alliance;
      if (!getApplications(alliance).includes(action.targetId)) return fail(REASONS.NOT_APPLIED);
      if (action.type === 'ALLIANCE_APPLICATION_REJECT') return OK;
      const target = ctx.target(action.targetId);
      if (!target) return fail(REASONS.UNKNOWN_TARGET);
      if (target.allianceId !== undefined) return fail(REASONS.ALREADY_IN_ALLIANCE);
      return checkEntry(ctx, alliance, action.targetId, target.isAI);
    }
    case 'ALLIANCE_SHARE_REPORT': {
      if (!own) return fail(REASONS.NOT_IN_ALLIANCE);
      const event = Number.isInteger(action.eventId) ? ctx.ownEvent?.(action.eventId) : undefined;
      if (!event || event.type !== 'SPY_REPORT' || event.empireId !== actor.id) return fail(REASONS.REPORT_NOT_FOUND);
      if (!isShareableReport(event.report)) return fail(REASONS.REPORT_NOT_SHAREABLE);
      return event.shared ? fail(REASONS.REPORT_ALREADY_SHARED) : OK;
    }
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

/**
 * Phase 124: geteilte Berichte eines ausscheidenden Mitglieds entfernen; ohne `memberId` (Auflösung) den ganzen Speicher
 * der Allianz. Leerer Speicher fällt aus dem Stand.
 */
function withoutSharedReports(state: GameState, allianceId: AllianceId, memberId?: EmpireId): GameState {
  const all = getAllianceIntel(state);
  const kept = all.filter((x) => x.allianceId !== allianceId || (memberId !== undefined && x.sharedBy !== memberId));
  if (kept.length === all.length) return state;
  if (kept.length > 0) return { ...state, allianceIntel: kept };
  const { allianceIntel: _dropped, ...rest } = state;
  return rest;
}

/** Ein Mitglied verlässt die Allianz (gegangen oder entfernt); Gründerwechsel bzw. Auflösung inklusive. */
function removeMember(stateBefore: GameState, alliance: Alliance, memberId: EmpireId, change: 'left' | 'kicked', byId?: EmpireId): GameState {
  const members = alliance.members.filter((id) => id !== memberId);
  const state = withoutSharedReports(withExit(stateBefore, alliance, memberId), alliance.id, members.length === 0 ? undefined : memberId);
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

/** Entfernt ein Imperium aus allen Einladungen und (Phase 134) Bewerbungen. */
function withoutInvites(alliances: readonly Alliance[], empireId: EmpireId): Alliance[] {
  return alliances.map((a) => {
    const invited = a.invites.includes(empireId);
    const applied = getApplications(a).includes(empireId);
    if (!invited && !applied) return a;
    const updated = invited ? { ...a, invites: a.invites.filter((id) => id !== empireId) } : a;
    return applied ? withApplications(updated, getApplications(a).filter((id) => id !== empireId)) : updated;
  });
}

/** Phase 134: `joinerId` tritt bei (offene Allianz oder angenommene Bewerbung); Einladungen und Bewerbungen verfallen. */
function addMember(state: GameState, allianceId: AllianceId, joinerId: EmpireId, byId?: EmpireId): GameState {
  const rest = withoutInvites(getAlliances(state), joinerId);
  const alliance = rest.find((a) => a.id === allianceId)!;
  const updated = { ...alliance, members: [...alliance.members, joinerId] };
  return appendEvents(withAlliances(state, replaceAlliance(rest, updated)), updated.members.map((id) => event(updated, id, 'joined', joinerId, byId)));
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
    case 'ALLIANCE_SET_PROFILE': {
      const { description: _d, recruiting: _r, ...base } = own!;
      const description = normalizeAllianceDescription(action.description)!;
      const updated: Alliance = {
        ...base,
        ...(description !== '' ? { description } : {}),
        ...(action.recruiting !== 'closed' ? { recruiting: action.recruiting } : {}),
      };
      return withAlliances(state, replaceAlliance(alliances, updated));
    }
    case 'ALLIANCE_JOIN':
      return addMember(state, action.allianceId, actorId);
    case 'ALLIANCE_APPLY': {
      const alliance = alliances.find((a) => a.id === action.allianceId)!;
      const updated = withApplications(alliance, [...getApplications(alliance), actorId]);
      return appendEvents(withAlliances(state, replaceAlliance(alliances, updated)), [event(updated, updated.founderId, 'applied', actorId)]);
    }
    case 'ALLIANCE_WITHDRAW_APPLICATION': {
      const alliance = alliances.find((a) => a.id === action.allianceId)!;
      return withAlliances(state, replaceAlliance(alliances, withApplications(alliance, getApplications(alliance).filter((id) => id !== actorId))));
    }
    case 'ALLIANCE_APPLICATION_ACCEPT':
      return addMember(state, own!.id, action.targetId, actorId);
    case 'ALLIANCE_APPLICATION_REJECT': {
      const updated = withApplications(own!, getApplications(own!).filter((id) => id !== action.targetId));
      return appendEvents(withAlliances(state, replaceAlliance(alliances, updated)), [event(updated, action.targetId, 'applicationRejected', action.targetId, actorId)]);
    }
    case 'ALLIANCE_SHARE_REPORT': {
      const event = state.events.find((e): e is SpyReportEvent => e.id === action.eventId && e.type === 'SPY_REPORT')!;
      const marked = { ...state, events: state.events.map((e) => (e === event ? { ...event, shared: true as const } : e)) };
      return addSharedReport(marked, actorId, event.id, event.tick, event.report);
    }
  }
}

/**
 * Phase 124: Meldung nach einem Kampf gegen ein Allianzmitglied an die übrigen Mitglieder (das Ziel hat seinen
 * Kampfbericht). `attackerId` wie im Bericht des Opfers: bei getarnten Angriffen null. Ohne Allianz keine Ereignisse.
 */
export function allyCombatEvents(state: GameState, targetId: EmpireId, attackerId: EmpireId | null, attackerWon: boolean): EventEntry[] {
  const alliance = findAllianceOf(getAlliances(state), targetId);
  if (!alliance) return [];
  return alliance.members
    .filter((id) => id !== targetId)
    .map((id) => ({
      empireId: id,
      payload: { type: 'ALLY_COMBAT' as const, targetId, attackerId, attackerWon, allianceId: alliance.id, tag: alliance.tag },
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

/** Ist das Imperium nach seiner letzten Aktion zum Tick schon inaktiv (Phase 134)? Unbekannt = nicht inaktiv. */
export function isInactiveMember(empire: Pick<Empire, 'lastActionTick'> | undefined, tick: number): boolean {
  return empire?.lastActionTick !== undefined && tick - empire.lastActionTick >= ALLIANCE_FOUNDER_INACTIVE_TICKS;
}

/**
 * Phase 134 (im Tick): Mitglieder menschlicher Allianzen ohne bekannte Aktivität (Stände vor 0.98.0) bekommen den
 * aktuellen Tick, damit niemand gleich nach dem Update als inaktiv gilt. Ist der Gründer inaktiv, übernimmt das am
 * längsten dabei gebliebene aktive Mitglied; gibt es keins, bleibt alles.
 */
export function handOverInactiveFounders(state: GameState): GameState {
  const alliances = getAlliances(state);
  if (alliances.length === 0) return state;
  let next = state;
  const events: EventEntry[] = [];
  let changed = false;
  const updatedAlliances = alliances.map((alliance) => {
    if (next.empires[alliance.founderId]?.isAI !== false) return alliance;
    for (const id of alliance.members) {
      const e = next.empires[id];
      if (e && !e.isAI && e.lastActionTick === undefined) {
        next = { ...next, empires: { ...next.empires, [id]: { ...e, lastActionTick: next.tick } } };
      }
    }
    if (!isInactiveMember(next.empires[alliance.founderId], next.tick)) return alliance;
    const successor = alliance.members.find((id) => id !== alliance.founderId && next.empires[id] !== undefined && !isInactiveMember(next.empires[id], next.tick));
    if (successor === undefined) return alliance;
    changed = true;
    const updated = { ...alliance, founderId: successor };
    events.push(...updated.members.map((id) => event(updated, id, 'founderInactive', successor, alliance.founderId)));
    return updated;
  });
  return changed ? appendEvents(withAlliances(next, updatedAlliances), events) : next;
}
