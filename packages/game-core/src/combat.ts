/**
 * Kampfauflösung: Angriffs-/Verteidigungskraft, Verluste und Eroberung.
 * Rein funktional; Zufall ausschließlich über den PRNG im GameState.
 */
import {
  BUILDING_IDS,
  COMBAT_FORCE_TIERS,
  COMBAT_RANDOM_VARIANCE,
  REPORT_LUCK_DECIMALS,
  CONQUEST_MAX_SHARE_OF_OWN,
  CONQUEST_RATE,
  LOSER_BASE_LOSS_RATE,
  LOSER_LOSS_RATIO_CAP,
  MARKET_BASE_PRICE,
  MIN_EMPIRE_QUADRANTS,
  QUADRANT_BASE_DEFENSE,
  RACES,
  RESEARCH,
  SHIP_TYPE_IDS,
  SHIPS,
  WINNER_BASE_LOSS_RATE,
} from './constants';
import { clamp, floorSafe, roundSafe } from './math';
import { getExposedResources, getFreeQuadrants, getHangarShelter, getScoutStationBonus, getShipCapacity, getUsedCapacity } from './modifiers';
import { getEmpireScore, getSiegeLossFactor, getSiegeStatus, getSizeProtectionFactor, recordLostDefense } from './protection';
import { addResources } from './resources';
import { nextFloat, type RngState } from './rng';
import { addShips, countShips, sumShips } from './ships';
import { burnBuildings, getAssimilatedShips, getCapacityUse, getCommandBonus, getPlunder, getRecoveredShips, getScorchCount } from './specialShips';
import { destroySpyActions } from './spyActions';
import { updateEmpire } from './state';
import { getResearchEffect } from './research';
import type { BuildingId, CombatBreakdown, CombatForceTier, FullCombatBreakdown, CombatProfile, CombatReport, Empire, EmpireId, GameState, PowerBreakdown, Resources, ShipCounts, ShipTypeId } from './types';

// ---------------------------------------------------------------------------
// Kampfkraft
// ---------------------------------------------------------------------------

/** Einzelne Boni auf eine Kampfkraft als Anteil (0,1 = +10 %). */
export interface PowerBonusParts {
  research: number;
  scouts: number;
  /** Leitsterne der Schiffsgruppe (Phase 92) */
  command: number;
}

/** Boni auf den Angriff: Waffentechnologie, Späher-Stationen (Rassenstärke steckt seit Phase 75 in den Schiffswerten). */
export function getAttackBonusParts(empire: CombatProfile, ships: ShipCounts = {}): PowerBonusParts {
  return {
    research: RESEARCH.weaponTech.effectPerLevel * empire.research.weaponTech,
    scouts: getScoutStationBonus(empire),
    command: getCommandBonus(ships),
  };
}

/** Boni auf die Verteidigung: Verteidigungsgürtel, Späher-Stationen. */
export function getDefenseBonusParts(empire: CombatProfile): PowerBonusParts {
  return {
    research: RESEARCH.defenseBelt.effectPerLevel * empire.research.defenseBelt,
    scouts: getScoutStationBonus(empire),
    command: getCommandBonus(empire.ships),
  };
}

const multiplierOf = (p: PowerBonusParts) => (1 + p.research) * (1 + p.scouts) * (1 + p.command);

/** Multiplikator auf den Angriff: Waffentechnologie × Späher-Stationen. */
export function getAttackMultiplier(empire: CombatProfile, ships: ShipCounts = {}): number {
  return multiplierOf(getAttackBonusParts(empire, ships));
}

/** Multiplikator auf die Verteidigung: Verteidigungsgürtel × Späher-Stationen. */
export function getDefenseMultiplier(empire: CombatProfile): number {
  return multiplierOf(getDefenseBonusParts(empire));
}

/** Angriff der Schiffe einer Auswahl vor Boni. */
function getRawAttack(ships: ShipCounts): number {
  return sumShips(ships, (id) => SHIPS[id].attack);
}

/** Verteidigung der Heimatschiffe vor Boni. */
function getRawShipDefense(empire: CombatProfile): number {
  return sumShips(empire.ships, (id) => SHIPS[id].defense);
}

/** Angriffskraft einer Schiffsauswahl des Imperiums (ohne Zufall). */
export function getFleetAttackPower(empire: CombatProfile, ships: ShipCounts): number {
  return getRawAttack(ships) * getAttackMultiplier(empire, ships);
}

/** Grundverteidigung je Quadrant: Grundwert + Planetare Bollwerke (Phase 58). */
export function getQuadrantBaseDefense(empire: Pick<CombatProfile, 'research'>): number {
  return QUADRANT_BASE_DEFENSE + getResearchEffect(empire, 'planetaryBulwarks');
}

/** Verteidigungskraft des Heimatsektors (Heimatschiffe + Grundverteidigung, ohne Zufall). */
export function getDefensePower(empire: CombatProfile): number {
  return (empire.quadrants * getQuadrantBaseDefense(empire) + getRawShipDefense(empire)) * getDefenseMultiplier(empire);
}

/** Verhältnis der stärkeren zur schwächeren Kraft (≥ 1); ohne Gegenkraft Infinity. */
export function getForceRatio(attackPower: number, defensePower: number): number {
  const strong = Math.max(attackPower, defensePower);
  const weak = Math.min(attackPower, defensePower);
  if (strong <= 0) return 1;
  return weak > 0 ? strong / weak : Infinity;
}

/**
 * Aufschlüsselung der Kräfte aus Sicht einer Seite (Phase 49): Die eigene Seite sieht ihre Boni einzeln
 * und ihre Verlustquote. Der Verteidiger sieht vom Angriff Schiffe, Boni zusammen und Glück; der Angreifer sieht
 * von der Verteidigung nichts (Phase 65, dafür die Stufe im Bericht, siehe combatReportFor).
 */
export function combatBreakdownFor(role: 'attacker' | 'defender', full: CombatBreakdown): CombatBreakdown {
  const hide = ({ ships, base, bonus, luck }: PowerBreakdown): PowerBreakdown => ({ ships, base, bonus, luck });
  return role === 'attacker' ? { attack: full.attack } : { attack: hide(full.attack), ...(full.defense ? { defense: full.defense } : {}) };
}

/**
 * Stufe des Kräfteverhältnisses Angriff ÷ Verteidigung (Phase 65, Grenzen in COMBAT_FORCE_TIERS). Die Stufen ab 1
 * gelten nur für einen Sieg (Angriff echt größer), sodass die Stufe immer zum Ausgang passt – auch wenn die gerundeten
 * Kräfte im Bericht gleich sind (dann die schwächste Stufe der Seite).
 */
export function getCombatForceTier(attackPower: number, defensePower: number, won = attackPower > defensePower): CombatForceTier {
  const ratio = defensePower > 0 ? attackPower / defensePower : Number.POSITIVE_INFINITY;
  const match = COMBAT_FORCE_TIERS.find((t) => t.minRatio >= 1 === won && ratio >= t.minRatio);
  return match ? match.tier : won ? 'slightlySuperior' : 'farInferior';
}

/** Spanne des Verhältnisses Angriff ÷ Verteidigung einer Stufe: [min, max), max = Untergrenze der nächsthöheren Stufe. */
export function getCombatForceTierRange(tier: CombatForceTier): { min: number; max: number } {
  const i = COMBAT_FORCE_TIERS.findIndex((t) => t.tier === tier);
  return { min: COMBAT_FORCE_TIERS[i]!.minRatio, max: i > 0 ? COMBAT_FORCE_TIERS[i - 1]!.minRatio : Number.POSITIVE_INFINITY };
}

/**
 * Kampfbericht aus Sicht einer Seite. Der Angreifer sieht statt der Verteidigungskraft nur die Stufe des
 * Kräfteverhältnisses (Phase 65) und nicht, wie viele Schiffe Untergrundhangars gerettet haben (Phase 110).
 * Der Verteidiger eines getarnten Angriffs (Phase 83) sieht weder den Angreifer noch – seit Phase 110 – dessen
 * Verluste nach Schiffstyp (nur die Summe) oder die Rassenboni der Angreiferseite.
 * Idempotent; gilt auch für ältere gespeicherte Berichte (siehe toViewEvent).
 */
export function combatReportFor(role: 'attacker' | 'defender', report: CombatReport): CombatReport {
  if (role === 'defender') {
    if (!report.cloaked || report.attackerLossesTotal !== undefined) return report;
    const { attackerRecycled, attackerSalvaged, attackerRecovered, attackerAssimilated, ...rest } = report;
    return { ...rest, attackerId: null, attackerLosses: {}, attackerLossesTotal: countShips(report.attackerLosses) };
  }
  const { defensePower, defenderSheltered, ...rest } = report;
  return defensePower === undefined
    ? rest
    : { ...rest, forceTier: getCombatForceTier(report.attackPower, defensePower, report.attackerWon) };
}

/** Muss der gespeicherte Bericht für die Sicht dieser Seite noch gefiltert werden? */
export function needsCombatReportFilter(role: 'attacker' | 'defender', report: CombatReport): boolean {
  return role === 'attacker'
    ? report.defensePower !== undefined || report.defenderSheltered !== undefined
    : report.cloaked === true && report.attackerLossesTotal === undefined;
}

// ---------------------------------------------------------------------------
// Verluste
// ---------------------------------------------------------------------------

/** Faktor auf eigene Kampfverluste: Rasse × Verstärkte Schilde (nie negativ). */
export function getLossModifier(empire: CombatProfile): number {
  return Math.max(
    0,
    (1 + RACES[empire.race].modifiers.combatLosses) *
      (1 - RESEARCH.reinforcedShields.effectPerLevel * empire.research.reinforcedShields),
  );
}

/**
 * Basis-Verlustraten aus dem Kräfteverhältnis (vor Modifikatoren).
 * Sieger: sinkt mit Überlegenheit. Verlierer: steigt mit Unterlegenheit (gedeckelt).
 */
export function getBaseLossRates(winnerPower: number, loserPower: number): { winner: number; loser: number } {
  if (winnerPower <= 0) return { winner: 0, loser: 0 };
  const ratio = loserPower > 0 ? winnerPower / loserPower : LOSER_LOSS_RATIO_CAP;
  return {
    winner: WINNER_BASE_LOSS_RATE * (loserPower / winnerPower),
    loser: LOSER_BASE_LOSS_RATE * Math.min(ratio, LOSER_LOSS_RATIO_CAP),
  };
}

/** Wert der Schiffe einer Liste für das Recycling: Credits + Titanium × Grundkurs des Markts (Grundkosten). */
export function getShipsValue(ships: ShipCounts): number {
  return sumShips(ships, (id) => SHIPS[id].costCredits + SHIPS[id].costTitanium * MARKET_BASE_PRICE);
}

/** Anteil am Titanium eigener zerstörter Kampfschiffe, den Bergungsteams zurückholen (Phase 58). */
export function getSalvageRate(empire: Pick<CombatProfile, 'research'>): number {
  return clamp(getResearchEffect(empire, 'salvageTeams'), 0, 1);
}

/** Titanium aus der Bergung: Anteil an den Titanium-Grundkosten der eigenen zerstörten Schiffe (abgerundet). */
export function getSalvagedTitanium(empire: Pick<CombatProfile, 'research'>, ownLosses: ShipCounts): number {
  const rate = getSalvageRate(empire);
  if (rate <= 0) return 0;
  return floorSafe(sumShips(ownLosses, (id) => SHIPS[id].costTitanium) * rate);
}

/** Credits aus Recycling für ein Imperium: Anteil am Wert aller zerstörten Schiffe (abgerundet). */
export function getRecycledCredits(empire: Pick<Empire, 'race'>, destroyedValue: number): number {
  return floorSafe(destroyedValue * RACES[empire.race].modifiers.recycling);
}

/**
 * Wendet eine Verlustrate auf die Kampfschiffe einer Liste an (Spionageschiffe bleiben unberührt).
 * Mit `rng` (echter Kampf, Phase 74) wird je Schiffstyp zufällig gerundet: Der Bruchteil von Anzahl × Rate ist die
 * Wahrscheinlichkeit für ein zusätzliches verlorenes Schiff. Im Mittel entsprechen die Verluste so genau der Rate,
 * Kleinstflotten greifen im Mittel nicht verlustfrei an und gehen nicht mehr sicher ganz verloren (vorher rundete der
 * Verlierer je Typ auf). Ohne `rng` (Kampfrechner) wird kaufmännisch gerundet, der erwartete Wert.
 */
export function applyCombatLosses(
  ships: ShipCounts,
  rate: number,
  rng?: RngState,
): { survivors: ShipCounts; losses: ShipCounts; rng?: RngState } {
  const r = clamp(rate, 0, 1);
  const survivors: ShipCounts = {};
  const losses: ShipCounts = {};
  let state = rng;
  for (const id of SHIP_TYPE_IDS) {
    const count = ships[id] ?? 0;
    if (count === 0) continue;
    let lost = 0;
    if (SHIPS[id].kind === 'combat') {
      const exact = count * r;
      if (state === undefined) lost = roundSafe(exact);
      else {
        lost = floorSafe(exact);
        if (exact > lost) {
          const [roll, after] = nextFloat(state);
          state = after;
          if (roll < exact - lost) lost += 1;
        }
      }
      lost = Math.min(count, lost);
    }
    if (lost > 0) losses[id] = lost;
    if (count - lost > 0) survivors[id] = count - lost;
  }
  return state === undefined ? { survivors, losses } : { survivors, losses, rng: state };
}

/**
 * Untergrundhangars bewahren bis zu `shelter` verlorene Kampfschiffe vor der Zerstörung – die wertvollsten
 * zuerst (Wert wie beim Recycling). Gibt das angepasste Ergebnis und die Zahl der geretteten Schiffe zurück.
 */
export function shelterLosses(
  result: { survivors: ShipCounts; losses: ShipCounts },
  shelter: number,
): { survivors: ShipCounts; losses: ShipCounts; sheltered: number } {
  let budget = Math.max(0, shelter);
  if (budget === 0) return { ...result, sheltered: 0 };
  const unitValue = (id: ShipTypeId) => getShipsValue({ [id]: 1 });
  const lostTypes = SHIP_TYPE_IDS.filter((id) => (result.losses[id] ?? 0) > 0).sort((a, b) => unitValue(b) - unitValue(a));
  const survivors: ShipCounts = { ...result.survivors };
  const losses: ShipCounts = { ...result.losses };
  let sheltered = 0;
  for (const id of lostTypes) {
    if (budget <= 0) break;
    const saved = Math.min(budget, losses[id] ?? 0);
    budget -= saved;
    sheltered += saved;
    survivors[id] = (survivors[id] ?? 0) + saved;
    const left = (losses[id] ?? 0) - saved;
    if (left > 0) losses[id] = left;
    else delete losses[id];
  }
  return { survivors, losses, sheltered };
}

// ---------------------------------------------------------------------------
// Eroberung
// ---------------------------------------------------------------------------

/** Anteil der Quadranten des Verteidigers, den ein Sieg erobert (vor Rasse, Angriffs-Status und Größenschutz). */
export function getConquestRate(attacker: Pick<CombatProfile, 'research'>): number {
  return CONQUEST_RATE + getResearchEffect(attacker, 'invasionDoctrine');
}

/**
 * Anzahl eroberter Quadranten bei einem Sieg (Verteidiger behält mind. MIN_EMPIRE_QUADRANTS).
 * `siegeFactor` ist der Faktor aus dem Angriffs-Status des Verteidigers; mindestens 1 Quadrant bleibt.
 * Höchstens CONQUEST_MAX_SHARE_OF_OWN der eigenen Quadranten des Angreifers (Phase 47).
 */
export function getConquestCount(attacker: Pick<Empire, 'race' | 'quadrants' | 'research'>, defender: Pick<Empire, 'quadrants'>, siegeFactor = 1): number {
  const available = defender.quadrants - MIN_EMPIRE_QUADRANTS;
  if (available <= 0) return 0;
  const base = floorSafe(
    defender.quadrants * getConquestRate(attacker) * (1 + RACES[attacker.race].modifiers.conqueredQuadrants) * siegeFactor,
  );
  const cap = floorSafe(attacker.quadrants * CONQUEST_MAX_SHARE_OF_OWN);
  return Math.min(available, cap, Math.max(1, base));
}

/**
 * Entfernt `count` Quadranten: zuerst freie, dann laufende Bauaufträge (neueste zuerst),
 * dann Gebäude (größter Bestand zuerst, bei Gleichstand in BUILDING_IDS-Reihenfolge).
 */
export function removeQuadrants(empire: Empire, count: number): Empire {
  let remaining = Math.min(count, empire.quadrants);
  const removedTotal = remaining;

  remaining -= Math.min(Math.max(0, getFreeQuadrants(empire)), remaining);

  const buildQueue = empire.buildQueue.map((o) => ({ ...o }));
  for (let i = buildQueue.length - 1; i >= 0 && remaining > 0; i--) {
    const order = buildQueue[i]!;
    const cut = Math.min(order.count, remaining);
    order.count -= cut;
    remaining -= cut;
  }

  const buildings = { ...empire.buildings };
  while (remaining > 0) {
    let largest = BUILDING_IDS[0]!;
    for (const id of BUILDING_IDS) if (buildings[id] > buildings[largest]) largest = id;
    if (buildings[largest] === 0) break;
    buildings[largest] -= 1;
    remaining -= 1;
  }

  return {
    ...empire,
    quadrants: empire.quadrants - removedTotal,
    buildQueue: buildQueue.filter((o) => o.count > 0),
    buildings,
  };
}

// ---------------------------------------------------------------------------
// Kampf
// ---------------------------------------------------------------------------

/** Ergebnis eines Kampfs bei feststehenden Kräften (ohne Änderung am Spielstand). */
export interface BattleSettlement {
  attackerWon: boolean;
  /** Verlustquoten beider Seiten (vor Rundung und Untergrundhangars) */
  attackerRate: number;
  defenderRate: number;
  attackerResult: { survivors: ShipCounts; losses: ShipCounts };
  defenderResult: { survivors: ShipCounts; losses: ShipCounts; sheltered: number };
  quadrantsConquered: number;
  attackerRecycled: number;
  defenderRecycled: number;
  /** Titanium der Bergungsteams aus den eigenen Verlusten (Phase 58) */
  attackerSalvaged: number;
  defenderSalvaged: number;
  /** PRNG nach der Zufallsrundung der Verluste; nur, wenn settleBattle einen bekommen hat (Phase 74) */
  rng?: RngState;
}

/**
 * Verluste, Eroberung und Recycling eines Kampfs bei feststehenden Kräften (Zufall schon eingerechnet).
 * Gemeinsame Grundlage für den echten Kampf und den Kampfrechner. `siegeFactor` (Angriffs-Status) und `sizeFactor`
 * (Größenschutz, Phase 46) senken die Schiffsverluste und die Eroberung des Verteidigers. Mit `rng` werden die Verluste
 * zufällig gerundet (echter Kampf), ohne kaufmännisch (Kampfrechner, erwarteter Wert).
 */
export function settleBattle(
  attacker: CombatProfile,
  defender: CombatProfile,
  fleetShips: ShipCounts,
  attackPower: number,
  defensePower: number,
  siegeFactor: number,
  sizeFactor = 1,
  rng?: RngState,
  cloaked = false,
): BattleSettlement {
  const defenderFactor = siegeFactor * sizeFactor;
  const attackerWon = attackPower > defensePower;
  const base = attackerWon ? getBaseLossRates(attackPower, defensePower) : getBaseLossRates(defensePower, attackPower);
  // Eigene Verluste: Rasse und Schilde; dazu der Bonus des Gegners auf gegnerische Verluste.
  // Ein getarnter Angriff (Phase 83) bleibt bei einem Sieg ohne eigene Verluste.
  const attackerRate =
    cloaked && attackerWon
      ? 0
      : (attackerWon ? base.winner : base.loser) * getLossModifier(attacker) * (1 + RACES[defender.race].modifiers.enemyLosses);
  const defenderRate =
    (attackerWon ? base.loser : base.winner) *
    getLossModifier(defender) *
    (1 + RACES[attacker.race].modifiers.enemyLosses) *
    defenderFactor;

  const { rng: rngAfterAttacker, ...attackerResult } = applyCombatLosses(fleetShips, attackerRate, rng);
  const { rng: rngAfter, ...defenderLosses } = applyCombatLosses(defender.ships, defenderRate, rngAfterAttacker);
  // Untergrundhangars schützen Schiffe daheim – sie wirken nach allen anderen Faktoren
  const defenderResult = shelterLosses(defenderLosses, getHangarShelter(defender));
  const quadrantsConquered = attackerWon ? getConquestCount(attacker, defender, defenderFactor) : 0;

  const destroyedValue = getShipsValue(attackerResult.losses) + getShipsValue(defenderResult.losses);
  return {
    attackerWon,
    attackerRate: clamp(attackerRate, 0, 1),
    defenderRate: clamp(defenderRate, 0, 1),
    attackerResult,
    defenderResult,
    quadrantsConquered,
    attackerRecycled: getRecycledCredits(attacker, destroyedValue),
    defenderRecycled: getRecycledCredits(defender, destroyedValue),
    attackerSalvaged: getSalvagedTitanium(attacker, attackerResult.losses),
    defenderSalvaged: getSalvagedTitanium(defender, defenderResult.losses),
    ...(rngAfter === undefined ? {} : { rng: rngAfter }),
  };
}

/** Wirkung der Spezialschiffe nach dem Kampf (Phase 93); gemeinsame Grundlage für Kampf und Kampfrechner (Phase 103). */
export interface BattleAftermath {
  /** Von den Bergungsträgern der Siegerseite zurückgeholte eigene Schiffe */
  recovered: ShipCounts;
  /** Von den Assimilatoren der Siegerseite übernommene Schiffe */
  assimilated: ShipCounts;
  /** Beute der Hortplünderer (nur bei einem Sieg des Angreifers) */
  plundered?: Resources;
  /** Zahl der Einrichtungen, die die Glutbomber zerstören (nur bei einem Sieg des Angreifers) */
  scorch: number;
}

/**
 * Fähigkeiten der Spezialschiffe nach dem Kampf: wirken nur für die Siegerseite und nur mit überlebenden Schiffen.
 * `attackerFree`/`defenderFree` ist die freie Kapazität vor dem Kampf (die angreifende Flotte zählt dabei als belegt);
 * die eigenen Verluste werden frei. `exposed` sind die ungeschützten Vorräte des Verteidigers.
 */
export function getBattleAftermath(
  settlement: Pick<BattleSettlement, 'attackerWon' | 'attackerResult' | 'defenderResult'>,
  attackerFree: number,
  defenderFree: number,
  exposed: Resources,
  attackerScore: number,
  defenderScore: number,
): BattleAftermath {
  const { attackerWon, attackerResult, defenderResult } = settlement;
  const winnerSurvivors = attackerWon ? attackerResult.survivors : defenderResult.survivors;
  const recovered = getRecoveredShips(winnerSurvivors, attackerWon ? attackerResult.losses : defenderResult.losses);
  const assimilated = attackerWon
    ? getAssimilatedShips(winnerSurvivors, defenderResult.losses, attackerFree + getCapacityUse(attackerResult.losses) - getCapacityUse(recovered))
    : getAssimilatedShips(winnerSurvivors, attackerResult.losses, defenderFree + getCapacityUse(defenderResult.losses) - getCapacityUse(recovered));
  const plundered = attackerWon ? getPlunder(attackerResult.survivors, exposed, MARKET_BASE_PRICE) : undefined;
  const scorch = attackerWon ? getScorchCount(attackerResult.survivors, attackerScore, defenderScore) : 0;
  return { recovered, assimilated, ...(plundered ? { plundered } : {}), scorch };
}

export interface BattleOutcome {
  state: GameState;
  /** Überlebende Schiffe der Angriffsflotte (fliegen zurück) */
  survivors: ShipCounts;
  report: CombatReport;
  /** Vollständige Aufschlüsselung; den Seiten mit combatBreakdownFor gefiltert zeigen */
  breakdown: FullCombatBreakdown;
}

/**
 * Löst einen Kampf zwischen einer ankommenden Flotte und dem Heimatsektor des Ziels auf.
 * Aktualisiert Verteidiger (Verluste, Quadranten), Angreifer (eroberte Quadranten) und den PRNG.
 * Die Flotte selbst verwaltet der Aufrufer anhand von `survivors`.
 */
export function resolveBattle(
  state: GameState,
  attackerId: EmpireId,
  defenderId: EmpireId,
  fleetShips: ShipCounts,
): BattleOutcome {
  const attacker = state.empires[attackerId];
  const defender = state.empires[defenderId];
  if (!attacker || !defender) throw new Error('resolveBattle: unbekanntes Imperium');

  const [rollA, rng1] = nextFloat(state.rng);
  const [rollD, rng2] = nextFloat(rng1);
  /** Im Bericht gerundet (Phase 167); so genau zeigt ihn die Oberfläche ohnehin an. */
  const reportLuck = (luck: number) => Number(luck.toFixed(REPORT_LUCK_DECIMALS));
  const variance = (roll: number) => 1 + (2 * roll - 1) * COMBAT_RANDOM_VARIANCE;
  const attackPower = getFleetAttackPower(attacker, fleetShips) * variance(rollA);
  const defensePower = getDefensePower(defender) * variance(rollD);
  const attackParts = getAttackBonusParts(attacker, fleetShips);
  const defenseParts = getDefenseBonusParts(defender);
  // Angriffs-Status vor dem Kampf: Im gelben und roten Status verliert der Verteidiger weniger (Phase 38).
  const siege = getSiegeStatus(state, defender);
  const siegeFactor = getSiegeLossFactor(state, defender);
  // Größenschutz: Gegen einen größeren Angreifer verliert der Verteidiger weniger (Phase 46).
  const sizeFactor = getSizeProtectionFactor(attacker.quadrants, defender.quadrants);
  // Tarnung (Rassenbonus, Phase 83): nur Rassen mit Bonus würfeln, damit der Zufall der übrigen unverändert bleibt
  const cloakChance = RACES[attacker.race].modifiers.cloakedAttacks;
  let rngBeforeSettle = rng2;
  let cloaked = false;
  if (cloakChance > 0) {
    const [rollC, rngC] = nextFloat(rng2);
    rngBeforeSettle = rngC;
    cloaked = rollC < cloakChance;
  }
  const {
    attackerWon,
    attackerRate,
    defenderRate,
    attackerResult,
    defenderResult,
    quadrantsConquered,
    attackerRecycled,
    defenderRecycled,
    attackerSalvaged,
    defenderSalvaged,
    rng: rng3,
  } = settleBattle(
    attacker,
    defender,
    fleetShips,
    attackPower,
    defensePower,
    siegeFactor,
    sizeFactor,
    rngBeforeSettle,
    cloaked,
  );
  const credit = (e: Empire, credits: number, titanium = 0): Empire =>
    credits > 0 || titanium > 0
      ? { ...e, resources: { ...e.resources, credits: e.resources.credits + credits, titanium: e.resources.titanium + titanium } }
      : e;

  // Rassenbonus (Umbriten, Phase 83): Ein gewonnener Angriff vernichtet angesparte Spionageaktionen des Ziels.
  const spyActionsAfter = destroySpyActions(defender, attackerWon ? RACES[attacker.race].modifiers.enemySpyActionsDestroyed : 0);
  const defenderSpyActionsDestroyed = spyActionsAfter.destroyed;

  // Spezialschiffe nach dem Kampf (Phase 93); die angreifende Flotte zählt in der freien Kapazität noch mit.
  const { recovered, assimilated, plundered, scorch } = getBattleAftermath(
    { attackerWon, attackerResult, defenderResult },
    getShipCapacity(attacker) - getUsedCapacity(attacker),
    getShipCapacity(defender) - getUsedCapacity(defender),
    getExposedResources(defender),
    getEmpireScore(attacker),
    getEmpireScore(defender),
  );
  const gained = addShips(recovered, assimilated);
  let buildingsBurned: Partial<Record<BuildingId, number>> | undefined;

  let next: GameState = { ...state, rng: rng3 ?? rngBeforeSettle };
  next = updateEmpire(next, defenderId, (e) => {
    const ships = attackerWon ? defenderResult.survivors : addShips(defenderResult.survivors, gained);
    let after = credit(
      removeQuadrants({ ...e, ships, spyActions: spyActionsAfter.spyActions }, quadrantsConquered),
      defenderRecycled,
      defenderSalvaged,
    );
    if (plundered) after = { ...after, resources: addResources(after.resources, plundered, -1) };
    if (scorch > 0) {
      const burn = burnBuildings(after.buildings, scorch);
      if (Object.keys(burn.burned).length > 0) buildingsBurned = burn.burned;
      after = { ...after, buildings: burn.buildings };
    }
    return attackerWon ? recordLostDefense(after, state.tick) : after;
  });
  if (quadrantsConquered > 0 || attackerRecycled > 0 || attackerSalvaged > 0 || plundered) {
    next = updateEmpire(next, attackerId, (e) => {
      const after = credit({ ...e, quadrants: e.quadrants + quadrantsConquered }, attackerRecycled, attackerSalvaged);
      return plundered ? { ...after, resources: addResources(after.resources, plundered) } : after;
    });
  }
  const recoveredReport = countShips(recovered) > 0 ? recovered : undefined;
  const assimilatedReport = countShips(assimilated) > 0 ? assimilated : undefined;

  return {
    state: next,
    // Zurückgeholte und assimilierte Schiffe des siegreichen Angreifers fliegen mit der Rückflotte heim
    survivors: attackerWon ? addShips(attackerResult.survivors, gained) : attackerResult.survivors,
    breakdown: {
      attack: {
        ships: getRawAttack(fleetShips),
        base: 0,
        bonus: multiplierOf(attackParts) - 1,
        luck: reportLuck(variance(rollA)),
        parts: attackParts,
        lossRate: attackerRate,
      },
      defense: {
        ships: getRawShipDefense(defender),
        base: defender.quadrants * getQuadrantBaseDefense(defender),
        bonus: multiplierOf(defenseParts) - 1,
        luck: reportLuck(variance(rollD)),
        parts: defenseParts,
        lossRate: defenderRate,
      },
    },
    report: {
      attackerId,
      defenderId,
      attackPower: Math.round(attackPower),
      defensePower: Math.round(defensePower),
      ...(cloaked ? { cloaked: true as const } : {}),
      attackerWon,
      attackerLosses: attackerResult.losses,
      defenderLosses: defenderResult.losses,
      quadrantsConquered,
      ...(defenderResult.sheltered > 0 ? { defenderSheltered: defenderResult.sheltered } : {}),
      ...(siege !== 'white' ? { defenderSiege: siege } : {}),
      ...(sizeFactor < 1 ? { defenderSizeFactor: sizeFactor } : {}),
      ...(attackerRecycled > 0 ? { attackerRecycled } : {}),
      ...(defenderRecycled > 0 ? { defenderRecycled } : {}),
      ...(attackerSalvaged > 0 ? { attackerSalvaged } : {}),
      ...(defenderSalvaged > 0 ? { defenderSalvaged } : {}),
      ...(defenderSpyActionsDestroyed > 0 ? { defenderSpyActionsDestroyed } : {}),
      ...(recoveredReport ? (attackerWon ? { attackerRecovered: recoveredReport } : { defenderRecovered: recoveredReport }) : {}),
      ...(assimilatedReport ? (attackerWon ? { attackerAssimilated: assimilatedReport } : { defenderAssimilated: assimilatedReport }) : {}),
      ...(plundered ? { plundered } : {}),
      ...(buildingsBurned ? { buildingsBurned } : {}),
    },
  };
}
