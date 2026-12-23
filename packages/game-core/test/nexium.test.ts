import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiBuildingTargets, aiNexiumTarget, aiPauseRefineries, aiTradeNexium } from '../src/ai';
import {
  AI_PROFILES,
  AI_REFINERY_BUILD_BELOW,
  AI_REFINERY_DEFICIT_TICKS,
  MARKET_MIN_ORDER,
  MARKET_START_PRICE,
  REFINERY_CREDITS_PER_TICK,
  REFINERY_NEXIUM_PER_TICK,
  REFINERY_TITANIUM_PER_TICK,
  RESEARCH,
  RESEARCH_NEXIUM_PER_LEVEL,
  RESOURCE_BUNKER_NEXIUM,
  STATE_VERSION,
  THEFT_NEXIUM_CAP_PER_SPY,
  THEFT_RATE,
} from '../src/constants';
import { getReconSnapshot, getTheftAmount } from '../src/espionage';
import { getSystemTradeQuote, initialMarket } from '../src/market';
import { getBunkerProtection, getCreditsPerTick, getExposedResources, getRefineryRun, getResourceDeltaPerTick, getTitaniumPerTick, isBuildingUnlocked } from '../src/modifiers';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { checkCanResearch, getResearchNexiumCost } from '../src/research';
import { migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState } from '../src/types';
import { getPlayerView } from '../src/view';
import { makeEmpire, reasonOf, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

/** Imperium mit `n` Raffinerien und genug Vorrat. */
function refineries(race: Empire['race'], n: number, overrides: Partial<Empire> = {}): Empire {
  const e = makeEmpire(race);
  return {
    ...e,
    resources: { credits: 1_000_000, titanium: 1_000_000, nexium: 0 },
    buildings: { ...e.buildings, refinery: n },
    research: { ...e.research, nexiumSynthesis: 1 },
    ...overrides,
  };
}

describe('Raffinerie freischalten (Phase 89)', () => {
  it('erst mit Nexium-Synthese baubar', () => {
    const s = testGame({ empires: { [A]: { resources: { credits: 100_000, titanium: 0, nexium: 0 } } } });
    const build = { type: 'BUILD', empireId: A, building: 'refinery', count: 1 } as const;
    expect(isBuildingUnlocked(s.empires[A]!, 'refinery')).toBe(false);
    expect(reasonOf(s, build)).toBe(REASONS.BUILDING_LOCKED);
    const unlocked = updateEmpire(s, A, (e) => ({ ...e, research: { ...e.research, nexiumSynthesis: 1 } }));
    expect(reasonOf(unlocked, build)).toBeUndefined();
  });

  it('Nexium-Synthese ist Ebene 2 und braucht Tiefenbohrer 3', () => {
    expect(RESEARCH.nexiumSynthesis.tier).toBe(2);
    expect(RESEARCH.nexiumSynthesis.requires).toEqual([{ research: 'deepDrilling', level: 3 }, { research: 'economicDevelopment', level: 2 }]);
  });
});

describe('Umwandlung in der Raffinerie', () => {
  it('voll: je Raffinerie 50 Ti + 200 Cr → 6 Nexium', () => {
    const run = getRefineryRun(refineries('terran', 3, { research: { ...makeEmpire().research, nexiumSynthesis: 0 } }), {
      credits: 10_000,
      titanium: 10_000,
    });
    expect(run).toEqual({ credits: 3 * REFINERY_CREDITS_PER_TICK, titanium: 3 * REFINERY_TITANIUM_PER_TICK, nexium: 3 * REFINERY_NEXIUM_PER_TICK, share: 1 });
  });

  it('Rassenfaktor und Nexium-Synthese (+5 % je Stufe)', () => {
    const available = { credits: 1e9, titanium: 1e9 };
    // Stufe 1: +5 %; 10 Raffinerien × 6 = 60 Grundertrag
    expect(getRefineryRun(refineries('terran', 10), available).nexium).toBe(63);
    expect(getRefineryRun(refineries('lumen', 10), available).nexium).toBe(93); // × 1,55
    expect(getRefineryRun(refineries('korund', 10), available).nexium).toBe(78); // × 1,30
    expect(getRefineryRun(refineries('drakonid', 10), available).nexium).toBe(48); // × 0,80
    expect(getRefineryRun(refineries('pyrarch', 10), available).nexium).toBe(48);
  });

  it('anteilig, wenn ein Einsatz fehlt; der knappere bestimmt den Anteil', () => {
    const e = refineries('terran', 4, { research: { ...makeEmpire().research, nexiumSynthesis: 0 } });
    // voll wären 800 Cr und 200 Ti; Titanium reicht nur zur Hälfte
    const run = getRefineryRun(e, { credits: 10_000, titanium: 100 });
    expect(run.share).toBe(0.5);
    expect(run).toMatchObject({ credits: 400, titanium: 100, nexium: 12 });
    expect(getRefineryRun(e, { credits: 0, titanium: 10_000 })).toMatchObject({ credits: 0, titanium: 0, nexium: 0 });
  });

  it('Änderung je Tick für die Anzeige: Produktion minus Einsatz, plus Nexium; entspricht advanceTick', () => {
    const e = refineries('terran', 2);
    const delta = getResourceDeltaPerTick(e);
    expect(delta).toEqual({
      credits: getCreditsPerTick(e) - 2 * REFINERY_CREDITS_PER_TICK,
      titanium: getTitaniumPerTick(e) - 2 * REFINERY_TITANIUM_PER_TICK,
      nexium: 12,
    });
    const after = advanceTick(testGame({ empires: { [A]: e } })).empires[A]!;
    expect(after.resources.nexium - e.resources.nexium).toBe(delta.nexium);
    // pausiert: nur die Produktion
    const paused = getResourceDeltaPerTick({ ...e, refineriesPaused: true });
    expect(paused).toEqual({ credits: getCreditsPerTick(e), titanium: getTitaniumPerTick(e), nexium: 0 });
  });

  it('pausiert: keine Umwandlung', () => {
    expect(getRefineryRun(refineries('terran', 5, { refineriesPaused: true }), { credits: 1e6, titanium: 1e6 }).nexium).toBe(0);
  });

  it('im Tick nach der Produktion: Einsatz abgezogen, Nexium gutgeschrieben', () => {
    const s = testGame({ empires: { [A]: refineries('terran', 2) } });
    const before = s.empires[A]!;
    const after = advanceTick(s).empires[A]!;
    const run = getRefineryRun(before, before.resources);
    expect(after.resources.nexium).toBe(run.nexium);
    expect(run.nexium).toBe(12); // 2 × 6 × 1,05 abgerundet
    // Credits: Produktion minus Einsatz
    expect(before.resources.credits - after.resources.credits).toBeLessThan(run.credits);
  });

  it('Raffinerien pausieren und wieder starten (SET_REFINERIES_PAUSED)', () => {
    const s = testGame({ empires: { [A]: refineries('terran', 2) } });
    expect(reasonOf(s, { type: 'SET_REFINERIES_PAUSED', empireId: A, paused: 'ja' as unknown as boolean })).toBe(REASONS.INVALID_FLAG);
    const paused = applyAction(s, { type: 'SET_REFINERIES_PAUSED', empireId: A, paused: true });
    expect(paused.empires[A]!.refineriesPaused).toBe(true);
    expect(advanceTick(paused).empires[A]!.resources.nexium).toBe(0);
    const running = applyAction(paused, { type: 'SET_REFINERIES_PAUSED', empireId: A, paused: false });
    expect(advanceTick(running).empires[A]!.resources.nexium).toBeGreaterThan(0);
  });
});

describe('Nexium-Kosten der Forschung', () => {
  it('nur Ebene 3 ab Stufe 6, steigend je Stufe, mit Rassenfaktor', () => {
    const e = makeEmpire('terran');
    const at = (research: typeof e.research) => ({ ...e, research });
    expect(getResearchNexiumCost(at({ ...e.research, hyperdrive: 4 }), 'hyperdrive')).toBe(0);
    expect(getResearchNexiumCost(at({ ...e.research, hyperdrive: 5 }), 'hyperdrive')).toBe(RESEARCH_NEXIUM_PER_LEVEL);
    expect(getResearchNexiumCost(at({ ...e.research, hyperdrive: 9 }), 'hyperdrive')).toBe(5 * RESEARCH_NEXIUM_PER_LEVEL);
    expect(getResearchNexiumCost(at({ ...e.research, weaponTech: 9 }), 'weaponTech')).toBe(0);
    const lumen = makeEmpire('lumen');
    expect(getResearchNexiumCost({ ...lumen, research: { ...lumen.research, hyperdrive: 5 } }, 'hyperdrive')).toBe(375);
  });

  it('START_RESEARCH braucht und verbraucht das Nexium', () => {
    const research = { ...makeEmpire().research, modularShipyards: 3, hyperdrive: 5 };
    const s = testGame({ empires: { [A]: { research, resources: { credits: 10_000_000, titanium: 0, nexium: 499 } } } });
    expect(checkCanResearch(s.empires[A]!, 'hyperdrive')).toEqual({ ok: false, reason: REASONS.INSUFFICIENT_NEXIUM });
    const rich = updateEmpire(s, A, (e) => ({ ...e, resources: { ...e.resources, nexium: 600 } }));
    const started = applyAction(rich, { type: 'START_RESEARCH', empireId: A, research: 'hyperdrive' });
    expect(started.empires[A]!.resources.nexium).toBe(100);
  });
});

describe('Bunker, Diebstahl und Aufklärung', () => {
  it('Bunker schützt 60 Nexium je Bunker', () => {
    const e = makeEmpire('terran', { resources: { credits: 0, titanium: 0, nexium: 500 } });
    const withBunkers = { ...e, buildings: { ...e.buildings, resourceBunker: 3 } };
    expect(getBunkerProtection(withBunkers).nexium).toBe(3 * RESOURCE_BUNKER_NEXIUM);
    expect(getExposedResources(withBunkers).nexium).toBe(500 - 3 * RESOURCE_BUNKER_NEXIUM);
  });

  it('Diebstahl: Anteil des ungeschützten Nexiums, höchstens 10 je Spion', () => {
    const thief = makeEmpire('terran');
    const target = makeEmpire('terran', { resources: { credits: 0, titanium: 0, nexium: 10_000 } });
    expect(getTheftAmount(thief, target, 1_000).nexium).toBe(10_000 * THEFT_RATE);
    expect(getTheftAmount(thief, target, 3).nexium).toBe(3 * THEFT_NEXIUM_CAP_PER_SPY);
    // Nyxari +50 %
    expect(getTheftAmount(makeEmpire('nyxari'), target, 3).nexium).toBe(45);
  });

  it('Aufklärung: Nexium erst ab Stufe „erweitert“', () => {
    const target = makeEmpire('terran', { resources: { credits: 100, titanium: 50, nexium: 70 } });
    expect(getReconSnapshot(target, 'basic').resources).toEqual({ credits: 100, titanium: 50 });
    expect(getReconSnapshot(target, 'extended').resources).toEqual({ credits: 100, titanium: 50, nexium: 70 });
    expect(getReconSnapshot(target, 'full').resources.nexium).toBe(70);
  });
});

describe('Nexium-Markt', () => {
  function game(): GameState {
    const rich = { resources: { credits: 1_000_000, titanium: 0, nexium: 1_000 } };
    return testGame({ seed: 2, players: ['terran', 'terran'], empires: { [A]: rich, [B]: rich } });
  }

  it('eigener Markt mit Startkurs 100 Cr und eigener Mindestmenge', () => {
    const s = game();
    expect(s.markets.nexium.referencePrice).toBe(MARKET_START_PRICE.nexium);
    expect(s.markets.titanium.referencePrice).toBe(MARKET_START_PRICE.titanium);
    expect(getPlayerView(s, A).markets.nexium.referencePrice).toBe(100);
    const small = { type: 'PLACE_ORDER', empireId: A, good: 'nexium', side: 'sell', count: MARKET_MIN_ORDER.nexium - 1, priceCents: 10_000, keepRest: true } as const;
    expect(reasonOf(s, small)).toBe(REASONS.MARKET_ORDER_TOO_SMALL);
    expect(reasonOf(s, { ...small, good: 'gold' as never })).toBe(REASONS.UNKNOWN_TRADE_GOOD);
  });

  it('Verkaufsangebot reserviert Nexium; ein Kauf erfüllt es, Titanium-Markt bleibt unberührt', () => {
    let s = game();
    s = applyAction(s, { type: 'PLACE_ORDER', empireId: A, good: 'nexium', side: 'sell', count: 100, priceCents: 9_000, keepRest: true });
    expect(s.empires[A]!.resources.nexium).toBe(900);
    expect(s.markets.nexium.orders).toHaveLength(1);
    expect(s.markets.titanium.orders).toHaveLength(0);
    s = applyAction(s, { type: 'PLACE_ORDER', empireId: B, good: 'nexium', side: 'buy', count: 40, priceCents: 10_000, keepRest: false });
    expect(s.empires[B]!.resources.nexium).toBe(1_040);
    expect(s.events.at(-1)).toMatchObject({ type: 'MARKET_TRADE', good: 'nexium', side: 'buy', amount: 40, credits: 3_600 });
    expect(s.empires[A]!.resources.credits).toBe(1_000_000 + 3_600);
    s = advanceTick(s);
    expect(s.markets.nexium.referencePrice).toBe(99);
    for (let i = 0; i < 10; i++) s = advanceTick(s);
    expect(s.markets.nexium.referencePrice).toBe(90);
    expect(s.markets.titanium.referencePrice).toBe(MARKET_START_PRICE.titanium);
    expect(s.events.some((e) => e.type === 'MARKET_FILL' && e.good === 'nexium' && e.empireId === A)).toBe(true);
  });

  it('Verkauf ohne genug Nexium wird abgelehnt', () => {
    const s = game();
    expect(reasonOf(s, { type: 'PLACE_ORDER', empireId: A, good: 'nexium', side: 'sell', count: 1_001, priceCents: 10_000, keepRest: true })).toBe(
      REASONS.INSUFFICIENT_NEXIUM,
    );
    expect(reasonOf(s, { type: 'SYSTEM_TRADE', empireId: A, good: 'nexium', side: 'sell', count: 1_001 })).toBe(REASONS.INSUFFICIENT_NEXIUM);
  });

  it('System-Händler handelt Nexium zum Rand des Preisbands', () => {
    const s = applyAction(game(), { type: 'SYSTEM_TRADE', empireId: A, good: 'nexium', side: 'buy', count: 10 });
    const quote = getSystemTradeQuote('nexium', 100, 'buy', 10);
    expect(quote).toEqual({ priceCents: 15_000, credits: 1_500 });
    expect(s.empires[A]!.resources).toEqual({ credits: 1_000_000 - 1_500, titanium: 0, nexium: 1_010 });
    expect(s.events.at(-1)).toMatchObject({ type: 'SYSTEM_TRADE', good: 'nexium', amount: 10, credits: 1_500 });
  });

  it('Zurückziehen gibt die Reservierung zurück', () => {
    let s = applyAction(game(), { type: 'PLACE_ORDER', empireId: A, good: 'nexium', side: 'sell', count: 50, priceCents: 11_000, keepRest: true });
    const id = s.markets.nexium.orders[0]!.id;
    expect(reasonOf(s, { type: 'CANCEL_ORDER', empireId: A, good: 'titanium', orderId: id })).toBe(REASONS.MARKET_ORDER_NOT_FOUND);
    s = applyAction(s, { type: 'CANCEL_ORDER', empireId: A, good: 'nexium', orderId: id });
    expect(s.empires[A]!.resources.nexium).toBe(1_000);
    expect(s.events.at(-1)).toMatchObject({ type: 'MARKET_CANCELLED', good: 'nexium', refund: { credits: 0, titanium: 0, nexium: 50 } });
  });
});

describe('Protokoll', () => {
  it('liest Ware und Pausen-Schalter', () => {
    expect(parseAction({ type: 'SET_REFINERIES_PAUSED', empireId: A, paused: true })).toEqual({ type: 'SET_REFINERIES_PAUSED', empireId: A, paused: true });
    expect(parseAction({ type: 'SET_REFINERIES_PAUSED', empireId: A, paused: 1 })).toBeNull();
    expect(parseAction({ type: 'SYSTEM_TRADE', empireId: A, good: 'nexium', side: 'buy', count: 5 })).toEqual({
      type: 'SYSTEM_TRADE',
      empireId: A,
      good: 'nexium',
      side: 'buy',
      count: 5,
    });
    expect(parseAction({ type: 'SYSTEM_TRADE', empireId: A, side: 'buy', count: 5 })).toBeNull();
  });
});

describe('Migration 23 → 24', () => {
  it('Nexium 0, Titanium-Markt umbenannt, leerer Nexium-Markt, Marktereignisse mit Ware und Menge', () => {
    const s = testGame({ players: ['terran', 'terran'] });
    const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown> & { empires: Record<string, Record<string, unknown>> };
    old.version = 23;
    for (const e of Object.values(old.empires)) {
      const resources = e.resources as Record<string, number>;
      delete resources.nexium;
      delete (e.buildings as Record<string, number>).refinery;
      delete (e.research as Record<string, number>).nexiumSynthesis;
      delete e.refineriesPaused;
    }
    delete old.markets;
    old.market = {
      orders: [{ id: 3, empireId: A, side: 'sell', priceCents: 400, remaining: 100, createdTick: 0 }],
      nextOrderId: 4,
      referencePrice: 4.5,
      history: { titanium: [10, 20], credits: [40, 90] },
      current: { titanium: 5, credits: 20 },
      pendingFills: [{ orderId: 3, empireId: A, side: 'sell', priceCents: 400, titanium: 5, credits: 20 }],
    };
    old.events = [
      { id: 1, tick: 0, empireId: A, type: 'MARKET_TRADE', side: 'buy', titanium: 7, credits: 28, fee: 1, placed: 0, priceCents: 400 },
      { id: 2, tick: 0, empireId: A, type: 'MARKET_CANCELLED', orderId: 1, side: 'sell', priceCents: 400, remaining: 9, refund: { credits: 0, titanium: 9 } },
      { id: 3, tick: 0, empireId: A, type: 'MISSION_COMPLETED', mission: 'buildMines', reward: { credits: 5_000, titanium: 2_000 } },
    ];
    const m = migrateState(old)!;
    expect(m.version).toBe(STATE_VERSION);
    expect(m.empires[A]!.resources.nexium).toBe(0);
    expect(m.empires[A]!.buildings.refinery).toBe(0);
    expect(m.empires[A]!.research.nexiumSynthesis).toBe(0);
    expect(m.empires[A]!.refineriesPaused).toBe(false);
    expect(m.markets.titanium).toEqual({
      orders: [{ id: 3, empireId: A, side: 'sell', priceCents: 400, remaining: 100, createdTick: 0 }],
      nextOrderId: 4,
      referencePrice: 4.5,
      history: { amount: [10, 20], credits: [40, 90] },
      current: { amount: 5, credits: 20 },
      pendingFills: [{ orderId: 3, empireId: A, side: 'sell', priceCents: 400, amount: 5, credits: 20 }],
    });
    expect(m.markets.nexium).toEqual(initialMarket('nexium'));
    expect(m.events[0]).toEqual({ id: 1, tick: 0, empireId: A, type: 'MARKET_TRADE', good: 'titanium', side: 'buy', amount: 7, credits: 28, fee: 1, placed: 0, priceCents: 400 });
    expect(m.events[1]).toMatchObject({ good: 'titanium', refund: { credits: 0, titanium: 9, nexium: 0 } });
    expect(m.events[2]).toMatchObject({ reward: { credits: 5_000, titanium: 2_000, nexium: 0 } });
    // der migrierte Stand läuft weiter
    expect(() => advanceTick(m)).not.toThrow();
  });
});

describe('KI und Nexium', () => {
  it('plant Raffinerien erst nach der Freischaltung', () => {
    const profile = AI_PROFILES.lumen;
    const e = makeEmpire('lumen', { quadrants: 200 });
    expect(aiBuildingTargets(e, profile).refinery).toBe(0);
    const unlocked = { ...e, research: { ...e.research, nexiumSynthesis: 1 } };
    expect(aiBuildingTargets(unlocked, profile).refinery).toBeGreaterThan(0);
  });

  it('plant Raffinerien nach Nexium-Bedarf statt nach festem Anteil (Phase 114)', () => {
    const profile = AI_PROFILES.korund;
    const base = makeEmpire('korund', { quadrants: 2_000 });
    const e: Empire = { ...base, research: { ...base.research, nexiumSynthesis: 2 }, buildings: { ...base.buildings, refinery: 3 } };
    const target = aiNexiumTarget(e, profile, 4);
    const withNexium = (nexium: number) => aiBuildingTargets({ ...e, resources: { ...e.resources, nexium } }, profile, 4);
    // leer: nur so viele zusätzlich, wie den Fehlbetrag in AI_REFINERY_DEFICIT_TICKS decken – weit unter dem Mix-Anteil
    const empty = withNexium(0);
    expect(empty.refinery).toBe(3 + Math.ceil(target / (REFINERY_NEXIUM_PER_TICK * AI_REFINERY_DEFICIT_TICKS)));
    expect(empty.refinery).toBeLessThan(2_000 * profile.buildingMix.refinery);
    // knapp unter dem Ziel, aber über AI_REFINERY_BUILD_BELOW: keine weiteren
    const near = withNexium(target * (AI_REFINERY_BUILD_BELOW + 0.1));
    expect(near.refinery).toBe(3);
    expect(withNexium(target * 3).refinery).toBe(3);
    // der nicht gebrauchte Anteil geht an die anderen Einrichtungen
    const others = (t: Record<string, number>) => t.titaniumMine! + t.spaceport!;
    expect(others(near)).toBeGreaterThan(others(empty));
  });

  it('pausiert Raffinerien bei gedecktem Nexium-Ziel und startet sie erst unter der Hälfte wieder (Phase 114)', () => {
    const profile = AI_PROFILES.korund;
    const game = (nexium: number, paused: boolean) =>
      updateEmpire(testGame({ players: ['korund:ai'] }), A, (e) => ({
        ...e,
        quadrants: 100,
        refineriesPaused: paused,
        buildings: { ...e.buildings, refinery: 2 },
        research: { ...e.research, nexiumSynthesis: 2 },
        resources: { credits: 10_000, titanium: 10_000, nexium },
      }));
    const target = aiNexiumTarget(game(0, false).empires[A]!, profile, game(0, false).markets.titanium.referencePrice);
    const paused = (s: GameState) => aiPauseRefineries(s, A, profile).empires[A]!.refineriesPaused;
    expect(paused(game(target, false))).toBe(true);
    expect(paused(game(target - 1, false))).toBe(false);
    // Hysterese: zwischen der Hälfte und dem Ziel bleibt die Pause
    expect(paused(game(target * (AI_REFINERY_BUILD_BELOW + 0.1), true))).toBe(true);
    expect(paused(game(target * AI_REFINERY_BUILD_BELOW - 1, true))).toBe(false);
  });

  it('erforscht Nexium-Synthese, bevor ein Forschungsschritt Nexium kostet', () => {
    for (const profile of Object.values(AI_PROFILES)) {
      const plan = profile.researchPlan;
      const firstNexium = plan.findIndex(([r, level]) => RESEARCH[r].tier === 3 && level >= 6);
      const synthesis = plan.findIndex(([r]) => r === 'nexiumSynthesis');
      expect(synthesis).toBeGreaterThanOrEqual(0);
      if (firstNexium >= 0) expect(synthesis).toBeLessThan(firstNexium);
    }
  });

  it('kauft fehlendes Nexium für die nächste Forschung beim System-Händler', () => {
    const profile = AI_PROFILES.terran;
    // alles erforscht außer Hyperraumantrieb ab Stufe 6
    const research = Object.fromEntries(Object.keys(RESEARCH).map((r) => [r, RESEARCH[r as keyof typeof RESEARCH].maxLevel])) as Empire['research'];
    research.hyperdrive = 5;
    let s = testGame({ players: ['terran:ai'], empires: { [A]: { research, resources: { credits: 5_000_000, titanium: 0, nexium: 100 } } } });
    s = aiTradeNexium(s, A, profile);
    expect(s.empires[A]!.resources.nexium).toBe(RESEARCH_NEXIUM_PER_LEVEL);
    expect(s.events.at(-1)).toMatchObject({ type: 'SYSTEM_TRADE', good: 'nexium', side: 'buy', amount: 400 });
  });

  it('bietet Überschuss am Markt an', () => {
    const profile = AI_PROFILES.terran;
    let s = testGame({ players: ['terran:ai'], empires: { [A]: { quadrants: 50, resources: { credits: 100_000, titanium: 0, nexium: 5_000 } } } });
    expect(validateAction(s, { type: 'SET_REFINERIES_PAUSED', empireId: A, paused: true }).ok).toBe(true);
    s = aiTradeNexium(s, A, profile);
    const [order] = s.markets.nexium.orders;
    expect(order).toMatchObject({ empireId: A, side: 'sell' });
    expect(order!.remaining).toBe(5_000 - 50 * 2);
  });
});
