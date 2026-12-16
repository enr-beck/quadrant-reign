import { describe, expect, inject, it } from 'vitest';
import { aiBuildingTargets, aiMineFactor, aiPriceAdjustedMix, aiSellDiscount, aiTitaniumTarget, aiTrade, runAiTurns } from '../src/ai';
import {
  AI_MARKET_BARGAIN_FACTOR,
  AI_MARKET_MAX_BUY_FACTOR,
  AI_MARKET_MIN_SELL_FACTOR,
  AI_MIX_FACTOR_MAX,
  AI_MIX_FACTOR_MIN,
  AI_PROFILES,
  AI_SELL_MAX_DISCOUNT,
  AI_TARGET_FACTOR_MAX,
  AI_TARGET_FACTOR_MIN,
  AI_TITANIUM_SELL_ABOVE,
  AI_TITANIUM_TARGET_PER_QUADRANT,
  MARKET_BASE_PRICE,
  MINE_TITANIUM_PER_TICK,
  RESEARCH,
  SPACEPORT_CREDITS_PER_TICK,
} from '../src/constants';
import { getPriceBand } from '../src/market';
import { getCreditsMultiplier, getCreditsPerTick, getTitaniumBreakEvenPrice, getTitaniumMultiplier, getTitaniumPerTick } from '../src/modifiers';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState } from '../src/types';
import { makeEmpire, testGame } from './helpers';

const A = 'empire-01';
const profile = AI_PROFILES.terran;

function withResearch(research: Partial<Empire['research']>, quadrants = 100): Empire {
  const base = makeEmpire('terran');
  return { ...base, quadrants, research: { ...base.research, ...research } };
}

function aiGame(credits: number, titanium: number, referencePrice: number, research: Partial<Empire['research']> = {}): GameState {
  let s = testGame({ seed: 3, players: ['terran:ai', 'terran:ai'], protectionOver: true });
  s = updateEmpire(s, A, (e) => ({ ...e, resources: { credits, titanium, nexium: 0 }, research: { ...e.research, ...research } }));
  return { ...s, markets: { ...s.markets, titanium: { ...s.markets.titanium, referencePrice } } };
}

describe('Gleichgewichtspreis (Phase 41)', () => {
  it('ohne Boni: Raumhafen- durch Minenertrag', () => {
    expect(getTitaniumBreakEvenPrice(makeEmpire('terran'))).toBe(SPACEPORT_CREDITS_PER_TICK / MINE_TITANIUM_PER_TICK);
  });

  it('Forschung verschiebt den Gleichgewichtspreis', () => {
    const drill = withResearch({ deepDrilling: RESEARCH.deepDrilling.maxLevel });
    const eco = withResearch({ economicDevelopment: RESEARCH.economicDevelopment.maxLevel });
    const both = withResearch({ deepDrilling: RESEARCH.deepDrilling.maxLevel, economicDevelopment: RESEARCH.economicDevelopment.maxLevel });
    const base = getTitaniumBreakEvenPrice(makeEmpire('terran'));
    expect(getTitaniumBreakEvenPrice(drill)).toBeLessThan(base);
    expect(getTitaniumBreakEvenPrice(eco)).toBeGreaterThan(base);
    expect(getTitaniumBreakEvenPrice(both)).toBeCloseTo(base);
  });

  it('Produktion nutzt dieselben Multiplikatoren', () => {
    const e = { ...withResearch({ deepDrilling: 4, economicDevelopment: 2 }), buildings: { ...makeEmpire().buildings, spaceport: 10, titaniumMine: 10 } };
    expect(getCreditsPerTick(e)).toBe(Math.floor(10 * SPACEPORT_CREDITS_PER_TICK * getCreditsMultiplier(e)));
    expect(getTitaniumPerTick(e)).toBe(Math.floor(10 * MINE_TITANIUM_PER_TICK * getTitaniumMultiplier(e)));
  });
});

describe('Gebäude-Mix nach Preis (Phase 41)', () => {
  const e = makeEmpire('terran');
  const breakEven = getTitaniumBreakEvenPrice(e);

  it('Minenfaktor 1 am Gleichgewichtspreis, begrenzt nach unten und oben', () => {
    expect(aiMineFactor(e, breakEven)).toBe(1);
    expect(aiMineFactor(e, breakEven * 0.8)).toBeLessThan(1);
    expect(aiMineFactor(e, breakEven * 1.2)).toBeGreaterThan(1);
    expect(aiMineFactor(e, breakEven * 0.01)).toBe(AI_MIX_FACTOR_MIN);
    expect(aiMineFactor(e, breakEven * 100)).toBe(AI_MIX_FACTOR_MAX);
  });

  it('billiges Titanium → weniger Minen, mehr Raumhäfen; Summe und übrige Einrichtungen bleiben', () => {
    const mix = profile.buildingMix;
    for (const price of [breakEven * 0.6, breakEven * 1.4]) {
      const adjusted = aiPriceAdjustedMix(e, profile, price);
      expect(adjusted.spaceport + adjusted.titaniumMine).toBeCloseTo(mix.spaceport + mix.titaniumMine);
      expect(adjusted.dock).toBe(mix.dock);
      expect(adjusted.constructionHall).toBe(mix.constructionHall);
      expect(adjusted.spaceport).toBeGreaterThanOrEqual(0);
    }
    expect(aiPriceAdjustedMix(e, profile, breakEven * 0.6).titaniumMine).toBeLessThan(mix.titaniumMine);
    expect(aiPriceAdjustedMix(e, profile, breakEven * 1.4).titaniumMine).toBeGreaterThan(mix.titaniumMine);
  });

  it('ohne Preis gilt der Mix des Profils', () => {
    const big = { ...e, quadrants: 200 };
    expect(aiBuildingTargets(big, profile)).toEqual(aiBuildingTargets(big, profile, getTitaniumBreakEvenPrice(big)));
  });

  it('gleicher Preis, andere Forschung → anderer Mix', () => {
    const driller = withResearch({ deepDrilling: RESEARCH.deepDrilling.maxLevel }, 200);
    const trader = withResearch({ economicDevelopment: RESEARCH.economicDevelopment.maxLevel }, 200);
    const d = aiBuildingTargets(driller, profile, MARKET_BASE_PRICE);
    const t = aiBuildingTargets(trader, profile, MARKET_BASE_PRICE);
    expect(d.titaniumMine).toBeGreaterThan(t.titaniumMine);
    expect(d.spaceport).toBeLessThan(t.spaceport);
  });
});

describe('Lagerziel und Handel nach Preis (Phase 41)', () => {
  const e = withResearch({}, 100);
  const breakEven = getTitaniumBreakEvenPrice(e);
  const base = e.quadrants * AI_TITANIUM_TARGET_PER_QUADRANT;

  it('billig → größeres Lagerziel, teuer → kleineres, begrenzt', () => {
    expect(aiTitaniumTarget(e, breakEven)).toBe(base);
    expect(aiTitaniumTarget(e, breakEven * 0.8)).toBeGreaterThan(base);
    expect(aiTitaniumTarget(e, breakEven * 1.25)).toBeLessThan(base);
    expect(aiTitaniumTarget(e, breakEven * 0.01)).toBe(base * AI_TARGET_FACTOR_MAX);
    expect(aiTitaniumTarget(e, breakEven * 100)).toBe(base * AI_TARGET_FACTOR_MIN);
  });

  it('Verkaufsrabatt wächst mit dem Überschuss, höchstens AI_SELL_MAX_DISCOUNT', () => {
    const t = 10_000;
    const small = aiSellDiscount(profile, t * AI_TITANIUM_SELL_ABOVE, t);
    const mid = aiSellDiscount(profile, t * (AI_TITANIUM_SELL_ABOVE + 1), t);
    expect(small).toBe(profile.marketMargin);
    expect(mid).toBeGreaterThan(small);
    expect(aiSellDiscount(profile, t * 100, t)).toBe(AI_SELL_MAX_DISCOUNT);
  });

  it('verkauft großen Überschuss auch unter 3,60 – aber nie unter dem Preisband', () => {
    const ref = 3.5;
    const s = aiGame(0, 1_000_000, ref);
    const [o] = aiTrade(s, A, profile).markets.titanium.orders;
    expect(o).toMatchObject({ side: 'sell' });
    expect(o!.priceCents).toBeLessThan(360);
    expect(o!.priceCents).toBeGreaterThanOrEqual(getPriceBand(ref).minCents);
  });

  it('verkauft nie unter AI_MARKET_MIN_SELL_FACTOR × eigener Gleichgewichtspreis; mit Tiefenbohrung billiger', () => {
    const ref = 2;
    const plain = aiTrade(aiGame(0, 1_000_000, ref), A, profile).markets.titanium.orders[0]!;
    const drill = aiTrade(aiGame(0, 1_000_000, ref, { deepDrilling: RESEARCH.deepDrilling.maxLevel }), A, profile).markets.titanium.orders[0]!;
    expect(plain.priceCents).toBe(Math.ceil(MARKET_BASE_PRICE * AI_MARKET_MIN_SELL_FACTOR * 100));
    expect(drill.priceCents).toBeLessThan(plain.priceCents);
  });

  it('kauft mit Wirtschaftsforschung auch teureres Titanium', () => {
    const ref = MARKET_BASE_PRICE * 1.4;
    const plain = aiTrade(aiGame(1_000_000, 0, ref), A, profile).markets.titanium.orders[0]!;
    const eco = aiTrade(aiGame(1_000_000, 0, ref, { economicDevelopment: RESEARCH.economicDevelopment.maxLevel }), A, profile).markets.titanium.orders[0]!;
    expect(plain.priceCents).toBe(Math.floor(MARKET_BASE_PRICE * AI_MARKET_MAX_BUY_FACTOR * 100));
    expect(eco.priceCents).toBeGreaterThan(plain.priceCents);
  });

  it('Schnäppchengrenze folgt dem Durchschnittspreis', () => {
    const ref = 3;
    const s = aiGame(1_000_000, 0, ref);
    const target = aiTitaniumTarget(s.empires[A]!, ref);
    // Vorrat zwischen Ziel und Verkaufsziel: kein Mangel, aber Schnäppchenkauf möglich
    const ready = updateEmpire(s, A, (e) => ({ ...e, resources: { ...e.resources, titanium: target } }));
    const limit = Math.floor(ref * AI_MARKET_BARGAIN_FACTOR * 100);
    const seller = updateEmpire(ready, 'empire-02', (e) => ({ ...e, isAI: false, resources: { credits: 0, titanium: 10_000, nexium: 0 } }));
    const offered = aiTrade(
      { ...seller, markets: { ...seller.markets, titanium: { ...seller.markets.titanium, orders: [{ id: 1, empireId: 'empire-02', side: 'sell', priceCents: limit, remaining: 500, createdTick: 0 }], nextOrderId: 2 } } },
      A,
      profile,
    );
    expect(offered.empires[A]!.resources.titanium).toBe(target + 500);
  });
});

/**
 * Ticks der Langzeitsimulation. Der Preis fällt in den ersten ~250 Ticks (4,00 → 2,39), bleibt bis etwa Tick 2000
 * konstant und steigt danach wieder (2,80 bei Tick 3000; seed 7, gemessen 2026-12-13). Lokal reichen 800 Ticks (~4 s)
 * für den Fall des Preises; im CI (`longSimulations`, GitHub setzt `CI`) läuft die volle Länge von 3000 Ticks
 * (~15 s lokal, ~29 s im CI), damit auch die späte Phase abgedeckt ist (Phase 95). Nicht kürzen, ohne neu zu messen.
 */
const LONG_RUN_TICKS = inject('longSimulations') ? 3_000 : 800;

declare module 'vitest' {
  export interface ProvidedContext {
    /** Aus `vitest.config.ts`: im CI lange Simulationen in voller Länge */
    longSimulations: boolean;
  }
}

describe('Langzeitsimulation nur mit KIs (Phase 41)', () => {
  it('der Preis fällt bei reichlich Titanium unter den alten Mindestpreis, bricht aber nicht ein', () => {
    let s = createInitialState({
      seed: 7,
      players: (['terran', 'korund', 'lumen', 'sylph', 'drakonid', 'nyxari'] as const).map((race, i) => ({ name: `KI ${i}`, race, isAI: true })),
    });
    const prices: number[] = [];
    for (let i = 0; i < LONG_RUN_TICKS; i++) {
      s = advanceTick(runAiTurns(s));
      prices.push(s.markets.titanium.referencePrice);
    }
    // alter fester Mindestpreis: 3,60 (nach dem Anfängerschutz, Phase 143: dort kauft die KI Titanium für ihre Flotte)
    expect(Math.min(...prices)).toBeLessThan(3.6);
    for (const p of prices) {
      expect(p).toBeGreaterThan(1);
      expect(p).toBeLessThan(MARKET_BASE_PRICE * 2);
    }
  }, 120_000);
});
