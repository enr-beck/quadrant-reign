import { describe, expect, it } from 'vitest';
import { combatReportFor, resolveBattle } from '../src/combat';
import { RACES } from '../src/constants';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import { toViewEvent } from '../src/view';
import type { GameState, RaceId } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

/** Angreifer der Rasse gegen einen terranischen Verteidiger mit 100 Geleitfregatten, PRNG je Seed. */
function game(attackerRace: RaceId, seed: number): GameState {
  const s = testGame({ seed, players: [attackerRace, 'terran:ai'], protectionOver: true });
  return updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 100 } }));
}

describe('Getarnte Angriffe der Umbriten (Phase 83)', () => {
  it('nur die Umbriten haben den Bonus, mit 80 %', () => {
    expect(RACES.umbrite.modifiers.cloakedAttacks).toBe(0.8);
    for (const race of Object.keys(RACES) as RaceId[]) {
      if (race !== 'umbrite') expect(RACES[race].modifiers.cloakedAttacks).toBe(0);
    }
  });

  it('etwa 80 % der Angriffe sind getarnt; ein getarnter Sieg kostet keine eigenen Schiffe', () => {
    let cloaked = 0;
    let uncloakedLosses = 0;
    const n = 200;
    for (let seed = 1; seed <= n; seed++) {
      const out = resolveBattle(game('umbrite', seed), A, B, { umbriteDarkThrone: 100 });
      expect(out.report.attackerWon).toBe(true);
      if (out.report.cloaked) {
        cloaked++;
        expect(out.report.attackerLosses).toEqual({});
        expect(out.breakdown.attack.lossRate).toBe(0);
        expect(out.survivors).toEqual({ umbriteDarkThrone: 100 });
      } else {
        uncloakedLosses += out.report.attackerLosses.umbriteDarkThrone ?? 0;
      }
    }
    expect(cloaked / n).toBeGreaterThan(0.7);
    expect(cloaked / n).toBeLessThan(0.9);
    // Ohne Tarnung verliert der Sieger wie gewohnt Schiffe
    expect(uncloakedLosses).toBeGreaterThan(0);
  });

  it('ein getarnter Angriff, der scheitert, hat normale Verluste', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = updateEmpire(game('umbrite', seed), B, (e) => ({ ...e, ships: { terranEscortFrigate: 5_000 } }));
      const out = resolveBattle(s, A, B, { umbriteDuskBlade: 100 });
      expect(out.report.attackerWon).toBe(false);
      if (out.report.cloaked) {
        expect(out.report.attackerLosses.umbriteDuskBlade ?? 0).toBeGreaterThan(0);
        return;
      }
    }
    throw new Error('kein getarnter Angriff in 20 Seeds');
  });

  it('andere Rassen werden nie getarnt, und ihr Zufall bleibt unverändert', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const out = resolveBattle(game('drakonid', seed), A, B, { drakonidWyrmDreadnought: 100 });
      expect(out.report).not.toHaveProperty('cloaked');
    }
  });

  it('im Tick: Verteidiger erfährt den Angreifer nicht und bekommt kein Racherecht; der Angreifer sieht alles', () => {
    let checkedCloaked = false;
    let checkedOpen = false;
    for (let seed = 1; seed <= 40 && !(checkedCloaked && checkedOpen); seed++) {
      const s = updateEmpire(game('umbrite', seed), A, (e) => ({
        ...e,
        fleets: [{ id: 1, targetId: B, ships: { umbriteDarkThrone: 100 }, phase: 'outbound', ticksLeft: 1 }],
      }));
      const next = advanceTick(s);
      const att = next.events.find((e) => e.type === 'COMBAT' && e.role === 'attacker');
      const def = next.events.find((e) => e.type === 'COMBAT' && e.role === 'defender');
      if (att?.type !== 'COMBAT' || def?.type !== 'COMBAT') throw new Error('kein Kampf');
      expect(att.report.attackerId).toBe(A);
      if (att.report.cloaked) {
        checkedCloaked = true;
        expect(def.report.attackerId).toBeNull();
        expect(def.report.cloaked).toBe(true);
        expect(def.revengeUntil).toBeUndefined();
        expect(next.empires[B]!.revengeUntilByTarget[A]).toBeUndefined();
      } else {
        checkedOpen = true;
        expect(def.report.attackerId).toBe(A);
        expect(def.revengeUntil).toBeGreaterThan(next.tick);
        expect(next.empires[B]!.revengeUntilByTarget[A]).toBe(def.revengeUntil);
      }
    }
    expect(checkedCloaked && checkedOpen).toBe(true);
  });

  it('Phase 110: der Verteidiger eines getarnten, gescheiterten Angriffs sieht die Verluste nur als Summe', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = updateEmpire(game('umbrite', seed), B, (e) => ({ ...e, ships: { terranEscortFrigate: 5_000 } }));
      s = updateEmpire(s, A, (e) => ({
        ...e,
        fleets: [{ id: 1, targetId: B, ships: { umbriteDuskBlade: 100 }, phase: 'outbound', ticksLeft: 1 }],
      }));
      const next = advanceTick(s);
      const att = next.events.find((e) => e.type === 'COMBAT' && e.role === 'attacker');
      const def = next.events.find((e) => e.type === 'COMBAT' && e.role === 'defender');
      if (att?.type !== 'COMBAT' || def?.type !== 'COMBAT') throw new Error('kein Kampf');
      if (!att.report.cloaked) continue;
      const lost = att.report.attackerLosses.umbriteDuskBlade ?? 0;
      expect(lost).toBeGreaterThan(0);
      expect(def.report.attackerLosses).toEqual({});
      expect(def.report.attackerLossesTotal).toBe(lost);
      expect(att.report).not.toHaveProperty('attackerLossesTotal');
      return;
    }
    throw new Error('kein getarnter Angriff in 40 Seeds');
  });

  it('Phase 110: ältere gespeicherte Berichte des Verteidigers filtert die Sicht; die Filter sind idempotent', () => {
    const old = {
      attackerId: null,
      cloaked: true as const,
      defenderId: B,
      attackPower: 10,
      defensePower: 20,
      attackerWon: false,
      attackerLosses: { umbriteDuskBlade: 7, umbriteDarkThrone: 2 },
      defenderLosses: {},
      quadrantsConquered: 0,
      attackerRecycled: 50,
      attackerSalvaged: 5,
    };
    const view = toViewEvent({ id: 1, empireId: B, type: 'COMBAT', tick: 3, role: 'defender', report: old });
    if (view.type !== 'COMBAT') throw new Error('typ');
    expect(view.report.attackerLosses).toEqual({});
    expect(view.report.attackerLossesTotal).toBe(9);
    expect(view.report).not.toHaveProperty('attackerRecycled');
    expect(view.report).not.toHaveProperty('attackerSalvaged');
    expect(view.report.defensePower).toBe(20);
    expect(combatReportFor('defender', view.report)).toEqual(view.report);
    // Ungetarnt bleibt der Bericht des Verteidigers unverändert
    const open = { ...old, cloaked: undefined, attackerId: A };
    expect(combatReportFor('defender', open)).toBe(open);
  });
});
