/**
 * Gegenschlag im Angriffsfenster (Backlog B, Messung vor dem Bau; `simulate --counter 1`).
 *
 * Für jeden Kampf, in dem ein Imperium A ein KI-Imperium V angreift (Kampf in Tick T), rechnet die Auswertung einen
 * hypothetischen Gegenschlag von V gegen A nur mit V's reinen Angriffsschiffen daheim (Verteidigung 0; Variante:
 * Verteidigung ≤ 25 % des Angriffs). Diese Schiffe schwächen V's Verteidigung nicht. Zum Vergleich „all“: alle Schiffe
 * mit Angriff (entblößt V's Verteidigung, nur als absolute Obergrenze). Der Gegenschlag startet
 *   (a) im ersten KI-Zug nach dem Kampf (Tick T),
 *   (b) im ersten KI-Zug nach dem ersten THREAT_SPOTTED zu A's Flotte (nur nach vollständiger Aufklärung),
 * und landet nach V's Flugzeit (getFleetTravelTicks mit diesen Schiffen). Bewertet wird im echten Spielstand direkt
 * vor dem Ankunftstick: A's Verteidigung daheim (getDefensePower, ohne Glück) gegen die Angriffskraft beim Start
 * (getFleetAttackPower); Gewinnchance, wenn das Verhältnis attackMargin von V erreicht.
 *   Fenster (a)/(b): Ankunft vor der Rückkehr von A's Flotte (returnTick im Kampfbericht; Totalverlust = kein Fenster).
 *   Fenster (c): bei Ankunft von (a) ist eine andere Angriffsflotte von A unterwegs.
 * Die Gegenschläge sind hypothetisch und verändern den Spielverlauf nicht: Obergrenze des Nutzens, keine Simulation.
 * Keine Spiellogik: nur Lesen über die Funktionen aus game-core.
 */
import {
  getAiProfile,
  getConquestCount,
  getDefensePower,
  getFleetAttackPower,
  getFleetTravelTicks,
  getSiegeLossFactor,
  getSizeProtectionFactor,
  SHIPS,
  validateAction,
  type EmpireId,
  type GameState,
  type ShipCounts,
  type ShipTypeId,
} from '@quadrant-reign/game-core';

/** Variante „fast reine“ Angriffsschiffe: Verteidigung höchstens dieser Anteil des Angriffs. */
export const COUNTER_LOW_DEFENSE_SHARE = 0.25;
export const COUNTER_VARIANTS = ['pure', 'low', 'all'] as const;
export type CounterVariant = (typeof COUNTER_VARIANTS)[number];
export const COUNTER_CASES = ['a', 'b', 'c'] as const;
export type CounterCase = (typeof COUNTER_CASES)[number];

/** Bewertung eines Gegenschlags je Variante. */
export interface CounterShot {
  /** Angriffskraft ÷ echte Verteidigung von A im Ankunftstick (Infinity ohne Verteidigung, 0 ohne Schiffe) */
  ratio: number;
  /** Verhältnis erreicht attackMargin von V (unabhängig vom Fenster) */
  win: boolean;
  /** validateAction hätte den Start erlaubt (Racherecht, Größenkorridor, Schutz, Abklingzeit) */
  legal: boolean;
  /** geschätzt eroberte Quadranten bei Sieg (getConquestCount mit Angriffs-Status und Größenschutz), sonst 0 */
  quadrants: number;
}

export interface CounterEval {
  launchTick: number;
  arrivalTick: number;
  /** eine andere Angriffsflotte von A ist bei Ankunft unterwegs (Fall c) */
  otherAway: boolean;
  shots: Record<CounterVariant, CounterShot>;
}

/** Ein Angriff auf ein KI-Imperium mit den hypothetischen Gegenschlägen. */
export interface CounterRecord {
  tick: number;
  attackerId: EmpireId;
  victimId: EmpireId;
  /** Rückkehr der Überlebenden von A; fehlt bei Totalverlust */
  returnTick?: number;
  /** (a) Start im Kampftick; fehlt, wenn die Ankunft nach dem Ende des Laufs läge */
  atCombat?: CounterEval;
  /** (b) Start nach THREAT_SPOTTED; fehlt ohne Aufklärung (oder Ankunft nach dem Ende) */
  atSpotted?: CounterEval;
  /** THREAT_SPOTTED kam vor dem Kampf */
  spotted: boolean;
}

interface Pending {
  key: string;
  attackerId: EmpireId;
  victimId: EmpireId;
  launchTick: number;
  arrivalTick: number;
  margin: number;
  power: Record<CounterVariant, number>;
  legal: Record<CounterVariant, boolean>;
  onDone: (e: CounterEval) => void;
}

const isPure = (id: ShipTypeId) => SHIPS[id].attack > 0 && SHIPS[id].defense === 0;
const isLow = (id: ShipTypeId) => SHIPS[id].attack > 0 && SHIPS[id].defense <= SHIPS[id].attack * COUNTER_LOW_DEFENSE_SHARE;

function pick(ships: ShipCounts, keep: (id: ShipTypeId) => boolean): ShipCounts {
  const out: ShipCounts = {};
  for (const [id, n] of Object.entries(ships) as [ShipTypeId, number][]) if (n > 0 && keep(id)) out[id] = n;
  return out;
}

/** Sammelt Kämpfe auf KIs und bewertet die hypothetischen Gegenschläge im laufenden Spielstand. */
export class CounterTracker {
  readonly records: CounterRecord[] = [];
  private pending: Pending[] = [];
  private lastEventId = 0;
  /** Ergebnis von (b) je `${victimId}|${attackerId}|${Ankunft der Flotte von A}` */
  private spottedEval = new Map<string, CounterEval | null>();

  constructor(private readonly isAiVictim: (id: EmpireId) => boolean) {}

  /** Nach advanceTick: neue Kämpfe und Sichtungen; V startet im folgenden KI-Zug (Tick = state.tick). */
  afterTick(s: GameState): void {
    for (const e of s.events) {
      if (e.id <= this.lastEventId) continue;
      if (e.type === 'THREAT_SPOTTED' && !e.mission && this.isAiVictim(e.empireId) && e.targetId === e.empireId) {
        const key = `${e.empireId}|${e.attackerId}|${e.arrivalTick}`;
        if (!this.spottedEval.has(key)) {
          this.spottedEval.set(key, null);
          this.launch(s, key, e.empireId, e.attackerId, (ev) => this.spottedEval.set(key, ev));
        }
      }
      if (e.type === 'COMBAT' && e.role === 'attacker' && this.isAiVictim(e.report.defenderId)) {
        const record: CounterRecord = {
          tick: s.tick,
          attackerId: e.empireId,
          victimId: e.report.defenderId,
          ...(e.returnTick !== undefined ? { returnTick: e.returnTick } : {}),
          spotted: this.spottedEval.has(`${e.report.defenderId}|${e.empireId}|${s.tick}`),
        };
        this.records.push(record);
        this.launch(s, `${record.victimId}|${record.attackerId}|${s.tick}`, record.victimId, record.attackerId, (ev) => (record.atCombat = ev));
      }
    }
    this.lastEventId = s.events.reduce((max, e) => Math.max(max, e.id), this.lastEventId);
  }

  private launch(s: GameState, key: string, victimId: EmpireId, attackerId: EmpireId, onDone: (e: CounterEval) => void): void {
    const v = s.empires[victimId];
    if (!v || !s.empires[attackerId]) return;
    const ships = { pure: pick(v.ships, isPure), low: pick(v.ships, isLow), all: pick(v.ships, (id) => SHIPS[id].attack > 0) };
    const legal = (x: ShipCounts) => validateAction(s, { type: 'LAUNCH_ATTACK', empireId: victimId, targetId: attackerId, ships: x }).ok;
    this.pending.push({
      key,
      attackerId,
      victimId,
      launchTick: s.tick,
      // Flugzeit der schnelleren Auswahl (reine Angriffsschiffe); Sprungkorvetten fliegen in der Variante mit
      arrivalTick: s.tick + getFleetTravelTicks(v, ships.pure),
      margin: getAiProfile(v).attackMargin,
      power: { pure: getFleetAttackPower(v, ships.pure), low: getFleetAttackPower(v, ships.low), all: getFleetAttackPower(v, ships.all) },
      legal: { pure: legal(ships.pure), low: legal(ships.low), all: legal(ships.all) },
      onDone,
    });
  }

  /** Vor advanceTick (nach den KI-Zügen): Gegenschläge, die im nächsten Tick landen, gegen den echten Stand bewerten. */
  beforeTick(s: GameState): void {
    const due = this.pending.filter((p) => p.arrivalTick === s.tick + 1);
    if (due.length === 0) return;
    this.pending = this.pending.filter((p) => p.arrivalTick !== s.tick + 1);
    for (const p of due) {
      const a = s.empires[p.attackerId];
      const v = s.empires[p.victimId];
      if (!a || !v) continue;
      const defense = getDefensePower(a);
      const shot = (variant: CounterVariant): CounterShot => {
        const power = p.power[variant];
        const ratio = power <= 0 ? 0 : defense > 0 ? power / defense : Number.POSITIVE_INFINITY;
        const win = power > 0 && ratio >= p.margin;
        const factor = getSiegeLossFactor(s, a) * getSizeProtectionFactor(v.quadrants, a.quadrants);
        return { ratio, win, legal: p.legal[variant], quadrants: win ? getConquestCount(v, a, factor) : 0 };
      };
      const otherAway = a.fleets.some((f) => !f.mission && !(f.targetId === p.victimId && f.phase === 'returning'));
      p.onDone({ launchTick: p.launchTick, arrivalTick: p.arrivalTick, otherAway, shots: { pure: shot('pure'), low: shot('low'), all: shot('all') } });
    }
  }

  /** Am Ende: (b) den Kämpfen zuordnen. */
  finish(): CounterRecord[] {
    for (const r of this.records) {
      const ev = this.spottedEval.get(`${r.victimId}|${r.attackerId}|${r.tick}`);
      if (ev) r.atSpotted = ev;
    }
    return this.records;
  }
}

// ---------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------

export interface CounterCell {
  /** Angriffe auf KIs (mit bewertetem Gegenschlag a) */
  attacks: number;
  /** Fall b: davon mit THREAT_SPOTTED vor dem Kampf */
  spotted?: number;
  /** davon mit Fenster */
  window: number;
  /** Ø Länge des Fensters in Ticks (Rückkehr − Ankunft), nur a/b */
  windowTicks: number | null;
  /** je Variante: Fenster und Verhältnis ≥ attackMargin; davon erlaubt (validateAction); ohne Fenster; Ø Quadranten */
  variants: Record<CounterVariant, { chance: number; chanceLegal: number; winAnyway: number; quadrants: number | null; medianRatio: number | null }>;
}

export type CounterSummary = Record<CounterCase, Record<string, { total: CounterCell; races: Record<string, CounterCell> }>>;

const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

interface Item {
  window: boolean;
  windowTicks?: number;
  ev: CounterEval;
}

function cell(items: Item[], spotted?: number): CounterCell {
  const withWindow = items.filter((i) => i.window);
  const ticks = withWindow.flatMap((i) => (i.windowTicks !== undefined ? [i.windowTicks] : []));
  const variants = Object.fromEntries(
    COUNTER_VARIANTS.map((v) => {
      const chances = withWindow.filter((i) => i.ev.shots[v].win);
      return [
        v,
        {
          chance: chances.length,
          chanceLegal: chances.filter((i) => i.ev.shots[v].legal).length,
          winAnyway: items.filter((i) => i.ev.shots[v].win).length,
          quadrants: chances.length > 0 ? chances.reduce((sum, i) => sum + i.ev.shots[v].quadrants, 0) / chances.length : null,
          medianRatio: median(withWindow.map((i) => Math.min(i.ev.shots[v].ratio, 1e6))),
        },
      ];
    }),
  ) as CounterCell['variants'];
  return {
    attacks: items.length,
    ...(spotted !== undefined ? { spotted } : {}),
    window: withWindow.length,
    windowTicks: ticks.length > 0 ? ticks.reduce((x, y) => x + y, 0) / ticks.length : null,
    variants,
  };
}

/** Fasst die Gegenschläge aller Seeds zusammen: je Fall, je Gruppe des Angreifers, gesamt und je Rasse des Opfers. */
export function summarizeCounter(runs: readonly { counter?: CounterRecord[]; groupOf: Record<EmpireId, string>; raceOf: Record<EmpireId, string> }[]): CounterSummary {
  const rows: { group: string; race: string; r: CounterRecord }[] = [];
  for (const run of runs) for (const r of run.counter ?? []) if (r.atCombat) rows.push({ group: run.groupOf[r.attackerId]!, race: run.raceOf[r.victimId]!, r });
  const itemsFor = (c: CounterCase, r: CounterRecord): Item | null => {
    const a = r.atCombat!;
    if (c === 'a') return { window: r.returnTick !== undefined && a.arrivalTick < r.returnTick, ...(r.returnTick !== undefined ? { windowTicks: r.returnTick - a.arrivalTick } : {}), ev: a };
    if (c === 'c') return { window: a.otherAway, ev: a };
    const b = r.atSpotted;
    if (!b) return null;
    const window = r.returnTick !== undefined && b.arrivalTick < r.returnTick;
    return { window, ...(r.returnTick !== undefined ? { windowTicks: r.returnTick - b.arrivalTick } : {}), ev: b };
  };
  const out = {} as CounterSummary;
  for (const c of COUNTER_CASES) {
    out[c] = {};
    for (const group of [...new Set(rows.map((x) => x.group))].sort()) {
      const build = (list: typeof rows): CounterCell => {
        if (c !== 'b') return cell(list.map((x) => itemsFor(c, x.r)!));
        // (b) bezieht Fenster und Chance auf alle Angriffe; ohne Sichtung zählt der Angriff ohne Fenster
        const spottedItems = list.flatMap((x) => {
          const i = itemsFor('b', x.r);
          return i ? [i] : [];
        });
        const full = cell(spottedItems, spottedItems.length);
        return { ...full, attacks: list.length };
      };
      const mine = rows.filter((x) => x.group === group);
      const races: Record<string, CounterCell> = {};
      for (const race of [...new Set(mine.map((x) => x.race))].sort()) races[race] = build(mine.filter((x) => x.race === race));
      out[c][group] = { total: build(mine), races };
    }
  }
  return out;
}

const CASE_TITLE: Record<CounterCase, string> = {
  a: '(a) Start im Kampftick',
  b: '(b) Start nach THREAT_SPOTTED',
  c: '(c) andere Flotte von A bei Ankunft unterwegs (Start im Kampftick)',
};

/** Text der Auswertung für formatSummary. */
export function formatCounterSummary(s: CounterSummary): string[] {
  const pct = (n: number, d: number) => (d > 0 ? `${((100 * n) / d).toFixed(1)} %` : '–');
  const num = (n: number | null, digits = 1) => (n === null ? '–' : n.toFixed(digits));
  const line = (label: string, c: CounterCell) => {
    const parts = COUNTER_VARIANTS.map((v) => {
      const x = c.variants[v];
      return (
        `${{ pure: 'Vert. 0', low: 'Vert. ≤ 25 %', all: 'alle (Vergleich)' }[v]}: Chance ${pct(x.chance, c.attacks).padStart(7)} (erlaubt ${pct(x.chanceLegal, c.attacks)}), ` +
        `ohne Fenster ${pct(x.winAnyway, c.attacks)}, Ø Quadr. ${num(x.quadrants)}, Median Verh. ${num(x.medianRatio, 2)}`
      );
    });
    const spotted = c.spotted !== undefined ? `  gesichtet ${pct(c.spotted, c.attacks).padStart(7)}` : '';
    return [
      `    ${label.padEnd(12)} ${String(c.attacks).padStart(6)} Angriffe${spotted}  Fenster ${pct(c.window, c.attacks).padStart(7)} (Ø ${num(c.windowTicks)} Ticks)`,
      ...parts.map((p) => `${' '.repeat(18)}${p}`),
    ];
  };
  const out = [
    'Gegenschlag im Angriffsfenster (--counter, hypothetisch, Obergrenze): Angriffe auf KIs, Anteil mit Fenster und mit Gewinnchance',
    '  (Chance = Fenster und reine Angriffsschiffe von V ÷ echte Verteidigung von A ≥ attackMargin; erlaubt = validateAction beim Start)',
  ];
  for (const c of COUNTER_CASES) {
    out.push(`  ${CASE_TITLE[c]}`);
    for (const [group, g] of Object.entries(s[c])) {
      out.push(...line(`Angr. ${group}`, g.total));
      for (const [race, cellOf] of Object.entries(g.races)) out.push(...line(race, cellOf));
    }
  }
  return out;
}
