/**
 * Kampfrechner (Phase 42): Vorhersage eines Kampfs aus Profilen, ohne Spielstand und ohne Zufall.
 * Nutzt dieselben Formeln wie `resolveBattle` (combat.ts).
 */
import { BUILDING_IDS, BUILDING_MAX_LEVEL, COMBAT_RANDOM_VARIANCE, INTEL_CODE_ORDER, RACE_IDS, RACES, RESEARCH_IDS, SHIP_TYPE_IDS, SHIPS, SIEGE_LOSS_FACTOR, SPY_TRAVEL_TICKS, UPGRADABLE_BUILDING_IDS } from './constants';
import {
  getAttackMultiplier,
  getBattleAftermath,
  getDefenseMultiplier,
  getDefensePower,
  getFleetAttackPower,
  settleBattle,
  type BattleAftermath,
  type BattleSettlement,
} from './combat';
import { getFleetTravelTicks, getScoutStationBonus, getShipCapacity, hasBuildingLevels } from './modifiers';
import { addShips, sumShips } from './ships';
import { getCapacityUse, burnBuildings } from './specialShips';
import { getEmpireScore, getSizeProtectionFactor } from './protection';
import type {
  BuildingId,
  UpgradableBuildingId,
  CombatProfile,
  Empire,
  EmpireId,
  IntelFleet,
  IntelResources,
  RaceId,
  ResearchId,
  ShipAbility,
  ShipCounts,
  ShipTypeId,
  SiegeStatus,
  SpyIntel,
} from './types';

// ---------------------------------------------------------------------------
// Siegwahrscheinlichkeit
// ---------------------------------------------------------------------------

/** ∫ clamp(p + q·y, 0, 1) dy über [lo, hi] für q < 0 (exakt, stückweise linear). */
function integrateClampedFalling(p: number, q: number, lo: number, hi: number): number {
  const yOne = (1 - p) / q; // ab hier fällt der Wert unter 1
  const yZero = -p / q; // ab hier ist er 0
  let sum = 0;
  const flatEnd = Math.min(hi, yOne);
  if (flatEnd > lo) sum += flatEnd - lo;
  const t0 = Math.max(lo, yOne);
  const t1 = Math.min(hi, yZero);
  if (t1 > t0) sum += p * (t1 - t0) + (q * (t1 * t1 - t0 * t0)) / 2;
  return sum;
}

/**
 * Wahrscheinlichkeit, dass `attack × X > defense × Y`, wobei X und Y unabhängig gleichverteilt
 * auf [1 − variance, 1 + variance] sind – wie der Zufall in `resolveBattle`.
 */
export function getWinChance(attack: number, defense: number, variance = COMBAT_RANDOM_VARIANCE): number {
  if (attack <= 0) return 0;
  if (defense <= 0) return 1;
  const lo = 1 - variance;
  const hi = 1 + variance;
  if (variance <= 0) return attack > defense ? 1 : 0;
  if (attack * lo > defense * hi) return 1;
  if (attack * hi <= defense * lo) return 0;
  // P(X > r·Y) = 1/w ∫ clamp((hi − r·y)/w, 0, 1) dy, r = defense/attack, w = hi − lo
  const w = hi - lo;
  const r = defense / attack;
  return Math.min(1, Math.max(0, integrateClampedFalling(hi / w, -r / w, lo, hi) / w));
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

export interface CombatSimulation {
  /** Kräfte ohne Zufall und ihre Spannen durch den Zufall */
  attackPower: number;
  attackMin: number;
  attackMax: number;
  defensePower: number;
  defenseMin: number;
  defenseMax: number;
  /** Aufschlüsselung (Rohwerte vor Multiplikator) */
  attackMultiplier: number;
  defenseMultiplier: number;
  defenseFromShips: number;
  defenseFromQuadrants: number;
  attackerScoutBonus: number;
  defenderScoutBonus: number;
  /** 0 … 1 */
  winChance: number;
  /** Größenschutz des Verteidigers: Faktor auf seine Verluste (1 = keiner) */
  sizeFactor: number;
  /** Ergebnis bei mittlerem Zufall (beide Faktoren 1) */
  expected: BattleSettlement;
  /** Fähigkeiten der Spezialschiffe nach dem Kampf bei mittlerem Zufall (Phase 103) */
  aftermath: CombatAftermath;
  /** Je eigenem Kampfschiffstyp: so viele zusätzlich (zur Flotte) machen den Sieg sicher; 0 = schon sicher */
  extraForSureWin: Partial<Record<ShipTypeId, number>>;
}

/** Wirkung der Spezialschiffe im Kampfrechner, ergänzt um Hinweise für die Anzeige. */
export interface CombatAftermath extends BattleAftermath {
  /** Einrichtungen, die die Glutbomber nach den Angaben zum Gegner zerstören (größter Bestand zuerst) */
  buildingsBurned: Partial<Record<BuildingId, number>>;
  /** Glutbomber überleben den Sieg, das Ziel ist aber zu klein (unter minScoreRatio der eigenen Punkte) */
  scorchBlocked: boolean;
  /** Hortplünderer überleben den Sieg, die Vorräte des Gegners sind aber nicht bekannt */
  plunderUnknown: boolean;
}

/** Fähigkeiten nach dem Kampf, die im Kampfrechner zählen (Phase 103). */
const AFTERMATH_ABILITIES: readonly ShipAbility['kind'][] = ['salvage', 'assimilate', 'plunder', 'scorch'];

const hasAbility = (ships: ShipCounts, kind: ShipAbility['kind']): boolean =>
  SHIP_TYPE_IDS.some((id) => (ships[id] ?? 0) > 0 && SHIPS[id].ability?.kind === kind);

/**
 * Schiffe einer Rasse, die im Kampfrechner in die Angriffsflotte können: Kampfschiffe mit Angriff und Spezialschiffe,
 * deren Fähigkeit nach dem Kampf wirkt (z. B. der Bergungsträger ohne eigenen Angriff).
 */
export function getCalculatorShipTypes(race: RaceId): ShipTypeId[] {
  return SHIP_TYPE_IDS.filter((id) => {
    const def = SHIPS[id];
    if (def.race !== race || def.kind !== 'combat') return false;
    return def.attack > 0 || (def.ability !== undefined && AFTERMATH_ABILITIES.includes(def.ability.kind));
  });
}

/** Geschätzte freie Kapazität aus einem Profil (Flotten und Bauschleife unbekannt). */
function profileFreeCapacity(profile: CombatProfile): number {
  return getShipCapacity(profile) - getCapacityUse(profile.ships);
}

/** Kampfschiffe einer Rasse, die angreifen können. */
function attackShipTypes(race: RaceId): ShipTypeId[] {
  return SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat' && SHIPS[id].attack > 0);
}

/**
 * Sagt einen Angriff mit `fleet` des Angreifers auf den Heimatsektor des Verteidigers voraus.
 * Angriffs-Status und Größenschutz (Optionen) senken nur die Verluste und die Eroberung des Verteidigers.
 */
export interface SimulateCombatOptions {
  /** Angriffs-Status des Verteidigers (senkt nur seine Verluste und die Eroberung) */
  siege?: SiegeStatus;
  /** Quadranten beider Seiten für den Größenschutz (Phase 116); fehlen sie, wirkt keiner */
  attackerQuadrants?: number;
  defenderQuadrants?: number;
  /** Punkte beider Seiten für die Glutbomber-Untergrenze; fehlen sie, aus den Profilen ohne Flotten unterwegs */
  attackerScore?: number;
  defenderScore?: number;
  variance?: number;
  /** Freie Schiffskapazität des Angreifers mit der Flotte daheim (für Assimilation); sonst aus dem Profil geschätzt */
  attackerFreeCapacity?: number;
  /** Ungeschützte Vorräte des Verteidigers, wie Sonden sie sehen (für die Plünderung); fehlen sie, bleibt die Beute offen */
  defenderResources?: IntelResources;
}

export function simulateCombat(
  attacker: CombatProfile,
  defender: CombatProfile,
  fleet: ShipCounts,
  options: SimulateCombatOptions = {},
): CombatSimulation {
  const { siege = 'white', variance = COMBAT_RANDOM_VARIANCE } = options;
  const sizeFactor =
    options.attackerQuadrants !== undefined && options.defenderQuadrants !== undefined
      ? getSizeProtectionFactor(options.attackerQuadrants, options.defenderQuadrants)
      : 1;
  const lo = 1 - variance;
  const hi = 1 + variance;
  const attackPower = getFleetAttackPower(attacker, fleet);
  const defensePower = getDefensePower(defender);
  const defenseMultiplier = getDefenseMultiplier(defender);
  const defenseFromShips = sumShips(defender.ships, (id) => SHIPS[id].defense);

  const extraForSureWin: Partial<Record<ShipTypeId, number>> = {};
  const needed = (defensePower * hi) / lo; // Angriff muss echt darüber liegen
  for (const id of attackShipTypes(attacker.race)) {
    const unit = getFleetAttackPower(attacker, { [id]: 1 });
    if (attackPower * lo > defensePower * hi) {
      extraForSureWin[id] = 0;
      continue;
    }
    let n = Math.max(0, Math.floor((needed - attackPower) / unit) + 1);
    // Rundungsfehler ausgleichen: kleinste Anzahl mit sicherem Sieg
    while (n > 0 && (attackPower + (n - 1) * unit) * lo > defensePower * hi) n--;
    while ((attackPower + n * unit) * lo <= defensePower * hi) n++;
    extraForSureWin[id] = n;
  }

  const expected = settleBattle(attacker, defender, fleet, attackPower, defensePower, SIEGE_LOSS_FACTOR[siege], sizeFactor);
  return {
    attackPower,
    attackMin: attackPower * lo,
    attackMax: attackPower * hi,
    defensePower,
    defenseMin: defensePower * lo,
    defenseMax: defensePower * hi,
    attackMultiplier: getAttackMultiplier(attacker),
    defenseMultiplier,
    defenseFromShips,
    defenseFromQuadrants: defensePower / defenseMultiplier - defenseFromShips,
    attackerScoutBonus: getScoutStationBonus(attacker),
    defenderScoutBonus: getScoutStationBonus(defender),
    winChance: getWinChance(attackPower, defensePower, variance),
    sizeFactor,
    expected,
    aftermath: simulateAftermath(attacker, defender, expected, options),
    extraForSureWin,
  };
}

/** Fähigkeiten der Spezialschiffe nach dem erwarteten Kampf, mit denselben Formeln wie `resolveBattle`. */
function simulateAftermath(
  attacker: CombatProfile,
  defender: CombatProfile,
  expected: BattleSettlement,
  options: SimulateCombatOptions,
): CombatAftermath {
  const attackerScore = options.attackerScore ?? getEmpireScore({ ...attacker, fleets: [] });
  const defenderScore = options.defenderScore ?? getEmpireScore({ ...defender, fleets: [] });
  const known = options.defenderResources;
  const exposed = { credits: known?.credits ?? 0, titanium: known?.titanium ?? 0, nexium: known?.nexium ?? 0 };
  const result = getBattleAftermath(
    expected,
    options.attackerFreeCapacity ?? profileFreeCapacity(attacker),
    profileFreeCapacity(defender),
    exposed,
    attackerScore,
    defenderScore,
  );
  const survivors = expected.attackerWon ? expected.attackerResult.survivors : {};
  const plunderUnknown = known === undefined && hasAbility(survivors, 'plunder');
  const { plundered, ...rest } = result;
  return {
    ...rest,
    ...(plundered && !plunderUnknown ? { plundered } : {}),
    buildingsBurned: result.scorch > 0 ? burnBuildings(defender.buildings, result.scorch).burned : {},
    scorchBlocked: result.scorch === 0 && hasAbility(survivors, 'scorch'),
    plunderUnknown,
  };
}

/**
 * Kleinste Flotte aus `available` (z. B. den Schiffen daheim), die auch im ungünstigsten Zufall siegt.
 * Füllt mit den schwächsten Kampfschiffen zuerst auf und nimmt vom letzten Typ nur so viele wie nötig.
 * `sufficient` ist false, wenn alle verfügbaren Angriffsschiffe nicht reichen (dann sind alle in der Flotte).
 */
export function getMinimumFleetForSureWin(
  attacker: CombatProfile,
  defender: CombatProfile,
  available: ShipCounts,
  variance = COMBAT_RANDOM_VARIANCE,
): { fleet: ShipCounts; sufficient: boolean } {
  const lo = 1 - variance;
  const hi = 1 + variance;
  const defensePower = getDefensePower(defender);
  const wins = (power: number) => power * lo > defensePower * hi;
  const types = attackShipTypes(attacker.race).sort((a, b) => SHIPS[a].attack - SHIPS[b].attack || a.localeCompare(b));
  const fleet: ShipCounts = {};
  let power = 0;
  for (const id of types) {
    const have = available[id] ?? 0;
    if (have <= 0) continue;
    const unit = getFleetAttackPower(attacker, { [id]: 1 });
    if (!wins(power + have * unit)) {
      fleet[id] = have;
      power += have * unit;
      continue;
    }
    // kleinste Anzahl dieses Typs, die den Sieg sicher macht (Rundung wie bei extraForSureWin abgesichert)
    let n = Math.min(have, Math.max(1, Math.floor(((defensePower * hi) / lo - power) / unit) + 1));
    while (n > 1 && wins(power + (n - 1) * unit)) n--;
    while (n < have && !wins(power + n * unit)) n++;
    fleet[id] = n;
    return { fleet, sufficient: true };
  }
  return { fleet, sufficient: false };
}

// ---------------------------------------------------------------------------
// Heimkehrende Flotten des Verteidigers (Phase 135)
// ---------------------------------------------------------------------------

/** Tick, zu dem ein jetzt gestarteter Angriff mit `fleet` ankommt. */
export function getAttackArrivalTick(attacker: Pick<Empire, 'race' | 'research'>, fleet: ShipCounts, tick: number): number {
  return tick + getFleetTravelTicks(attacker, fleet);
}

/** Wann eine Flotte des Ziels aus einem Bericht wieder daheim ist (Hinflug: Ankunft beim Ziel plus Rückflug). */
export function getIntelFleetHomeTick(owner: Pick<Empire, 'race' | 'research'>, fleet: IntelFleet): number {
  if (fleet.phase === 'returning') return fleet.arrivalTick;
  return fleet.arrivalTick + (fleet.mission ? SPY_TRAVEL_TICKS : getFleetTravelTicks(owner, fleet.ships));
}

export interface ReturningShips {
  /** Schiffe der Flotten, die bis zur Ankunft daheim sind (höchstens: Verluste unterwegs sind unbekannt) */
  ships: ShipCounts;
  /** Zahl dieser Flotten */
  fleets: number;
  /** Flotten, die erst nach der Ankunft heimkehren */
  later: number;
}

/**
 * Flotten des Verteidigers aus einem vollständigen Bericht, die bis `arrivalTick` (einschließlich: im selben Tick hängt
 * es von der Reihenfolge ab, vorsichtig mitgezählt) wieder daheim sind und dann mitverteidigen.
 */
export function getReturningShips(owner: Pick<Empire, 'race' | 'research'>, fleets: readonly IntelFleet[], arrivalTick: number): ReturningShips {
  let ships: ShipCounts = {};
  let count = 0;
  let later = 0;
  for (const fleet of fleets) {
    if (getIntelFleetHomeTick(owner, fleet) <= arrivalTick) {
      ships = addShips(ships, fleet.ships);
      count++;
    } else later++;
  }
  return { ships, fleets: count, later };
}

/** Profil des Verteidigers mit zusätzlichen Schiffen daheim (z. B. heimkehrenden Flotten). */
export function withExtraShips(profile: CombatProfile, extra: ShipCounts): CombatProfile {
  return { ...profile, ships: addShips(profile.ships, extra) };
}

// ---------------------------------------------------------------------------
// Austauschformat für Aufklärungsberichte
// ---------------------------------------------------------------------------

/** Kennung und Version des Austauschformats; ändert sich das Format, steigt die Version. */
export const INTEL_CODE_TAG = 'QR-INTEL';
export const INTEL_CODE_VERSION = 1;

/** Aufklärungsdaten mit allem, was der Kampfrechner zum Gegner braucht. */
export interface IntelSnapshot extends SpyIntel {
  race: RaceId;
  /** Tick des Berichts, falls bekannt */
  tick?: number;
  /** Ziel-Imperium, falls bekannt */
  targetId?: EmpireId;
}

function pairs<K extends string>(ids: readonly K[], values: Partial<Record<K, number>>): string {
  return ids
    .filter((id) => (values[id] ?? 0) > 0)
    .map((id) => `${id}:${values[id]}`)
    .join(',');
}

/** Kompakter, sprachunabhängiger Textblock eines Aufklärungsberichts (eine Zeile, übersteht den Chat). */
export function formatIntel(intel: IntelSnapshot): string {
  const fields = [
    `v${INTEL_CODE_VERSION}`,
    `race=${intel.race}`,
    ...(intel.targetId !== undefined ? [`target=${intel.targetId}`] : []),
    ...(intel.tick !== undefined ? [`tick=${intel.tick}`] : []),
    `q=${intel.quadrants}`,
    `cr=${intel.resources.credits}`,
    `ti=${intel.resources.titanium}`,
    // Nexium (Phase 89) nur, wenn aufgeklärt (ab Stufe „erweitert“)
    ...(intel.resources.nexium !== undefined ? [`nx=${intel.resources.nexium}`] : []),
    `b=${pairs(BUILDING_IDS, intel.buildings)}`,
    // Nicht aufgeklärte Teile (Phase 63) fehlen im Code
    ...(intel.ships ? [`s=${pairs(SHIP_TYPE_IDS, intel.ships)}`] : []),
    ...(intel.research ? [`r=${pairs(RESEARCH_IDS, intel.research)}`] : []),
    // Ausbaustufen (Phase 146) nur, wenn ausgebaut
    ...(hasBuildingLevels(intel.buildingLevels) ? [`lv=${pairs(UPGRADABLE_BUILDING_IDS, intel.buildingLevels)}`] : []),
  ];
  return `[${INTEL_CODE_TAG} ${fields.join(' ')}]`;
}

// ---------------------------------------------------------------------------
// Kurzer Aufklärungs-Code, Version 2 (0.99.0)
// ---------------------------------------------------------------------------

/**
 * Vorsilbe des kurzen Codes. Der ganze Code besteht nur aus Buchstaben, Ziffern und `_`: Die zählen in allen Browsern
 * zum Wort, ein Doppelklick markiert also den ganzen Code (bei v1 nur ein Stück zwischen Leerzeichen und Satzzeichen).
 *
 * Aufbau: `QRINTEL2_<rasse>_<tick>_<ziel>_<quadranten>_<credits>_<titanium>_<nexium>_<gebäude>_<schiffe>_<forschung>`
 * - Zahlen zur Basis 36 (Ziffern und Kleinbuchstaben); fehlende Angaben (Tick, Ziel, Nexium) bleiben leer.
 * - Ziel: Nummer des Imperiums (`empire-07` → `7`), andere IDs entfallen.
 * - Listen: je Eintrag ungleich 0 die Position in INTEL_CODE_ORDER als Großbuchstaben (A = 0, Z = 25, BA = 26, …),
 *   direkt gefolgt von der Anzahl zur Basis 36, z. B. `A5Dc` = Position 0 → 5, Position 3 → 12.
 *   Leer = keine; `x` = nicht aufgeklärt (nur Schiffe und Forschung, Phase 63).
 * - Phase 146: optional ein elftes Feld mit den Ausbaustufen über 1 (Liste wie bei den Gebäuden); ältere Leser ignorieren es.
 */
export const INTEL_CODE_V2_PREFIX = 'QRINTEL2';
/** Vorsilbe ohne Version: erkennt auch Codes künftiger Versionen (dann UNSUPPORTED_VERSION) */
const INTEL_CODE_WORD = /(?<![A-Za-z0-9_])QRINTEL(\d+)_[A-Za-z0-9_]*/;
/** Felder nach der Vorsilbe */
const V2_FIELDS = 10;
/** Kennzeichen „nicht aufgeklärt“ für Schiffe und Forschung */
const V2_UNSCOUTED = 'x';
const V2_ALPHABET_SIZE = 26;
const V2_BASE = 36;
const FIRST_UPPER = 'A'.charCodeAt(0);

function v2Position(index: number): string {
  let rest = index;
  let out = '';
  do {
    out = String.fromCharCode(FIRST_UPPER + (rest % V2_ALPHABET_SIZE)) + out;
    rest = Math.floor(rest / V2_ALPHABET_SIZE);
  } while (rest > 0);
  return out;
}

function v2List(order: readonly string[], values: Partial<Record<string, number>>): string {
  return order
    .map((id, i) => ((values[id] ?? 0) > 0 ? `${v2Position(i)}${(values[id] ?? 0).toString(V2_BASE)}` : ''))
    .join('');
}

const EMPIRE_NUMBER = /^empire-(\d+)$/;

/** Kurzer Aufklärungs-Code (Version 2): ein einziges „Wort“, per Doppelklick ganz markierbar. */
export function formatIntelCode(intel: IntelSnapshot): string {
  const target = intel.targetId === undefined ? null : EMPIRE_NUMBER.exec(intel.targetId);
  const n = (value: number) => value.toString(V2_BASE);
  return [
    INTEL_CODE_V2_PREFIX,
    intel.race,
    intel.tick !== undefined ? n(intel.tick) : '',
    target ? n(Number(target[1])) : '',
    n(intel.quadrants),
    n(intel.resources.credits),
    n(intel.resources.titanium),
    intel.resources.nexium !== undefined ? n(intel.resources.nexium) : '',
    v2List(INTEL_CODE_ORDER.buildings, intel.buildings),
    intel.ships ? v2List(INTEL_CODE_ORDER.ships, intel.ships) : V2_UNSCOUTED,
    intel.research ? v2List(INTEL_CODE_ORDER.research, intel.research) : V2_UNSCOUTED,
    ...(hasBuildingLevels(intel.buildingLevels) ? [v2List(INTEL_CODE_ORDER.buildings, intel.buildingLevels)] : []),
  ].join('_');
}

function parseBase36(text: string): number | null {
  if (!/^[0-9a-z]{1,8}$/.test(text)) return null;
  const value = Number.parseInt(text, V2_BASE);
  return value <= MAX_COUNT ? value : null;
}

/** Liest eine Liste `A5Dc…` gegen die feste Reihenfolge; Positionen jenseits der Liste (neuere Version) landen in `unknown`. */
function parseV2List(text: string, order: readonly string[], kind: string, unknown: string[]): Record<string, number> | null {
  const result: Record<string, number> = {};
  if (!/^([A-Z]+[0-9a-z]+)*$/.test(text)) return null;
  for (const [, pos, value] of text.matchAll(/([A-Z]+)([0-9a-z]+)/g)) {
    let index = 0;
    for (const ch of pos!) index = index * V2_ALPHABET_SIZE + (ch.charCodeAt(0) - FIRST_UPPER);
    const count = parseBase36(value!);
    if (count === null) return null;
    const id = order[index];
    if (id === undefined) unknown.push(`${kind}#${index}`);
    else result[id] = count;
  }
  return result;
}

function parseIntelCode(code: string): ParseIntelResult {
  const [, ...fields] = code.split('_');
  if (fields.length < V2_FIELDS) return { ok: false, reason: 'INVALID' };
  const [race, tick, target, q, cr, ti, nx, b, s, r, lv] = fields as [string, string, string, string, string, string, string, string, string, string, string?];
  if (!(RACE_IDS as readonly string[]).includes(race)) return { ok: false, reason: 'INVALID' };
  const quadrants = parseBase36(q);
  const credits = parseBase36(cr);
  const titanium = parseBase36(ti);
  const nexium = nx === '' ? undefined : parseBase36(nx);
  const tickValue = tick === '' ? undefined : parseBase36(tick);
  const targetNumber = target === '' ? undefined : parseBase36(target);
  if (quadrants === null || credits === null || titanium === null || nexium === null || tickValue === null || targetNumber === null) {
    return { ok: false, reason: 'INVALID' };
  }
  const unknown: string[] = [];
  const buildingCounts = parseV2List(b, INTEL_CODE_ORDER.buildings, 'b', unknown);
  const shipCounts = s === V2_UNSCOUTED ? undefined : parseV2List(s, INTEL_CODE_ORDER.ships, 's', unknown);
  const researchCounts = r === V2_UNSCOUTED ? undefined : parseV2List(r, INTEL_CODE_ORDER.research, 'r', unknown);
  const levelCounts = lv === undefined || lv === '' ? undefined : parseV2List(lv, INTEL_CODE_ORDER.buildings, 'lv', unknown);
  if (!buildingCounts || shipCounts === null || researchCounts === null || levelCounts === null) return { ok: false, reason: 'INVALID' };

  const buildings = Object.fromEntries(BUILDING_IDS.map((id) => [id, buildingCounts[id] ?? 0])) as Record<BuildingId, number>;
  const intel: IntelSnapshot = { race: race as RaceId, quadrants, resources: { credits, titanium, ...(nexium !== undefined ? { nexium } : {}) }, buildings };
  if (levelCounts) intel.buildingLevels = toBuildingLevels(levelCounts);
  if (shipCounts) {
    const ships: ShipCounts = {};
    for (const id of SHIP_TYPE_IDS) if ((shipCounts[id] ?? 0) > 0) ships[id] = shipCounts[id]!;
    intel.ships = ships;
  }
  if (researchCounts) intel.research = Object.fromEntries(RESEARCH_IDS.map((id) => [id, researchCounts[id] ?? 0])) as Record<ResearchId, number>;
  if (tickValue !== undefined) intel.tick = tickValue;
  if (targetNumber !== undefined && targetNumber > 0) intel.targetId = `empire-${String(targetNumber).padStart(2, '0')}`;
  return { ok: true, intel, unknown };
}

/** Ausbaustufen aus einem eingelesenen Code: nur ausbaubare Typen mit gültiger Stufe über 1 (Phase 146). */
function toBuildingLevels(values: Partial<Record<string, number>>): Partial<Record<UpgradableBuildingId, number>> {
  const levels: Partial<Record<UpgradableBuildingId, number>> = {};
  for (const id of UPGRADABLE_BUILDING_IDS) {
    const level = values[id];
    if (level !== undefined && level > 1 && level <= BUILDING_MAX_LEVEL) levels[id] = level;
  }
  return levels;
}

export type ParseIntelResult =
  | { ok: true; intel: IntelSnapshot; /** unbekannte IDs (z. B. aus einer neueren Version), ignoriert */ unknown: string[] }
  | { ok: false; reason: 'NOT_FOUND' | 'UNSUPPORTED_VERSION' | 'INVALID' };

const MAX_COUNT = 1e12;

function parseCount(text: string): number | null {
  if (!/^\d{1,13}$/.test(text)) return null;
  const n = Number(text);
  return n <= MAX_COUNT ? n : null;
}

/** Liest Paare `id:zahl,…` in eine Liste bekannter IDs; Unbekanntes landet in `unknown`. */
function parsePairs<K extends string>(text: string, ids: readonly K[], unknown: string[]): Partial<Record<K, number>> | null {
  const result: Partial<Record<K, number>> = {};
  if (text === '') return result;
  for (const part of text.split(',')) {
    const [id, value, ...rest] = part.split(':');
    const n = value === undefined ? null : parseCount(value);
    if (id === undefined || n === null || rest.length > 0) return null;
    if ((ids as readonly string[]).includes(id)) result[id as K] = n;
    else unknown.push(id);
  }
  return result;
}

/**
 * Findet einen mit `formatIntel` erzeugten Block in beliebigem Text (z. B. aus dem Chat kopiert)
 * und liest ihn ein. Fehlende Gebäude zählen als 0; fehlen die Felder für Schiffe oder Forschung ganz,
 * waren sie nicht aufgeklärt (Phase 63), ein leeres Feld heißt dagegen „keine“.
 */
export function parseIntel(text: string): ParseIntelResult {
  // 0.99.0: kurzer Code (Version 2) zuerst; die lange Form v1 bleibt lesbar
  const short = INTEL_CODE_WORD.exec(text);
  if (short) return `QRINTEL${short[1]}` === INTEL_CODE_V2_PREFIX ? parseIntelCode(short[0]) : { ok: false, reason: 'UNSUPPORTED_VERSION' };
  const match = new RegExp(`\\[\\s*${INTEL_CODE_TAG}\\s+([^\\]]*)\\]`).exec(text);
  if (!match) return { ok: false, reason: 'NOT_FOUND' };
  const fields = new Map<string, string>();
  const tokens = match[1]!.trim().split(/\s+/);
  const version = tokens.shift();
  if (version !== `v${INTEL_CODE_VERSION}`) return { ok: false, reason: 'UNSUPPORTED_VERSION' };
  for (const token of tokens) {
    const eq = token.indexOf('=');
    if (eq <= 0) return { ok: false, reason: 'INVALID' };
    fields.set(token.slice(0, eq), token.slice(eq + 1));
  }

  const race = fields.get('race');
  if (race === undefined || !(RACE_IDS as readonly string[]).includes(race)) return { ok: false, reason: 'INVALID' };
  const quadrants = parseCount(fields.get('q') ?? '');
  const credits = parseCount(fields.get('cr') ?? '0');
  const titanium = parseCount(fields.get('ti') ?? '0');
  const nxText = fields.get('nx');
  const nexium = nxText === undefined ? undefined : parseCount(nxText);
  if (quadrants === null || credits === null || titanium === null || nexium === null) return { ok: false, reason: 'INVALID' };

  const unknown: string[] = [];
  const b = parsePairs<BuildingId>(fields.get('b') ?? '', BUILDING_IDS, unknown);
  const sText = fields.get('s');
  const rText = fields.get('r');
  const s = sText === undefined ? undefined : parsePairs<ShipTypeId>(sText, SHIP_TYPE_IDS, unknown);
  const r = rText === undefined ? undefined : parsePairs<ResearchId>(rText, RESEARCH_IDS, unknown);
  const lvText = fields.get('lv');
  const lv = lvText === undefined ? undefined : parsePairs<BuildingId>(lvText, BUILDING_IDS, unknown);
  if (!b || s === null || r === null || lv === null) return { ok: false, reason: 'INVALID' };

  const buildings = Object.fromEntries(BUILDING_IDS.map((id) => [id, b[id] ?? 0])) as Record<BuildingId, number>;
  const intel: IntelSnapshot = { race: race as RaceId, quadrants, resources: { credits, titanium, ...(nexium !== undefined ? { nexium } : {}) }, buildings };
  if (lv) intel.buildingLevels = toBuildingLevels(lv);
  if (s) {
    const ships: ShipCounts = {};
    for (const id of SHIP_TYPE_IDS) if ((s[id] ?? 0) > 0) ships[id] = s[id]!;
    intel.ships = ships;
  }
  if (r) intel.research = Object.fromEntries(RESEARCH_IDS.map((id) => [id, r[id] ?? 0])) as Record<ResearchId, number>;
  const tick = fields.get('tick');
  if (tick !== undefined) {
    const t = parseCount(tick);
    if (t === null) return { ok: false, reason: 'INVALID' };
    intel.tick = t;
  }
  const target = fields.get('target');
  if (target !== undefined) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(target)) return { ok: false, reason: 'INVALID' };
    intel.targetId = target;
  }
  return { ok: true, intel, unknown };
}

/** Kampfprofil aus Aufklärungsdaten (für den Rechner); nicht aufgeklärte Schiffe und Forschung zählen als 0. */
export function intelToProfile(intel: IntelSnapshot): CombatProfile {
  return {
    race: intel.race,
    quadrants: intel.quadrants,
    ships: { ...(intel.ships ?? {}) },
    buildings: { ...intel.buildings },
    ...(intel.buildingLevels ? { buildingLevels: { ...intel.buildingLevels } } : {}),
    // Berichte vor Phase 51 kennen nicht alle Forschungen
    research: { ...emptyCombatProfile(intel.race).research, ...intel.research },
  };
}

/** Leeres Profil einer Rasse (Startwert für die manuelle Eingabe). */
export function emptyCombatProfile(race: RaceId): CombatProfile {
  return {
    race,
    quadrants: 0,
    ships: {},
    buildings: Object.fromEntries(BUILDING_IDS.map((id) => [id, 0])) as Record<BuildingId, number>,
    research: Object.fromEntries(RESEARCH_IDS.map((id) => [id, 0])) as Record<ResearchId, number>,
  };
}

/** Ob die Rasse existiert (für Eingaben von außen). */
export function isRaceId(value: string): value is RaceId {
  return Object.prototype.hasOwnProperty.call(RACES, value);
}
