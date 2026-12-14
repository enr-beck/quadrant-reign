import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { aiFreshIntel, runAiTurns } from '../src/ai';
import { aiAllianceName, aiDiplomacy, aiSimilarSize } from '../src/aiDiplomacy';
import { addSharedReport, aiAllianceMaxMembers, aiAllianceMaxShare, findAllianceOf, getAlliances, withRules } from '../src/alliances';
import { getSpyShipType, resolveSpyMission } from '../src/espionage';
import {
  AI_ALLIANCE_MAX_MEMBERS,
  AI_ALLIANCE_MAX_SHARE_PERCENT,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MAX,
  AI_ALLIANCE_MIN_TICK,
  AI_ALLIANCE_SIZE_RATIO,
  AI_ALLIANCE_TOP_EXCLUDED,
  AI_DIPLOMACY_INTERVAL_TICKS,
  AI_ALLIANCE_MAX_MEMBERS_MAX,
  AI_ALLIANCE_MAX_MEMBERS_MIN,
  AI_PROFILES,
  ALLIANCE_MAX_MEMBERS,
} from '../src/constants';
import { getEmpireScore } from '../src/protection';
import { REASONS } from '../src/reasons';
import { createRng } from '../src/rng';
import { getSortedEmpireIds, updateEmpire } from '../src/state';
import type { AiProfile, GameEvent, GameState, KnownIntel, PlayerAction } from '../src/types';
import { deepFreeze, reasonOf, testGame } from './helpers';

const H = 'empire-01';
const profile: AiProfile = { ...AI_PROFILES.terran, allianceWillingness: 1 };
const never: AiProfile = { ...AI_PROFILES.terran, allianceWillingness: 0 };

/** Ein Mensch und `ai` KI-Imperien gleicher Rasse, alle gleich groß, Tick passend für die Diplomatie. */
function game(ai = 9): GameState {
  const s = testGame({ seed: 11, players: ['terran', ...Array.from({ length: ai }, () => 'terran:ai' as const)], protectionOver: true });
  return { ...s, tick: AI_ALLIANCE_MIN_TICK };
}
const aiIds = (s: GameState) => getSortedEmpireIds(s).filter((id) => s.empires[id]!.isAI);

/** Die ersten AI_ALLIANCE_TOP_EXCLUDED Imperien deutlich größer machen, damit klar ist, wer Spitzenreiter ist. */
function withLeaders(s: GameState, leaders: readonly string[]): GameState {
  return leaders.reduce((acc, id) => updateEmpire(acc, id, (e) => ({ ...e, quadrants: e.quadrants * 4 })), s);
}

describe('Regeln: nur KI unter sich (Phase 127, Variante A)', () => {
  it('KI gründet und lädt KI ein; gemischte Einladungen bleiben ausgeschlossen', () => {
    const s0 = game(3);
    const [k1, k2] = aiIds(s0);
    const found: PlayerAction = { type: 'ALLIANCE_FOUND', empireId: k1!, name: 'Stellar Foedus', tag: 'STEF' };
    expect(reasonOf(s0, found)).toBeUndefined();
    const s1 = applyAction(s0, found);
    expect(reasonOf(s1, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: k2! })).toBeUndefined();
    expect(reasonOf(s1, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: H })).toBe(REASONS.ALLIANCE_AI_EXCLUDED);
    const s2 = applyAction(s0, { type: 'ALLIANCE_FOUND', empireId: H, name: 'Menschenbund', tag: 'MB' });
    expect(reasonOf(s2, { type: 'ALLIANCE_INVITE', empireId: H, targetId: k2! })).toBe(REASONS.ALLIANCE_AI_EXCLUDED);
  });
});

describe('KI-Diplomatie', () => {
  it('nur zu den Diplomatie-Ticks und erst ab AI_ALLIANCE_MIN_TICK', () => {
    const s = game();
    const [k] = aiIds(s);
    expect(aiDiplomacy({ ...s, tick: AI_ALLIANCE_MIN_TICK + 1 }, k!, profile)).toEqual({ ...s, tick: AI_ALLIANCE_MIN_TICK + 1 });
    expect(aiDiplomacy({ ...s, tick: AI_DIPLOMACY_INTERVAL_TICKS }, k!, profile)).toEqual({ ...s, tick: AI_DIPLOMACY_INTERVAL_TICKS });
  });

  it('gründet mit passendem Partner und lädt ihn ein; der Partner nimmt im nächsten Schritt an', () => {
    let s = deepFreeze(game());
    const leaders = getSortedEmpireIds(s).slice(0, AI_ALLIANCE_TOP_EXCLUDED);
    s = withLeaders(s, leaders);
    const k = aiIds(s).find((id) => !leaders.includes(id))!;
    s = aiDiplomacy(s, k, profile);
    const alliance = findAllianceOf(getAlliances(s), k)!;
    expect(alliance.founderId).toBe(k);
    expect(alliance.invites).toHaveLength(1);
    const invited = alliance.invites[0]!;
    expect(s.empires[invited]!.isAI).toBe(true);
    expect(leaders).not.toContain(invited);
    s = aiDiplomacy(s, invited, profile);
    expect(findAllianceOf(getAlliances(s), invited)?.id).toBe(alliance.id);
  });

  it('gründet nicht ohne Bereitschaft, nicht als Spitzenreiter, nicht ohne ähnlich großen Partner', () => {
    const s = game();
    const [k] = aiIds(s);
    expect(getAlliances(aiDiplomacy(s, k!, never))).toEqual([]);
    // k als einziger Riese: Spitzenreiter und ohne ähnlichen Partner
    const big = updateEmpire(s, k!, (e) => ({ ...e, quadrants: e.quadrants * 10 }));
    expect(getAlliances(aiDiplomacy(big, k!, profile))).toEqual([]);
    expect(aiSimilarSize(100, 100 * AI_ALLIANCE_SIZE_RATIO)).toBe(true);
    expect(aiSimilarSize(100, 100 * AI_ALLIANCE_SIZE_RATIO + 1)).toBe(false);
  });

  it('Balancing-Schutz: höchstens AI_ALLIANCE_MAX_MEMBERS je Allianz und AI_ALLIANCE_MAX_SHARE_PERCENT der KI verbündet', () => {
    let s = game(12);
    s = withLeaders(s, getSortedEmpireIds(s).slice(0, AI_ALLIANCE_TOP_EXCLUDED));
    // Viele Diplomatie-Runden mit voller Bereitschaft
    for (let round = 0; round < 12; round++) {
      for (const id of aiIds(s)) s = aiDiplomacy(s, id, profile);
      s = { ...s, tick: s.tick + AI_DIPLOMACY_INTERVAL_TICKS };
    }
    const alliances = getAlliances(s);
    expect(alliances.length).toBeGreaterThan(0);
    for (const a of alliances) expect(a.members.length + a.invites.length).toBeLessThanOrEqual(AI_ALLIANCE_MAX_MEMBERS);
    const committed = aiIds(s).filter((id) => alliances.some((a) => a.members.includes(id) || a.invites.includes(id)));
    expect(committed.length).toBeLessThanOrEqual((AI_ALLIANCE_MAX_SHARE_PERCENT / 100) * aiIds(s).length);
  });

  it('Zerfall: ein Mitglied, das weit über die anderen wächst, tritt aus', () => {
    let s = game();
    const [k1, k2] = aiIds(s);
    s = applyAction(s, { type: 'ALLIANCE_FOUND', empireId: k1!, name: 'Stellar Foedus', tag: 'STEF' });
    s = applyAction(s, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: k2! });
    s = applyAction(s, { type: 'ALLIANCE_ACCEPT', empireId: k2!, allianceId: 1 });
    s = updateEmpire(s, k2!, (e) => ({ ...e, quadrants: e.quadrants * 3 }));
    expect(getEmpireScore(s.empires[k2!]!)).toBeGreaterThan(2 * getEmpireScore(s.empires[k1!]!));
    s = aiDiplomacy(s, k2!, never);
    expect(findAllianceOf(getAlliances(s), k2!)).toBeUndefined();
  });

  it('Namen: frei, Kürzel aus Wortstamm und Bündniswort, bei Belegung mit Zählung', () => {
    const first = aiAllianceName(createRng(1), []);
    expect(first.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(first.tag).toMatch(/^[A-Z]{4}$/);
    const taken = [{ id: 1, name: first.name, tag: first.tag, founderId: 'x', members: ['x'], invites: [], foundedTick: 0 }];
    const again = aiAllianceName(createRng(1), taken);
    expect(again.name.toLowerCase()).not.toBe(first.name.toLowerCase());
  });

  it('geteilte Aufklärung: die KI nutzt den jüngsten geteilten Bericht eines Verbündeten aus dem Speicher der Allianz', () => {
    let s = game(3);
    const [k1, k2] = aiIds(s);
    const intel = { quadrants: 7, resources: { credits: 1, titanium: 2 } } as KnownIntel['intel'];
    const report = { attackerId: k2!, targetId: H, mission: 'recon' as const, success: true, spiesSent: 1, spiesLost: 0, intel };
    // Ohne Allianz wird nichts geteilt; das eigene Wissen des anderen zählt nicht
    s = updateEmpire(s, k2!, (e) => ({ ...e, knownIntel: { ...e.knownIntel, [H]: { tick: s.tick, intel } } }));
    expect(addSharedReport(s, k2!, 1, s.tick, report)).toBe(s);
    expect(aiFreshIntel(s, s.empires[k1!]!, H)).toBeUndefined();
    s = applyAction(s, { type: 'ALLIANCE_FOUND', empireId: k1!, name: 'Stellar Foedus', tag: 'STEF' });
    s = applyAction(s, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: k2! });
    s = applyAction(s, { type: 'ALLIANCE_ACCEPT', empireId: k2!, allianceId: 1 });
    expect(aiFreshIntel(s, s.empires[k1!]!, H)).toBeUndefined();
    s = addSharedReport(s, k2!, 1, s.tick, report);
    expect(aiFreshIntel(s, s.empires[k1!]!, H)).toEqual({ tick: s.tick, intel });
    // Nach dem Austritt sind die geteilten Einträge weg
    s = applyAction(s, { type: 'ALLIANCE_LEAVE', empireId: k2! });
    expect(aiFreshIntel(s, s.empires[k1!]!, H)).toBeUndefined();
  });

  it('KI-Imperien in Allianzen teilen erfolgreiche Aufklärung immer', () => {
    let s = game(3);
    const [k1, k2] = aiIds(s);
    s = applyAction(s, { type: 'ALLIANCE_FOUND', empireId: k1!, name: 'Stellar Foedus', tag: 'STEF' });
    s = applyAction(s, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: k2! });
    s = applyAction(s, { type: 'ALLIANCE_ACCEPT', empireId: k2!, allianceId: 1 });
    const spyType = getSpyShipType(s.empires[k1!]!.race);
    s = updateEmpire(s, k1!, (e) => ({ ...e, ships: { ...e.ships, [spyType]: 500 } }));
    const result = resolveSpyMission(s, k1!, H, 'recon', { [spyType]: 500 });
    const payload = result.events[0]!.payload as Extract<GameEvent, { type: 'SPY_REPORT' }>;
    expect(payload.shared).toBe(payload.report.intel ? true : undefined);
    expect(payload.report.intel).toBeDefined();
  });

  it('runAiTurns lässt sich ohne Diplomatie ausführen (Vergleich in der Simulation) und bleibt deterministisch', () => {
    const s = game();
    expect(getAlliances(runAiTurns(s, { diplomacy: false }))).toEqual([]);
    expect(runAiTurns(s)).toEqual(runAiTurns(s));
  });
});

describe('einstellbare Höchstgröße der KI-Allianzen (GameState.rules.aiAllianceMaxMembers)', () => {
  /** Viele Diplomatie-Runden; nur der erste freie Bot gründet, damit der KI-Anteil nicht vorher ausgeschöpft ist. */
  function rounds(start: GameState, count = 16): GameState {
    let s = start;
    const founder = free(start)[0];
    for (let round = 0; round < count; round++) {
      for (const id of aiIds(s)) s = aiDiplomacy(s, id, id === founder ? profile : never);
      s = { ...s, tick: s.tick + AI_DIPLOMACY_INTERVAL_TICKS };
    }
    return s;
  }
  const largest = (s: GameState) => Math.max(0, ...getAlliances(s).map((a) => a.members.length + a.invites.length));
  const base = () => withLeaders(game(16), getSortedEmpireIds(game(16)).slice(0, AI_ALLIANCE_TOP_EXCLUDED));
  /** KI-Imperien außerhalb der Spitzengruppe */
  const free = (s: GameState) => aiIds(s).filter((id) => !getSortedEmpireIds(s).slice(0, AI_ALLIANCE_TOP_EXCLUDED).includes(id));

  /** KI-Allianz mit `size` Mitgliedern direkt über Aktionen. */
  function allianceOf(start: GameState, size: number): GameState {
    const ids = free(start);
    let s = applyAction(start, { type: 'ALLIANCE_FOUND', empireId: ids[0]!, name: 'Stellar Foedus', tag: 'STEF' });
    for (const id of ids.slice(1, size)) {
      s = applyAction(s, { type: 'ALLIANCE_INVITE', empireId: ids[0]!, targetId: id });
      s = applyAction(s, { type: 'ALLIANCE_ACCEPT', empireId: id, allianceId: 1 });
    }
    return s;
  }

  it('ohne Feld gilt die Vorgabe AI_ALLIANCE_MAX_MEMBERS; Werte werden auf die Grenzen begrenzt', () => {
    expect(aiAllianceMaxMembers({})).toBe(AI_ALLIANCE_MAX_MEMBERS);
    expect(aiAllianceMaxMembers({ rules: {} })).toBe(AI_ALLIANCE_MAX_MEMBERS);
    expect(aiAllianceMaxMembers({ rules: { aiAllianceMaxMembers: 5 } })).toBe(5);
    expect(aiAllianceMaxMembers({ rules: { aiAllianceMaxMembers: 1 } })).toBe(AI_ALLIANCE_MAX_MEMBERS_MIN);
    expect(aiAllianceMaxMembers({ rules: { aiAllianceMaxMembers: 99 } })).toBe(AI_ALLIANCE_MAX_MEMBERS_MAX);
    expect(AI_ALLIANCE_MAX_MEMBERS_MAX).toBe(ALLIANCE_MAX_MEMBERS);
    const s = rounds(base());
    expect(largest(s)).toBe(AI_ALLIANCE_MAX_MEMBERS);
  });

  it('Größe 5 erlaubt mehr Mitglieder, in der KI-Diplomatie wie in checkAllianceAction', () => {
    const five = withRules(deepFreeze(base()), { aiAllianceMaxMembers: 5 });
    expect(largest(rounds(five))).toBeGreaterThan(AI_ALLIANCE_MAX_MEMBERS);
    expect(largest(rounds(five))).toBeLessThanOrEqual(5);
    // Regelprüfung: mit Vorgabe ist bei 3 Schluss, mit 5 nicht
    const ids = free(base());
    const three = allianceOf(base(), AI_ALLIANCE_MAX_MEMBERS);
    const invite: PlayerAction = { type: 'ALLIANCE_INVITE', empireId: ids[0]!, targetId: ids[AI_ALLIANCE_MAX_MEMBERS]! };
    expect(reasonOf(three, invite)).toBe(REASONS.ALLIANCE_FULL);
    expect(reasonOf(withRules(three, { aiAllianceMaxMembers: 5 }), invite)).toBeUndefined();
  });

  it('Verkleinern entfernt niemanden, verhindert aber Einladungen und Beitritte über der neuen Grenze', () => {
    const ids = free(base());
    let s = withRules(base(), { aiAllianceMaxMembers: 5 });
    s = allianceOf(s, 4);
    s = applyAction(s, { type: 'ALLIANCE_INVITE', empireId: ids[0]!, targetId: ids[4]! });
    s = withRules(s, { aiAllianceMaxMembers: 3 });
    expect(findAllianceOf(getAlliances(s), ids[0]!)!.members).toHaveLength(4);
    expect(reasonOf(s, { type: 'ALLIANCE_ACCEPT', empireId: ids[4]!, allianceId: 1 })).toBe(REASONS.ALLIANCE_FULL);
    expect(reasonOf(s, { type: 'ALLIANCE_INVITE', empireId: ids[0]!, targetId: ids[5]! })).toBe(REASONS.ALLIANCE_FULL);
    // Diplomatie-Schritt des Gründers: niemand wird wegen der Grenze entfernt, niemand eingeladen
    const after = aiDiplomacy(s, ids[0]!, never);
    expect(findAllianceOf(getAlliances(after), ids[0]!)!.members).toEqual(findAllianceOf(getAlliances(s), ids[0]!)!.members);
    expect(findAllianceOf(getAlliances(after), ids[0]!)!.invites).toEqual([ids[4]]);
  });

  it('deterministisch und ohne Mutation', () => {
    const five = deepFreeze(withRules(base(), { aiAllianceMaxMembers: 5 }));
    expect(rounds(five)).toEqual(rounds(five));
    expect(runAiTurns(five)).toEqual(runAiTurns(five));
    expect(five.rules).toEqual({ aiAllianceMaxMembers: 5 });
  });
});

describe('einstellbarer Höchstanteil verbündeter KI (GameState.rules.aiAllianceMaxShare)', () => {
  /** Alle Bots mit voller Bereitschaft, viele Diplomatie-Runden, Spitzenreiter ausgenommen. */
  function rounds(start: GameState, count = 12): GameState {
    let s = start;
    for (let round = 0; round < count; round++) {
      for (const id of aiIds(s)) s = aiDiplomacy(s, id, profile);
      s = { ...s, tick: s.tick + AI_DIPLOMACY_INTERVAL_TICKS };
    }
    return s;
  }
  const base = () => withLeaders(game(12), getSortedEmpireIds(game(12)).slice(0, AI_ALLIANCE_TOP_EXCLUDED));
  const committed = (s: GameState) => aiIds(s).filter((id) => getAlliances(s).some((a) => a.members.includes(id) || a.invites.includes(id))).length;

  it('ohne Feld gilt die Vorgabe; Werte in Prozent, begrenzt auf die Grenzen', () => {
    expect(aiAllianceMaxShare({})).toBe(AI_ALLIANCE_MAX_SHARE_PERCENT / 100);
    expect(aiAllianceMaxShare({ rules: { aiAllianceMaxShare: 25 } })).toBe(0.25);
    expect(aiAllianceMaxShare({ rules: { aiAllianceMaxShare: -5 } })).toBe(0);
    expect(aiAllianceMaxShare({ rules: { aiAllianceMaxShare: 250 } })).toBe(AI_ALLIANCE_MAX_SHARE_PERCENT_MAX / 100);
  });

  it('0 % verhindert KI-Allianzen, 25 % begrenzt enger als die Vorgabe, 100 % erlaubt mehr', () => {
    expect(getAlliances(rounds(withRules(base(), { aiAllianceMaxShare: 0 })))).toEqual([]);
    const quarter = rounds(withRules(base(), { aiAllianceMaxShare: 25 }));
    expect(committed(quarter)).toBeGreaterThan(0);
    expect(committed(quarter)).toBeLessThanOrEqual(0.25 * aiIds(quarter).length);
    const standard = committed(rounds(base()));
    expect(committed(rounds(withRules(base(), { aiAllianceMaxShare: 100 })))).toBeGreaterThan(standard);
  });

  it('Verkleinern entfernt niemanden; deterministisch', () => {
    const before = rounds(base());
    const lowered = withRules(before, { aiAllianceMaxShare: 0 });
    // ein Diplomatie-Schritt ohne Austrittsbereitschaft: Mitglieder bleiben, niemand gründet neu
    const founder = getAlliances(lowered)[0]!.founderId;
    const after = aiDiplomacy(lowered, founder, never);
    expect(getAlliances(after).length).toBe(getAlliances(lowered).length);
    expect(rounds(lowered, 2)).toEqual(rounds(lowered, 2));
  });
});
