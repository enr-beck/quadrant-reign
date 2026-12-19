import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { RACE_IDS, SHIPS, SPY_MAX_SUCCESS_CHANCE, SPY_MIN_SUCCESS_CHANCE, SPY_TRAVEL_TICKS } from '../src/constants';
import { getCreditsPerTick, getTitaniumPerTick } from '../src/modifiers';
import {
  distributeSpyLosses,
  getAvailableSpies,
  getSabotageDamage,
  getSpyAgentTypes,
  getSpyAttackPower,
  getSpyDefensePower,
  getMinSpyLossRate,
  getSpyLosses,
  getSpyLossFactor,
  getSpyShipType,
  getSpySuccessChance,
  getTheftAmount,
  resolveSpyMission,
} from '../src/espionage';
import { REASONS } from '../src/reasons';
import { getSpyActionsPerTick } from '../src/spyActions';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction, RaceId, ShipCounts, SpyMission } from '../src/types';
import { makeEmpire, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

function game(attackerRace: RaceId = 'nyxari', spies = 100, seed = 1): GameState {
  return testGame({
    seed,
    players: [attackerRace, 'terran:ai'],
    protectionOver: true,
    empires: { [A]: { ships: { [getSpyShipType(attackerRace)]: spies } } },
  });
}

/** Mission mit n Schiffen des stärksten Spionageschiffs der Rasse (oder einer Schiffsliste). */
const spy = (mission: SpyMission, spies: number | ShipCounts, race: RaceId = 'nyxari'): PlayerAction => ({
  type: 'SPY',
  empireId: A,
  targetId: B,
  mission,
  spies: typeof spies === 'number' ? { [getSpyShipType(race)]: spies } : spies,
});

describe('Spionage – Formeln', () => {
  it('Spionageangriff: Spionageangriff der Schiffe × Missionsfaktor', () => {
    const e = makeEmpire('nyxari');
    expect(getSpyAttackPower(e, { nyxariWhisperScout: 10 }, 'recon')).toBeCloseTo(10 * 40);
    expect(getSpyAttackPower(e, { nyxariWhisperScout: 10 }, 'sabotage')).toBeCloseTo(10 * 40 * 0.4);
  });

  it('Spionageangriff gemischter Missionen: Summe über alle Schiffstypen', () => {
    const e = makeEmpire('nyxari');
    expect(getSpyAttackPower(e, { nyxariWhisperScout: 10, nyxariVeilKeeper: 5 }, 'recon')).toBeCloseTo(10 * 40 + 5 * 20);
  });

  it('Spionageabwehr nur aus den Schiffen, keine Grundabwehr je Quadrant (Phase 65)', () => {
    const e = makeEmpire('nyxari', { quadrants: 50, ships: { nyxariWhisperScout: 10, nyxariVeilKeeper: 10 } });
    expect(getSpyDefensePower(e)).toBeCloseTo(200);
    expect(getSpyDefensePower({ ...e, ships: {} })).toBe(0);
  });

  it('Erfolgschance A/(A+D), begrenzt auf 5–95 %', () => {
    expect(getSpySuccessChance(50, 50)).toBe(0.5);
    expect(getSpySuccessChance(1000, 1)).toBe(SPY_MAX_SUCCESS_CHANCE);
    expect(getSpySuccessChance(0, 100)).toBe(SPY_MIN_SUCCESS_CHANCE);
  });

  it('Verluste: Nyxari −50 %', () => {
    expect(getSpyLosses(makeEmpire('terran'), 10, false)).toBe(3);
    expect(getSpyLosses(makeEmpire('nyxari'), 10, false)).toBe(2); // 1,5 → aufgerundet
    expect(getSpyLosses(makeEmpire('nyxari'), 1, false)).toBe(1);
    expect(getSpyLosses(makeEmpire('terran'), 10, true)).toBe(1); // 0,5 → kaufmännisch
    expect(getSpyLosses(makeEmpire('terran'), 4, true)).toBe(0);
  });

  it('Phase 150: Verlustfaktor folgt dem Kräfteverhältnis, Sockel nur bei Raub und Sabotage', () => {
    expect(getSpyLossFactor(100, 100, 'recon')).toBe(1);
    expect(getSpyLossFactor(100, 500, 'recon')).toBe(1);
    expect(getSpyLossFactor(1000, 200, 'recon')).toBeCloseTo(0.2);
    expect(getSpyLossFactor(1000, 200, 'theft')).toBeCloseTo(0.2);
    expect(getSpyLossFactor(1000, 0, 'recon')).toBe(0);
    expect(getSpyLossFactor(1000, 0, 'theft')).toBe(0.1);
    expect(getSpyLossFactor(1000, 0, 'sabotage')).toBe(0.1);
    expect(getSpyLossFactor(0, 0, 'recon')).toBe(1);
    expect(getMinSpyLossRate('theft', true)).toBeCloseTo(0.005);
    expect(getMinSpyLossRate('theft', false)).toBeCloseTo(0.03);
    expect(getMinSpyLossRate('recon', false)).toBe(0);
  });

  it('Phase 150: große Übermacht verliert kaum Spione, ein Misserfolg aber mindestens einen', () => {
    const e = makeEmpire('terran');
    const losses = (mission: SpyMission, success: boolean, defense: number) =>
      getSpyLosses(e, 5000, success, undefined, getSpyLossFactor(5000, defense, mission));
    expect(losses('recon', true, 0)).toBe(0);
    expect(losses('recon', false, 0)).toBe(1);
    expect(losses('recon', true, 1000)).toBe(50);
    expect(losses('recon', false, 1000)).toBe(300);
    expect(losses('theft', true, 0)).toBe(25);
    expect(losses('sabotage', false, 0)).toBe(150);
    expect(losses('recon', true, 5000)).toBe(250);
    expect(losses('recon', false, 20_000)).toBe(1500);
    expect(getSpyLosses(e, 0, false)).toBe(0);
  });

  it('Nyxari haben eine Spionageaktion mehr pro Tick', () => {
    expect(getSpyActionsPerTick(makeEmpire('terran'))).toBe(1);
    expect(getSpyActionsPerTick(makeEmpire('nyxari'))).toBe(2);
  });

  it('Raub: Anteil der Ressourcen, gedeckelt pro Spion', () => {
    const t = makeEmpire('terran', { resources: { credits: 100_000, titanium: 10_000, nexium: 0 } });
    const thief = makeEmpire('terran');
    expect(getTheftAmount(thief, t, 100)).toEqual({ credits: 5_000, titanium: 500, nexium: 0 });
    expect(getTheftAmount(thief, t, 1)).toEqual({ credits: 1_000, titanium: 250, nexium: 0 });
  });

  it('Nyxari erbeuten 50 % mehr, auch über die Obergrenze je Spion', () => {
    const t = makeEmpire('terran', { resources: { credits: 100_000, titanium: 10_000, nexium: 0 } });
    const thief = makeEmpire('nyxari');
    expect(getTheftAmount(thief, t, 100)).toEqual({ credits: 7_500, titanium: 750, nexium: 0 });
    expect(getTheftAmount(thief, t, 1)).toEqual({ credits: 1_500, titanium: 375, nexium: 0 });
  });

  it('Umbriten: fremde Spione verlieren bei Misserfolg 50 % mehr, bei Erfolg nicht', () => {
    const spy = makeEmpire('terran');
    expect(getSpyLosses(spy, 10, false, makeEmpire('terran'))).toBe(3);
    expect(getSpyLosses(spy, 10, false, makeEmpire('umbrite'))).toBe(5); // 0,3 × 1,5 = 0,45 → aufgerundet
    expect(getSpyLosses(spy, 10, true, makeEmpire('umbrite'))).toBe(1);
  });

  it('auf Missionen gehen alle Spionageschiffe mit Spionageangriff', () => {
    // Phase 92: auch der Schattenkurier geht auf Missionen
    expect(getSpyAgentTypes('nyxari')).toEqual(['nyxariWhisperScout', 'nyxariVeilKeeper', 'nyxariShadowCourier']);
    expect(getSpyAgentTypes('terran')).toEqual(['terranNightjar', 'terranSignalWarden']);
    expect(getSpyAgentTypes('sylph')).toEqual(['sylphWhisperwing']); // Ruhewächter: kein Spionageangriff
    for (const race of RACE_IDS) {
      expect(getSpyAgentTypes(race).length).toBeGreaterThan(0);
      for (const id of getSpyAgentTypes(race)) expect(SHIPS[id]).toMatchObject({ race, kind: 'spy' });
    }
    const e = makeEmpire('sylph', { ships: { sylphWhisperwing: 4, sylphCalmWarden: 9 } });
    expect(getAvailableSpies(e)).toBe(4);
    expect(getAvailableSpies(makeEmpire('terran', { ships: { terranNightjar: 3, terranSignalWarden: 2 } }))).toBe(5);
  });

  it('Verluste verteilen sich anteilig auf die Schiffstypen (größter Rest zuerst)', () => {
    expect(distributeSpyLosses({ terranNightjar: 10 }, 3)).toEqual({ terranNightjar: 3 });
    expect(distributeSpyLosses({ terranNightjar: 6, terranSignalWarden: 4 }, 5)).toEqual({ terranNightjar: 3, terranSignalWarden: 2 });
    expect(distributeSpyLosses({ terranNightjar: 7, terranSignalWarden: 3 }, 2)).toEqual({ terranNightjar: 1, terranSignalWarden: 1 }); // 1,4 / 0,6
    expect(distributeSpyLosses({ terranNightjar: 1, terranSignalWarden: 1 }, 1)).toEqual({ terranNightjar: 1 }); // Gleichstand: erster Typ
    expect(distributeSpyLosses({ terranNightjar: 2, terranSignalWarden: 3 }, 5)).toEqual({ terranNightjar: 2, terranSignalWarden: 3 });
    expect(distributeSpyLosses({ terranNightjar: 5 }, 0)).toEqual({});
  });

  it('das stärkste Spionageschiff (für die KI) ist das mit dem höchsten Spionageangriff', () => {
    expect(getSpyShipType('nyxari')).toBe('nyxariWhisperScout'); // 4/0 vor 2/2
    expect(getSpyShipType('terran')).toBe('terranNightjar'); // 2/1 vor 1/2
    expect(getSpyShipType('korund')).toBe('korundTremorProbe'); // einziges Spionageschiff
    for (const race of RACE_IDS) expect(SHIPS[getSpyShipType(race)].race).toBe(race);
  });

  it('Sabotage: nur Kampfschiffe, gedeckelt pro Spion', () => {
    const t = makeEmpire('terran', { ships: { terranEscortFrigate: 100, terranLineCruiser: 40, terranNightjar: 50 } });
    expect(getSabotageDamage(t, 100)).toEqual({ terranEscortFrigate: 5, terranLineCruiser: 2 });
    expect(getSabotageDamage(t, 4)).toEqual({ terranEscortFrigate: 2 });
  });
});

describe('SPY – Validierung', () => {
  it('lehnt ungültige Missionen, Anzahlen und zu wenige Spione ab', () => {
    const s = game('terran', 5);
    expect(reasonOf(s, { ...spy('recon', 1, 'terran'), mission: 'kidnap' } as unknown as PlayerAction)).toBe(REASONS.UNKNOWN_SPY_MISSION);
    expect(reasonOf(s, spy('recon', 0, 'terran'))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, spy('recon', 1.5, 'terran'))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, spy('recon', {}))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, spy('recon', 6, 'terran'))).toBe(REASONS.NOT_ENOUGH_SPIES);
    expect(reasonOf(s, spy('recon', { terranSignalWarden: 1 }))).toBe(REASONS.NOT_ENOUGH_SPIES);
  });

  it('erlaubt nur eigene Spionageschiffe mit Spionageangriff', () => {
    const s = updateEmpire(game('sylph', 5), A, (e) => ({ ...e, ships: { ...e.ships, sylphCalmWarden: 5, sylphGustFighter: 5 } }));
    expect(validateAction(s, spy('recon', { sylphWhisperwing: 5 })).ok).toBe(true);
    expect(reasonOf(s, spy('recon', { sylphCalmWarden: 1 }))).toBe(REASONS.NOT_A_SPY_AGENT);
    expect(reasonOf(s, spy('recon', { sylphGustFighter: 1 }))).toBe(REASONS.NOT_A_SPY_AGENT);
    expect(reasonOf(s, spy('recon', { terranNightjar: 1 }))).toBe(REASONS.WRONG_RACE);
    expect(reasonOf(s, spy('recon', { warpDrive: 1 } as unknown as ShipCounts))).toBe(REASONS.UNKNOWN_SHIP_TYPE);
  });

  it('mehrere Schiffstypen gleichzeitig', () => {
    const s = updateEmpire(game('terran', 5), A, (e) => ({ ...e, ships: { terranNightjar: 5, terranSignalWarden: 3 } }));
    expect(validateAction(s, spy('recon', { terranNightjar: 5, terranSignalWarden: 3 })).ok).toBe(true);
    expect(reasonOf(s, spy('recon', { terranNightjar: 5, terranSignalWarden: 4 }))).toBe(REASONS.NOT_ENOUGH_SPIES);
  });

  it('prüft Schutzregeln', () => {
    expect(reasonOf({ ...game(), tick: 0 }, spy('recon', 1))).toBe(REASONS.ATTACKER_PROTECTED);
  });

  it('begrenzt Aktionen pro Tick und setzt sie im nächsten Tick zurück', () => {
    let s = game('terran');
    s = applyAction(s, spy('recon', 1, 'terran'));
    expect(reasonOf(s, spy('recon', 1, 'terran'))).toBe(REASONS.NO_SPY_ACTIONS_LEFT);
    s = advanceTick(s);
    expect(validateAction(s, spy('recon', 1, 'terran')).ok).toBe(true);
  });

  it('Nyxari dürfen zweimal pro Tick spionieren', () => {
    let s = game('nyxari');
    s = applyAction(s, spy('recon', 1));
    expect(validateAction(s, spy('recon', 1)).ok).toBe(true);
    s = applyAction(s, spy('recon', 1));
    expect(reasonOf(s, spy('recon', 1))).toBe(REASONS.NO_SPY_ACTIONS_LEFT);
  });
});

describe('SPY – Ausführung', () => {
  /**
   * Sucht einen Seed, der zum gewünschten Ergebnis führt. Die Spione fliegen SPY_TRAVEL_TICKS;
   * `before` ist der Stand vor dem Ankunftstick, `after` der danach.
   */
  function run(mission: SpyMission, spies: number | ShipCounts, wantSuccess: boolean, prepare?: (s: GameState) => GameState) {
    for (let seed = 0; seed < 200; seed++) {
      let s = { ...game('nyxari', 100), rng: seed };
      if (prepare) s = prepare(s);
      let before = applyAction(s, spy(mission, spies));
      for (let i = 1; i < SPY_TRAVEL_TICKS; i++) before = advanceTick(before);
      const next = advanceTick(before);
      const report = next.events.find((e) => e.type === 'SPY_REPORT');
      if (report?.type === 'SPY_REPORT' && report.report.success === wantSuccess) return { before, after: next };
    }
    throw new Error('kein passender Seed gefunden');
  }

  it('erfolgreiche Aufklärung liefert Intel und bleibt unbemerkt', () => {
    const { before, after } = run('recon', 50, true);
    const report = after.events.find((e) => e.type === 'SPY_REPORT');
    expect(report?.type === 'SPY_REPORT' && report.report.intel?.quadrants).toBe(before.empires[B]!.quadrants);
    expect(report?.type === 'SPY_REPORT' && report.report.returnTick).toBe(after.tick + SPY_TRAVEL_TICKS);
    expect(after.events.some((e) => e.type === 'SPY_INCIDENT')).toBe(false);
  });

  it('erfolgreicher Raub überträgt Ressourcen und wird bemerkt (anonym)', () => {
    const { before, after } = run('theft', 50, true);
    const report = after.events.find((e) => e.type === 'SPY_REPORT');
    if (report?.type !== 'SPY_REPORT' || !report.report.stolen) throw new Error('keine Beute');
    const stolen = report.report.stolen;
    // Nyxari: 5 % × 1,5 des Vorrats beim Ziel zum Ankunftstick
    expect(stolen.titanium).toBeGreaterThan(0);
    // Der Ankunftstick bringt zusätzlich die Produktion
    expect(after.empires[A]!.resources.credits).toBe(before.empires[A]!.resources.credits + getCreditsPerTick(before.empires[A]!) + stolen.credits);
    expect(after.empires[B]!.resources.titanium).toBe(before.empires[B]!.resources.titanium + getTitaniumPerTick(before.empires[B]!) - stolen.titanium);
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({ empireId: B, success: true, attackerId: null, stolen });
  });

  it('erfolgreiche Missionen verraten dem Opfer keine Spionezahlen', () => {
    for (const mission of ['theft', 'sabotage'] as const) {
      const { after } = run(mission, 50, true);
      const incident = after.events.find((e) => e.type === 'SPY_INCIDENT');
      if (incident?.type !== 'SPY_INCIDENT') throw new Error('keine Meldung');
      expect(incident).not.toHaveProperty('spiesSent');
      expect(incident).not.toHaveProperty('spiesLost');
      expect(incident).not.toHaveProperty('sent');
      expect(incident).not.toHaveProperty('lost');
    }
  });

  it('erfolgreiche Sabotage zerstört Kampfschiffe des Ziels', () => {
    const { after } = run('sabotage', 100, true, (s) => updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 100 } })));
    expect(after.empires[B]!.ships.terranEscortFrigate).toBe(95);
  });

  it('Misserfolg kostet Spione und enttarnt den Angreifer', () => {
    const { after } = run('sabotage', 2, false);
    const report = after.events.find((e) => e.type === 'SPY_REPORT');
    expect(report?.type === 'SPY_REPORT' && report.report.spiesLost).toBe(1); // 2 × 0,3 × 0,5 = 0,3 → aufgerundet
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({
      empireId: B,
      success: false,
      attackerId: A,
      spiesSent: 2,
      spiesLost: 1,
      sent: { nyxariWhisperScout: 2 },
      lost: { nyxariWhisperScout: 1 },
    });
  });

  it('abgewehrte Aufklärung zeigt dem Opfer geschickte und getötete Spione', () => {
    const { after } = run('recon', 1, false);
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({ mission: 'recon', success: false, attackerId: A, spiesSent: 1, spiesLost: 1 });
  });

  it('gemischte Mission: Bericht nennt Schiffe je Typ, Verluste treffen die Typen anteilig', () => {
    const sent = { nyxariWhisperScout: 6, nyxariVeilKeeper: 4 };
    const withKeepers = (s: GameState) =>
      // Starke Abwehr des Ziels: volle Verlustraten (Phase 150)
      updateEmpire(updateEmpire(s, A, (e) => ({ ...e, ships: { nyxariWhisperScout: 100, nyxariVeilKeeper: 20 } })), B, (e) => ({
        ...e,
        ships: { ...e.ships, terranNightjar: 500 },
      }));
    const { after } = run('sabotage', sent, false, withKeepers);
    const ev = after.events.find((e) => e.type === 'SPY_REPORT');
    if (ev?.type !== 'SPY_REPORT') throw new Error('kein Bericht');
    const r = ev.report;
    expect(r.spiesSent).toBe(10);
    expect(r.sent).toEqual(sent);
    expect(r.spiesLost).toBe(2); // 10 × 0,3 × 0,5 = 1,5 → aufgerundet
    expect(r.lost).toEqual({ nyxariWhisperScout: 1, nyxariVeilKeeper: 1 }); // 1,2 / 0,8
    // Daheim fehlen die geschickten Spione, bis die Überlebenden zurück sind
    expect(after.empires[A]!.ships).toEqual({ nyxariWhisperScout: 94, nyxariVeilKeeper: 16 });
    let home = after;
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) home = advanceTick(home);
    expect(home.empires[A]!.ships).toEqual({ nyxariWhisperScout: 99, nyxariVeilKeeper: 19 });
    // Das Opfer sieht dieselben Zahlen je Typ
    expect(after.events.find((e) => e.type === 'SPY_INCIDENT')).toMatchObject({ spiesSent: 10, spiesLost: 2, sent, lost: r.lost });
  });
});

describe('SPY – Verluste nach Kräfteverhältnis (Phase 150)', () => {
  it('die Mission rechnet mit dem Kräfteverhältnis: wehrloses Ziel kostet bei Aufklärung nichts, bei Raub den Sockel', () => {
    const lost = (mission: SpyMission) => {
      const s = updateEmpire(game('terran', 0), B, (e) => ({ ...e, ships: {} }));
      for (let rng = 1; rng < 200; rng++) {
        const report = resolveSpyMission({ ...s, rng }, A, B, mission, { terranNightjar: 1000 }).events.find((e) => e.payload.type === 'SPY_REPORT')?.payload;
        if (report?.type === 'SPY_REPORT' && report.report.success) return report.report.spiesLost;
      }
      throw new Error('keine erfolgreiche Mission');
    };
    expect(lost('recon')).toBe(0);
    expect(lost('theft')).toBe(5);
  });
});

describe('SPY – Flugzeit (Phase 49)', () => {
  it('Spione fliegen los: fehlen daheim, belegen eine Aktion, noch kein Bericht', () => {
    const s = game('nyxari', 100);
    const next = applyAction(s, spy('recon', 30));
    const a = next.empires[A]!;
    expect(a.ships).toEqual({ nyxariWhisperScout: 70 });
    // Nyxari: Vorrat 2, eine Mission verbraucht eine Aktion
    expect(a.spyActions).toBe(s.empires[A]!.spyActions - 1);
    expect(a.stats.spyMissions).toBe(1);
    expect(a.fleets).toEqual([
      { id: s.nextFleetId, targetId: B, ships: { nyxariWhisperScout: 30 }, phase: 'outbound', ticksLeft: SPY_TRAVEL_TICKS, travelTicks: SPY_TRAVEL_TICKS, mission: 'recon', launch: { tick: s.tick } },
    ]);
    expect(next.events.find((e) => e.type === 'FLEET_LAUNCHED')).toMatchObject({
      empireId: A,
      mission: 'recon',
      targetId: B,
      arrivalTick: s.tick + SPY_TRAVEL_TICKS,
    });
    expect(next.events.some((e) => e.type === 'SPY_REPORT' || e.type === 'SPY_INCIDENT')).toBe(false);
  });

  it('weggeschickte Spione zählen nicht zur eigenen Spionageabwehr', () => {
    const s = updateEmpire(game('nyxari', 100), A, (e) => ({ ...e, ships: { nyxariVeilKeeper: 10 } }));
    const next = applyAction(s, spy('recon', { nyxariVeilKeeper: 10 }));
    expect(getSpyDefensePower(next.empires[A]!)).toBeLessThan(getSpyDefensePower(s.empires[A]!));
  });

  it('Bericht erst bei Ankunft, die Überlebenden kehren ebenso lange zurück', () => {
    let s = applyAction(game('nyxari', 100), spy('sabotage', 2));
    for (let i = 1; i < SPY_TRAVEL_TICKS; i++) {
      s = advanceTick(s);
      expect(s.events.some((e) => e.type === 'SPY_REPORT')).toBe(false);
    }
    s = advanceTick(s);
    const report = s.events.find((e) => e.type === 'SPY_REPORT');
    if (report?.type !== 'SPY_REPORT') throw new Error('kein Bericht');
    const survivors = 2 - report.report.spiesLost;
    const fleet = s.empires[A]!.fleets[0];
    if (survivors === 0) {
      expect(fleet).toBeUndefined();
      expect(report.report).not.toHaveProperty('returnTick');
      return;
    }
    expect(fleet).toMatchObject({ phase: 'returning', ticksLeft: SPY_TRAVEL_TICKS, mission: 'sabotage' });
    // Der Bericht nennt den Rückkehr-Tick
    expect(report.report.returnTick).toBe(s.tick + SPY_TRAVEL_TICKS);
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) s = advanceTick(s);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.nyxariWhisperScout).toBe(98 + survivors);
    expect(s.events.find((e) => e.type === 'FLEET_RETURNED')).toMatchObject({ empireId: A, mission: 'sabotage' });
  });

  it('das Ziel erfährt vor der Ankunft nichts', () => {
    let s = applyAction(game('nyxari', 100), spy('theft', 50));
    for (let i = 1; i < SPY_TRAVEL_TICKS; i++) s = advanceTick(s);
    expect(s.events.some((e) => e.empireId === B && (e.type === 'SPY_INCIDENT' || e.type === 'FLEET_LAUNCHED'))).toBe(false);
  });

  it('Spione auf dem Weg sind keine Angriffsflotte: kein Kampf bei Ankunft', () => {
    let s = applyAction(game('nyxari', 100), spy('recon', 50));
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) s = advanceTick(s);
    expect(s.events.some((e) => e.type === 'COMBAT')).toBe(false);
  });
});

describe('Spurenanalyse (Phase 51)', () => {
  /** Erste erfolgreiche Mission über die Seeds; das Ziel hat die Spurenanalyse auf `level`. */
  function success(mission: SpyMission, level: number, fromSeed = 0) {
    for (let seed = fromSeed; seed < fromSeed + 200; seed++) {
      let s = { ...game('nyxari', 100), rng: seed };
      s = updateEmpire(s, B, (e) => ({ ...e, research: { ...e.research, traceAnalysis: level } }));
      let next = applyAction(s, spy(mission, 50));
      for (let i = 0; i < SPY_TRAVEL_TICKS; i++) next = advanceTick(next);
      const report = next.events.find((e) => e.type === 'SPY_REPORT');
      if (report?.type === 'SPY_REPORT' && report.report.success) {
        const incident = next.events.find((e) => e.type === 'SPY_INCIDENT');
        return { seed, incident: incident?.type === 'SPY_INCIDENT' ? incident : undefined };
      }
    }
    throw new Error('kein erfolgreicher Seed');
  }

  it('Stufe 10 erkennt den Auftraggeber immer, auch bei erfolgreicher Aufklärung', () => {
    for (const mission of ['recon', 'theft', 'sabotage'] as const) {
      const { incident } = success(mission, 10);
      expect(incident).toMatchObject({ empireId: B, mission, success: true, attackerId: A, traced: true });
      expect(incident).not.toHaveProperty('spiesSent');
    }
  });

  it('ohne Spurenanalyse bleibt Erfolg anonym bzw. unbemerkt', () => {
    expect(success('theft', 0).incident).toMatchObject({ attackerId: null });
    expect(success('theft', 0).incident).not.toHaveProperty('traced');
    expect(success('recon', 0).incident).toBeUndefined();
  });

  it('Stufe 5 erkennt den Auftraggeber nur manchmal', () => {
    const outcomes = new Set<boolean>();
    let from = 0;
    for (let i = 0; i < 30 && outcomes.size < 2; i++) {
      const { seed, incident } = success('theft', 5, from);
      outcomes.add(incident?.traced === true);
      from = seed + 1;
    }
    expect(outcomes).toEqual(new Set([true, false]));
  });
});
