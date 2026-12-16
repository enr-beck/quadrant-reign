/**
 * Spezialschiff-Vergleich für `npm run simulate -- --special 1` (Phase 115).
 * Jeder Seed läuft zweimal: mit echten Fähigkeiten („wirksam“) und mit wirkungslosen Fähigkeiten bei gleichen Kosten
 * („neutral“). In beiden erforscht jede KI Sonderprojekte früh (nach den ersten SPECIAL_RESEARCH_AFTER Schritten ihres
 * Plans), damit alle Rassen ihr Schiff bauen. Der Unterschied der Quadranten zeigt den Nutzen der Fähigkeit; dazu
 * kommen Kennzahlen aus den Berichten (wie viele Spezialschiffe angreifen und was ihre Fähigkeit bewirkt).
 *
 * Werkzeug, kein Spielcode: Es ändert für die Dauer eines Laufs AI_PROFILES und SHIPS im eigenen Prozess bzw. Worker
 * und stellt beides danach wieder her.
 */
import {
  AI_PROFILES,
  RACE_IDS,
  SHIPS,
  countShips,
  getEmpireScore,
  getNestBrood,
  getShipCapacity,
  getShipProduction,
  getSpecialShipType,
  getUsedCapacity,
  isSpecialShip,
  type AiProfile,
  type GameEvent,
  type GameState,
  type RaceId,
  type Resources,
  type ShipAbility,
  type ShipCounts,
  type ShipTypeId,
} from '@quadrant-reign/game-core';

export type SpecialVariant = 'real' | 'neutral';

/** Sonderprojekte (samt Nexium-Synthese 2) kommen nach so vielen Schritten des Forschungsplans. */
const SPECIAL_RESEARCH_AFTER = 4;
/** Bewertung in Credits wie im Konzept: Titanium 4 Cr, Nexium 100 Cr. */
const TITANIUM_VALUE = 4;
const NEXIUM_VALUE = 100;

/** Gleiche Fähigkeit, aber ohne Wirkung (Kosten, Kapazität und KI-Verhalten bleiben). */
function neutral(a: ShipAbility): ShipAbility {
  switch (a.kind) {
    case 'salvage':
      return { ...a, shipsPerCarrier: 0 };
    case 'plunder':
      return { ...a, share: 0 };
    case 'theftBoost':
      return { ...a, bonusPerShip: 0 };
    case 'assimilate':
      return { ...a, sharePerShip: 0 };
    case 'homeProduction':
      return { ...a, titanium: 0, nexium: 0 };
    case 'fleetCommand':
      return { ...a, bonus: 0 };
    case 'jumpDrive':
      return { ...a, travelFactor: 1 };
    case 'nest':
      return { ...a, count: 0 };
    case 'scorch':
      return { ...a, buildingsPerShip: 0 };
    case 'interceptSpy':
      return { ...a, chancePerShip: 0 };
  }
}

/** Führt `run` mit früh erforschten Sonderprojekten und (bei „neutral“) wirkungslosen Fähigkeiten aus, danach wie vorher. */
export function withSpecialSetup<T>(variant: SpecialVariant, run: () => T): T {
  const profiles = AI_PROFILES as Record<RaceId, AiProfile>;
  const ships = SHIPS as Record<ShipTypeId, { ability?: ShipAbility }>;
  const savedProfiles = { ...profiles };
  const savedAbilities = new Map<ShipTypeId, ShipAbility>();
  for (const race of RACE_IDS) {
    const rest = profiles[race].researchPlan.filter(([r]) => r !== 'specialProjects');
    profiles[race] = {
      ...profiles[race],
      researchPlan: [...rest.slice(0, SPECIAL_RESEARCH_AFTER), ['nexiumSynthesis', 2], ['specialProjects', 1], ...rest.slice(SPECIAL_RESEARCH_AFTER)],
    };
    const type = getSpecialShipType(race);
    const ability = type ? ships[type].ability : undefined;
    if (variant === 'neutral' && type && ability) {
      savedAbilities.set(type, ability);
      ships[type].ability = neutral(ability);
    }
  }
  try {
    return run();
  } finally {
    Object.assign(profiles, savedProfiles);
    for (const [type, ability] of savedAbilities) ships[type].ability = ability;
  }
}

/** Summen je Rasse (nur KI-Imperien). */
export type SpecialStats = Record<string, Record<string, number>>;

const shipValue = (id: ShipTypeId) => SHIPS[id].costCredits + SHIPS[id].costTitanium * TITANIUM_VALUE + SHIPS[id].costNexium * NEXIUM_VALUE;
const countValue = (c: ShipCounts | undefined) => Object.entries(c ?? {}).reduce((sum, [id, n]) => sum + shipValue(id as ShipTypeId) * (n ?? 0), 0);
const resourceValue = (r: Resources | undefined) => (r ? r.credits + r.titanium * TITANIUM_VALUE + r.nexium * NEXIUM_VALUE : 0);
const specialCount = (c: ShipCounts) => Object.entries(c).reduce((sum, [id, n]) => sum + (isSpecialShip(id as ShipTypeId) ? (n ?? 0) : 0), 0);
const specialHome = (state: GameState, empireId: string) => specialCount(state.empires[empireId]?.ships ?? {});

function add(stats: SpecialStats, race: string, key: string, value: number): void {
  const row = (stats[race] ??= {});
  row[key] = (row[key] ?? 0) + value;
}

/** Wertet ein neues Ereignis eines KI-Imperiums aus (Stand `state` nach dem Tick). */
export function collectSpecialEvent(stats: SpecialStats, state: GameState, e: GameEvent, race: string): void {
  if (e.type === 'FLEET_LAUNCHED' && !e.mission) {
    const special = specialCount(e.ships);
    add(stats, race, 'attacks', 1);
    add(stats, race, 'fleetShips', countShips(e.ships));
    add(stats, race, 'travel', e.arrivalTick - e.tick);
    if (special > 0) {
      add(stats, race, 'attacksWithSpecial', 1);
      add(stats, race, 'fleetSpecial', special);
    }
  } else if (e.type === 'COMBAT' && e.role === 'attacker') {
    const r = e.report;
    add(stats, race, 'battles', 1);
    add(stats, race, 'lossesN', countShips(r.attackerLosses));
    if (r.attackerWon) {
      add(stats, race, 'wins', 1);
      add(stats, race, 'winLossesN', countShips(r.attackerLosses));
      add(stats, race, 'enemyLostOnWin', countShips(r.defenderLosses));
    }
    add(stats, race, 'recoveredN', countShips(r.attackerRecovered ?? {}));
    add(stats, race, 'recoveredV', countValue(r.attackerRecovered));
    add(stats, race, 'assimN', countShips(r.attackerAssimilated ?? {}));
    add(stats, race, 'assimV', countValue(r.attackerAssimilated));
    if (r.plundered) {
      add(stats, race, 'plunderN', 1);
      add(stats, race, 'plunderV', resourceValue(r.plundered));
    }
    add(stats, race, 'burned', Object.values(r.buildingsBurned ?? {}).reduce((sum, n) => sum + (n ?? 0), 0));
    const command = e.breakdown?.attack.parts?.command ?? 0;
    if (command > 0) {
      add(stats, race, 'commandN', 1);
      add(stats, race, 'commandSum', command);
    }
  } else if (e.type === 'SPY_REPORT') {
    if (e.report.mission === 'theft') {
      add(stats, race, 'thefts', 1);
      if (e.report.theftBonus) {
        add(stats, race, 'theftsBypass', 1);
        add(stats, race, 'bypassShare', e.report.theftBonus);
        add(stats, race, 'stolenBypassV', resourceValue(e.report.stolen));
      }
    }
    // Abfangnetz: gezählt beim Ziel, nur wenn es Spezialschiffe zu Hause hat (Netze wirken nur im Heimatsektor).
    // Der Bericht des Spions erfasst auch unbemerkte Missionen, anders als die Meldung beim Ziel.
    const target = state.empires[e.report.targetId];
    if (target && specialHome(state, target.id) > 0) {
      add(stats, target.race, 'spyIncomingWithSpecial', 1);
      if (e.report.intercepted) add(stats, target.race, 'intercepted', 1);
    }
  }
}

/** Je Tick vor advanceTick: Förderung der Tiefenbohrschiffe und Brut der Nestschiffe (wie im Tick, mit freier Kapazität). */
export function collectSpecialTick(stats: SpecialStats, state: GameState, isAi: (id: string) => boolean): void {
  for (const e of Object.values(state.empires)) {
    if (!isAi(e.id)) continue;
    const drilled = getShipProduction(e);
    add(stats, e.race, 'drillV', drilled.titanium * TITANIUM_VALUE + drilled.nexium * NEXIUM_VALUE);
    add(stats, e.race, 'broodN', countShips(getNestBrood(e, state.tick + 1, getShipCapacity(e) - getUsedCapacity(e))));
  }
}

/** Am Ende: Quadranten und Spezialschiffe je KI. */
export function collectSpecialFinal(stats: SpecialStats, state: GameState, isAi: (id: string) => boolean): void {
  for (const e of Object.values(state.empires)) {
    if (!isAi(e.id)) continue;
    add(stats, e.race, 'empires', 1);
    add(stats, e.race, 'quadrants', e.quadrants);
    add(stats, e.race, 'score', getEmpireScore(e));
    add(stats, e.race, 'specialHome', specialCount(e.ships));
  }
}

/** Summen aller Seeds je Rasse (für die Zusammenfassung, Phase 129). */
export function mergeSpecial(all: readonly SpecialStats[]): SpecialStats {
  const out: SpecialStats = {};
  for (const stats of all) for (const [race, row] of Object.entries(stats)) for (const [k, v] of Object.entries(row)) add(out, race, k, v);
  return out;
}

const num = (v: number, digits = 0) => (Number.isFinite(v) ? v.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '–');
const pct = (part: number, whole: number, digits = 0) => (whole > 0 ? `${num((part / whole) * 100, digits)} %` : '–');

/** Fähigkeitszeile je Rasse aus den Summen der wirksamen Läufe. */
function abilityLine(race: string, g: (k: string) => number, gn: (k: string) => number): string {
  const kind = SHIPS[getSpecialShipType(race as RaceId) ?? ('' as ShipTypeId)]?.ability?.kind;
  const perEmpire = (k: string) => g(k) / Math.max(1, g('empires'));
  switch (kind) {
    case 'salvage':
      return `zurückgeholt ${num(g('recoveredN') / Math.max(1, g('wins')), 1)} Schiffe je Sieg (${num(g('recoveredV') / Math.max(1, g('wins')))} Cr-Wert), ${pct(g('recoveredN'), g('winLossesN'), 1)} der Verluste bei Siegen`;
    case 'plunder':
      return `Beute in ${pct(g('plunderN'), g('battles'))} der Angriffe, Ø ${num(g('plunderV') / Math.max(1, g('plunderN')))} Cr-Wert, ${num(perEmpire('plunderV'))} je KI`;
    case 'theftBoost':
      return `Kurier bei ${pct(g('theftsBypass'), g('thefts'))} der Diebstähle, Ø Beutezuschlag +${pct(g('bypassShare'), g('theftsBypass'))}, Ø Beute dann ${num(g('stolenBypassV') / Math.max(1, g('theftsBypass')))} Cr-Wert`;
    case 'assimilate':
      return `assimiliert ${num(g('assimN') / Math.max(1, g('wins')), 1)} Schiffe je Sieg (${pct(g('assimN'), g('enemyLostOnWin'), 1)} der zerstörten Gegner), ${num(perEmpire('assimN'))} je KI`;
    case 'homeProduction':
      return `gefördert ${num(perEmpire('drillV'))} Cr-Wert je KI`;
    case 'fleetCommand':
      return `aktiv in ${pct(g('commandN'), g('battles'))} der Angriffe, Ø Bonus ${pct(g('commandSum'), g('commandN'), 1)}`;
    case 'jumpDrive':
      return `Ø Flugzeit ${num(g('travel') / Math.max(1, g('attacks')), 1)} Ticks (neutral ${num(gn('travel') / Math.max(1, gn('attacks')), 1)}), Angriffe je KI ${num(g('attacks') / Math.max(1, g('empires')))} (neutral ${num(gn('attacks') / Math.max(1, gn('empires')))})`;
    case 'nest':
      return `ausgebrütet ${num(perEmpire('broodN'))} Schiffe je KI`;
    case 'scorch':
      return `niedergebrannt ${num(g('burned') / Math.max(1, g('wins')), 1)} Einrichtungen je Sieg, ${num(perEmpire('burned'))} je KI`;
    case 'interceptSpy':
      return `abgefangen ${pct(g('intercepted'), g('spyIncomingWithSpecial'), 1)} der Spionage gegen Imperien mit Netzen zu Hause`;
    default:
      return '–';
  }
}

/** Ausgabe des Vergleichs aus den Summen beider Varianten (`mergeSpecial`). */
export function formatSpecialMerged(r: SpecialStats, n: SpecialStats, seeds: number): string[] {
  const out = ['', `Spezialschiffe (${seeds} Seeds, Sonderprojekte erzwungen; wirksam gegen neutral bei gleichen Kosten)`];
  out.push(`  ${''.padEnd(11)} ${'Q neutral'.padStart(9)} ${'Q wirksam'.padStart(9)} ${'Diff'.padStart(7)} ${'P neutral'.padStart(9)} ${'P wirksam'.padStart(9)} ${'Diff'.padStart(7)} ${'Spez.'.padStart(6)}   ${'Angr.'.padStart(5)} ${'mit Sp.'.padStart(7)} ${'Ø Flotte'.padStart(8)} ${'Ø Sp.'.padStart(6)}`);
  for (const race of RACE_IDS) {
    const gr = (k: string) => r[race]?.[k] ?? 0;
    const gn = (k: string) => n[race]?.[k] ?? 0;
    const avg = (g: (k: string) => number, k: string) => g(k) / Math.max(1, g('empires'));
    const change = (now: number, before: number) => (before > 0 ? `${now >= before ? '+' : ''}${num((now / before - 1) * 100, 1)} %` : '–');
    const qr = avg(gr, 'quadrants');
    const qn = avg(gn, 'quadrants');
    const sr = avg(gr, 'score');
    const sn = avg(gn, 'score');
    out.push(
      `  ${race.padEnd(11)} ${num(qn).padStart(9)} ${num(qr).padStart(9)} ${change(qr, qn).padStart(7)} ${num(sn).padStart(9)} ${num(sr).padStart(9)} ${change(sr, sn).padStart(7)} ${num(gr('specialHome') / Math.max(1, gr('empires')), 0).padStart(6)}   ` +
        `${num(gr('attacks') / Math.max(1, gr('empires'))).padStart(5)} ${pct(gr('attacksWithSpecial'), gr('attacks')).padStart(7)} ` +
        `${num(gr('fleetShips') / Math.max(1, gr('attacks'))).padStart(8)} ${num(gr('fleetSpecial') / Math.max(1, gr('attacksWithSpecial')), 1).padStart(6)}`,
    );
  }
  out.push('  (Q = Quadranten, P = Punkte je KI am Ende; Spez. = Spezialschiffe zu Hause am Ende; Angr. = Angriffe je KI; Ø Sp. = Spezialschiffe je Angriff, wenn dabei)');
  out.push('', '  Wirkung (wirksame Läufe):');
  for (const race of RACE_IDS) out.push(`  ${race.padEnd(11)} ${abilityLine(race, (k) => r[race]?.[k] ?? 0, (k) => n[race]?.[k] ?? 0)}`);
  return out;
}
