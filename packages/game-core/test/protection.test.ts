import { describe, expect, it } from 'vitest';
import { ATTACK_COOLDOWN_TICKS, NEWBIE_PROTECTION_TICKS, SIZE_CORRIDOR_MAX, SIZE_CORRIDOR_MIN } from '../src/constants';
import { checkCanAttack, checkCanSpy, checkQuadrantCorridor, getAttackCooldownRemaining, getEmpireScore, getEmpireScoreParts, getQuadrantCorridor, toPublicEmpire } from '../src/protection';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import type { GameState } from '../src/types';
import { failReason, makeEmpire, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

/** Zwei gleich große Imperien nach Ablauf des Anfängerschutzes. */
const game = (): GameState => testGame({ players: ['terran', 'drakonid:ai'], protectionOver: true });

describe('getEmpireScore', () => {
  it('gewichtet Quadranten, Gebäude und Schiffswerte', () => {
    const e = makeEmpire('terran', {
      quadrants: 50,
      buildings: { spaceport: 10, titaniumMine: 5, dock: 0, scoutStation: 0, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0 },
      ships: { terranEscortFrigate: 2 }, // je 0 + 35
    });
    expect(getEmpireScore(e)).toBe(500 + 75 + 70 * 0.025);
  });

  it('teilt die Punkte nach Quadranten, Gebäuden und Schiffen auf', () => {
    const e = makeEmpire('terran', {
      quadrants: 50,
      buildings: { spaceport: 10, titaniumMine: 5, dock: 0, scoutStation: 0, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0 },
      ships: { terranEscortFrigate: 2 },
    });
    expect(getEmpireScoreParts(e)).toEqual({ quadrants: 500, buildings: 75, ships: 70 * 0.025 });
  });

  it('zählt Schiffe in Flotten mit', () => {
    const home = makeEmpire('terran', { ships: { terranEscortFrigate: 2 } });
    const away = makeEmpire('terran', {
      fleets: [{ id: 1, targetId: B, ships: { terranEscortFrigate: 2 }, phase: 'outbound', ticksLeft: 1 }],
    });
    expect(getEmpireScore(away)).toBe(getEmpireScore(home));
  });
});

describe('checkCanAttack', () => {
  it('erlaubt Angriff auf gleich großes, ungeschütztes Ziel', () => {
    expect(checkCanAttack(game(), A, B)).toEqual({ ok: true });
  });

  it('lehnt unbekannte Ziele und sich selbst ab', () => {
    expect(failReason(checkCanAttack(game(), A, 'empire-99'))).toBe(REASONS.UNKNOWN_TARGET);
    expect(failReason(checkCanAttack(game(), A, A))).toBe(REASONS.SELF_TARGET);
    expect(failReason(checkCanAttack(game(), 'x', B))).toBe(REASONS.UNKNOWN_EMPIRE);
  });

  it('Anfängerschutz gilt für Ziel und Angreifer', () => {
    const early = { ...game(), tick: NEWBIE_PROTECTION_TICKS - 1 };
    expect(failReason(checkCanAttack(early, A, B))).toBe(REASONS.ATTACKER_PROTECTED);
    const onlyTarget = updateEmpire(early, A, (e) => ({ ...e, protectedUntilTick: 0 }));
    expect(failReason(checkCanAttack(onlyTarget, A, B))).toBe(REASONS.TARGET_PROTECTED);
  });

  it('Größenkorridor: zu kleine Ziele sind tabu, größere nicht (nach oben offen, Phase 47)', () => {
    const small = updateEmpire(game(), B, (e) => ({ ...e, quadrants: 10 }));
    expect(failReason(checkCanAttack(small, A, B))).toBe(REASONS.TARGET_TOO_SMALL);
    const large = updateEmpire(game(), B, (e) => ({ ...e, quadrants: 100_000 }));
    expect(checkCanAttack(large, A, B)).toEqual({ ok: true });
    expect(checkCanSpy(large, A, B)).toEqual({ ok: true });
    // Der viel Größere darf den Kleinen dagegen nicht angreifen
    expect(failReason(checkCanAttack(large, B, A))).toBe(REASONS.TARGET_TOO_SMALL);
  });

  it('Cooldown: gleiches Ziel erst nach ATTACK_COOLDOWN_TICKS wieder', () => {
    const s = game();
    const after = updateEmpire(s, A, (e) => ({ ...e, lastAttackTickByTarget: { [B]: s.tick } }));
    expect(failReason(checkCanAttack(after, A, B))).toBe(REASONS.ATTACK_COOLDOWN);
    expect(getAttackCooldownRemaining(after, after.empires[A]!, B)).toBe(ATTACK_COOLDOWN_TICKS);
    const later = { ...after, tick: s.tick + ATTACK_COOLDOWN_TICKS };
    expect(checkCanAttack(later, A, B)).toEqual({ ok: true });
  });
});

describe('checkCanSpy', () => {
  it('nutzt Schutz und Korridor, aber keinen Angriffs-Cooldown', () => {
    const s = game();
    const after = updateEmpire(s, A, (e) => ({ ...e, lastAttackTickByTarget: { [B]: s.tick } }));
    expect(checkCanSpy(after, A, B)).toEqual({ ok: true });
    const early = { ...s, tick: 0 };
    expect(failReason(checkCanSpy(early, A, B))).toBe(REASONS.ATTACKER_PROTECTED);
  });
});

describe('getQuadrantCorridor (Phase 81)', () => {
  it('liefert die Grenzen, die checkQuadrantCorridor einschließlich anwendet', () => {
    const own = 1000;
    const { min, max } = getQuadrantCorridor(own);
    expect(min).toBe(own * SIZE_CORRIDOR_MIN);
    expect(max).toBe(own * SIZE_CORRIDOR_MAX);
    expect(checkQuadrantCorridor(own, min).ok).toBe(true);
    expect(checkQuadrantCorridor(own, min - 1)).toEqual({ ok: false, reason: REASONS.TARGET_TOO_SMALL });
  });

  it('ist nach oben offen (Phase 47)', () => {
    expect(SIZE_CORRIDOR_MAX).toBe(Infinity);
    expect(getQuadrantCorridor(1000).max).toBe(Infinity);
    expect(checkQuadrantCorridor(1000, Number.MAX_SAFE_INTEGER).ok).toBe(true);
  });

  it('zählt nur Raumquadranten, nicht die Punkte: große Flotte ohne Quadranten bleibt angreifbar', () => {
    // A und B gleich viele Quadranten, B hat aber eine riesige Flotte (viel mehr Punkte) bzw. A viel mehr Punkte als B
    const fleetHeavy = updateEmpire(game(), B, (e) => ({ ...e, ships: { ...e.ships, terranEscortFrigate: 50_000 } }));
    expect(getEmpireScore(fleetHeavy.empires[B]!)).toBeGreaterThan(10 * getEmpireScore(fleetHeavy.empires[A]!));
    // früher (Punkte): B hätte A nicht angreifen dürfen, A ist nach Punkten viel zu klein
    expect(checkCanAttack(fleetHeavy, B, A)).toEqual({ ok: true });
    expect(checkCanSpy(fleetHeavy, B, A)).toEqual({ ok: true });

    // Umgekehrt: Ziel mit vielen Punkten, aber weniger als der Hälfte der Quadranten ist zu klein
    const own = fleetHeavy.empires[A]!.quadrants;
    const fewQuadrants = updateEmpire(fleetHeavy, B, (e) => ({ ...e, quadrants: Math.ceil(own * SIZE_CORRIDOR_MIN) - 1 }));
    expect(getEmpireScore(fewQuadrants.empires[B]!)).toBeGreaterThan(getEmpireScore(fewQuadrants.empires[A]!));
    expect(failReason(checkCanAttack(fewQuadrants, A, B))).toBe(REASONS.TARGET_TOO_SMALL);
    expect(failReason(checkCanSpy(fewQuadrants, A, B))).toBe(REASONS.TARGET_TOO_SMALL);
    // genau an der Grenze erreichbar
    const atLimit = updateEmpire(fleetHeavy, B, (e) => ({ ...e, quadrants: own * SIZE_CORRIDOR_MIN }));
    expect(checkCanAttack(atLimit, A, B)).toEqual({ ok: true });
  });

  it('die öffentliche Sicht enthält die Quadrantenzahl', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, quadrants: 123 }));
    expect(toPublicEmpire(s.empires[B]!, s.tick).quadrants).toBe(123);
  });
});
