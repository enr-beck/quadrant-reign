import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiBuildingTargets, aiChooseUpgrade, aiDemolishSurplus, aiNexiumTarget, aiUpgrade } from '../src/ai';
import { formatIntel, formatIntelCode, intelToProfile, parseIntel } from '../src/calculator';
import {
  AI_PROFILES,
  AI_UPGRADE,
  BUILDING_UPGRADE_NEXIUM,
  BUILDING_UPGRADE_TICKS,
  DOCK_CAPACITY_BY_LEVEL,
  DOCK_SHIP_CAPACITY,
  PERCENT_BUILDINGS,
} from '../src/constants';
import { getReconSnapshot } from '../src/espionage';
import {
  getBuildingCost,
  getBuildingEffectCap,
  getBuildingEffectCapInfo,
  getBuildingLandShare,
  getBuildingUpgradeCost,
  getBuildingUpgradeSurcharge,
  getDockShipCapacity,
  getNaniteFactoryDiscount,
  getScoutStationBonus,
  getShipCapacity,
} from '../src/modifiers';
import { getQueueTimes, planQueue } from '../src/queues';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState } from '../src/types';
import { makeEmpire, reasonOf, runTicks, testGame } from './helpers';

const P = 'empire-01';

/** Imperium mit Nexium-Synthese, 1.000 Quadranten und den angegebenen Einrichtungen. */
function empire(overrides: Partial<Empire> = {}): Empire {
  const e = makeEmpire('terran');
  return {
    ...e,
    quadrants: 1_000,
    research: { ...e.research, nexiumSynthesis: 1 },
    buildings: { ...e.buildings, scoutStation: 400, dock: 100 },
    resources: { credits: 10_000_000, titanium: 0, nexium: 1_000_000 },
    ...overrides,
  };
}

function game(overrides: Partial<Empire> = {}): GameState {
  return updateEmpire(testGame({ protectionOver: true }), P, (e) => ({ ...empire(overrides), id: e.id, name: e.name, emblem: e.emblem }));
}

describe('Ausbaustufen von Einrichtungen (Phase 146)', () => {
  it('kostet Nexium je vorhandener Einrichtung (fertig und im Bau), Stufe für Stufe', () => {
    const e = empire({ buildQueue: [{ building: 'scoutStation', count: 20, ticksLeft: 3 }] });
    expect(getBuildingUpgradeCost(e, 'scoutStation')).toBe(BUILDING_UPGRADE_NEXIUM.scoutStation[2]! * 420);
    expect(getBuildingUpgradeCost({ ...e, buildingLevels: { scoutStation: 2 } }, 'scoutStation')).toBe(BUILDING_UPGRADE_NEXIUM.scoutStation[3]! * 420);
    expect(getBuildingUpgradeCost({ ...e, buildingLevels: { scoutStation: 3 } }, 'scoutStation')).toBe(0);
    expect(getBuildingUpgradeCost(e, 'dock')).toBe(BUILDING_UPGRADE_NEXIUM.dock[2]! * 100);
    expect(getBuildingUpgradeCost(e, 'spaceport')).toBe(0);
  });

  it('verlangt beim Neubau eines ausgebauten Typs einen Nexium-Aufschlag (Summe der Stufenkosten, ohne Rabatt)', () => {
    const e = empire({ buildings: { ...empire().buildings, naniteFactory: 200 } });
    expect(getNaniteFactoryDiscount(e)).toBeGreaterThan(0);
    expect(getBuildingCost(e, 'scoutStation', 3).nexium).toBe(0);
    const l2 = { ...e, buildingLevels: { scoutStation: 2 } };
    expect(getBuildingCost(l2, 'scoutStation', 3).nexium).toBe(3 * BUILDING_UPGRADE_NEXIUM.scoutStation[2]!);
    const l3 = { ...e, buildingLevels: { scoutStation: 3 } };
    expect(getBuildingUpgradeSurcharge(l3, 'scoutStation')).toBe(BUILDING_UPGRADE_NEXIUM.scoutStation[2]! + BUILDING_UPGRADE_NEXIUM.scoutStation[3]!);
    // Credits unverändert, Aufschlag nur beim ausgebauten Typ
    expect(getBuildingCost(l3, 'scoutStation', 1).credits).toBe(getBuildingCost(e, 'scoutStation', 1).credits);
    expect(getBuildingCost(l3, 'spaceport', 1).nexium).toBe(0);
    // Ein laufender Ausbau zählt schon: Neubauten während des Ausbaus rutschen nicht billiger durch
    const running = { ...e, upgradeQueue: [{ building: 'scoutStation' as const, level: 2, ticksLeft: 5 }] };
    expect(getBuildingCost(running, 'scoutStation', 1).nexium).toBe(BUILDING_UPGRADE_NEXIUM.scoutStation[2]!);
  });

  it('BUILD prüft den Nexium-Aufschlag', () => {
    const s = game({ buildingLevels: { scoutStation: 2 }, quadrants: 1_000, resources: { credits: 10_000_000, titanium: 0, nexium: 50 } });
    expect(reasonOf(s, { type: 'BUILD', empireId: P, building: 'scoutStation', count: 1 })).toBe(REASONS.INSUFFICIENT_NEXIUM);
    expect(reasonOf(s, { type: 'BUILD', empireId: P, building: 'spaceport', count: 1 })).toBeUndefined();
  });

  it('Verdichtung: gleiche Wirkung mit weniger Einrichtungen, der Deckel bleibt', () => {
    const base = empire({ buildings: { ...empire().buildings, scoutStation: 200 } });
    const l2 = { ...base, buildingLevels: { scoutStation: 2 } };
    const l3 = { ...base, buildingLevels: { scoutStation: 3 } };
    expect(getScoutStationBonus(base)).toBeCloseTo(0.2);
    expect(getScoutStationBonus(l2)).toBeCloseTo(0.3);
    expect(getScoutStationBonus(l3)).toBeCloseTo(PERCENT_BUILDINGS.scoutStation.max);
    // Deckel unverändert, auch mit vielen Einrichtungen
    expect(getScoutStationBonus({ ...l3, buildings: { ...l3.buildings, scoutStation: 900 } })).toBe(PERCENT_BUILDINGS.scoutStation.max);
    // Wirkungsgrenze: 400 Stationen auf Stufe 1, 267 auf Stufe 2, 200 auf Stufe 3
    expect(getBuildingEffectCap(base, 'scoutStation')).toBe(400);
    expect(getBuildingEffectCap(l2, 'scoutStation')).toBe(267);
    expect(getBuildingEffectCap(l3, 'scoutStation')).toBe(200);
    expect(getBuildingEffectCapInfo(l3, 'scoutStation')).toEqual({ share: 0.2, buildings: 200, missing: 0 });
  });

  it('Anzeige: bebauter Anteil und Anteil für die volle Wirkung passen auf jeder Stufe zusammen (0.110.2)', () => {
    // Gemeldeter Fall: 295 Hallen auf 3.138 Quadranten, Stufe 2 → 9,4 % bebaut, voll ab 10 % = 314
    const e = empire({ quadrants: 3_138, buildings: { ...empire().buildings, constructionHall: 295 }, buildingLevels: { constructionHall: 2 } });
    expect(getBuildingLandShare(e, 'constructionHall')).toBeCloseTo(0.094, 3);
    const cap = getBuildingEffectCapInfo(e, 'constructionHall')!;
    expect(cap.share).toBeCloseTo(0.1);
    expect(cap).toMatchObject({ buildings: 314, missing: 19 });
    expect(getBuildingLandShare({ ...e, quadrants: 0 }, 'constructionHall')).toBe(0);
    for (const level of [1, 2, 3]) {
      for (const constructionHall of [100, 235, 236, 313, 314, 470, 471]) {
        const x = { ...e, buildings: { ...e.buildings, constructionHall }, buildingLevels: { constructionHall: level } };
        const info = getBuildingEffectCapInfo(x, 'constructionHall')!;
        expect(getBuildingLandShare(x, 'constructionHall') >= info.share).toBe(info.missing === 0);
      }
    }
  });

  it('Docks: 20 → 24 → 28 Plätze je Dock, Trägerdocks wirken wie bisher auf die Gesamtkapazität', () => {
    expect(DOCK_CAPACITY_BY_LEVEL.slice(1)).toEqual([DOCK_SHIP_CAPACITY, 24, 28]);
    const e = empire();
    expect(getDockShipCapacity(e)).toBe(20);
    expect(getDockShipCapacity({ ...e, buildingLevels: { dock: 2 } })).toBe(24);
    expect(getDockShipCapacity({ ...e, buildingLevels: { dock: 3 } })).toBe(28);
    // 100 Docks auf Stufe 3 fassen so viel wie 140 auf Stufe 1 (Rasse und Trägerdocks wirken auf beide gleich)
    expect(getShipCapacity({ ...e, buildingLevels: { dock: 3 } })).toBe(getShipCapacity({ ...e, buildings: { ...e.buildings, dock: 140 } }));
  });

  it('validateAction: ausbaubar, Nexium-Synthese, Höchststufe, nur ein Ausbau gleichzeitig, Nexium', () => {
    const s = game();
    const up = (building: string) => ({ type: 'UPGRADE_BUILDING', empireId: P, building }) as never;
    expect(reasonOf(s, up('scoutStation'))).toBeUndefined();
    expect(reasonOf(s, up('spaceport'))).toBe(REASONS.BUILDING_NOT_UPGRADABLE);
    expect(reasonOf(s, up('castle'))).toBe(REASONS.UNKNOWN_BUILDING);
    const locked = updateEmpire(s, P, (e) => ({ ...e, research: { ...e.research, nexiumSynthesis: 0 } }));
    expect(reasonOf(locked, up('scoutStation'))).toBe(REASONS.BUILDING_UPGRADE_LOCKED);
    const maxed = updateEmpire(s, P, (e) => ({ ...e, buildingLevels: { scoutStation: 3 } }));
    expect(reasonOf(maxed, up('scoutStation'))).toBe(REASONS.BUILDING_MAX_LEVEL);
    const poor = updateEmpire(s, P, (e) => ({ ...e, resources: { ...e.resources, nexium: 100 } }));
    expect(reasonOf(poor, up('scoutStation'))).toBe(REASONS.INSUFFICIENT_NEXIUM);
    const started = applyAction(s, up('scoutStation'));
    expect(reasonOf(started, up('scoutStation'))).toBe(REASONS.UPGRADE_IN_PROGRESS);
    // Phase 151: auch kein anderer Typ, bis der laufende Ausbau fertig ist
    expect(reasonOf(started, up('dock'))).toBe(REASONS.UPGRADE_IN_PROGRESS);
    expect(reasonOf(runTicks(started, BUILDING_UPGRADE_TICKS - 1), up('dock'))).toBe(REASONS.UPGRADE_IN_PROGRESS);
    expect(reasonOf(runTicks(started, BUILDING_UPGRADE_TICKS), up('dock'))).toBeUndefined();
    // nach einem Abbruch ist der Platz sofort frei
    const cancelled = applyAction(started, { type: 'CANCEL_RUNNING', empireId: P, order: { kind: 'upgrade', building: 'scoutStation' }, index: 0 });
    expect(reasonOf(cancelled, up('dock'))).toBeUndefined();
  });

  it('parallele Ausbauten aus älteren Spielständen laufen zu Ende, neue warten auf alle (Phase 151)', () => {
    const upgradeQueue = [
      { building: 'scoutStation' as const, level: 2, ticksLeft: 2 },
      { building: 'dock' as const, level: 2, ticksLeft: 4 },
    ];
    const s = game({ upgradeQueue });
    const start = { type: 'UPGRADE_BUILDING', empireId: P, building: 'naniteFactory' } as const;
    const half = runTicks(s, 2);
    expect(half.empires[P]!.buildingLevels).toEqual({ scoutStation: 2 });
    expect(reasonOf(half, start)).toBe(REASONS.UPGRADE_IN_PROGRESS);
    const done = runTicks(half, 2);
    expect(done.empires[P]!.buildingLevels).toEqual({ scoutStation: 2, dock: 2 });
    expect(reasonOf(done, start)).toBeUndefined();
  });

  it('eingereihte Ausbauten laufen nacheinander und halten andere Arten nicht auf (Phase 151)', () => {
    let s = game({ buildings: { ...empire().buildings, spaceport: 0 } });
    for (const building of ['scoutStation', 'dock'] as const) s = applyAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'upgrade', building } });
    s = applyAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'building', building: 'spaceport', count: 1 } });
    const t = BUILDING_UPGRADE_TICKS;
    expect(getQueueTimes(s.empires[P]!, 'upgrade').map((q) => q.finishIn)).toEqual([1 + t, 1 + 2 * t]);
    s = advanceTick(s);
    expect(s.empires[P]!.upgradeQueue?.map((o) => o.building)).toEqual(['scoutStation']);
    expect(s.empires[P]!.queue.map((q) => q.kind)).toEqual(['upgrade']);
    expect(getQueueTimes(s.empires[P]!, 'upgrade')[0]!.finishIn).toBe(2 * t);
    s = runTicks(s, t);
    expect(s.empires[P]!.buildingLevels?.scoutStation).toBe(2);
    expect(s.empires[P]!.upgradeQueue).toEqual([{ building: 'dock', level: 2, ticksLeft: t }]);
  });

  it('zahlt beim Start, wirkt nach der Bauzeit und meldet das Ereignis; alte Spielstände ohne Felder laufen', () => {
    const s = game();
    const started = applyAction(s, { type: 'UPGRADE_BUILDING', empireId: P, building: 'scoutStation' });
    const e = started.empires[P]!;
    expect(e.resources.nexium).toBe(1_000_000 - 400 * BUILDING_UPGRADE_NEXIUM.scoutStation[2]!);
    expect(e.upgradeQueue).toEqual([{ building: 'scoutStation', level: 2, ticksLeft: BUILDING_UPGRADE_TICKS }]);
    const almost = runTicks(started, BUILDING_UPGRADE_TICKS - 1);
    expect(almost.empires[P]!.buildingLevels?.scoutStation).toBeUndefined();
    const done = advanceTick(almost);
    expect(done.empires[P]!.buildingLevels?.scoutStation).toBe(2);
    expect(done.empires[P]!.upgradeQueue).toEqual([]);
    expect(done.events.some((ev) => ev.empireId === P && ev.type === 'BUILDING_UPGRADED' && ev.level === 2)).toBe(true);
    // Spielstand ohne die neuen Felder (vor Phase 146)
    const old = updateEmpire(s, P, (x) => {
      const { buildingLevels: _l, upgradeQueue: _q, ...rest } = x;
      return rest as Empire;
    });
    expect(() => runTicks(old, 3)).not.toThrow();
    expect(getDockShipCapacity(old.empires[P]!)).toBe(DOCK_SHIP_CAPACITY);
  });

  it('läuft über die Warteschlange und wartet dort auf Nexium und einen laufenden Ausbau', () => {
    let s = game({ resources: { credits: 0, titanium: 0, nexium: 10 } });
    s = applyAction(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'upgrade', building: 'scoutStation' } });
    const e = s.empires[P]!;
    expect(getQueueTimes(e, 'upgrade')).toEqual([{ duration: BUILDING_UPGRADE_TICKS, finishIn: 1 + BUILDING_UPGRADE_TICKS }]);
    const plan = planQueue(e.queue, 'strict', (q) => validateAction(s, { type: 'UPGRADE_BUILDING', empireId: P, building: q.kind === 'upgrade' ? q.building : 'dock' }));
    expect(plan[0]).toMatchObject({ step: 'waiting', reason: REASONS.INSUFFICIENT_NEXIUM });
    // wartet statt verworfen zu werden, startet, sobald das Nexium reicht
    s = advanceTick(s);
    expect(s.empires[P]!.queue).toHaveLength(1);
    s = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, nexium: 1_000_000 } }));
    s = advanceTick(s);
    expect(s.empires[P]!.queue).toHaveLength(0);
    expect(s.empires[P]!.upgradeQueue?.[0]?.level).toBe(2);
    expect(reasonOf(s, { type: 'QUEUE_ADD', empireId: P, order: { kind: 'upgrade', building: 'spaceport' as never } })).toBe(REASONS.BUILDING_NOT_UPGRADABLE);
  });

  it('kann einen laufenden Ausbau ohne Erstattung abbrechen', () => {
    const s = applyAction(game(), { type: 'UPGRADE_BUILDING', empireId: P, building: 'dock' });
    const order = { kind: 'upgrade', building: 'dock' } as const;
    expect(reasonOf(s, { type: 'CANCEL_RUNNING', empireId: P, order, index: 1 })).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    const cancelled = applyAction(s, { type: 'CANCEL_RUNNING', empireId: P, order, index: 0 });
    expect(cancelled.empires[P]!.upgradeQueue).toEqual([]);
    expect(cancelled.empires[P]!.resources.nexium).toBe(s.empires[P]!.resources.nexium);
  });

  it('Aufklärung zeigt die Ausbaustufen, auch im Code für den Kampfrechner', () => {
    const e = empire({ buildingLevels: { scoutStation: 3 } });
    const intel = getReconSnapshot(e, 'basic');
    expect(intel.buildingLevels).toEqual({ scoutStation: 3 });
    expect(getReconSnapshot(empire(), 'basic').buildingLevels).toBeUndefined();
    const snapshot = { ...intel, race: e.race };
    const fromCode = parseIntel(formatIntelCode(snapshot));
    expect(fromCode.ok && fromCode.intel.buildingLevels).toEqual({ scoutStation: 3 });
    const fromLong = parseIntel(formatIntel(snapshot));
    expect(fromLong.ok && fromLong.intel.buildingLevels).toEqual({ scoutStation: 3 });
    if (fromCode.ok) expect(getScoutStationBonus(intelToProfile(fromCode.intel))).toBe(getScoutStationBonus(e));
    // ältere Codes ohne Stufen bleiben lesbar
    const plain = parseIntel(formatIntelCode({ ...getReconSnapshot(empire(), 'basic'), race: e.race }));
    expect(plain.ok && plain.intel.buildingLevels).toBeUndefined();
  });

  describe('KI', () => {
    const profile = AI_PROFILES.terran;

    it('teilt den Mix der Prozent-Einrichtungen durch die Verdichtung', () => {
      const e = empire({ buildings: { ...empire().buildings, scoutStation: 0 } });
      const before = aiBuildingTargets(e, profile, 4);
      const after = aiBuildingTargets({ ...e, buildingLevels: { scoutStation: 3, intelligenceCenter: 3 } }, profile, 4);
      // halber Mix-Anteil; der frei werdende Rest wird auf alle Einrichtungen verteilt, daher etwas über der Hälfte
      expect(after.scoutStation).toBeLessThan(before.scoutStation * 0.6);
      expect(after.intelligenceCenter).toBeLessThan(before.intelligenceCenter * 0.6);
      expect(after.spaceport).toBeGreaterThan(before.spaceport);
    });

    it('baut nur aus dem Nexium über der Rücklage aus; die Kosten zählen zum Nexium-Ziel', () => {
      const s = game({ resources: { credits: 10_000_000, titanium: 0, nexium: 0 } });
      const e = s.empires[P]!;
      expect(aiChooseUpgrade(e)).toBe('scoutStation');
      const price = s.markets.titanium.referencePrice;
      const reserve = aiNexiumTarget(e, profile, price) - getBuildingUpgradeCost(e, 'scoutStation');
      expect(reserve).toBeGreaterThan(0);
      const short = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, nexium: reserve + getBuildingUpgradeCost(e, 'scoutStation') - 1 } }));
      expect(aiUpgrade(short, P, profile)).toBe(short);
      const enough = updateEmpire(s, P, (x) => ({ ...x, resources: { ...x.resources, nexium: reserve + getBuildingUpgradeCost(e, 'scoutStation') } }));
      expect(aiUpgrade(enough, P, profile).empires[P]!.upgradeQueue?.[0]).toMatchObject({ building: 'scoutStation', level: 2 });
      // Phase 151: während ein Ausbau läuft, startet kein weiterer; das Nexium-Ziel zählt schon den nächsten mit
      const busy = updateEmpire(enough, P, (x) => ({ ...x, resources: { ...x.resources, nexium: 1_000_000_000 }, upgradeQueue: [{ building: 'scoutStation', level: 2, ticksLeft: 5 }] }));
      expect(aiUpgrade(busy, P, profile)).toBe(busy);
      expect(aiChooseUpgrade(busy.empires[P]!)).not.toBeNull();
    });

    it('baut keine Typen mit zu wenigen Einrichtungen aus und Prozent-Einrichtungen vor Docks', () => {
      const few = empire({ buildings: { ...empire().buildings, scoutStation: AI_UPGRADE.minBuildings - 1, dock: 500 } });
      expect(aiChooseUpgrade(few)).toBe('dock');
      expect(aiChooseUpgrade({ ...few, buildings: { ...few.buildings, dock: 0 } })).toBeNull();
      expect(aiChooseUpgrade(empire({ buildings: { ...empire().buildings, scoutStation: 30, dock: 500 } }))).toBe('scoutStation');
    });

    it('ersetzt überzählige Prozent-Einrichtungen langsam durch Raumhäfen oder Minen', () => {
      const full = empire().buildings;
      // alle Quadranten belegt
      const others = Object.entries(full).reduce((sum, [b, n]) => sum + (b === 'spaceport' ? 0 : n), 0);
      const s = game({ buildingLevels: { scoutStation: 3 }, buildings: { ...full, spaceport: 1_000 - others } });
      const next = aiDemolishSurplus(s, P, profile);
      const before = s.empires[P]!.buildings.scoutStation;
      const after = next.empires[P]!.buildings.scoutStation;
      expect(after).toBeLessThan(before);
      expect(before - after).toBeLessThanOrEqual(Math.max(1, Math.floor(before * AI_UPGRADE.surplusMaxSharePerTurn)));
      const queued = next.empires[P]!.buildQueue.reduce((sum, o) => sum + o.count, 0);
      expect(queued).toBe(before - after);
      // ohne Ausbau nichts abzubauen
      const plain = game({ buildings: { ...full, spaceport: 1_000 - others } });
      expect(aiDemolishSurplus(plain, P, profile)).toBe(plain);
    });
  });
});
