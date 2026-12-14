import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { formatSystemNotice, parseSystemNotice, type ChatSystemNotice } from '../src/chat';
import { getReconFleets, resolveSpyMission } from '../src/espionage';
import { appendEvents } from '../src/events';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Fleet, GameEvent, GameState, PlayerAction } from '../src/types';
import { reasonOf, testGame } from './helpers';

/** Phase 128: Flotten in vollständigen Aufklärungsberichten und Hinweis auf entdeckte Flotten im Anflug. */

const A = 'empire-01'; // spioniert
const B = 'empire-02'; // ausspioniert, schickt Flotten
const C = 'empire-03'; // Verbündeter von A
const D = 'empire-04'; // Unbeteiligter
const SPIES = { terranNightjar: 500 };

type Threat = Extract<GameEvent, { type: 'THREAT_SPOTTED' }>;

function act(state: GameState, ...actions: PlayerAction[]): GameState {
  return actions.reduce((s, a) => {
    const reason = reasonOf(s, a);
    if (reason) throw new Error(`${a.type}: ${reason}`);
    return applyAction(s, a);
  }, state);
}

/** Vier Menschen nach dem Anfängerschutz; A und C in einer Allianz; B hat keine Spionageabwehr (Bericht vollständig). */
function game(): GameState {
  const s = testGame({ seed: 3, players: ['terran', 'terran', 'terran', 'terran'], protectionOver: true, empires: { [B]: { ships: { terranEscortFrigate: 40 } } } });
  return act(
    s,
    { type: 'ALLIANCE_FOUND', empireId: A, name: 'Sternenbund', tag: 'SB' },
    { type: 'ALLIANCE_INVITE', empireId: A, targetId: C },
    { type: 'ALLIANCE_ACCEPT', empireId: C, allianceId: 1 },
  );
}

const fleet = (id: number, targetId: string, ticksLeft: number, extra: Partial<Fleet> = {}): Fleet => ({
  id,
  targetId,
  ships: { terranEscortFrigate: 10 },
  phase: 'outbound',
  ticksLeft,
  ...extra,
});

const withFleets = (s: GameState, owner: string, fleets: Fleet[]): GameState => updateEmpire(s, owner, (e) => ({ ...e, fleets }));

/** Erfolgreiche Aufklärung von spotter gegen target (Startwert erhöhen, bis sie gelingt). */
function recon(s: GameState, spotter = A, target = B) {
  for (let rng = 1; rng < 200; rng++) {
    const out = resolveSpyMission({ ...s, rng }, spotter, target, 'recon', SPIES);
    if (out.state.empires[spotter]!.knownIntel[target]) return out;
  }
  throw new Error('keine erfolgreiche Aufklärung');
}

const threats = (events: readonly { empireId: string; payload: { type: string } }[]) =>
  events.filter((e) => e.payload.type === 'THREAT_SPOTTED') as unknown as { empireId: string; payload: Threat }[];

describe('Flotten im vollständigen Aufklärungsbericht', () => {
  it('zeigt Ziel, Schiffe, Richtung, Mission und Ankunfts-Tick', () => {
    const s = withFleets(game(), B, [fleet(7, D, 4), fleet(8, C, 2, { mission: 'theft', ships: { terranNightjar: 3 } }), fleet(9, D, 3, { phase: 'returning' })]);
    const out = recon(s);
    expect(out.state.empires[A]!.knownIntel[B]!.intel.fleets).toEqual([
      { targetId: D, ships: { terranEscortFrigate: 10 }, phase: 'outbound', arrivalTick: s.tick + 4 },
      { targetId: C, ships: { terranNightjar: 3 }, phase: 'outbound', arrivalTick: s.tick + 2, mission: 'theft' },
      { targetId: D, ships: { terranEscortFrigate: 10 }, phase: 'returning', arrivalTick: s.tick + 3 },
    ]);
  });

  it('nur bei Stufe „vollständig“; ohne Flotten eine leere Liste', () => {
    const s = game();
    const empty = recon(s);
    expect(empty.state.empires[A]!.knownIntel[B]!.intel.fleets).toEqual([]);
    // Spionageabwehr bei B: nur Basis/erweitert, keine Flotten
    const guarded = withFleets(updateEmpire(s, B, (e) => ({ ...e, ships: { ...e.ships, terranNightjar: 20_000 } })), B, [fleet(7, A, 4)]);
    const out = recon(guarded);
    const intel = out.state.empires[A]!.knownIntel[B]!.intel;
    expect(intel.research).toBeUndefined();
    expect(intel.fleets).toBeUndefined();
    expect(threats(out.events)).toEqual([]);
  });

  it('Ankunfts-Tick: je nachdem, ob die Flotten in diesem Tick schon bewegt wurden', () => {
    const e = withFleets(game(), B, [fleet(1, A, 5)]).empires[B]!;
    expect(getReconFleets(e, 100)[0]!.arrivalTick).toBe(105);
    expect(getReconFleets(e, 100, false)[0]!.arrivalTick).toBe(104);
  });
});

describe('Hinweis auf entdeckte Flotten (THREAT_SPOTTED)', () => {
  it('Flotte auf den Spion selbst: Hinweis an ihn, mit Allianz (Meldung im Allianz-Kanal)', () => {
    const s = withFleets(game(), B, [fleet(7, A, 4, { ships: { terranEscortFrigate: 12 } })]);
    const found = threats(recon(s).events);
    expect(found).toEqual([
      {
        empireId: A,
        payload: {
          type: 'THREAT_SPOTTED',
          attackerId: B,
          targetId: A,
          fleetId: 7,
          ships: { terranEscortFrigate: 12 },
          arrivalTick: s.tick + 4,
          spotterId: A,
          allianceId: 1,
          tag: 'SB',
        },
      },
    ]);
  });

  it('ohne Allianz: Hinweis nur an den Spion, ohne Allianz-Angaben', () => {
    const s = withFleets(game(), B, [fleet(7, D, 4), fleet(8, A, 4)]);
    const found = threats(recon(s, D).events);
    expect(found.map((e) => [e.empireId, e.payload.fleetId, e.payload.allianceId])).toEqual([[D, 7, undefined]]);
  });

  it('Flotte oder Spione auf einen Verbündeten: Hinweis an ihn mit Allianz; Unbeteiligte und Heimwege nicht', () => {
    const s = withFleets(game(), B, [fleet(7, C, 4), fleet(8, C, 2, { mission: 'sabotage' }), fleet(9, D, 3), fleet(10, C, 3, { phase: 'returning' })]);
    const found = threats(recon(s).events);
    expect(found.map((e) => [e.empireId, e.payload.fleetId, e.payload.mission, e.payload.allianceId, e.payload.tag])).toEqual([
      [C, 7, undefined, 1, 'SB'],
      [C, 8, 'sabotage', 1, 'SB'],
    ]);
  });

  it('jede Flotte nur einmal je Ziel; nach dem Kampf kein Hinweis mehr', () => {
    let s = withFleets(game(), B, [fleet(7, A, 4)]);
    const first = recon(s);
    expect(threats(first.events)).toHaveLength(1);
    s = appendEvents(s, first.events.filter((e) => e.payload.type === 'THREAT_SPOTTED'));
    expect(threats(recon(s).events)).toEqual([]);
    // Ankunft noch in diesem Tick (Flotten des Ziels noch nicht bewegt, 1 Tick übrig): zu spät für einen Hinweis
    const late = withFleets(game(), B, [fleet(7, A, 1)]);
    for (let rng = 1; rng < 200; rng++) {
      const out = resolveSpyMission({ ...late, rng }, A, B, 'recon', SPIES, false, false);
      if (!out.state.empires[A]!.knownIntel[B]) continue;
      expect(out.state.empires[A]!.knownIntel[B]!.intel.fleets).toHaveLength(1);
      expect(threats(out.events)).toEqual([]);
      return;
    }
    throw new Error('keine erfolgreiche Aufklärung');
  });

  it('im echten Tick stimmt der Ankunfts-Tick mit dem Kampf überein (Spion vor und nach dem Ziel an der Reihe)', () => {
    for (const spotter of [A, C]) {
      const base = withFleets(withFleets(game(), B, [fleet(7, spotter, 5)]), spotter, [fleet(1, B, 1, { ships: SPIES, mission: 'recon' })]);
      let found: Threat | undefined;
      let s = base;
      for (let rng = 1; rng < 200 && !found; rng++) {
        s = advanceTick({ ...base, rng });
        found = s.events.find((e): e is Threat & { id: number } => e.type === 'THREAT_SPOTTED');
      }
      expect(found).toBeDefined();
      expect(found!.arrivalTick).toBe(base.tick + 5);
      while (s.tick < found!.arrivalTick) s = advanceTick(s);
      expect(s.events.some((e) => e.type === 'COMBAT' && e.role === 'defender' && e.empireId === spotter && e.tick === found!.arrivalTick)).toBe(true);
    }
  });
});

describe('Systemnachricht „Flotte entdeckt“', () => {
  it('Aufbau und Rückweg, mit und ohne Mission', () => {
    const attack: ChatSystemNotice = { kind: 'allyThreat', targetId: C, attackerId: B, spotterId: A, arrivalTick: 412 };
    const spies: ChatSystemNotice = { ...attack, mission: 'recon' };
    expect(formatSystemNotice(attack)).toBe(`allyThreat:${C}:${B}:${A}:412:`);
    expect(parseSystemNotice(formatSystemNotice(attack))).toEqual(attack);
    expect(parseSystemNotice(formatSystemNotice(spies))).toEqual(spies);
    expect(parseSystemNotice(`allyThreat:${C}:${B}:${A}:412:bombing`)).toBeNull();
    expect(parseSystemNotice(`allyThreat:${C}:${B}::412:`)).toBeNull();
    expect(parseSystemNotice(`allyThreat:${C}:${B}:${A}:x:`)).toBeNull();
  });
});
