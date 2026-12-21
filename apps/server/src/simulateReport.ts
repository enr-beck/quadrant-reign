/**
 * Auswertung der Simulation (Phase 129): `summarizeSimulation` rechnet aus den Läufen eine reine Datenstruktur
 * (`SimulationSummary`, als JSON speicherbar und vergleichbar), `formatSummary` macht daraus die Textausgabe.
 * Text und Archiv kommen so aus denselben Zahlen.
 */
import {
  getCreditsPerTick,
  getEmpireScore,
  getTitaniumPerTick,
  AI_STRATEGY_IDS,
  RACE_IDS,
  RESEARCH_IDS,
  UPGRADABLE_BUILDING_IDS,
  type EmpireId,
  type HostileAction,
  type HostileKind,
  type TradeGood,
} from '@quadrant-reign/game-core';
import { formatAllianceSummary, summarizeAlliances, type AllianceSummary } from './simulateAlliances';
import { ALL_GROUPS, LATE_GROUPS, simulationGroups, type BaseGroup, type EmpireSample, type Group, type LateGroup, type RunResult, type SimulationOptions, type TheftSamples } from './simulateCli';
import { formatMarketSummary, summarizeMarket, type MarketSummary } from './simulateMarket';
import { formatCounterSummary, summarizeCounter, type CounterSummary } from './simulateCounter';
import { formatSpecialMerged, mergeSpecial, type SpecialStats } from './simulateSpecial';

/** Werte je Gruppe; Späteinsteiger (Phase 131) nur in Läufen mit --late */
export type GroupRecord<T> = Record<BaseGroup, T> & Partial<Record<LateGroup, T>>;
const KINDS: readonly HostileKind[] = ['attack', 'recon', 'theft', 'sabotage'];
const RESOURCES = ['credits', 'titanium', 'nexium'] as const;
type ResourceKey = (typeof RESOURCES)[number];
/** Ranglistenplätze je Seed für den Eintrag `top10` im Verlauf (Phase 130) */
const TOP_RANKS = 10;
/** Phase 144: Fenster für „Wiederholungssieg“ (gleicher Angreifer, gleiches KI-Ziel) in der Auswertung. */
const REPEAT_WINDOW_TICKS = 100;

/** Anzahl und Erfolgsquote (0–1, null ohne Fälle). */
export interface Rate {
  count: number;
  rate: number | null;
}

export interface RaceEconomy {
  quadrants: number;
  score: number;
  creditsPerTick: number;
  titaniumPerTick: number;
  researchTotal: number;
  research: Record<string, number>;
}

/** Median und 90. Perzentil (null ohne Werte). */
export interface Spread {
  median: number | null;
  p90: number | null;
}

/** Punkte und Vorräte einer Menge von Imperien zu einem Zeitpunkt (Phase 130). */
export interface ProgressStats {
  /** Anzahl Imperien über alle Seeds */
  empires: number;
  /** Quadranten, Durchschnitt je Imperium (Phase 143; fehlt in älteren gespeicherten Läufen) */
  quadrants?: number;
  /** Punkte je Teil und Summe, Durchschnitt je Imperium */
  score: { quadrants: number; buildings: number; ships: number; research: number; total: number };
  /** Vorrat absolut */
  stock: Record<ResourceKey, Spread>;
  /** Vorrat in Ticks Einkommen; nur Imperien mit positivem Einkommen dieses Rohstoffs */
  stockTicks: Record<ResourceKey, Spread>;
  /** Phase 146: je ausbaubarem Typ Ø Anteil an den Quadranten und Ø Ausbaustufe (fehlt in älteren Läufen) */
  facilities?: Record<string, { share: number; level: number }>;
}

/** Stand am Ende des Zeitabschnitts ab Tick `from`: je Gruppe, je KI-Rasse und Top 10 der Rangliste je Seed. */
export interface ProgressEntry {
  from: number;
  groups: Partial<Record<Group, ProgressStats>>;
  races: Record<string, ProgressStats>;
  top10: ProgressStats;
}

/** Eine Strategie einer KI-Rasse (Phase 133): Durchschnitt je Imperium, Raten über alle Fälle. */
export interface StrategyStats {
  empires: number;
  /** Ø Ranglistenplatz am Ende unter allen Imperien des Laufs (1 = Spitze) */
  rank: number;
  quadrants: number;
  score: number;
  combat: { attacks: number; winRate: number | null; suffered: number; repelledRate: number | null; conquered: number; lost: number };
  /** Spionage als Täter: Missionen, Erfolgsquote, Beute (Credits-Wert zum Referenzpreis am Ende), verlorene Sonden */
  spy: { missions: number; successRate: number | null; loot: number; spiesLost: number };
  /** Punkte-Anteile und Vorräte am Ende */
  end: ProgressStats;
  /** Quadranten und Punkte am Ende jedes Abschnitts */
  progress: { from: number; quadrants: number; score: number }[];
}

/** Späteinsteiger einer Gruppe ab dem Beitritt (Phase 131), Durchschnitt je Imperium bzw. Median. */
export interface LateSummary {
  joinTick: number;
  empires: number;
  /** Anfängerschutz ab Beitritt in Ticks */
  protectionTicks: number;
  /** Anteil, der mindestens einmal angegriffen wurde */
  attackedRate: number;
  /** Ticks vom Beitritt bis zum ersten Angriff bzw. zur ersten Spionage (Median über die Getroffenen; null = nie) */
  firstAttackAfter: number | null;
  firstSpyAfter: number | null;
  atJoin: { quadrants: number; score: number };
  atEnd: { quadrants: number; score: number };
  /** erfolgreiche Angriffe auf das Imperium */
  defensesLost: number;
}

export interface SimulationSummary {
  /** detail ändert nur den Text (Phase 130) */
  setup: { seeds: number; ticks: number; ai: number; players: number; bucket: number; theft: number; diagnose: number; detail?: number; set?: string };
  /** Täter → Zielgruppe je Art, Summe über alle Seeds */
  actions: Record<string, GroupRecord<Rate>>;
  /** je Ziel-Imperium und 100 Ticks; erster Treffer über alle Seeds (null = nie) */
  perTarget: GroupRecord<{ attacksPer100: number; spyPer100: number; firstAttack: number | null; firstSpy: number | null }>;
  timeline: { from: number; attacks: GroupRecord<number>; spy: GroupRecord<number> }[];
  /** Kampfbilanz je KI-Rasse, Durchschnitt je Imperium */
  combat: Record<string, { attacks: number; winRate: number | null; onPlayers: number; suffered: number; repelledRate: number | null; conquered: number; lost: number }>;
  /**
   * Phase 144: Siege über KIs (Summe über alle Seeds), davon Wiederholungen (derselbe Angreifer hat dasselbe Ziel in den
   * REPEAT_WINDOW_TICKS davor schon besiegt), und die meisten Siege eines Angreifers über dasselbe Ziel in einem Seed.
   * Fehlt in älteren Archiven.
   */
  repeat?: { wins: number; repeatWins: number; repeatRate: number | null; maxPerPair: number };
  /** Stand am Ende, Durchschnitt je Imperium */
  final: GroupRecord<{ quadrants: number; score: number }>;
  decay: GroupRecord<{ events: number; ships: number }>;
  rebuild: GroupRecord<{ demolished: number; dismissed: number }>;
  /** Markt (Phase 142), Durchschnitt je Seed; fehlt in älteren Archiven */
  market?: Record<TradeGood, MarketSummary>;
  /** Gegenschlag im Angriffsfenster (Backlog B, nur mit --counter): je Fall a/b/c, Gruppe des Angreifers, Rasse des Opfers */
  counter?: CounterSummary;
  /** Wirtschaft und Forschung je Rasse am Ende: KI und aktive Spieler */
  races: { KI: Record<string, RaceEconomy>; aktiv?: Record<string, RaceEconomy> };
  diagnose?: Record<
    string,
    {
      defensePerQuadrant: number | null;
      reportRate: number | null;
      ratioEstimated: number | null;
      ratioReal: number | null;
      realAtLeast115Rate: number | null;
      reconPerEmpire: number;
      reconSuccessRate: number | null;
    }
  >;
  theft?: GroupRecord<{ stockMedian: number | null; stockP90: number | null; gainMedian: number | null; gainP90: number | null; bunkeredMedian: number | null }>;
  /** Summen der Spezialschiff-Auswertung je Rasse, wirksam und neutral */
  special?: { seeds: number; real: SpecialStats; neutral: SpecialStats };
  alliances?: { on: AllianceSummary; off: AllianceSummary };
  /** Basislauf ohne --set auf denselben Seeds (Phase 132), nur mit --ab 1 */
  ab?: SimulationSummary;
  /** KI-Strategien je Rasse (Phase 133), nur mit --strategies oder --strategy */
  strategies?: Record<string, Partial<Record<string, StrategyStats>>>;
  /** Späteinsteiger ab dem Beitritt (Phase 131), nur mit --late */
  late?: Partial<Record<LateGroup, LateSummary>>;
  /** Punkte aufgeschlüsselt und Vorräte je Zeitabschnitt (Phase 130; fehlt in Läufen vor 0.98.0) */
  progress?: ProgressEntry[];
}

/** Perzentil (0–1) einer Liste, ohne sie zu verändern; null ohne Werte. */
function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
}

const spread = (values: readonly number[]): Spread => ({ median: percentile(values, 0.5), p90: percentile(values, 0.9) });
const fromResources = <T>(f: (r: ResourceKey) => T) => Object.fromEntries(RESOURCES.map((r) => [r, f(r)])) as Record<ResourceKey, T>;

/** Kennzahlen einer nicht leeren Menge von Imperien (Phase 130). */
function progressStats(samples: readonly EmpireSample[]): ProgressStats {
  const avg = (f: (x: EmpireSample) => number) => samples.reduce((sum, x) => sum + f(x), 0) / samples.length;
  const parts = { quadrants: avg((x) => x.score.quadrants), buildings: avg((x) => x.score.buildings), ships: avg((x) => x.score.ships), research: avg((x) => x.score.research) };
  return {
    empires: samples.length,
    quadrants: avg((x) => x.quadrants),
    score: { ...parts, total: parts.quadrants + parts.buildings + parts.ships + parts.research },
    stock: fromResources((r) => spread(samples.map((x) => x.stock[r]))),
    stockTicks: fromResources((r) => spread(samples.filter((x) => x.income[r] > 0).map((x) => x.stock[r] / x.income[r]))),
    ...(samples.every((x) => x.facilities) ? { facilities: averageFacilities(samples) } : {}),
  };
}

/** Ø Anteil und Ø Stufe je ausbaubarem Typ (Phase 146). */
function averageFacilities(samples: readonly EmpireSample[]): Record<string, { share: number; level: number }> {
  const out: Record<string, { share: number; level: number }> = {};
  for (const b of UPGRADABLE_BUILDING_IDS) {
    const avg = (f: (x: { share: number; level: number }) => number) => samples.reduce((sum, x) => sum + f(x.facilities![b]), 0) / samples.length;
    out[b] = { share: avg((x) => x.share), level: avg((x) => x.level) };
  }
  return out;
}

const totalScore = (x: EmpireSample) => x.score.quadrants + x.score.buildings + x.score.ships + x.score.research;

/** Verlauf Punkte & Vorräte (Phase 130): je Zeitabschnitt über alle Seeds gepoolt. */
function summarizeProgress(runs: readonly RunResult[]): ProgressEntry[] {
  const entries: ProgressEntry[] = [];
  const buckets = Math.min(...runs.map((r) => r.samples.length));
  for (let i = 0; i < buckets; i++) {
    const pick = (keep: (r: RunResult, id: EmpireId) => boolean) =>
      runs.flatMap((r) => Object.entries(r.samples[i]!.empires).filter(([id]) => keep(r, id)).map(([, x]) => x));
    const groups: ProgressEntry['groups'] = {};
    for (const g of ALL_GROUPS) {
      const list = pick((r, id) => r.groupOf[id] === g);
      if (list.length > 0) groups[g] = progressStats(list);
    }
    const races: ProgressEntry['races'] = {};
    for (const race of RACE_IDS) {
      const list = pick((r, id) => r.groupOf[id] === 'KI' && r.raceOf[id] === race);
      if (list.length > 0) races[race] = progressStats(list);
    }
    // je Seed die besten Plätze nach Punkten (bei Gleichstand nach ID wie die Rangliste)
    const top = runs.flatMap((r) =>
      Object.entries(r.samples[i]!.empires)
        .sort(([ia, a], [ib, b]) => totalScore(b) - totalScore(a) || (ia < ib ? -1 : ia > ib ? 1 : 0))
        .slice(0, TOP_RANKS)
        .map(([, x]) => x),
    );
    entries.push({ from: runs[0]!.samples[i]!.from, groups, races, top10: progressStats(top) });
  }
  return entries;
}

const rate = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/** Je KI-Rasse und Strategie (Phase 133). */
function summarizeStrategies(runs: readonly RunResult[]): NonNullable<SimulationSummary['strategies']> {
  // Platz je Imperium am Ende jedes Laufs
  const rankOf = runs.map((r) => {
    const sorted = Object.values(r.final.empires)
      .map((e) => ({ id: e.id, score: getEmpireScore(e) }))
      .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    return new Map(sorted.map((x, i) => [x.id, i + 1]));
  });
  const out: NonNullable<SimulationSummary['strategies']> = {};
  for (const race of RACE_IDS) {
    for (const strategy of AI_STRATEGY_IDS) {
      const members = runs.flatMap((r, ri) =>
        Object.keys(r.strategyOf)
          .filter((id) => r.raceOf[id] === race && r.strategyOf[id] === strategy)
          .map((id) => ({ r, ri, id })),
      );
      if (members.length === 0) continue;
      const n = members.length;
      const avg = (f: (m: (typeof members)[number]) => number) => members.reduce((sum, m) => sum + f(m), 0) / n;
      const acts = (actor: boolean, kind: (k: HostileKind) => boolean) =>
        members.flatMap(({ r, id }) => r.actions.filter((a) => (actor ? a.actorId : a.targetId) === id && kind(a.kind)).map((a) => ({ a, r })));
      const attacks = acts(true, (k) => k === 'attack').map(({ a }) => a);
      const suffered = acts(false, (k) => k === 'attack').map(({ a }) => a);
      const spies = acts(true, (k) => k !== 'attack');
      const conquered = (list: readonly HostileAction[]) => list.reduce((sum, a) => sum + (a.kind === 'attack' ? a.quadrantsConquered : 0), 0);
      const loot = spies.reduce((sum, { a, r }) => {
        if (a.kind === 'attack' || !a.stolen) return sum;
        return sum + a.stolen.credits + a.stolen.titanium * r.final.markets.titanium.referencePrice + a.stolen.nexium * r.final.markets.nexium.referencePrice;
      }, 0);
      const final = (m: (typeof members)[number]) => m.r.final.empires[m.id]!;
      const lastSamples = members.map(({ r, id }) => r.samples.at(-1)!.empires[id]!);
      const buckets = Math.min(...runs.map((r) => r.samples.length));
      (out[race] ??= {})[strategy] = {
        empires: n,
        rank: avg((m) => rankOf[m.ri]!.get(m.id)!),
        quadrants: avg((m) => final(m).quadrants),
        score: avg((m) => getEmpireScore(final(m))),
        combat: {
          attacks: attacks.length / n,
          winRate: rate(attacks.filter((a) => a.success).length, attacks.length),
          suffered: suffered.length / n,
          repelledRate: rate(suffered.filter((a) => !a.success).length, suffered.length),
          conquered: conquered(attacks) / n,
          lost: conquered(suffered) / n,
        },
        spy: {
          missions: spies.length / n,
          successRate: rate(spies.filter(({ a }) => a.success).length, spies.length),
          loot: loot / n,
          spiesLost: spies.reduce((sum, { a }) => sum + (a.kind === 'attack' ? 0 : a.spiesLost), 0) / n,
        },
        end: progressStats(lastSamples),
        progress: Array.from({ length: buckets }, (_, i) => {
          const at = members.map(({ r, id }) => r.samples[i]!.empires[id]!);
          return { from: runs[0]!.samples[i]!.from, quadrants: at.reduce((sum, x) => sum + x.quadrants, 0) / n, score: at.reduce((sum, x) => sum + totalScore(x), 0) / n };
        }),
      };
    }
  }
  return out;
}

/** Späteinsteiger je Gruppe ab dem Beitritt (Phase 131). */
function summarizeLate(runs: readonly RunResult[]): Partial<Record<LateGroup, LateSummary>> {
  const out: Partial<Record<LateGroup, LateSummary>> = {};
  for (const g of LATE_GROUPS) {
    const joined = runs.flatMap((r) => (r.late ? Object.entries(r.late.empires).filter(([id]) => r.groupOf[id] === g).map(([id, at]) => ({ r, id, at, tick: r.late!.tick })) : []));
    if (joined.length === 0) continue;
    const avg = (f: (x: (typeof joined)[number]) => number) => joined.reduce((sum, x) => sum + f(x), 0) / joined.length;
    const hits = (x: (typeof joined)[number], attack: boolean) => x.r.actions.filter((a) => a.targetId === x.id && (a.kind === 'attack') === attack);
    const firstAfter = (attack: boolean) =>
      joined.flatMap((x) => {
        const ticks = hits(x, attack).map((a) => a.tick);
        return ticks.length > 0 ? [ticks.reduce((m, t) => Math.min(m, t)) - x.tick] : [];
      });
    const attacked = firstAfter(true);
    const end = (x: (typeof joined)[number]) => x.r.final.empires[x.id]!;
    out[g] = {
      joinTick: joined[0]!.tick,
      empires: joined.length,
      protectionTicks: avg((x) => x.at.protectedUntilTick - x.tick),
      attackedRate: attacked.length / joined.length,
      firstAttackAfter: percentile(attacked, 0.5),
      firstSpyAfter: percentile(firstAfter(false), 0.5),
      atJoin: { quadrants: avg((x) => x.at.quadrants), score: avg((x) => x.at.score) },
      atEnd: { quadrants: avg((x) => end(x).quadrants), score: avg((x) => getEmpireScore(end(x))) },
      defensesLost: avg((x) => hits(x, true).filter((a) => a.success).length),
    };
  }
  return out;
}

/** Zahlen der Auswertung aus den Läufen (wirksam, neutral bei --special, ohne Diplomatie bei --alliances). */
export function summarizeSimulation(
  runs: readonly RunResult[],
  options: SimulationOptions,
  neutral: readonly RunResult[] = [],
  withoutDiplomacy: readonly RunResult[] = [],
): SimulationSummary {
  const seeds = runs.length;
  const groups = simulationGroups(options);
  const fromRecord = <T>(f: (g: Group) => T) => Object.fromEntries(groups.map((g) => [g, f(g)])) as GroupRecord<T>;
  const perGroup: Record<Group, number> = { KI: options.ai, passiv: options.players, aktiv: options.players, 'spät-passiv': options.latePlayers, 'spät-aktiv': options.latePlayers };
  // Späteinsteiger sind erst ab dem Beitritt Ziel
  const isLate = (g: Group) => (LATE_GROUPS as readonly Group[]).includes(g);
  const activeTicks = (g: Group) => options.ticks - (isLate(g) ? options.late : 0);

  const actions: Record<string, GroupRecord<Rate>> = {};
  for (const kind of KINDS) {
    actions[kind] = fromRecord((target) => {
      const list = runs.flatMap((r) => r.actions.filter((a) => a.kind === kind && r.groupOf[a.targetId] === target));
      return { count: list.length, rate: rate(list.filter((a) => a.success).length, list.length) };
    });
  }

  const perTarget = fromRecord((group) => {
    const per100 = (spy: boolean) => {
      const n = runs.reduce((sum, r) => sum + r.actions.filter((a) => r.groupOf[a.targetId] === group && (spy ? a.kind !== 'attack' : a.kind === 'attack')).length, 0);
      return n / Math.max(1, seeds * perGroup[group]) / (activeTicks(group) / 100);
    };
    const first = (attack: boolean) => {
      const ticks = runs.flatMap((r) => r.actions.filter((a) => r.groupOf[a.targetId] === group && (a.kind === 'attack') === attack).map((a) => a.tick));
      return ticks.length > 0 ? ticks.reduce((m, t) => Math.min(m, t)) : null;
    };
    return { attacksPer100: per100(false), spyPer100: per100(true), firstAttack: first(true), firstSpy: first(false) };
  });

  const timeline: SimulationSummary['timeline'] = [];
  for (let from = 0; from < options.ticks; from += options.bucket) {
    const inBucket = (group: Group) => runs.flatMap((r) => r.actions.filter((a) => a.tick >= from && a.tick < from + options.bucket && r.groupOf[a.targetId] === group));
    const attacks = fromRecord((g) => inBucket(g).filter((a) => a.kind === 'attack').length);
    timeline.push({ from, attacks, spy: fromRecord((g) => inBucket(g).length - attacks[g]!) });
  }

  const aiCount = (race: string) => runs.reduce((n, r) => n + Object.keys(r.groupOf).filter((id) => r.groupOf[id] === 'KI' && r.raceOf[id] === race).length, 0);

  const combat: SimulationSummary['combat'] = {};
  for (const race of RACE_IDS) {
    const isRace = (r: RunResult, id: EmpireId) => r.groupOf[id] === 'KI' && r.raceOf[id] === race;
    const count = aiCount(race);
    if (count === 0) continue;
    const attacks = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'attack' && isRace(r, a.actorId)).map((a) => ({ a, r })));
    const suffered = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'attack' && isRace(r, a.targetId)));
    const conquered = (list: readonly HostileAction[]) => list.reduce((sum, a) => sum + (a.kind === 'attack' ? a.quadrantsConquered : 0), 0);
    combat[race] = {
      attacks: attacks.length / count,
      winRate: rate(attacks.filter(({ a }) => a.success).length, attacks.length),
      onPlayers: attacks.filter(({ a, r }) => r.groupOf[a.targetId] !== 'KI').length / count,
      suffered: suffered.length / count,
      repelledRate: rate(suffered.filter((a) => !a.success).length, suffered.length),
      conquered: conquered(attacks.map(({ a }) => a)) / count,
      lost: conquered(suffered) / count,
    };
  }

  const repeat = { wins: 0, repeatWins: 0, repeatRate: null as number | null, maxPerPair: 0 };
  for (const r of runs) {
    const lastWin = new Map<string, number>();
    const perPair = new Map<string, number>();
    const wins = r.actions.filter((a) => a.kind === 'attack' && a.success && r.groupOf[a.targetId] === 'KI').sort((x, y) => x.tick - y.tick);
    for (const a of wins) {
      const pair = `${a.actorId}>${a.targetId}`;
      const last = lastWin.get(pair);
      if (last !== undefined && a.tick - last <= REPEAT_WINDOW_TICKS) repeat.repeatWins++;
      lastWin.set(pair, a.tick);
      perPair.set(pair, (perPair.get(pair) ?? 0) + 1);
    }
    repeat.wins += wins.length;
    repeat.maxPerPair = Math.max(repeat.maxPerPair, ...perPair.values(), 0);
  }
  repeat.repeatRate = rate(repeat.repeatWins, repeat.wins);

  const final = fromRecord((group) => {
    const empires = runs.flatMap((r) => Object.values(r.final.empires).filter((e) => r.groupOf[e.id] === group));
    const avg = (f: (e: (typeof empires)[number]) => number) => empires.reduce((sum, e) => sum + f(e), 0) / Math.max(1, empires.length);
    return { quadrants: avg((e) => e.quadrants), score: avg(getEmpireScore) };
  });

  const raceEconomy = (group: Group) => {
    const out: Record<string, RaceEconomy> = {};
    for (const race of RACE_IDS) {
      const empires = runs.flatMap((r) => Object.values(r.final.empires).filter((e) => r.groupOf[e.id] === group && e.race === race));
      if (empires.length === 0) continue;
      const avg = (f: (e: (typeof empires)[number]) => number) => empires.reduce((sum, e) => sum + f(e), 0) / empires.length;
      out[race] = {
        quadrants: avg((e) => e.quadrants),
        score: avg(getEmpireScore),
        creditsPerTick: avg(getCreditsPerTick),
        titaniumPerTick: avg(getTitaniumPerTick),
        researchTotal: avg((e) => RESEARCH_IDS.reduce((sum, r) => sum + e.research[r], 0)),
        research: Object.fromEntries(RESEARCH_IDS.map((r) => [r, avg((e) => e.research[r])])),
      };
    }
    return out;
  };

  const summary: SimulationSummary = {
    setup: { seeds, ticks: options.ticks, ai: options.ai, players: options.players, bucket: options.bucket, theft: options.theft, diagnose: options.diagnose, detail: options.detail, ...(options.set ? { set: options.set } : {}) },
    actions,
    perTarget,
    timeline,
    combat,
    repeat,
    final,
    decay: fromRecord((g) => ({ events: runs.reduce((sum, r) => sum + r.decay[g].events, 0), ships: runs.reduce((sum, r) => sum + r.decay[g].ships, 0) })),
    rebuild: fromRecord((g) => ({
      demolished: runs.reduce((sum, r) => sum + r.rebuild[g].demolished, 0),
      dismissed: runs.reduce((sum, r) => sum + r.rebuild[g].dismissed, 0),
    })),
    races: { KI: raceEconomy('KI'), ...(options.players > 0 ? { aktiv: raceEconomy('aktiv') } : {}) },
    progress: summarizeProgress(runs),
    market: summarizeMarket(runs.map((r) => r.market)),
    ...(options.counter > 0 ? { counter: summarizeCounter(runs) } : {}),
  };

  if (options.diagnose > 0) {
    const diagnose: NonNullable<SimulationSummary['diagnose']> = {};
    for (const race of RACE_IDS) {
      const count = aiCount(race);
      if (count === 0) continue;
      const all = (key: 'defensePerQuadrant' | 'ratioEstimated' | 'ratioReal') => runs.flatMap((r) => r.diagnose[key][race] ?? []);
      const sum = (key: 'pairs' | 'withIntel') => runs.reduce((n, r) => n + (r.diagnose[key][race] ?? 0), 0);
      const real = all('ratioReal');
      const recon = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'recon' && r.groupOf[a.targetId] === 'KI' && r.raceOf[a.targetId] === race));
      diagnose[race] = {
        defensePerQuadrant: percentile(all('defensePerQuadrant'), 0.5),
        reportRate: rate(sum('withIntel'), sum('pairs')),
        ratioEstimated: percentile(all('ratioEstimated'), 0.5),
        ratioReal: percentile(real, 0.5),
        realAtLeast115Rate: rate(real.filter((v) => v >= 1.15).length, real.length),
        reconPerEmpire: recon.length / count,
        reconSuccessRate: rate(recon.filter((a) => a.success).length, recon.length),
      };
    }
    summary.diagnose = diagnose;
  }

  if (options.theft > 0) {
    summary.theft = fromRecord((group) => {
      const all = (key: keyof TheftSamples) => runs.flatMap((r) => r.theft[key][group]);
      return {
        stockMedian: percentile(all('stock'), 0.5),
        stockP90: percentile(all('stock'), 0.9),
        gainMedian: percentile(all('gain'), 0.5),
        gainP90: percentile(all('gain'), 0.9),
        bunkeredMedian: percentile(all('bunkered'), 0.5),
      };
    });
  }

  if (options.late > 0) summary.late = summarizeLate(runs);
  if (options.strategies > 0 || options.strategy) summary.strategies = summarizeStrategies(runs);

  if (options.special > 0) {
    summary.special = { seeds, real: mergeSpecial(runs.map((r) => r.special ?? {})), neutral: mergeSpecial(neutral.map((r) => r.special ?? {})) };
  }
  if (options.alliances > 0) {
    summary.alliances = { on: summarizeAlliances(runs.map((r) => r.alliances!)), off: summarizeAlliances(withoutDiplomacy.map((r) => r.alliances!)) };
  }
  return summary;
}

/** Kurzname einer Forschung für die Tabelle (Anfangsbuchstaben der Wörter, z. B. economicDevelopment → eD). */
const researchShort = (id: string) => id.replace(/^(.)[a-z]*/, '$1').replace(/([A-Z])[a-z]*/g, '$1').padStart(3);
const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)} %`);
const num = (n: number | null, digits = 1) => (n ?? NaN).toFixed(digits).replace(/\.0+$/, '');
const numOrDash = (n: number | null, digits = 1) => (n === null ? '–' : num(n, digits));

/** Textausgabe der Auswertung. */
export function formatSummary(s: SimulationSummary): string[] {
  const out: string[] = [];
  const { setup } = s;
  const GROUPS = ALL_GROUPS.filter((g) => g in s.final);
  const w = Math.max(7, ...GROUPS.map((g) => g.length));
  out.push(`Simulation: ${setup.seeds} Seeds × ${setup.ticks} Ticks, ${setup.ai} KI, je ${setup.players} passive und aktive Spieler`);
  if (setup.set) out.push(`Geändert nur für diesen Lauf (--set): ${setup.set.replaceAll(',', ', ')}`);
  out.push('');

  // 1. Täter → Ziel je Art, mit Erfolgsquote
  out.push('Aktionen je Art (Täter → Ziel), Summe über alle Seeds, Erfolgsquote in Klammern:');
  for (const [kind, byGroup] of Object.entries(s.actions)) {
    const cells = GROUPS.map((target) => `→ ${target}: ${byGroup[target]!.count} (${pct(byGroup[target]!.rate)})`);
    out.push(`  ${kind.padEnd(9)} ${cells.join('   ')}`);
  }
  out.push('');

  // 2. Je Ziel-Imperium: wie oft getroffen, je 100 Ticks
  out.push('Je Ziel-Imperium und 100 Ticks (Durchschnitt), erster Treffer (frühester Tick über alle Seeds):');
  for (const group of GROUPS) {
    const t = s.perTarget[group]!;
    const first = (tick: number | null) => (tick === null ? '–' : String(tick)).padStart(4);
    out.push(
      `  ${group.padEnd(w)} Angriffe ${num(t.attacksPer100, 2).padStart(5)}  Spionage ${num(t.spyPer100, 2).padStart(5)}` +
        `   erster Angriff Tick ${first(t.firstAttack)}, erste Spionage Tick ${first(t.firstSpy)}`,
    );
  }
  out.push('');

  // 3. Verlauf: Angriffe und Spionage je Zeitabschnitt und Zielgruppe
  out.push(`Verlauf je ${setup.bucket} Ticks (Summe über alle Seeds): Angriffe / Spionage auf ${GROUPS.join(' | ')}`);
  for (const b of s.timeline) {
    const cells = GROUPS.map((g) => `${String(b.attacks[g]).padStart(4)} / ${String(b.spy[g]).padEnd(5)}`);
    out.push(`  Tick ${String(b.from).padStart(5)}–${String(b.from + setup.bucket - 1).padEnd(5)} ${cells.join(' | ')}`);
  }
  out.push('');

  // 4. Kampfbilanz je KI-Rasse (je Imperium)
  out.push('Kampfbilanz je KI-Rasse (Durchschnitt je Imperium): Angriffe (Siege), davon auf Spieler, erlitten (abgewehrt), Quadranten erobert / verloren');
  for (const [race, c] of Object.entries(s.combat)) {
    const per = (n: number) => num(n).padStart(7);
    out.push(
      `  ${race.padEnd(11)} ${per(c.attacks)} (${pct(c.winRate).padStart(5)})  Spieler ${per(c.onPlayers)}   ` +
        `erlitten ${per(c.suffered)} (${pct(c.repelledRate).padStart(5)})   Quadr. ${per(c.conquered)} / ${per(c.lost)}`,
    );
  }
  if (s.repeat) {
    out.push(
      `  Siege über KIs ${s.repeat.wins}, davon Wiederholung (gleicher Angreifer, gleiches Ziel, ≤ ${REPEAT_WINDOW_TICKS} Ticks) ` +
        `${s.repeat.repeatWins} (${pct(s.repeat.repeatRate)}), meiste Siege eines Angreifers über ein Ziel ${s.repeat.maxPerPair}`,
    );
  }
  out.push('');

  // 5. Stand am Ende: Quadranten und Punkte je Gruppe
  out.push('Stand am Ende (Durchschnitt je Imperium):');
  for (const group of GROUPS) {
    out.push(`  ${group.padEnd(w)} Quadranten ${num(s.final[group]!.quadrants).padStart(7)}   Punkte ${num(s.final[group]!.score, 0).padStart(8)}`);
  }
  out.push('');

  // 5a. Verlauf Punkte & Vorräte (Phase 130)
  if (s.progress && s.progress.length > 0) out.push(...formatProgress(s.progress, setup), '');

  // 5a1. Strategien je KI-Rasse (Phase 133)
  if (s.strategies) out.push(...formatStrategies(s.strategies, setup), '');

  // 5a2. Späteinsteiger ab dem Beitritt (Phase 131)
  if (s.late) {
    out.push('Späteinsteiger ab dem Beitritt (Durchschnitt je Imperium; erster Angriff/Spionage: Median der Getroffenen in Ticks nach Beitritt):');
    for (const [group, l] of Object.entries(s.late)) {
      out.push(
        `  ${group.padEnd(w)} Beitritt Tick ${l.joinTick}, Schutz ${num(l.joinTick + l.protectionTicks, 0)} (+${num(l.protectionTicks, 0)})   ` +
          `angegriffen ${pct(l.attackedRate)}, erster Angriff nach ${numOrDash(l.firstAttackAfter, 0)}, erste Spionage nach ${numOrDash(l.firstSpyAfter, 0)}   ` +
          `Quadr. ${num(l.atJoin.quadrants)} → ${num(l.atEnd.quadrants)}   Punkte ${num(l.atJoin.score, 0)} → ${num(l.atEnd.score, 0)}   verlorene Verteidigungen ${num(l.defensesLost)}`,
      );
    }
    out.push('');
  }

  // 5b. Verfall über der Kapazität (Phase 77)
  out.push('Verfall über der Kapazität (Summe über alle Seeds): Ticks mit Verfall, verlorene Schiffe');
  for (const group of GROUPS) out.push(`  ${group.padEnd(w)} ${String(s.decay[group]!.events).padStart(6)} Ticks   ${String(s.decay[group]!.ships).padStart(7)} Schiffe`);
  out.push('');

  // 5c. Abriss und Schiffstausch (Phase 79)
  out.push('Abriss und Schiffstausch (Summe über alle Seeds): abgerissene Minen/Raumhäfen, entlassene Schiffe');
  for (const group of GROUPS) {
    out.push(`  ${group.padEnd(w)} ${String(s.rebuild[group]!.demolished).padStart(7)} Gebäude   ${String(s.rebuild[group]!.dismissed).padStart(7)} Schiffe`);
  }
  out.push('');

  // 5d. Markt (Phase 142)
  if (s.market) out.push(...formatMarketSummary(s.market), '');

  // 5e. Gegenschlag im Angriffsfenster (Backlog B)
  if (s.counter) out.push(...formatCounterSummary(s.counter), '');

  // 6. Wirtschaft und Forschung je Rasse am Ende: KI (Phase 50) und aktive Spieler
  const raceTable = (rows: Record<string, RaceEconomy>, title: string) => {
    out.push(`${title} am Ende (Durchschnitt): Quadranten, Punkte, Credits/Tick, Titanium/Tick, Forschungsstufen`);
    out.push(`  ${''.padEnd(11)} ${'Quadr.'.padStart(7)} ${'Punkte'.padStart(8)} ${'Cr/T'.padStart(6)} ${'Ti/T'.padStart(6)} ${'Σ F.'.padStart(5)}   ${RESEARCH_IDS.map(researchShort).join(' ')}`);
    for (const [race, e] of Object.entries(rows)) {
      const levels = RESEARCH_IDS.map((r) => num(e.research[r] ?? 0).padStart(researchShort(r).length));
      out.push(
        `  ${race.padEnd(11)} ${num(e.quadrants).padStart(7)} ${num(e.score, 0).padStart(8)} ` +
          `${num(e.creditsPerTick, 0).padStart(6)} ${num(e.titaniumPerTick, 0).padStart(6)} ${num(e.researchTotal).padStart(5)}   ${levels.join(' ')}`,
      );
    }
  };
  raceTable(s.races.KI, 'Je KI-Rasse');
  if (s.races.aktiv) {
    out.push('');
    raceTable(s.races.aktiv, 'Je Rasse der aktiven Spieler');
  }

  // 7. Diagnose je KI-Rasse als Ziel (Phase 80)
  if (s.diagnose) {
    out.push('');
    out.push(`Diagnose je KI-Rasse als Ziel (Stichprobe alle ${setup.diagnose} Ticks, Median über Stichproben und Seeds):`);
    out.push('  V/Q = Verteidigung je Quadrant; Bericht = Anteil der KI-Angreifer (mit Flotte, Ziel erlaubt) mit brauchbarem Bericht;');
    out.push('  A/V geschätzt bzw. echt = Angriffskraft der Angriffsflotte ÷ Verteidigung (Angriff ab attackMargin); Aufklärung = Missionen je Imperium (Erfolg)');
    out.push(`  ${''.padEnd(11)} ${'V/Q'.padStart(7)} ${'Bericht'.padStart(8)} ${'A/V geschätzt'.padStart(14)} ${'A/V echt'.padStart(9)} ${'≥ 1,15 echt'.padStart(12)}   Aufklärung`);
    for (const [race, d] of Object.entries(s.diagnose)) {
      out.push(
        `  ${race.padEnd(11)} ${num(d.defensePerQuadrant).padStart(7)} ${pct(d.reportRate).padStart(8)} ` +
          `${num(d.ratioEstimated, 2).padStart(14)} ${num(d.ratioReal, 2).padStart(9)} ` +
          `${pct(d.realAtLeast115Rate).padStart(12)}   ${num(d.reconPerEmpire).padStart(6)} (${pct(d.reconSuccessRate)})`,
      );
    }
  }

  // 8. Raub-Auswertung (Phase 68)
  if (s.theft) {
    out.push('');
    out.push(`Raub-Auswertung (Stichprobe alle ${setup.theft} Ticks): Median / 90. Perzentil`);
    out.push('  Vorrat = ungeschützter Vorrat in Ticks eigenen Einkommens; Beute = Raub eines KI-Diebs in Ticks seines Einkommens');
    for (const group of GROUPS) {
      const t = s.theft[group]!;
      const pair = (median: number | null, p90: number | null, digits: number) => `${num(median, digits).padStart(7)} / ${num(p90, digits).padEnd(7)}`;
      out.push(`  ${group.padEnd(w)} Vorrat ${pair(t.stockMedian, t.stockP90, 1)}  Beute ${pair(t.gainMedian, t.gainP90, 2)}  im Bunker ${pct(t.bunkeredMedian)}`);
    }
  }

  if (s.special) out.push(...formatSpecialMerged(s.special.real, s.special.neutral, s.special.seeds));
  if (s.alliances) out.push('', ...formatAllianceSummary(s.alliances.on, s.alliances.off));
  return out;
}

const SCORE_PARTS = [
  ['quadrants', 'Q'],
  ['buildings', 'E'],
  ['ships', 'S'],
  ['research', 'F'],
] as const;
const RESOURCE_SHORT: Record<ResourceKey, string> = { credits: 'Cr', titanium: 'Ti', nexium: 'Nx' };

/** Eine Zeile: Punkte Ø mit Anteilen der Teile, Vorrat in Ticks Einkommen (Median / P90). */
function progressRow(label: string, p: ProgressStats): string {
  const share = (part: number) => (p.score.total > 0 ? `${Math.round((part / p.score.total) * 100)} %` : '–').padStart(5);
  const parts = SCORE_PARTS.map(([key, short]) => `${short} ${share(p.score[key])}`).join(' ');
  const stock = RESOURCES.map((r) => `${RESOURCE_SHORT[r]} ${numOrDash(p.stockTicks[r].median, 0).padStart(5)} / ${numOrDash(p.stockTicks[r].p90, 0).padEnd(5)}`).join('  ');
  const quadrants = p.quadrants === undefined ? '–' : num(p.quadrants, 0);
  return `    ${label.padEnd(11)} ${num(p.score.total, 0).padStart(9)}  ${parts}   ${stock}   Qu. ${quadrants.padStart(6)}`.trimEnd();
}

/** Textabschnitt „Verlauf Punkte & Vorräte“; Rassen und Top 10 je Abschnitt nur mit --detail, sonst am Ende. */
function formatProgress(progress: readonly ProgressEntry[], setup: SimulationSummary['setup']): string[] {
  const out: string[] = [];
  const end = (from: number) => Math.min(from + setup.bucket, setup.ticks);
  const extra = (e: ProgressEntry) => [...Object.entries(e.races).map(([race, p]) => progressRow(race, p)), progressRow(`Top ${TOP_RANKS}`, e.top10)];
  out.push(`Verlauf Punkte & Vorräte (Stand nach jedem Abschnitt von ${setup.bucket} Ticks, über alle Seeds):`);
  out.push('  Punkte Ø je Imperium mit Anteilen Q Quadranten, E Einrichtungen, S Schiffe, F Forschung; Qu. = Quadranten Ø;');
  out.push(`  Vorrat in Ticks Einkommen, Median / 90. Perzentil (– ohne Einkommen); Top ${TOP_RANKS} = beste Plätze je Seed`);
  for (const e of progress) {
    out.push(`  nach Tick ${end(e.from)}`);
    for (const g of ALL_GROUPS) {
      const p = e.groups[g];
      if (p) out.push(progressRow(g, p));
    }
    if (setup.detail) out.push(...extra(e));
  }
  if (!setup.detail) {
    const last = progress.at(-1)!;
    out.push(`  am Ende je KI-Rasse und Top ${TOP_RANKS} (je Abschnitt mit --detail 1)`);
    out.push(...extra(last));
  }
  out.push(...formatFacilities(progress.at(-1)!));
  return out;
}

/** Ausbaubare Einrichtungen am Ende (Phase 146): Ø Anteil an den Quadranten und Ø Ausbaustufe je Gruppe. */
function formatFacilities(last: ProgressEntry): string[] {
  const rows = ALL_GROUPS.flatMap((g) => {
    const f = last.groups[g]?.facilities;
    if (!f) return [];
    const cells = UPGRADABLE_BUILDING_IDS.map((b) => `${b} ${(f[b]!.share * 100).toFixed(1).padStart(5)} % St. ${f[b]!.level.toFixed(2)}`);
    return [`  ${g.padEnd(8)} ${cells.join('   ')}`];
  });
  return rows.length > 0 ? ['Ausbaubare Einrichtungen am Ende (Ø Anteil an den Quadranten, Ø Ausbaustufe):', ...rows] : [];
}

/** Tabelle je KI-Rasse × Strategie (Phase 133); Verlauf der Quadranten nur mit --detail 1. */
function formatStrategies(strategies: NonNullable<SimulationSummary['strategies']>, setup: SimulationSummary['setup']): string[] {
  const out: string[] = [];
  out.push('Strategien je KI-Rasse (Durchschnitt je Imperium; Rang = Ø Platz am Ende unter allen Imperien):');
  out.push(
    `  ${''.padEnd(11)} ${'Strategie'.padEnd(10)} ${'n'.padStart(3)} ${'Rang'.padStart(5)} ${'Quadr.'.padStart(8)} ${'Punkte'.padStart(8)} ${'S-Ant.'.padStart(6)}  ` +
      `${'Angriffe (Siege)'.padStart(16)} ${'erlitten (abgew.)'.padStart(17)} ${'erob./verl.'.padStart(13)}  ${'Spionage (Erf.)'.padStart(15)} ${'Beute'.padStart(9)} ${'Sonden−'.padStart(7)}`,
  );
  for (const [race, byStrategy] of Object.entries(strategies)) {
    for (const [strategy, x] of Object.entries(byStrategy)) {
      if (!x) continue;
      const shipShare = x.end.score.total > 0 ? `${Math.round((x.end.score.ships / x.end.score.total) * 100)} %` : '–';
      out.push(
        `  ${race.padEnd(11)} ${strategy.padEnd(10)} ${String(x.empires).padStart(3)} ${num(x.rank).padStart(5)} ${num(x.quadrants, 0).padStart(8)} ${num(x.score, 0).padStart(8)} ${shipShare.padStart(6)}  ` +
          `${`${num(x.combat.attacks)} (${pct(x.combat.winRate)})`.padStart(16)} ${`${num(x.combat.suffered)} (${pct(x.combat.repelledRate)})`.padStart(17)} ` +
          `${`${num(x.combat.conquered, 0)}/${num(x.combat.lost, 0)}`.padStart(13)}  ${`${num(x.spy.missions)} (${pct(x.spy.successRate)})`.padStart(15)} ` +
          `${num(x.spy.loot, 0).padStart(9)} ${num(x.spy.spiesLost).padStart(7)}`,
      );
      if (setup.detail) out.push(`    Quadranten nach Tick: ${x.progress.map((p) => `${Math.min(p.from + setup.bucket, setup.ticks)}: ${num(p.quadrants, 0)}`).join('  ')}`);
    }
  }
  return out;
}
