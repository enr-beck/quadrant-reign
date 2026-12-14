import { describe, expect, it } from 'vitest';
import { applyAction, validateActionInView } from '../src/actions';
import { areAllied, findAllianceOf, getAlliances, normalizeAllianceName, normalizeAllianceTag } from '../src/alliances';
import {
  ALLIANCE_EXIT_PROTECTION_TICKS,
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_REJOIN_COOLDOWN_TICKS,
  ALLIANCE_SHARED_REPORTS_MAX,
} from '../src/constants';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { abandonEmpire, migrateState } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameEvent, GameState, PlayerAction } from '../src/types';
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

describe('Phase 124: Angriffswarnung an Verbündete', () => {
  const attack = (targetId: string, empireId = C): PlayerAction => ({ type: 'LAUNCH_ATTACK', empireId, targetId, ships: { terranEscortFrigate: 5 } });

  it('warnt alle Mitglieder der Allianz des Ziels mit Ankunftstick, ohne Absender', () => {
    let s = allied();
    s = { ...s, empires: { ...s.empires, [C]: { ...s.empires[C]!, ships: { terranEscortFrigate: 20 } } } };
    s = act(s, attack(A));
    const launched = s.events.find((e) => e.type === 'FLEET_LAUNCHED' && e.empireId === C)!;
    const warnings = s.events.filter((e) => e.type === 'ALLY_ATTACKED');
    expect(warnings.map((e) => e.empireId).sort()).toEqual([A, B]);
    for (const w of warnings) {
      expect(w).toMatchObject({ targetId: A, allianceId: 1, tag: 'SB', arrivalTick: (launched as { arrivalTick: number }).arrivalTick });
      expect(JSON.stringify(w)).not.toContain(C);
    }
  });

  it('ohne Allianz des Ziels keine Warnung', () => {
    const s = act(game(), attack(C, A));
    expect(s.events.some((e) => e.type === 'ALLY_ATTACKED')).toBe(false);
  });
});

describe('Phase 124: geteilte Aufklärung', () => {
  const recon = (empireId: string, targetId: string): PlayerAction => ({ type: 'SPY', empireId, targetId, mission: 'recon', spies: { terranNightjar: 1 } });
  /** B spioniert C aus, bis der Bericht da ist. */
  function withReport(state: GameState): GameState {
    let s = act(state, recon(B, C));
    for (let i = 0; i < 10 && !s.events.some((e) => e.type === 'SPY_REPORT' && e.empireId === B); i++) s = advanceTick(s);
    return s;
  }

  it('liefert die Spionageberichte der übrigen Mitglieder in der Spielersicht mit', () => {
    const s = withReport(allied());
    const own = s.events.filter((e) => e.type === 'SPY_REPORT' && e.empireId === B);
    expect(own.length).toBe(1);
    expect(getPlayerView(s, A).allianceReports?.map((e) => e.id)).toEqual(own.map((e) => e.id));
    // eigene Berichte nicht doppelt, Fremde ohne Allianz sehen nichts
    expect(getPlayerView(s, B).allianceReports).toBeUndefined();
    expect(getPlayerView(s, C).allianceReports).toBeUndefined();
  });

  it('nach dem Austritt sind die Berichte nicht mehr geteilt', () => {
    const s = act(withReport(allied()), { type: 'ALLIANCE_LEAVE', empireId: B });
    expect(getPlayerView(s, A).allianceReports).toBeUndefined();
  });

  it('höchstens ALLIANCE_SHARED_REPORTS_MAX Berichte, die neuesten', () => {
    const s = withReport(allied());
    const report = s.events.find((e) => e.type === 'SPY_REPORT' && e.empireId === B)!;
    const many = Array.from({ length: ALLIANCE_SHARED_REPORTS_MAX + 5 }, (_, i) => ({ ...report, id: 1000 + i }));
    const shared = getPlayerView({ ...s, events: [...s.events, ...many] }, A).allianceReports!;
    expect(shared.length).toBe(ALLIANCE_SHARED_REPORTS_MAX);
    expect(shared[shared.length - 1]!.id).toBe(1000 + ALLIANCE_SHARED_REPORTS_MAX + 4);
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
