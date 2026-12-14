/**
 * KI-Allianzen (Phase 127, Variante A): KI-Imperien gründen Allianzen nur mit anderen KI-Imperien, laden ähnlich große
 * ein, nehmen Einladungen an oder lehnen ab und verlassen Allianzen wieder (Zerfall). Alles läuft über dieselben
 * Aktionen wie bei Menschen (ALLIANCE_FOUND/INVITE/ACCEPT/DECLINE/LEAVE/KICK) und damit durch validateAction.
 * Balancing-Schutz: kleine Allianzen (aiAllianceMaxMembers: Regel-Einstellung, Vorgabe AI_ALLIANCE_MAX_MEMBERS), höchstens ein Anteil der KI verbündet
 * (aiAllianceMaxShare, Vorgabe AI_ALLIANCE_MAX_SHARE_PERCENT), die Spitzenreiter bleiben außen vor (AI_ALLIANCE_TOP_EXCLUDED).
 * Zufall nur über den Seeded-PRNG des States.
 */
import { applyAction, validateAction } from './actions';
import { aiAllianceMaxMembers, aiAllianceMaxShare, findAllianceOf, getAlliances } from './alliances';
import {
  AI_ALLIANCE_LEAVE_CHANCE,
  AI_ALLIANCE_MIN_TICK,
  AI_ALLIANCE_NAME_MAX_ATTEMPTS,
  AI_ALLIANCE_NAME_PARTS,
  AI_ALLIANCE_SIZE_RATIO,
  AI_ALLIANCE_SPLIT_RATIO,
  AI_ALLIANCE_TOP_EXCLUDED,
  AI_DIPLOMACY_INTERVAL_TICKS,
} from './constants';
import { getEmpireScore } from './protection';
import { nextFloat, nextInt, type RngState } from './rng';
import { getSortedEmpireIds } from './state';
import type { AiProfile, Alliance, EmpireId, GameState, PlayerAction } from './types';

function tryApply(state: GameState, action: PlayerAction): GameState {
  return validateAction(state, action).ok ? applyAction(state, action) : state;
}

function roll(state: GameState): [number, GameState] {
  const [value, rng] = nextFloat(state.rng);
  return [value, { ...state, rng }];
}

/** Punkte, Rangfolge und Anteil der verbündeten KI; einmal je Diplomatie-Schritt berechnet. */
interface DiplomacyView {
  score: Map<EmpireId, number>;
  top: Set<EmpireId>;
  /** KI-Imperien in einer Allianz oder mit offener Einladung */
  committed: number;
  aiCount: number;
  /** Höchstanteil verbündeter KI als Bruchteil (aiAllianceMaxShare) */
  maxShare: number;
}

function diplomacyView(state: GameState): DiplomacyView {
  const ids = getSortedEmpireIds(state);
  const score = new Map(ids.map((id) => [id, getEmpireScore(state.empires[id]!)]));
  const ranked = [...ids].sort((a, b) => score.get(b)! - score.get(a)! || (a < b ? -1 : 1));
  const alliances = getAlliances(state);
  const ai = ids.filter((id) => state.empires[id]!.isAI);
  const committed = ai.filter((id) => alliances.some((a) => a.members.includes(id) || a.invites.includes(id))).length;
  return { score, top: new Set(ranked.slice(0, AI_ALLIANCE_TOP_EXCLUDED)), committed, aiCount: ai.length, maxShare: aiAllianceMaxShare(state) };
}

/** Ähnlich groß: größere ÷ kleinere Punktzahl höchstens AI_ALLIANCE_SIZE_RATIO. */
export function aiSimilarSize(a: number, b: number): boolean {
  const low = Math.min(a, b);
  return low > 0 && Math.max(a, b) / low <= AI_ALLIANCE_SIZE_RATIO;
}

function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;
}

function membersAverage(view: DiplomacyView, alliance: Alliance, without?: EmpireId): number {
  return average(alliance.members.filter((id) => id !== without).map((id) => view.score.get(id) ?? 0));
}

/** Ist noch Platz für eine weitere verbündete KI (aiAllianceMaxShare)? */
function hasShareLeft(view: DiplomacyView): boolean {
  return view.committed + 1 <= view.maxShare * view.aiCount;
}

/** Nur KI-Mitglieder, Platz frei, ähnliche Größe, kein Spitzenreiter: darf `id` dieser Allianz beitreten? */
function fitsAlliance(state: GameState, view: DiplomacyView, alliance: Alliance, id: EmpireId): boolean {
  if (view.top.has(id)) return false;
  if (!alliance.members.every((m) => state.empires[m]?.isAI)) return false;
  if (alliance.members.length >= aiAllianceMaxMembers(state)) return false;
  return aiSimilarSize(view.score.get(id) ?? 0, membersAverage(view, alliance));
}

/** Bester Kandidat für eine Einladung: freie KI, die passt, mit der ähnlichsten Punktzahl (bei Gleichstand kleinere ID). */
function bestCandidate(state: GameState, view: DiplomacyView, alliance: Alliance): EmpireId | null {
  const alliances = getAlliances(state);
  const target = membersAverage(view, alliance);
  let best: EmpireId | null = null;
  let bestGap = Infinity;
  for (const id of getSortedEmpireIds(state)) {
    const e = state.empires[id]!;
    if (!e.isAI || alliance.members.includes(id)) continue;
    if (alliances.some((a) => a.members.includes(id) || a.invites.includes(id))) continue;
    if (!fitsAlliance(state, view, alliance, id)) continue;
    const gap = Math.abs(Math.log((view.score.get(id) ?? 0) / target));
    if (gap < bestGap) {
      best = id;
      bestGap = gap;
    }
  }
  return best;
}

function pick<T>(rng: RngState, items: readonly T[]): [T, RngState] {
  const [i, next] = nextInt(rng, 0, items.length - 1);
  return [items[i]!, next];
}

/** Freier Name und freies Kürzel für eine neue KI-Allianz (AI_ALLIANCE_NAME_PARTS); bei Belegung mit Zählung. */
export function aiAllianceName(rng: RngState, alliances: readonly Alliance[]): { name: string; tag: string; rng: RngState } {
  const names = new Set(alliances.map((a) => a.name.toLowerCase()));
  const tags = new Set(alliances.map((a) => a.tag.toLowerCase()));
  let r = rng;
  let name = '';
  let tag = '';
  for (let i = 0; i < AI_ALLIANCE_NAME_MAX_ATTEMPTS; i++) {
    let stem: string;
    let ending: string;
    let pact: string;
    [stem, r] = pick(r, AI_ALLIANCE_NAME_PARTS.stems);
    [ending, r] = pick(r, AI_ALLIANCE_NAME_PARTS.endings);
    [pact, r] = pick(r, AI_ALLIANCE_NAME_PARTS.pacts);
    name = `${stem}${ending} ${pact}`;
    tag = `${stem.slice(0, 3)}${pact[0]}`.toUpperCase();
    if (!names.has(name.toLowerCase()) && !tags.has(tag.toLowerCase())) return { name, tag, rng: r };
  }
  for (let n = 2; ; n++) {
    const numberedName = `${name} ${n}`;
    const numberedTag = `${tag.slice(0, 3)}${n}`;
    if (!names.has(numberedName.toLowerCase()) && !tags.has(numberedTag.toLowerCase())) return { name: numberedName, tag: numberedTag, rng: r };
  }
}

/** Einladungen beantworten: die erste passende annehmen, die übrigen ablehnen. */
function answerInvites(state: GameState, view: DiplomacyView, id: EmpireId): GameState {
  let s = state;
  for (const alliance of getAlliances(state).filter((a) => a.invites.includes(id))) {
    const joined = findAllianceOf(getAlliances(s), id) !== undefined;
    const accept = !joined && fitsAlliance(s, view, alliance, id);
    const next = tryApply(s, { type: accept ? 'ALLIANCE_ACCEPT' : 'ALLIANCE_DECLINE', empireId: id, allianceId: alliance.id });
    // Annehmen kann scheitern (z. B. Flotte eines Mitglieds unterwegs): dann ablehnen
    s = next !== s || !accept ? next : tryApply(s, { type: 'ALLIANCE_DECLINE', empireId: id, allianceId: alliance.id });
  }
  return s;
}

/** Im Bündnis: Zerfall (zu groß, zu klein, Zufall), als Gründer neue Mitglieder einladen. */
function maintainAlliance(state: GameState, view: DiplomacyView, id: EmpireId, alliance: Alliance): GameState {
  const leave: PlayerAction = { type: 'ALLIANCE_LEAVE', empireId: id };
  if (view.top.has(id)) return tryApply(state, leave);
  const others = membersAverage(view, alliance, id);
  if (others > 0 && (view.score.get(id) ?? 0) > AI_ALLIANCE_SPLIT_RATIO * others) return tryApply(state, leave);
  let s = state;
  let chance: number;
  [chance, s] = roll(s);
  if (chance < AI_ALLIANCE_LEAVE_CHANCE) return tryApply(s, leave);
  if (alliance.founderId !== id) return s;
  // Gründer entfernt ein Mitglied, das weit zurückgefallen ist (eines je Prüfung)
  const laggard = alliance.members.find((m) => m !== id && (view.score.get(m) ?? 0) * AI_ALLIANCE_SPLIT_RATIO < membersAverage(view, alliance, m));
  if (laggard !== undefined) return tryApply(s, { type: 'ALLIANCE_KICK', empireId: id, targetId: laggard });
  if (alliance.members.length + alliance.invites.length >= aiAllianceMaxMembers(s) || !hasShareLeft(view)) return s;
  const candidate = bestCandidate(s, view, alliance);
  return candidate === null ? s : tryApply(s, { type: 'ALLIANCE_INVITE', empireId: id, targetId: candidate });
}

/** Ohne Bündnis: mit allianceWillingness eine Allianz gründen, wenn es einen passenden Partner gibt, und ihn einladen. */
function maybeFound(state: GameState, view: DiplomacyView, id: EmpireId, profile: AiProfile): GameState {
  if (view.top.has(id) || !hasShareLeft(view) || view.committed + 2 > view.maxShare * view.aiCount) return state;
  const alone: Alliance = { id: 0, name: '', tag: '', founderId: id, members: [id], invites: [], foundedTick: state.tick };
  if (bestCandidate(state, view, alone) === null) return state;
  let s = state;
  let chance: number;
  [chance, s] = roll(s);
  if (chance >= profile.allianceWillingness) return s;
  const named = aiAllianceName(s.rng, getAlliances(s));
  s = tryApply({ ...s, rng: named.rng }, { type: 'ALLIANCE_FOUND', empireId: id, name: named.name, tag: named.tag });
  const founded = findAllianceOf(getAlliances(s), id);
  if (!founded) return s;
  const candidate = bestCandidate(s, { ...view, committed: view.committed + 1 }, founded);
  return candidate === null ? s : tryApply(s, { type: 'ALLIANCE_INVITE', empireId: id, targetId: candidate });
}

/**
 * Diplomatie-Schritt einer KI (Phase 127), nur alle AI_DIPLOMACY_INTERVAL_TICKS Ticks ab AI_ALLIANCE_MIN_TICK:
 * Einladungen beantworten, dann im Bündnis Zerfall und Einladungen, sonst evtl. gründen.
 */
export function aiDiplomacy(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  if (state.tick < AI_ALLIANCE_MIN_TICK || state.tick % AI_DIPLOMACY_INTERVAL_TICKS !== 0) return state;
  const view = diplomacyView(state);
  let s = answerInvites(state, view, id);
  const own = findAllianceOf(getAlliances(s), id);
  const fresh = s === state ? view : diplomacyView(s);
  s = own ? maintainAlliance(s, fresh, id, own) : getAlliances(s).some((a) => a.invites.includes(id)) ? s : maybeFound(s, fresh, id, profile);
  return s;
}
