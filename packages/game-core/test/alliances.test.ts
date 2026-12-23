import { describe, expect, it } from 'vitest';
import { applyAction, validateActionInView } from '../src/actions';
import {
  addSharedReport,
  allyCombatEvents,
  areAllied,
  findAllianceOf,
  getAlliances,
  getApplications,
  getRecruiting,
  handOverInactiveFounders,
  isInactiveMember,
  normalizeAllianceDescription,
  normalizeAllianceName,
  normalizeAllianceTag,
  sharesReport,
} from '../src/alliances';
import {
  ALLIANCE_APPLICATIONS_MAX,
  ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX,
  ALLIANCE_DESCRIPTION_MAX_LENGTH,
  ALLIANCE_EXIT_PROTECTION_TICKS,
  ALLIANCE_FOUNDER_INACTIVE_TICKS,
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_REJOIN_COOLDOWN_TICKS,
  ALLIANCE_SHARED_REPORTS_MAX,
} from '../src/constants';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { abandonEmpire, migrateState } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameEvent, GameState, PlayerAction, SpyIntel, SpyReportEvent } from '../src/types';
import { getPlayerView } from '../src/view';
import { deepFreeze, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const AI = 'empire-04';

/** Drei Menschen und eine KI nach Ablauf des Anfängerschutzes; A und B haben Kampfschiffe. */
function game(): GameState {
  return testGame({
    seed: 5,
    players: ['terran', 'terran', 'terran', 'terran:ai'],
    protectionOver: true,
    empires: { [A]: { ships: { terranEscortFrigate: 50 } }, [B]: { ships: { terranEscortFrigate: 50, terranNightjar: 5 } } },
  });
}

function act(state: GameState, ...actions: PlayerAction[]): GameState {
  return actions.reduce((s, a) => {
    const reason = reasonOf(s, a);
    if (reason) throw new Error(`${a.type}: ${reason}`);
    return applyAction(s, a);
  }, state);
}

const found = (empireId = A, name = 'Sternenbund', tag = 'SB'): PlayerAction => ({ type: 'ALLIANCE_FOUND', empireId, name, tag });
const invite = (targetId: string, empireId = A): PlayerAction => ({ type: 'ALLIANCE_INVITE', empireId, targetId });
const accept = (empireId: string, allianceId = 1): PlayerAction => ({ type: 'ALLIANCE_ACCEPT', empireId, allianceId });

/** A gründet, B ist beigetreten. */
const allied = (): GameState => act(game(), found(), invite(B), accept(B));

const allianceEvents = (state: GameState, empireId: string) =>
  state.events.filter((e): e is Extract<GameEvent, { type: 'ALLIANCE' }> => e.type === 'ALLIANCE' && e.empireId === empireId);

describe('Allianz gründen', () => {
  it('legt die Allianz mit Gründer, bereinigtem Namen und Kürzel an', () => {
    const s = act(game(), found(A, '  Sternen   bund ', ' SB1 '));
    expect(getAlliances(s)).toEqual([{ id: 1, name: 'Sternen bund', tag: 'SB1', founderId: A, members: [A], invites: [], foundedTick: s.tick }]);
    expect(s.nextAllianceId).toBe(2);
    expect(allianceEvents(s, A).map((e) => e.change)).toEqual(['founded']);
  });

  it('prüft Name, Kürzel, Eindeutigkeit und Mitgliedschaft', () => {
    const s = act(game(), found());
    expect(reasonOf(game(), found(A, 'ab'))).toBe(REASONS.INVALID_ALLIANCE_NAME);
    expect(reasonOf(game(), found(A, 'x'.repeat(31)))).toBe(REASONS.INVALID_ALLIANCE_NAME);
    expect(reasonOf(game(), found(A, 'Bund', 'S'))).toBe(REASONS.INVALID_ALLIANCE_TAG);
    expect(reasonOf(game(), found(A, 'Bund', 'S B'))).toBe(REASONS.INVALID_ALLIANCE_TAG);
    expect(reasonOf(game(), found(A, 'Bund', 'SIXSIX'))).toBe(REASONS.INVALID_ALLIANCE_TAG);
    expect(reasonOf(s, found(B, 'STERNENBUND', 'XY'))).toBe(REASONS.ALLIANCE_NAME_TAKEN);
    expect(reasonOf(s, found(B, 'Anderer Bund', 'sb'))).toBe(REASONS.ALLIANCE_TAG_TAKEN);
    expect(reasonOf(s, found(A, 'Zweiter Bund', 'ZB'))).toBe(REASONS.ALREADY_IN_ALLIANCE);
    // Phase 127: Auch die KI darf gründen (Variante A, nur mit anderen KI-Imperien)
    expect(reasonOf(game(), found(AI))).toBeUndefined();
  });

  it('bereinigt Steuerzeichen im Namen und lässt im Kürzel nur Buchstaben und Ziffern zu', () => {
    expect(normalizeAllianceName('Bund‮X')).toBe('Bund X');
    expect(normalizeAllianceTag('Äö9')).toBe('Äö9');
    expect(normalizeAllianceTag('A-B')).toBeNull();
  });

  it('ändert den eingehenden Spielstand nicht', () => {
    const s = deepFreeze(game());
    expect(() => act(s, found(), invite(B), accept(B), { type: 'ALLIANCE_LEAVE', empireId: A })).not.toThrow();
  });
});

describe('Einladen, annehmen, ablehnen', () => {
  it('nimmt Eingeladene auf und meldet es allen Mitgliedern', () => {
    const s = allied();
    expect(findAllianceOf(getAlliances(s), B)?.members).toEqual([A, B]);
    expect(allianceEvents(s, B).map((e) => e.change)).toEqual(['invited', 'joined']);
    expect(allianceEvents(s, A).map((e) => e.change)).toEqual(['founded', 'joined']);
    expect(areAllied(s, A, B)).toBe(true);
    expect(areAllied(s, A, C)).toBe(false);
  });

  it('nur der Gründer lädt ein, nur Menschen ohne Allianz, nicht doppelt', () => {
    const s = allied();
    expect(reasonOf(s, invite(C, B))).toBe(REASONS.NOT_ALLIANCE_FOUNDER);
    expect(reasonOf(game(), invite(C))).toBe(REASONS.NOT_IN_ALLIANCE);
    expect(reasonOf(s, invite(AI))).toBe(REASONS.ALLIANCE_AI_EXCLUDED);
    expect(reasonOf(s, invite(B))).toBe(REASONS.ALREADY_IN_ALLIANCE);
    expect(reasonOf(s, invite(A))).toBe(REASONS.SELF_TARGET);
    expect(reasonOf(s, invite('empire-99'))).toBe(REASONS.UNKNOWN_TARGET);
    const invited = act(s, invite(C));
    expect(reasonOf(invited, invite(C))).toBe(REASONS.ALREADY_INVITED);
  });

  it('offene Einladungen zählen zur Obergrenze', () => {
    const players = Array.from({ length: ALLIANCE_MAX_MEMBERS + 1 }, () => 'terran' as const);
    let s = act(testGame({ players, protectionOver: true }), found());
    for (let i = 2; i <= ALLIANCE_MAX_MEMBERS; i++) s = act(s, invite(`empire-0${i}`));
    expect(reasonOf(s, invite(`empire-0${ALLIANCE_MAX_MEMBERS + 1}`))).toBe(REASONS.ALLIANCE_FULL);
    s = act(s, { type: 'ALLIANCE_CANCEL_INVITE', empireId: A, targetId: B });
    expect(reasonOf(s, accept(B))).toBe(REASONS.NOT_INVITED);
    expect(reasonOf(s, invite(`empire-0${ALLIANCE_MAX_MEMBERS + 1}`))).toBeUndefined();
  });

  it('Annehmen löscht alle anderen Einladungen; Ablehnen meldet es dem Gründer', () => {
    let s = act(game(), found(), found(B, 'Zweiter Bund', 'ZB'), invite(C), invite(C, B));
    s = act(s, accept(C, 2));
    expect(getAlliances(s).flatMap((a) => a.invites)).toEqual([]);
    expect(reasonOf(s, accept(C, 1))).toBe(REASONS.NOT_INVITED);

    const declined = act(game(), found(), invite(C), { type: 'ALLIANCE_DECLINE', empireId: C, allianceId: 1 });
    expect(getAlliances(declined)[0]!.invites).toEqual([]);
    expect(allianceEvents(declined, A).at(-1)).toMatchObject({ change: 'declined', subjectId: C });
    expect(reasonOf(game(), accept(C, 7))).toBe(REASONS.ALLIANCE_NOT_FOUND);
  });
});

describe('Verlassen und Entfernen', () => {
  it('verlässt der Gründer die Allianz, übernimmt das nächste Mitglied', () => {
    const s = act(allied(), invite(C), accept(C), { type: 'ALLIANCE_LEAVE', empireId: A });
    const alliance = getAlliances(s)[0]!;
    expect(alliance.members).toEqual([B, C]);
    expect(alliance.founderId).toBe(B);
    expect(allianceEvents(s, C).slice(-2).map((e) => e.change)).toEqual(['left', 'founderChanged']);
    expect(allianceEvents(s, A).at(-1)).toMatchObject({ change: 'left', subjectId: A });
  });

  it('geht das letzte Mitglied, ist die Allianz aufgelöst; Name und Kürzel sind wieder frei', () => {
    const s = act(game(), found(), { type: 'ALLIANCE_LEAVE', empireId: A });
    expect(getAlliances(s)).toEqual([]);
    expect(allianceEvents(s, A).at(-1)?.change).toBe('dissolved');
    expect(reasonOf(s, found(B))).toBeUndefined();
    expect(reasonOf(s, { type: 'ALLIANCE_LEAVE', empireId: A })).toBe(REASONS.NOT_IN_ALLIANCE);
    // Neue Allianzen bekommen eine neue ID
    expect(getAlliances(act(s, found(B)))[0]!.id).toBe(2);
  });

  it('nur der Gründer entfernt Mitglieder, nicht sich selbst', () => {
    const s = act(allied(), invite(C), accept(C));
    expect(reasonOf(s, { type: 'ALLIANCE_KICK', empireId: B, targetId: C })).toBe(REASONS.NOT_ALLIANCE_FOUNDER);
    expect(reasonOf(s, { type: 'ALLIANCE_KICK', empireId: A, targetId: A })).toBe(REASONS.SELF_TARGET);
    expect(reasonOf(s, { type: 'ALLIANCE_KICK', empireId: A, targetId: AI })).toBe(REASONS.NOT_ALLIANCE_MEMBER);
    const kicked = act(s, { type: 'ALLIANCE_KICK', empireId: A, targetId: C });
    expect(getAlliances(kicked)[0]!.members).toEqual([A, B]);
    expect(allianceEvents(kicked, C).at(-1)).toMatchObject({ change: 'kicked', subjectId: C, byId: A });
  });

  it('übernimmt die KI ein Imperium (Konto gelöscht), verlässt es die Allianz und alle Einladungen', () => {
    const s = abandonEmpire(allied(), A);
    expect(getAlliances(s)).toMatchObject([{ members: [B], founderId: B }]);
    const invited = abandonEmpire(act(game(), found(), found(C, 'Dritter Bund', 'DB'), invite(B), invite(B, C)), B);
    expect(getAlliances(invited).flatMap((a) => a.invites)).toEqual([]);
  });
});

describe('Schutzregel: Verbündete greifen sich nicht an', () => {
  it('Angriff und Spionage gegen Mitglieder sind ungültig, gegen andere nicht', () => {
    const s = allied();
    expect(reasonOf(s, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { terranEscortFrigate: 1 } })).toBe(REASONS.TARGET_ALLIED);
    expect(reasonOf(s, { type: 'SPY', empireId: B, targetId: A, mission: 'recon', spies: { terranNightjar: 1 } })).toBe(REASONS.TARGET_ALLIED);
    expect(reasonOf(s, { type: 'LAUNCH_ATTACK', empireId: A, targetId: C, ships: { terranEscortFrigate: 1 } })).toBeUndefined();
  });

  it('prüft auch in der Spielersicht (Client)', () => {
    const view = getPlayerView(allied(), A);
    expect(validateActionInView(view, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { terranEscortFrigate: 1 } })).toEqual({
      ok: false,
      reason: REASONS.TARGET_ALLIED,
    });
  });

  it('eine Flotte, die vor dem Bündnis gestartet ist, kehrt bei Ankunft ohne Kampf um', () => {
    // Der Angreifer tritt der Allianz des Ziels bei (umgekehrt verbietet es seit Phase 124 ALLIANCE_ATTACK_PENDING)
    let s = act(game(), { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { terranEscortFrigate: 10 } }, found(B), invite(A, B), accept(A));
    const before = s.empires[B]!.ships;
    for (let i = 0; i < 60 && s.empires[A]!.fleets.length > 0; i++) s = advanceTick(s);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.terranEscortFrigate).toBe(50);
    expect(s.empires[B]!.ships).toEqual(before);
    expect(s.events.some((e) => e.type === 'COMBAT')).toBe(false);
  });
});

describe('Spielersicht und Protokoll', () => {
  it('zeigt das Kürzel an allen Mitgliedern und fremde Einladungen nur der eigenen Allianz', () => {
    const s = act(allied(), invite(C));
    const viewOfC = getPlayerView(s, C);
    expect(viewOfC.empires[A]!.allianceId).toBe(1);
    expect(viewOfC.empires[C]!.allianceId).toBeUndefined();
    expect(viewOfC.alliances[0]!.invites).toEqual([C]);
    expect(getPlayerView(s, A).alliances[0]!.invites).toEqual([C]);
    const viewOfAi = getPlayerView(s, AI);
    expect(viewOfAi.alliances[0]!.invites).toEqual([]);
  });

  it('liest Allianzaktionen aus Client-Nachrichten', () => {
    expect(parseAction({ type: 'ALLIANCE_FOUND', empireId: A, name: 'Bund', tag: 'BD' })).toEqual({ type: 'ALLIANCE_FOUND', empireId: A, name: 'Bund', tag: 'BD' });
    expect(parseAction({ type: 'ALLIANCE_FOUND', empireId: A, name: 'Bund' })).toBeNull();
    expect(parseAction({ type: 'ALLIANCE_INVITE', empireId: A, targetId: B })).toEqual({ type: 'ALLIANCE_INVITE', empireId: A, targetId: B });
    expect(parseAction({ type: 'ALLIANCE_KICK', empireId: A })).toBeNull();
    expect(parseAction({ type: 'ALLIANCE_ACCEPT', empireId: A, allianceId: 2 })).toEqual({ type: 'ALLIANCE_ACCEPT', empireId: A, allianceId: 2 });
    expect(parseAction({ type: 'ALLIANCE_DECLINE', empireId: A, allianceId: '2' })).toBeNull();
    expect(parseAction({ type: 'ALLIANCE_LEAVE', empireId: A })).toEqual({ type: 'ALLIANCE_LEAVE', empireId: A });
  });

  it('ältere Spielstände ohne Allianzen bleiben gültig', () => {
    const { alliances: _a, nextAllianceId: _n, ...old } = allied();
    const migrated = migrateState(old)!;
    expect(getAlliances(migrated)).toEqual([]);
    expect(reasonOf(migrated, found())).toBeUndefined();
  });
});

describe('Phase 124: Meldung an Verbündete nach dem Kampf', () => {
  const attack = (targetId: string, empireId = C): PlayerAction => ({ type: 'LAUNCH_ATTACK', empireId, targetId, ships: { terranEscortFrigate: 5 } });
  const allyCombat = (s: GameState) => s.events.filter((e): e is Extract<GameEvent, { type: 'ALLY_COMBAT' }> => e.type === 'ALLY_COMBAT');
  /** Tickt, bis der Kampf gegen das Ziel stattgefunden hat. */
  function untilCombat(state: GameState): GameState {
    let s = state;
    for (let i = 0; i < 20 && !s.events.some((e) => e.type === 'COMBAT'); i++) s = advanceTick(s);
    return s;
  }

  it('keine Vorwarnung beim Start, nach dem Kampf eine Meldung an die übrigen Mitglieder mit Angreifer', () => {
    let s = allied();
    s = { ...s, empires: { ...s.empires, [C]: { ...s.empires[C]!, ships: { terranEscortFrigate: 20 } } } };
    s = act(s, attack(A));
    expect(allyCombat(s)).toEqual([]);
    s = untilCombat(s);
    const defender = s.events.find((e): e is Extract<GameEvent, { type: 'COMBAT' }> => e.type === 'COMBAT' && e.role === 'defender')!;
    const notices = allyCombat(s);
    // Das Opfer hat seinen Kampfbericht, nur B bekommt die Meldung
    expect(notices.map((e) => e.empireId)).toEqual([B]);
    expect(notices[0]).toMatchObject({ targetId: A, attackerId: C, attackerWon: defender.report.attackerWon, allianceId: 1, tag: 'SB', tick: defender.tick });
  });

  it('getarnter Angriff: Angreifer bleibt anonym wie im Bericht des Opfers', () => {
    expect(allyCombatEvents(allied(), A, null, true)).toEqual([
      { empireId: B, payload: { type: 'ALLY_COMBAT', targetId: A, attackerId: null, attackerWon: true, allianceId: 1, tag: 'SB' } },
    ]);
  });

  it('ohne Allianz des Ziels keine Meldung', () => {
    const s = untilCombat(act(game(), attack(C, A)));
    expect(s.events.some((e) => e.type === 'COMBAT')).toBe(true);
    expect(allyCombat(s)).toEqual([]);
  });
});

describe('Phase 124: geteilte Aufklärung', () => {
  const recon = (empireId: string, targetId: string, share?: boolean): PlayerAction => ({
    type: 'SPY',
    empireId,
    targetId,
    mission: 'recon',
    spies: { terranNightjar: 5 },
    ...(share === undefined ? {} : { share }),
  });
  const reportsOf = (s: GameState, empireId: string) => s.events.filter((e): e is SpyReportEvent => e.type === 'SPY_REPORT' && e.empireId === empireId);
  /** B spioniert C aus, bis der Bericht da ist. */
  function withReport(state: GameState, share?: boolean): GameState {
    let s = act(state, recon(B, C, share));
    for (let i = 0; i < 10 && reportsOf(s, B).length === 0; i++) s = advanceTick(s);
    expect(reportsOf(s, B)[0]?.report.intel).toBeDefined();
    return s;
  }
  const shareReport = (empireId: string, eventId: number): PlayerAction => ({ type: 'ALLIANCE_SHARE_REPORT', empireId, eventId });

  it('ohne Häkchen wird nichts geteilt', () => {
    const s = withReport(allied());
    expect(reportsOf(s, B)[0]!.shared).toBeUndefined();
    expect(s.allianceIntel).toBeUndefined();
    expect(getPlayerView(s, A).allianceReports).toBeUndefined();
  });

  it('mit Häkchen landet der Bericht gekennzeichnet im Speicher und in der Sicht der Verbündeten', () => {
    const s = withReport(allied(), true);
    const report = reportsOf(s, B)[0]!;
    expect(report.shared).toBe(true);
    expect(s.allianceIntel).toEqual([{ allianceId: 1, sharedBy: B, eventId: report.id, tick: report.tick, report: report.report }]);
    expect(getPlayerView(s, A).allianceReports).toEqual([{ id: report.id, tick: report.tick, empireId: B, type: 'SPY_REPORT', report: report.report, shared: true }]);
    // eigene geteilte Berichte nicht doppelt, Fremde ohne Allianz sehen nichts
    expect(getPlayerView(s, B).allianceReports).toBeUndefined();
    expect(getPlayerView(s, C).allianceReports).toBeUndefined();
    // Der Speicher hängt nicht an den Ereignissen (MAX_EVENTS_PER_EMPIRE)
    expect(getPlayerView({ ...s, events: [] }, A).allianceReports?.length).toBe(1);
  });

  it('ohne Allianz wird trotz Häkchen nichts geteilt', () => {
    const s = withReport(game(), true);
    expect(reportsOf(s, B)[0]!.shared).toBeUndefined();
    expect(s.allianceIntel).toBeUndefined();
  });

  it('nachträglich teilen: prüft eigenen Bericht, Allianz und Stand', () => {
    const alone = withReport(game());
    const id = reportsOf(alone, B)[0]!.id;
    expect(reasonOf(alone, shareReport(B, id))).toBe(REASONS.NOT_IN_ALLIANCE);
    const s = withReport(allied());
    const own = reportsOf(s, B)[0]!;
    expect(reasonOf(s, shareReport(B, 99999))).toBe(REASONS.REPORT_NOT_FOUND);
    expect(reasonOf(s, shareReport(A, own.id))).toBe(REASONS.REPORT_NOT_FOUND);
    const failed = { ...s, events: s.events.map((e) => (e.id === own.id ? { ...own, report: { ...own.report, success: false, intel: undefined } } : e)) };
    expect(reasonOf(failed, shareReport(B, own.id))).toBe(REASONS.REPORT_NOT_SHAREABLE);
    expect(reasonOf(s, shareReport(B, own.id))).toBeUndefined();
    expect(validateActionInView(getPlayerView(s, B), shareReport(B, own.id))).toEqual({ ok: true });
    const shared = act(deepFreeze(s), shareReport(B, own.id));
    expect(reportsOf(shared, B)[0]!.shared).toBe(true);
    expect(getPlayerView(shared, A).allianceReports?.map((e) => e.id)).toEqual([own.id]);
    expect(reasonOf(shared, shareReport(B, own.id))).toBe(REASONS.REPORT_ALREADY_SHARED);
    expect(parseAction({ type: 'ALLIANCE_SHARE_REPORT', empireId: B, eventId: own.id })).toEqual(shareReport(B, own.id));
    expect(parseAction({ ...recon(B, C), share: true })).toMatchObject({ share: true });
  });

  it('je Ziel der neueste Bericht; ein älterer verdrängt ihn nicht', () => {
    const s = withReport(allied(), true);
    const report = reportsOf(s, B)[0]!;
    const newer = addSharedReport(s, A, 5000, report.tick + 3, report.report);
    expect(newer.allianceIntel?.map((x) => [x.sharedBy, x.eventId])).toEqual([[A, 5000]]);
    const older = addSharedReport(newer, B, 6000, report.tick - 1, report.report);
    expect(older).toBe(newer);
  });

  it('höchstens ALLIANCE_SHARED_REPORTS_MAX je Allianz, die ältesten fallen weg', () => {
    const s = withReport(allied(), true);
    const report = reportsOf(s, B)[0]!.report;
    let next = s;
    for (let i = 0; i < ALLIANCE_SHARED_REPORTS_MAX + 5; i++) next = addSharedReport(next, B, 1000 + i, 100 + i, { ...report, targetId: `ziel-${i}` });
    const kept = next.allianceIntel!;
    expect(kept.length).toBe(ALLIANCE_SHARED_REPORTS_MAX);
    // Der Bericht über C (ältester Tick) und die ersten fünf fallen weg
    expect(kept[0]!.eventId).toBe(1005);
    expect(kept[kept.length - 1]!.eventId).toBe(1000 + ALLIANCE_SHARED_REPORTS_MAX + 4);
  });

  it('Austritt und Rauswurf entfernen die Einträge des Ausgetretenen, Auflösung den ganzen Speicher', () => {
    let s = withReport(allied(), true);
    const report = reportsOf(s, B)[0]!;
    s = addSharedReport(s, A, 7000, report.tick, { ...report.report, targetId: AI });
    expect(getPlayerView(s, B).allianceReports?.map((e) => e.id)).toEqual([7000]);
    const kicked = act(s, { type: 'ALLIANCE_KICK', empireId: A, targetId: B });
    expect(kicked.allianceIntel?.map((x) => x.sharedBy)).toEqual([A]);
    expect(getPlayerView(kicked, B).allianceReports).toBeUndefined();
    const left = act(s, { type: 'ALLIANCE_LEAVE', empireId: B });
    expect(getPlayerView(left, A).allianceReports).toBeUndefined();
    expect(getPlayerView(left, B).allianceReports).toBeUndefined();
    const dissolved = act(left, { type: 'ALLIANCE_LEAVE', empireId: A });
    expect(dissolved.allianceIntel).toBeUndefined();
  });

  it('KI-Imperien in Allianzen teilen immer, Menschen nur auf Wunsch', () => {
    const s = act(allied(), found(AI, 'Maschinenbund', 'MB'));
    const report = { attackerId: AI, targetId: C, mission: 'recon' as const, success: true, spiesSent: 1, spiesLost: 0, intel: { quadrants: 1, resources: { credits: 0, titanium: 0 } } as SpyIntel };
    expect(sharesReport(s, AI, false, report)).toBe(true);
    expect(sharesReport(s, B, false, { ...report, attackerId: B })).toBe(false);
    expect(sharesReport(s, B, true, { ...report, attackerId: B })).toBe(true);
    expect(sharesReport(s, C, true, { ...report, attackerId: C })).toBe(false);
  });
});

describe('Phase 124: Sperre nach Austritt und Rauswurf', () => {
  const attackB = (empireId = A): PlayerAction => ({ type: 'LAUNCH_ATTACK', empireId, targetId: B, ships: { terranEscortFrigate: 1 } });
  const ticks = (state: GameState, n: number): GameState => ({ ...state, tick: state.tick + n });

  it('nach dem Austritt greifen sich ehemalige Verbündete eine Zeit lang nicht an, beide Richtungen', () => {
    const s = act(allied(), { type: 'ALLIANCE_LEAVE', empireId: B });
    expect(s.allianceExits).toMatchObject([{ empireId: B, allianceId: 1, formerAllies: [A] }]);
    expect(reasonOf(s, attackB())).toBe(REASONS.TARGET_FORMER_ALLY);
    expect(reasonOf(s, { type: 'LAUNCH_ATTACK', empireId: B, targetId: A, ships: { terranEscortFrigate: 1 } })).toBe(REASONS.TARGET_FORMER_ALLY);
    expect(reasonOf(s, { type: 'SPY', empireId: B, targetId: A, mission: 'recon', spies: { terranNightjar: 1 } })).toBe(REASONS.TARGET_FORMER_ALLY);
    expect(reasonOf(ticks(s, ALLIANCE_EXIT_PROTECTION_TICKS - 1), attackB())).toBe(REASONS.TARGET_FORMER_ALLY);
    expect(reasonOf(ticks(s, ALLIANCE_EXIT_PROTECTION_TICKS), attackB())).toBeUndefined();
  });

  it('gilt auch nach dem Rauswurf und auch in der Spielersicht', () => {
    const s = act(allied(), { type: 'ALLIANCE_KICK', empireId: A, targetId: B });
    expect(validateActionInView(getPlayerView(s, A), attackB())).toEqual({ ok: false, reason: REASONS.TARGET_FORMER_ALLY });
    expect(getPlayerView(s, B).allianceExits).toHaveLength(1);
    expect(getPlayerView(s, C).allianceExits).toBeUndefined();
  });

  it('Wiedereintritt in dieselbe Allianz erst nach der Wartezeit, andere Allianzen sofort', () => {
    const s = act(allied(), { type: 'ALLIANCE_LEAVE', empireId: B });
    expect(reasonOf(s, invite(B))).toBe(REASONS.ALLIANCE_REJOIN_BLOCKED);
    // Einladung vor dem Austritt? Annehmen ebenfalls gesperrt
    const invitedLater = { ...s, alliances: getAlliances(s).map((a) => ({ ...a, invites: [B] })) };
    expect(reasonOf(invitedLater, accept(B))).toBe(REASONS.ALLIANCE_REJOIN_BLOCKED);
    expect(reasonOf(ticks(invitedLater, ALLIANCE_REJOIN_COOLDOWN_TICKS), accept(B))).toBeUndefined();
    expect(reasonOf(ticks(s, ALLIANCE_REJOIN_COOLDOWN_TICKS), invite(B))).toBeUndefined();
    const other = act(s, found(C, 'Dritter Bund', 'DB'), invite(B, C));
    expect(reasonOf(other, accept(B, 2))).toBeUndefined();
  });

  it('abgelaufene Sperren fallen beim nächsten Austritt weg', () => {
    let s = act(allied(), { type: 'ALLIANCE_LEAVE', empireId: B });
    s = ticks(s, ALLIANCE_REJOIN_COOLDOWN_TICKS);
    s = act(s, invite(C), accept(C), { type: 'ALLIANCE_LEAVE', empireId: C });
    expect(s.allianceExits?.map((x) => x.empireId)).toEqual([C]);
  });
});

describe('Phase 124: kein Beitritt bei laufendem Angriff', () => {
  it('ALLIANCE_ACCEPT ist ungültig, solange eine Flotte eines Mitglieds auf den Annehmenden zufliegt', () => {
    let s = act(game(), found(), invite(C), { type: 'LAUNCH_ATTACK', empireId: A, targetId: C, ships: { terranEscortFrigate: 5 } });
    expect(reasonOf(s, accept(C))).toBe(REASONS.ALLIANCE_ATTACK_PENDING);
    // Ablehnen bleibt möglich; nach Kampf und auf dem Rückflug wieder erlaubt
    expect(reasonOf(s, { type: 'ALLIANCE_DECLINE', empireId: C, allianceId: 1 })).toBeUndefined();
    for (let i = 0; i < 60 && s.empires[A]!.fleets.some((f) => f.phase === 'outbound'); i++) s = advanceTick(s);
    expect(reasonOf(s, accept(C))).toBeUndefined();
  });

  it('gilt auch für Spionageflotten', () => {
    const s = act(allied(), invite(C), { type: 'SPY', empireId: B, targetId: C, mission: 'recon', spies: { terranNightjar: 1 } });
    expect(reasonOf(s, accept(C))).toBe(REASONS.ALLIANCE_ATTACK_PENDING);
  });
});

describe('Phase 134: Profil, Beitreten und Bewerbungen', () => {
  const profile = (recruiting: 'open' | 'apply' | 'closed', description = 'Wir suchen aktive Händler', empireId = A): PlayerAction => ({
    type: 'ALLIANCE_SET_PROFILE',
    empireId,
    description,
    recruiting,
  });
  const join = (empireId: string, allianceId = 1): PlayerAction => ({ type: 'ALLIANCE_JOIN', empireId, allianceId });
  const apply = (empireId: string, allianceId = 1): PlayerAction => ({ type: 'ALLIANCE_APPLY', empireId, allianceId });
  const acceptApp = (targetId: string, empireId = A): PlayerAction => ({ type: 'ALLIANCE_APPLICATION_ACCEPT', empireId, targetId });
  const rejectApp = (targetId: string, empireId = A): PlayerAction => ({ type: 'ALLIANCE_APPLICATION_REJECT', empireId, targetId });

  it('der Gründer setzt Beschreibung (bereinigt) und Status; Standard und leer fallen aus dem Stand', () => {
    const s = act(allied(), profile('apply', '  Wir\n suchen   Händler '));
    expect(getAlliances(s)[0]).toMatchObject({ description: 'Wir suchen Händler', recruiting: 'apply' });
    const reset = act(s, profile('closed', ''));
    expect(getAlliances(reset)[0]).not.toHaveProperty('description');
    expect(getAlliances(reset)[0]).not.toHaveProperty('recruiting');
    expect(getRecruiting(getAlliances(reset)[0]!)).toBe('closed');
    expect(reasonOf(s, profile('open', 'x', B))).toBe(REASONS.NOT_ALLIANCE_FOUNDER);
    expect(reasonOf(s, profile('open', 'x'.repeat(ALLIANCE_DESCRIPTION_MAX_LENGTH + 1)))).toBe(REASONS.INVALID_ALLIANCE_DESCRIPTION);
    expect(reasonOf(s, profile('maybe' as never))).toBe(REASONS.INVALID_ALLIANCE_RECRUITING);
    expect(normalizeAllianceDescription('a‮b')).toBe('a b');
  });

  it('offene Allianz: direkter Beitritt mit Meldung an alle; geschlossene und Bewerbungs-Allianzen nicht', () => {
    const open = act(allied(), profile('open'));
    const s = act(open, join(C));
    expect(getAlliances(s)[0]!.members).toEqual([A, B, C]);
    expect(allianceEvents(s, A).at(-1)).toMatchObject({ change: 'joined', subjectId: C });
    expect(reasonOf(allied(), join(C))).toBe(REASONS.ALLIANCE_NOT_OPEN);
    expect(reasonOf(act(allied(), profile('apply')), join(C))).toBe(REASONS.ALLIANCE_NOT_OPEN);
    expect(reasonOf(open, join(C, 9))).toBe(REASONS.ALLIANCE_NOT_FOUND);
    expect(reasonOf(s, join(B))).toBe(REASONS.ALREADY_IN_ALLIANCE);
    expect(reasonOf(open, join(AI))).toBe(REASONS.ALLIANCE_AI_EXCLUDED);
  });

  it('Bewerbung: Gründer bekommt eine Meldung, nimmt an oder lehnt ab; Bewerber kann zurückziehen', () => {
    const s = act(allied(), profile('apply'), apply(C));
    expect(getApplications(getAlliances(s)[0]!)).toEqual([C]);
    expect(allianceEvents(s, A).at(-1)).toMatchObject({ change: 'applied', subjectId: C });
    expect(reasonOf(s, apply(C))).toBe(REASONS.ALREADY_APPLIED);
    expect(reasonOf(s, acceptApp(C, B))).toBe(REASONS.NOT_ALLIANCE_FOUNDER);

    const accepted = act(s, acceptApp(C));
    expect(getAlliances(accepted)[0]!.members).toEqual([A, B, C]);
    expect(getAlliances(accepted)[0]).not.toHaveProperty('applications');
    expect(allianceEvents(accepted, C).at(-1)).toMatchObject({ change: 'joined', subjectId: C, byId: A });

    const rejected = act(s, rejectApp(C));
    expect(getApplications(getAlliances(rejected)[0]!)).toEqual([]);
    expect(allianceEvents(rejected, C).at(-1)).toMatchObject({ change: 'applicationRejected', subjectId: C, byId: A });
    expect(reasonOf(rejected, acceptApp(C))).toBe(REASONS.NOT_APPLIED);

    const withdrawn = act(s, { type: 'ALLIANCE_WITHDRAW_APPLICATION', empireId: C, allianceId: 1 });
    expect(getApplications(getAlliances(withdrawn)[0]!)).toEqual([]);
    expect(reasonOf(withdrawn, { type: 'ALLIANCE_WITHDRAW_APPLICATION', empireId: C, allianceId: 1 })).toBe(REASONS.NOT_APPLIED);
  });

  it('Bewerben nur bei Status apply, nicht mit Einladung, nicht als Mitglied', () => {
    expect(reasonOf(allied(), apply(C))).toBe(REASONS.ALLIANCE_NOT_ACCEPTING_APPLICATIONS);
    expect(reasonOf(act(allied(), profile('open')), apply(C))).toBe(REASONS.ALLIANCE_NOT_ACCEPTING_APPLICATIONS);
    const s = act(allied(), profile('apply'));
    expect(reasonOf(act(s, invite(C)), apply(C))).toBe(REASONS.ALREADY_INVITED);
    expect(reasonOf(s, apply(B))).toBe(REASONS.ALREADY_IN_ALLIANCE);
  });

  it('Grenzen: Obergrenze der Mitglieder, Bewerbungen je Spieler', () => {
    const players = Array.from({ length: 8 }, () => 'terran' as const);
    const names = ['Erster Bund', 'Zweiter Bund', 'Dritter Bund', 'Vierter Bund'];
    let s = testGame({ players, protectionOver: true });
    for (let i = 0; i < 4; i++) {
      const founder = `empire-0${i + 1}`;
      s = act(s, found(founder, names[i], `B${i}`), profile('apply', '', founder));
    }
    const applicant = 'empire-08';
    for (let id = 1; id <= ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX; id++) s = act(s, apply(applicant, id));
    expect(reasonOf(s, apply(applicant, ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX + 1))).toBe(REASONS.TOO_MANY_APPLICATIONS);
    // Beitritt löscht alle eigenen Bewerbungen
    s = act(s, acceptApp(applicant));
    expect(getAlliances(s).flatMap((a) => getApplications(a))).toEqual([]);

    // Volle Allianz: weder bewerben noch annehmen
    let full = act(testGame({ players, protectionOver: true }), found(), profile('apply'), apply('empire-08'));
    for (let i = 2; i <= ALLIANCE_MAX_MEMBERS; i++) full = act(full, invite(`empire-0${i}`));
    expect(reasonOf(full, apply('empire-07'))).toBe(REASONS.ALLIANCE_FULL);
    expect(reasonOf(full, acceptApp('empire-08'))).toBe(REASONS.ALLIANCE_FULL);
  });

  it('Bewerbungen pro Allianz sind begrenzt', () => {
    const players = Array.from({ length: ALLIANCE_APPLICATIONS_MAX + 2 }, () => 'terran' as const);
    let s = act(testGame({ players, protectionOver: true }), found(), profile('apply'));
    const id = (n: number) => `empire-${String(n).padStart(2, '0')}`;
    for (let n = 2; n <= ALLIANCE_APPLICATIONS_MAX + 1; n++) s = act(s, apply(id(n)));
    expect(reasonOf(s, apply(id(ALLIANCE_APPLICATIONS_MAX + 2)))).toBe(REASONS.ALLIANCE_APPLICATIONS_FULL);
  });

  it('Sicht: fremde Bewerbungen sieht nur die eigene Allianz, der Bewerber nur seine', () => {
    const s = act(allied(), profile('apply'), apply(C));
    expect(getPlayerView(s, A).alliances[0]!.applications).toEqual([C]);
    expect(getPlayerView(s, C).alliances[0]!.applications).toEqual([C]);
    expect(getPlayerView(s, AI).alliances[0]).not.toHaveProperty('applications');
    expect(validateActionInView(getPlayerView(s, A), acceptApp(C))).toEqual({ ok: true });
    expect(validateActionInView(getPlayerView(s, C), { type: 'ALLIANCE_WITHDRAW_APPLICATION', empireId: C, allianceId: 1 })).toEqual({ ok: true });
  });

  it('Protokoll: die neuen Aktionen werden geparst', () => {
    expect(parseAction({ type: 'ALLIANCE_SET_PROFILE', empireId: A, description: 'x', recruiting: 'open' })).toEqual(profile('open', 'x'));
    expect(parseAction({ type: 'ALLIANCE_SET_PROFILE', empireId: A, description: 5, recruiting: 'open' })).toBeNull();
    expect(parseAction({ type: 'ALLIANCE_APPLY', empireId: C, allianceId: 2 })).toEqual(apply(C, 2));
    expect(parseAction({ type: 'ALLIANCE_JOIN', empireId: C, allianceId: 'x' })).toBeNull();
    expect(parseAction({ type: 'ALLIANCE_APPLICATION_REJECT', empireId: A, targetId: C })).toEqual(rejectApp(C));
  });
});

describe('Phase 134: Aktivität und Gründerübergabe', () => {
  it('jede Aktion eines Menschen merkt den Tick, die KI nicht; Mitglieder sehen die Aktivität der Allianz', () => {
    const s = allied();
    expect(s.empires[A]!.lastActionTick).toBe(s.tick);
    expect(act(game(), found(AI)).empires[AI]!.lastActionTick).toBeUndefined();
    expect(getPlayerView(s, A).allianceActivity).toEqual({ [A]: s.tick, [B]: s.tick });
    expect(getPlayerView(s, C).allianceActivity).toBeUndefined();
  });

  it('Stände ohne Aktivität bekommen im Tick den aktuellen Tick, statt als inaktiv zu gelten', () => {
    const s = allied();
    const { lastActionTick: _a, ...a } = s.empires[A]!;
    const old = { ...s, tick: s.tick + ALLIANCE_FOUNDER_INACTIVE_TICKS * 2, empires: { ...s.empires, [A]: a } };
    const next = handOverInactiveFounders(old);
    expect(next.empires[A]!.lastActionTick).toBe(old.tick);
    expect(getAlliances(next)[0]!.founderId).toBe(A);
  });

  it('ist der Gründer inaktiv, übernimmt das erste aktive Mitglied mit Meldung an alle', () => {
    let s = act(allied(), invite(C), accept(C));
    const later = s.tick + ALLIANCE_FOUNDER_INACTIVE_TICKS;
    // B war zuletzt so lange weg wie der Gründer, C hat gerade gehandelt
    s = { ...s, tick: later, empires: { ...s.empires, [C]: { ...s.empires[C]!, lastActionTick: later - 1 } } };
    expect(isInactiveMember(s.empires[A], s.tick)).toBe(true);
    const next = handOverInactiveFounders(s);
    expect(getAlliances(next)[0]!.founderId).toBe(C);
    expect(allianceEvents(next, B).at(-1)).toMatchObject({ change: 'founderInactive', subjectId: C, byId: A });
    // Sind alle inaktiv, bleibt alles
    const allIdle = { ...s, empires: { ...s.empires, [C]: { ...s.empires[C]!, lastActionTick: s.empires[A]!.lastActionTick } } };
    expect(handOverInactiveFounders(allIdle)).toBe(allIdle);
  });

  it('Aufträge aus der Warteschlange zählen nicht als Aktivität, das Einreihen schon (Phase 168)', () => {
    let s = act(allied(), { type: 'QUEUE_ADD', empireId: A, order: { kind: 'building', building: 'titaniumMine', count: 1 } });
    const queuedAt = s.tick;
    expect(s.empires[A]!.lastActionTick).toBe(queuedAt);
    s = { ...s, tick: queuedAt + 5 };
    s = advanceTick(s);
    expect(s.empires[A]!.queue).toEqual([]);
    expect(s.events.some((e) => e.empireId === A && e.type === 'QUEUE_STARTED')).toBe(true);
    expect(s.empires[A]!.lastActionTick).toBe(queuedAt);
  });

  it('ein abwesender Gründer verliert die Führung, auch wenn seine Warteschlange noch läuft (Phase 168)', () => {
    let s = act(allied(), { type: 'QUEUE_ADD', empireId: A, order: { kind: 'building', building: 'titaniumMine', count: 1 } });
    const later = s.tick + ALLIANCE_FOUNDER_INACTIVE_TICKS - 2;
    s = { ...s, tick: later, empires: { ...s.empires, [B]: { ...s.empires[B]!, lastActionTick: later } } };
    s = advanceTick(s);
    expect(s.empires[A]!.queue).toEqual([]);
    expect(getAlliances(s)[0]!.founderId).toBe(A);
    s = advanceTick(s);
    expect(getAlliances(s)[0]!.founderId).toBe(B);
  });

  it('advanceTick übergibt die Führung', () => {
    let s = act(allied(), invite(C), accept(C));
    s = { ...s, tick: s.tick + ALLIANCE_FOUNDER_INACTIVE_TICKS, empires: { ...s.empires, [B]: { ...s.empires[B]!, lastActionTick: s.tick + ALLIANCE_FOUNDER_INACTIVE_TICKS } } };
    expect(getAlliances(advanceTick(s))[0]!.founderId).toBe(B);
  });
});
