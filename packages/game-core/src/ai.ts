/**
 * KI-Gegner: einfache, regelbasierte Strategien je Rassenprofil.
 * Die KI erzeugt ausschließlich Aktionen, die validateAction akzeptiert, und nutzt
 * für Zufallsentscheidungen den PRNG im GameState (deterministisch).
 */
import { applyAction, validateAction } from './actions';
import { getDefenseMultiplier, getDefensePower, getFleetAttackPower } from './combat';
import {
  AI_ANNEX_FREE_SHARE,
  AI_ANNEX_MAX_GROWTH_PER_TURN,
  AI_ANNEX_MIN_FLEET_SHARE,
  AI_PROTECTION_FLEET_SHARE,
  AI_PROTECTION_HALL_MIN_GAIN,
  AI_PROTECTION_MAX_PENDING_SHARE,
  AI_RUSH_ANNEX_FREE_SHARE,
  AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN,
  AI_RUSH_ANNEX_MIN_FLEET_SHARE,
  AI_RUSH_MAX_RIVAL_SCORE_RATIO,
  AI_MARKET_BARGAIN_FACTOR,
  AI_MARKET_BUDGET_SHARE,
  AI_MARKET_MAX_BUY_FACTOR,
  AI_MARKET_MIN_SELL_FACTOR,
  AI_MARKET_ORDER_MAX_AGE_TICKS,
  AI_MARKET_REQUOTE,
  AI_REBUILD,
  AI_RECON,
  SPY_TRAVEL_TICKS,
  AI_DOCK_FREE_CAPACITY_SHARE,
  AI_HALL_WORTH_FACTOR,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  AI_MAX_BUILD_ORDERS_PER_TURN,
  AI_MIX_FACTOR_MAX,
  AI_MIX_FACTOR_MIN,
  AI_MIX_PRICE_SLOPE,
  AI_DEMAND_SMOOTHING_TICKS,
  AI_DEMOLISH_AFTER_TICKS,
  AI_DEMOLISH_DEVIATION,
  AI_DEMOLISH_MAX_SHARE_PER_TURN,
  AI_SWAP_FREE_CAPACITY_SHARE,
  AI_SWAP_MIN_GAIN,
  AI_MINE_SHARE_MAX,
  AI_MINE_SHARE_MIN,
  BUILDINGS_PER_QUADRANT,
  AI_SELL_DISCOUNT_PER_SURPLUS,
  AI_SELL_MAX_DISCOUNT,
  AI_TARGET_FACTOR_MAX,
  AI_TARGET_FACTOR_MIN,
  AI_TARGET_PRICE_ELASTICITY,
  AI_SPY_MISSION_THRESHOLDS,
  AI_GUESS_HOME_COMBAT_SHARE,
  AI_INTEL_MAX_AGE_TICKS,
  AI_SPY_SHARE_PER_MISSION,
  AI_SPY_TARGET_COOLDOWN_TICKS,
  AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT,
  AI_TITANIUM_BUY_BELOW,
  AI_TITANIUM_SELL_ABOVE,
  AI_TITANIUM_SELL_DOWN_TO,
  AI_TITANIUM_TARGET_PER_QUADRANT,
  BUILDING_IDS,
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_MIN_ORDER,
  AI_NEXIUM_SELL_ABOVE,
  AI_REFINERY_BUILD_BELOW,
  AI_REFINERY_DEFICIT_TICKS,
  REFINERY_NEXIUM_PER_TICK,
  AI_NEXIUM_TARGET_PER_QUADRANT,
  MINE_TITANIUM_PER_TICK,
  RESEARCH,
  SHIP_TYPE_IDS,
  SHIPS,
  SPACEPORT_CREDITS_PER_TICK,
  AI_UPGRADE,
  UPGRADABLE_BUILDING_IDS,
} from './constants';
import { isBuildingUpgradeUnlocked } from './upgrades';
import { getSpyShipType } from './espionage';
import { getAiDefenseFloor } from './aiDefenseFloor';
import { getAiRebuild } from './aiRebuild';
import { aiDiplomacy } from './aiDiplomacy';
import { getAiProfile } from './aiStrategy';
import { getRunawayRivals } from './aiRivals';
import { findAllianceOf, getAllianceIntel, getAlliances } from './alliances';
import { empireFromIntel, guessShipsFromScore } from './intel';
import { ceilSafe, floorSafe } from './math';
import { getMaxCount, type CountedAction } from './maxCount';
import {
  getAnnexCost,
  getAnnexTicks,
  getBuildingCost,
  getBuildingTicks,
  getBuildingEffectCap,
  getBuildingDensity,
  getBuildingUpgradeCost,
  getNextBuildingLevel,
  getRunningUpgrade,
  hasRunningUpgrade,
  getCreditsPerTick,
  getFleetTravelTicks,
  getFreeQuadrants,
  getTitaniumPerTick,
  getPendingQuadrants,
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getTitaniumBreakEvenPrice,
  getUsedCapacity,
  isBuildingUnlocked,
} from './modifiers';
import { checkCanAttack, checkCanSpy, getEmpireScore, hasRevengeRight, isNewbieProtected } from './protection';
import { getPriceBand, getSystemTradeQuote, planOrder, sortOrders } from './market';
import { REASONS } from './reasons';
import { getMasterLevel, getResearchCost, getResearchDuration, getResearchNexiumCost, isMasterStep, isResearchAvailable } from './research';
import { nextFloat } from './rng';
import { addShips, sumShips } from './ships';
import { countSpecialShips, getTheftBonusShipsNeeded, getSpecialShipLimit, getSpecialShipType, isSpecialShip } from './specialShips';
import { getSortedEmpireIds, updateEmpire } from './state';
import type {
  UpgradableBuildingId,
  AiProfile,
  BuildingId,
  Empire,
  EmpireId,
  GameState,
  KnownIntel,
  MarketOrder,
  PlayerAction,
  ResearchId,
  Resources,
  ShipCounts,
  ShipTypeId,
  SpyMission,
  TradeGood,
  TradeSide,
} from './types';

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

/** Wendet die Aktion nur an, wenn sie gültig ist; sonst bleibt der State unverändert. */
function tryApply(state: GameState, action: PlayerAction): GameState {
  return validateAction(state, action).ok ? applyAction(state, action) : state;
}

/** Zieht eine Zufallszahl aus dem PRNG des States. */
function roll(state: GameState): [number, GameState] {
  const [value, rng] = nextFloat(state.rng);
  return [value, { ...state, rng }];
}

function empireOf(state: GameState, id: EmpireId): Empire {
  const e = state.empires[id];
  if (!e) throw new Error(`KI: unbekanntes Imperium ${id}`);
  return e;
}

/**
 * Rücklage, die die KI nie ausgibt (Phase 68): reserveTicks Ticks des eigenen Einkommens, bei Credits mindestens
 * reserveCredits. Sie gilt für alle Ausgaben (Gebäude, Schiffe, Forschung, Quadranten, Markt) und lässt Raub bei der
 * KI lohnen, weil sie sonst fast nichts auf Vorrat hält.
 */
export function aiReserve(empire: Empire, profile: AiProfile): Resources {
  return {
    credits: Math.max(profile.reserveCredits, ceilSafe(getCreditsPerTick(empire) * profile.reserveTicks)),
    titanium: ceilSafe(getTitaniumPerTick(empire) * profile.reserveTicks),
    nexium: 0,
  };
}

/** Ticks bis zum Bestellen der Schutzflotte im aktuellen Zustand (aiTicksToShipOrder); null ohne Anfängerschutz. */
function aiTicksToOrderNow(state: GameState, id: EmpireId, profile: AiProfile): number | null {
  const e = empireOf(state, id);
  if (!isNewbieProtected(state, e)) return null;
  return aiTicksToShipOrder(state, e, aiProtectionPlan(e, profile, state.markets.titanium.referencePrice));
}

function spendable(empire: Empire, profile: AiProfile): number {
  return Math.max(0, empire.resources.credits - aiReserve(empire, profile).credits);
}

/** Titanium oberhalb der Rücklage (aiReserve). */
function spendableTitanium(empire: Empire, profile: AiProfile): number {
  return Math.max(0, empire.resources.titanium - aiReserve(empire, profile).titanium);
}

/**
 * Credits für Ausbau, Schiffe und Expansion: verfügbare Credits ohne die Kosten der nächsten Forschung, solange die KI
 * darauf spart (isSavingForResearch). Forschung geht so allem anderen vor, sobald sie im Verhältnis zu den Einnahmen
 * bezahlbar ist – sie ist durch ihre Dauer begrenzt, jeder Tick ohne laufende Forschung ist verloren (Phase 50).
 */
function spendableAfterResearch(state: GameState, empire: Empire, profile: AiProfile): number {
  // Im Anfängerschutz keine Forschung, also auch kein Sparen darauf (Phase 143)
  if (isNewbieProtected(state, empire)) return spendable(empire, profile);
  const price = state.markets.titanium.referencePrice;
  const next = isSavingForResearch(empire, profile, price) ? chooseResearch(empire, profile, price) : null;
  return Math.max(0, spendable(empire, profile) - (next ? getResearchCost(empire, next) : 0));
}

/**
 * Größte gültige Anzahl für die Aktion, höchstens `limit` und mit Kosten innerhalb von `budget` (Credits und Titanium).
 * Sucht über validateAction, damit die KI dieselben Regeln einhält wie Spieler.
 */
function affordableCount<A extends CountedAction>(
  state: GameState,
  action: A,
  limit: number,
  budget: Resources,
  costFor: (count: number) => Resources,
): number {
  if (limit < 1) return 0;
  const withinBudget = (count: number) => {
    const cost = costFor(count);
    return cost.credits <= budget.credits && cost.titanium <= budget.titanium;
  };
  return getMaxCount(
    (a: A) => (a.count > limit || !withinBudget(a.count) ? { ok: false, reason: REASONS.INVALID_COUNT } : validateAction(state, a)),
    action,
  );
}

/** Kampfschiffe der eigenen Rasse mit dem Wert stat > 0, vom stärksten zum schwächsten. */
function combatShipsByStrength(empire: Empire, stat: 'attack' | 'defense'): ShipTypeId[] {
  return SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === empire.race && SHIPS[id].kind === 'combat' && SHIPS[id][stat] > 0 && !isSpecialShip(id)).sort(
    (a, b) => SHIPS[b][stat] - SHIPS[a][stat],
  );
}

/** Verteidigungskraft der eigenen Schiffe daheim und im Bau (ohne Grundverteidigung der Quadranten). */
function shipDefensePower(empire: Empire): number {
  let raw = sumShips(empire.ships, (id) => SHIPS[id].defense);
  for (const order of empire.shipQueue) raw += order.count * SHIPS[order.shipType].defense;
  return raw * getDefenseMultiplier(empire);
}

/** Alle Kampfschiffe des Imperiums (Heimat + Flotten). */
function allCombatShips(empire: Empire): ShipCounts {
  const result: ShipCounts = {};
  const add = (ships: ShipCounts) => {
    for (const id of SHIP_TYPE_IDS) {
      const n = ships[id] ?? 0;
      if (n > 0 && SHIPS[id].kind === 'combat') result[id] = (result[id] ?? 0) + n;
    }
  };
  add(empire.ships);
  for (const fleet of empire.fleets) add(fleet.ships);
  for (const order of empire.shipQueue) add({ [order.shipType]: order.count });
  return result;
}

/** Angestrebte Angriffs- bzw. Verteidigungskraft der Schiffe laut Profil (wächst mit den Quadranten). */
function fleetTargetPower(empire: Empire, profile: AiProfile): number {
  return empire.quadrants * profile.fleetPowerPerQuadrant;
}

/**
 * Hat die Flotte (inkl. Schiffe im Bau) den Anteil AI_ANNEX_MIN_FLEET_SHARE des Flottenziels erreicht, bei Angriff
 * und Verteidigung? Erst dann annektiert die KI (Phase 72), damit sie nicht schneller wächst, als sie rüstet.
 */
export function aiFleetReadyForAnnex(empire: Empire, profile: AiProfile, minShare: number = AI_ANNEX_MIN_FLEET_SHARE): boolean {
  const required = fleetTargetPower(empire, profile) * minShare;
  return getFleetAttackPower(empire, allCombatShips(empire)) >= required && shipDefensePower(empire) >= required;
}

// ---------------------------------------------------------------------------
// Einzelentscheidungen (je eine Funktion, gut testbar)
// ---------------------------------------------------------------------------

function queuedBuildings(empire: Empire, building: BuildingId): number {
  return empire.buildQueue.filter((o) => o.building === building).reduce((sum, o) => sum + o.count, 0);
}

/**
 * Docks, die die KI zusätzlich zu den vorhandenen und laufenden braucht, damit wieder
 * AI_DOCK_FREE_CAPACITY_SHARE ihrer Schiffskapazität frei ist (0, solange genug frei ist).
 */
export function aiDocksNeeded(empire: Empire): number {
  const docks = empire.buildings.dock + queuedBuildings(empire, 'dock');
  const withDocks = (n: number) => getShipCapacity({ ...empire, buildings: { ...empire.buildings, dock: n } });
  const used = getUsedCapacity(empire);
  const enough = (n: number) => withDocks(n) - used >= withDocks(n) * AI_DOCK_FREE_CAPACITY_SHARE;
  if (enough(docks)) return 0;
  const perDock = withDocks(docks + 1) - withDocks(docks);
  if (perDock <= 0) return 0;
  // Schätzung aus dem Fehlbetrag, danach aufrunden, bis es reicht (Rundung der Kapazität)
  const missing = withDocks(docks) * AI_DOCK_FREE_CAPACITY_SHARE - (withDocks(docks) - used);
  let extra = Math.max(1, Math.floor(missing / perDock));
  while (!enough(docks + extra)) extra++;
  return extra;
}

/**
 * Minenfaktor nach Preis (Phase 41): 1 + AI_MIX_PRICE_SLOPE × (Durchschnittspreis / eigener Gleichgewichtspreis − 1),
 * begrenzt auf AI_MIX_FACTOR_MIN … AI_MIX_FACTOR_MAX. Über 1 lohnen Minen mehr als Raumhäfen.
 */
export function aiMineFactor(empire: Empire, referencePrice: number): number {
  const ratio = referencePrice / getTitaniumBreakEvenPrice(empire);
  return Math.min(AI_MIX_FACTOR_MAX, Math.max(AI_MIX_FACTOR_MIN, 1 + AI_MIX_PRICE_SLOPE * (ratio - 1)));
}

/**
 * Mix des Profils mit Minen-Anteil nach Bedarf und Preis; der Raumhafen-Anteil gleicht aus (Summe beider bleibt).
 * Mit geplantem Bedarf (empire.aiDemand, Phase 79): Anteil der Minen am Paar = Titanium-Anteil des Bedarfs
 * (aiDemandMineShare) × Preisfaktor, begrenzt auf AI_MINE_SHARE_MIN … AI_MINE_SHARE_MAX. Ohne Bedarf (Spieler,
 * ältere Spielstände) wie bis Phase 78: Minen-Anteil des Profils × Preisfaktor.
 */
export function aiPriceAdjustedMix(empire: Empire, profile: AiProfile, referencePrice: number): Record<BuildingId, number> {
  const mix = profile.buildingMix;
  const pair = mix.spaceport + mix.titaniumMine;
  const factor = aiMineFactor(empire, referencePrice);
  const share = empire.aiDemand ? aiDemandMineShare(empire, empire.aiDemand) : null;
  const titaniumMine =
    share === null
      ? Math.min(pair, mix.titaniumMine * factor)
      : pair * Math.min(AI_MINE_SHARE_MAX, Math.max(AI_MINE_SHARE_MIN, share * factor));
  return { ...mix, titaniumMine, spaceport: pair - titaniumMine };
}

// ---------------------------------------------------------------------------
// Bedarfsplanung (Phase 79)
// ---------------------------------------------------------------------------

function addCost(sum: Resources, cost: Resources, factor: number): Resources {
  return { credits: sum.credits + cost.credits * factor, titanium: sum.titanium + cost.titanium * factor, nexium: sum.nexium + cost.nexium * factor };
}

/** Quadranten, um die die KI im nächsten Expansionsschritt höchstens wächst (wie aiAnnex). */
export function aiPlannedGrowth(empire: Empire): number {
  return Math.max(1, floorSafe(empire.quadrants * AI_ANNEX_MAX_GROWTH_PER_TURN));
}

/**
 * Kosten der Schiffe, die aiBuildShips bis zum Flottenziel (inkl. geplantem Wachstum) noch bauen will: fehlende
 * Spionageschiffe, dann Angriff mit dem stärksten Angriffsschiff, die verbleibende Verteidigung mit dem stärksten
 * Verteidigungsschiff (Bruchteile erlaubt, damit der Bedarf stetig bleibt).
 */
function aiShipDemand(empire: Empire, profile: AiProfile, quadrants: number): Resources {
  let demand: Resources = { credits: 0, titanium: 0, nexium: 0 };
  const spyType = getSpyShipType(empire.race);
  const spies = (empire.ships[spyType] ?? 0) + empire.shipQueue.filter((o) => o.shipType === spyType).reduce((sum, o) => sum + o.count, 0);
  const spyDeficit = floorSafe(quadrants * profile.spiesPerQuadrant) - spies;
  if (spyDeficit > 0) demand = addCost(demand, getShipCost(empire, spyType, 1), spyDeficit);

  const target = quadrants * profile.fleetPowerPerQuadrant;
  const defenseFactor = getDefenseMultiplier(empire);
  let defenseMissing = target - shipDefensePower(empire);
  const attackMissing = target - getFleetAttackPower(empire, allCombatShips(empire));
  const attacker = combatShipsByStrength(empire, 'attack')[0];
  if (attacker && attackMissing > 0) {
    const perShip = getFleetAttackPower(empire, { [attacker]: 1 });
    if (perShip > 0) {
      const count = attackMissing / perShip;
      demand = addCost(demand, getShipCost(empire, attacker, 1), count);
      defenseMissing -= count * SHIPS[attacker].defense * defenseFactor;
    }
  }
  const defender = combatShipsByStrength(empire, 'defense')[0];
  const perDefender = defender ? SHIPS[defender].defense * defenseFactor : 0;
  if (defender && defenseMissing > 0 && perDefender > 0) {
    demand = addCost(demand, getShipCost(empire, defender, 1), defenseMissing / perDefender);
  }
  return demand;
}

/** Kosten der nächsten Forschung laut Plan (chooseResearch); läuft eine, die der danach. */
function aiResearchDemand(empire: Empire, profile: AiProfile, titaniumPrice: number): number {
  let e = empire;
  const active = e.activeResearch?.research;
  if (active) e = { ...e, research: { ...e.research, [active]: e.research[active] + 1 }, activeResearch: null };
  const next = chooseResearch(e, profile, titaniumPrice);
  return next ? getResearchCost(e, next) : 0;
}

/**
 * Geplante Ausgaben der KI je Ressource (Phase 79), gerechnet über die Kostenfunktionen (Rasse, Hallen, Naniten,
 * Forschung eingerechnet): Schiffe bis zum Flottenziel für Quadranten + Wachstum (aiShipDemand), die nächste Forschung,
 * Gebäude für freie, laufende und geplante Quadranten zum Durchschnittspreis des Profil-Mixes sowie die Annexion
 * des nächsten Wachstumsschritts (aiPlannedGrowth).
 */
export function aiPlannedDemand(
  empire: Empire,
  profile: AiProfile,
  titaniumPrice: number = getTitaniumBreakEvenPrice(empire),
): Resources {
  const growth = aiPlannedGrowth(empire);
  let demand = aiShipDemand(empire, profile, empire.quadrants + growth);
  demand = addCost(demand, { credits: aiResearchDemand(empire, profile, titaniumPrice), titanium: 0, nexium: 0 }, 1);

  const mix = profile.buildingMix;
  const mixTotal = BUILDING_IDS.reduce((sum, b) => sum + mix[b], 0);
  const buildings = getFreeQuadrants(empire) + (getPendingQuadrants(empire) + growth) * BUILDINGS_PER_QUADRANT;
  if (mixTotal > 0 && buildings > 0) {
    for (const b of BUILDING_IDS) demand = addCost(demand, getBuildingCost(empire, b, 1), (buildings * mix[b]) / mixTotal);
  }
  return addCost(demand, { credits: getAnnexCost(empire, growth), titanium: 0, nexium: 0 }, 1);
}

/**
 * Anteil der Minen unter Minen und Raumhäfen, der den Bedarf deckt: Titanium zum eigenen Gleichgewichtspreis
 * bewertet (ein Raumhafen bringt so viel wie eine Mine, Rassen- und Forschungsboni eingerechnet). null ohne Bedarf.
 */
export function aiDemandMineShare(empire: Empire, demand: Resources): number | null {
  const titaniumValue = demand.titanium * getTitaniumBreakEvenPrice(empire);
  const total = titaniumValue + demand.credits;
  return total > 0 ? titaniumValue / total : null;
}

/**
 * Aktualisiert den geglätteten Bedarf (empire.aiDemand): gleitender Mittelwert über etwa AI_DEMAND_SMOOTHING_TICKS
 * Züge; beim ersten Zug der aktuelle Bedarf.
 */
export function aiUpdateDemand(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  const now = aiPlannedDemand(e, profile, state.markets.titanium.referencePrice);
  const prev = e.aiDemand;
  const blend = (old: number, next: number) => old + (next - old) / AI_DEMAND_SMOOTHING_TICKS;
  const aiDemand = prev
    ? { credits: blend(prev.credits, now.credits), titanium: blend(prev.titanium, now.titanium), nexium: blend(prev.nexium, now.nexium) }
    : now;
  return updateEmpire(state, id, (x) => ({ ...x, aiDemand }));
}

/**
 * Reißt bei anhaltender Schieflage überzählige Minen bzw. Raumhäfen ab und baut im selben Zug den anderen Typ
 * (Phase 79, Grenzen siehe AI_DEMOLISH_*). Zählt dafür in empire.aiImbalanceTicks die Züge in Folge mit
 * Abweichung über AI_DEMOLISH_DEVIATION in dieselbe Richtung. Nur mit geplantem Bedarf (aiDemand); andere
 * Einrichtungen (Docks, Spionage, Schutz) reißt die KI nie ab.
 */
export function aiDemolish(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  // Phase 143: im Anfängerschutz baut die KI nach ihrem Plan, nicht nach dem Mix
  if (!e.aiDemand || isNewbieProtected(state, e)) return state;
  const targets = aiBuildingTargets(e, profile, state.markets.titanium.referencePrice);
  const mines = e.buildings.titaniumMine + queuedBuildings(e, 'titaniumMine');
  const pair = mines + e.buildings.spaceport + queuedBuildings(e, 'spaceport');
  const targetPair = targets.titaniumMine + targets.spaceport;
  if (pair <= 0 || targetPair <= 0) return state;

  const deviation = mines / pair - targets.titaniumMine / targetPair;
  const direction = deviation > AI_DEMOLISH_DEVIATION ? 1 : deviation < -AI_DEMOLISH_DEVIATION ? -1 : 0;
  const prev = e.aiImbalanceTicks ?? 0;
  const ticks = direction === 0 ? 0 : Math.sign(prev) === direction ? prev + direction : direction;
  const s = ticks === prev ? state : updateEmpire(state, id, (x) => ({ ...x, aiImbalanceTicks: ticks }));
  if (Math.abs(ticks) < AI_DEMOLISH_AFTER_TICKS || getFreeQuadrants(e) > 0) return s;

  const surplusType: BuildingId = direction > 0 ? 'titaniumMine' : 'spaceport';
  const replacement: BuildingId = direction > 0 ? 'spaceport' : 'titaniumMine';
  const surplus = floorSafe(e.buildings[surplusType] - targets[surplusType]);
  const limit = Math.max(1, floorSafe(pair * AI_DEMOLISH_MAX_SHARE_PER_TURN));
  const unit = getBuildingCost(e, replacement, 1);
  const credits = spendableAfterResearch(s, e, profile);
  const titanium = spendableTitanium(e, profile);
  const byCredits = unit.credits > 0 ? floorSafe(credits / unit.credits) : Number.MAX_SAFE_INTEGER;
  const byTitanium = unit.titanium > 0 ? floorSafe(titanium / unit.titanium) : Number.MAX_SAFE_INTEGER;
  const count = Math.min(surplus, limit, byCredits, byTitanium);
  if (count <= 0) return s;

  const demolish = { type: 'DEMOLISH', empireId: id, building: surplusType, count } as const;
  if (!validateAction(s, demolish).ok) return s;
  const demolished = applyAction(s, demolish);
  const build = { type: 'BUILD', empireId: id, building: replacement, count } as const;
  return validateAction(demolished, build).ok ? applyAction(demolished, build) : s;
}

/**
 * Titanium-Vorrat, den die KI anstrebt (Phase 41): AI_TITANIUM_TARGET_PER_QUADRANT je Quadrant, mal
 * (eigener Gleichgewichtspreis / Durchschnittspreis) ^ AI_TARGET_PRICE_ELASTICITY, begrenzt auf
 * AI_TARGET_FACTOR_MIN … AI_TARGET_FACTOR_MAX. Billiges Titanium legt sie auf Vorrat, teures verkauft sie früher.
 */
export function aiTitaniumTarget(empire: Empire, referencePrice: number): number {
  const ratio = getTitaniumBreakEvenPrice(empire) / referencePrice;
  const factor = Math.min(AI_TARGET_FACTOR_MAX, Math.max(AI_TARGET_FACTOR_MIN, ratio ** AI_TARGET_PRICE_ELASTICITY));
  return empire.quadrants * AI_TITANIUM_TARGET_PER_QUADRANT * factor;
}

/**
 * Lohnt sich eine weitere Konstruktionshalle? Eine Halle spart CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT × 100 / Q
 * der Schiffsausgaben (Anteil shipBudgetShare der Einnahmen, Titanium zum Kurs bewertet); ein Raumhafen bringt
 * die Credits je Hafen. Lineare Wirkung: Lohnt sich eine Halle, lohnen sich alle bis zur Wirkungsgrenze.
 */
export function aiHallsWorthIt(empire: Empire, profile: AiProfile, referencePrice: number): boolean {
  if (empire.quadrants <= 0) return false;
  const credits = getCreditsPerTick(empire);
  const shipSpending = profile.shipBudgetShare * (credits + getTitaniumPerTick(empire) * referencePrice);
  // Phase 146: eine verdichtete Halle zählt mehrfach
  const hallSaving = CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT * (100 / empire.quadrants) * getBuildingDensity(empire, 'constructionHall') * shipSpending;
  const spaceports = empire.buildings.spaceport;
  const spaceportIncome = spaceports > 0 ? credits / spaceports : SPACEPORT_CREDITS_PER_TICK;
  return hallSaving >= spaceportIncome * AI_HALL_WORTH_FACTOR;
}

/**
 * Ziel-Anzahl je Einrichtung: Mix des Profils × Quadranten. Docks nur so viele, wie die Schiffskapazität
 * braucht (aiDocksNeeded, höchstens bis zum Mix-Anteil). Konstruktionshallen nach Rechnung (aiHallsWorthIt):
 * bis zur Wirkungsgrenze oder keine weiteren. Späher-Stationen und Nanitenfabriken höchstens bis zu ihrer
 * Wirkungsgrenze (getBuildingEffectCap). Was Docks und gedeckelte Einrichtungen übrig lassen,
 * bekommen die anderen Einrichtungen anteilig zu ihrem Mix. Minen und Raumhäfen teilen sich ihren gemeinsamen Anteil
 * nach geplantem Bedarf und Titaniumpreis (aiPriceAdjustedMix).
 */
export function aiBuildingTargets(
  empire: Empire,
  profile: AiProfile,
  referencePrice: number = getTitaniumBreakEvenPrice(empire),
): Record<BuildingId, number> {
  // Phase 146: verdichtete Prozent-Einrichtungen brauchen für dieselbe Wirkung weniger Quadranten
  const priced = aiPriceAdjustedMix(empire, profile, referencePrice);
  const mix = Object.fromEntries(BUILDING_IDS.map((b) => [b, priced[b] / getBuildingDensity(empire, b)])) as Record<BuildingId, number>;
  const docksHave = empire.buildings.dock + queuedBuildings(empire, 'dock');
  const dockTarget = Math.min(mix.dock * empire.quadrants, docksHave + aiDocksNeeded(empire));
  const targets = { dock: dockTarget } as Record<BuildingId, number>;

  let remaining = Math.max(0, empire.quadrants - Math.max(dockTarget, docksHave));
  const open = new Set(BUILDING_IDS.filter((b) => b !== 'dock' && isBuildingUnlocked(empire, b)));
  // Noch nicht freigeschaltete Einrichtungen (Raffinerie, Phase 89): keine; ihr Anteil geht an die anderen
  for (const b of BUILDING_IDS) if (!isBuildingUnlocked(empire, b)) targets[b] = 0;
  // Raffinerien nach Bedarf (Phase 114, AI_REFINERY_*): weitere erst unter AI_REFINERY_BUILD_BELOW × Nexium-Ziel und nur
  // für den Fehlbetrag, höchstens bis zum Mix-Anteil; der Rest ihres Anteils geht an die anderen Einrichtungen.
  if (open.has('refinery')) {
    const have = empire.buildings.refinery + queuedBuildings(empire, 'refinery');
    const target = aiNexiumTarget(empire, profile, referencePrice);
    const deficit = target - empire.resources.nexium;
    const extra = empire.resources.nexium < target * AI_REFINERY_BUILD_BELOW ? ceilSafe(deficit / (REFINERY_NEXIUM_PER_TICK * AI_REFINERY_DEFICIT_TICKS)) : 0;
    targets.refinery = Math.max(0, Math.min(mix.refinery * empire.quadrants, have + extra));
    remaining = Math.max(0, remaining - targets.refinery);
    open.delete('refinery');
  }
  // Konstruktionshallen nach Rechnung statt Mix: bis zur Wirkungsgrenze, wenn sie sich lohnen, sonst keine weiteren
  const hallsHave = empire.buildings.constructionHall + queuedBuildings(empire, 'constructionHall');
  const hallCap = getBuildingEffectCap(empire, 'constructionHall') ?? 0;
  targets.constructionHall = aiHallsWorthIt(empire, profile, referencePrice) ? Math.max(hallCap, hallsHave) : hallsHave;
  remaining = Math.max(0, remaining - targets.constructionHall);
  open.delete('constructionHall');
  // Gedeckelte Einrichtungen festlegen, bis keine mehr über ihrer Grenze liegt; der Rest wird neu verteilt
  for (;;) {
    const share = [...open].reduce((sum, b) => sum + mix[b], 0);
    const capped = [...open].find((b) => {
      const cap = getBuildingEffectCap(empire, b);
      return cap !== null && share > 0 && (mix[b] / share) * remaining > cap;
    });
    if (!capped) {
      for (const b of open) targets[b] = share > 0 ? (mix[b] / share) * remaining : 0;
      return targets;
    }
    targets[capped] = getBuildingEffectCap(empire, capped) ?? 0;
    remaining = Math.max(0, remaining - targets[capped]);
    open.delete(capped);
  }
}

/**
 * Baut Gebäude nach dem Ziel-Mix des Profils (aiBuildingTargets): je Auftrag den Typ mit dem größten
 * Defizit, so viele wie Defizit, freie Quadranten und Budget erlauben. Fehlende Docks kommen zuerst,
 * weil ohne sie der Schiffsbau an der Kapazität hängt.
 */
export function aiBuild(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const toOrder = aiTicksToOrderNow(state, id, profile);
  if (toOrder !== null && toOrder > 0) return aiProtectionBuild(state, id, profile, toOrder);
  if (aiRebuilding(state, id, profile)) return aiRebuildBuild(state, id, profile);
  let s = state;
  for (let i = 0; i < AI_MAX_BUILD_ORDERS_PER_TURN; i++) {
    const e = empireOf(s, id);
    if (getFreeQuadrants(e) <= 0) break;

    const targets = aiBuildingTargets(e, profile, s.markets.titanium.referencePrice);
    let best: BuildingId | null = null;
    let bestDeficit = 0;
    for (const b of BUILDING_IDS) {
      const deficit = targets[b] - e.buildings[b] - queuedBuildings(e, b);
      if (b === 'dock' && deficit > 0) {
        best = b;
        bestDeficit = deficit;
        break;
      }
      if (deficit > bestDeficit) {
        best = b;
        bestDeficit = deficit;
      }
    }
    if (!best) break;

    const building = best;
    const action = { type: 'BUILD', empireId: id, building, count: 1 } as const;
    const budget = { credits: spendableAfterResearch(s, e, profile), titanium: spendableTitanium(e, profile), nexium: 0 };
    const count = affordableCount(s, action, ceilSafe(bestDeficit), budget, (n) => getBuildingCost(e, building, n));
    if (count <= 0) break;
    s = applyAction(s, { ...action, count });
  }
  return s;
}

/** Punkte je Quadrant (öffentliche Werte; 0 ohne Quadranten). */
function scorePerQuadrant(empire: Empire): number {
  return empire.quadrants > 0 ? getEmpireScore(empire) / empire.quadrants : 0;
}

/**
 * Expansionsschub (Phase 82): Wirken alle Imperien, die die KI angreifen dürfen, bei den Punkten je Quadrant schwach
 * (höchstens AI_RUSH_MAX_RIVAL_SCORE_RATIO × die eigenen)? Darf sie niemand angreifen, gilt das ebenfalls.
 */
export function aiExpansionRush(state: GameState, id: EmpireId): boolean {
  const own = scorePerQuadrant(empireOf(state, id));
  for (const other of getSortedEmpireIds(state)) {
    if (other === id || !checkCanAttack(state, other, id).ok) continue;
    if (scorePerQuadrant(empireOf(state, other)) > own * AI_RUSH_MAX_RIVAL_SCORE_RATIO) return false;
  }
  return true;
}

/**
 * Annektiert neue Quadranten, sobald kaum noch freie übrig sind – auch während noch gebaut wird.
 * Laufende Käufe zählen als frei, damit die KI während der Wartezeit nicht immer weiter kauft.
 * Ausgegeben wird höchstens annexBudgetShare der verfügbaren Credits, und pro Zug wächst das
 * Imperium um höchstens AI_ANNEX_MAX_GROWTH_PER_TURN. Spart die KI gerade auf eine Forschung,
 * bleiben deren Kosten unangetastet (spendableAfterResearch). Im Expansionsschub (aiExpansionRush) gelten die
 * großzügigeren AI_RUSH_ANNEX_*-Werte, ebenso solange ihr ein Rivale enteilt (Phase 149, getRunawayRivals).
 */
export function aiAnnex(
  state: GameState,
  id: EmpireId,
  profile: AiProfile,
  rush: boolean = aiExpansionRush(state, id) || getRunawayRivals(state, id).size > 0,
): GameState {
  const toOrder = aiTicksToOrderNow(state, id, profile);
  if (toOrder !== null && toOrder > 0) return aiProtectionAnnex(state, id, profile, toOrder);
  if (aiRebuilding(state, id, profile)) return aiRebuildAnnex(state, id, profile);
  const e = empireOf(state, id);
  const pending = getPendingQuadrants(e);
  const freeShare = rush ? AI_RUSH_ANNEX_FREE_SHARE : AI_ANNEX_FREE_SHARE;
  if (getFreeQuadrants(e) + pending >= (e.quadrants + pending) * freeShare) return state;
  if (!aiFleetReadyForAnnex(e, profile, rush ? AI_RUSH_ANNEX_MIN_FLEET_SHARE : AI_ANNEX_MIN_FLEET_SHARE)) return state;
  const action = { type: 'ANNEX_QUADRANTS', empireId: id, count: 1 } as const;
  const growth = rush ? AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN : AI_ANNEX_MAX_GROWTH_PER_TURN;
  const limit = Math.max(1, floorSafe(e.quadrants * growth));
  const budget = { credits: spendableAfterResearch(state, e, profile) * profile.annexBudgetShare, titanium: 0, nexium: 0 };
  const count = affordableCount(state, action, limit, budget, (n) => ({ credits: getAnnexCost(e, n), titanium: 0, nexium: 0 }));
  return count > 0 ? applyAction(state, { ...action, count }) : state;
}

/** Menge fremder Angebote derselben Seite mit besserem Preis als `order` (Phase 142). */
export function aiOrderAheadAmount(orders: readonly MarketOrder[], order: MarketOrder): number {
  let sum = 0;
  for (const o of orders) {
    if (o.empireId === order.empireId || o.side !== order.side) continue;
    if (order.side === 'sell' ? o.priceCents < order.priceCents : o.priceCents > order.priceCents) sum += o.remaining;
  }
  return sum;
}

/**
 * Überboten (Phase 142): mindestens AI_MARKET_REQUOTE.minAgeTicks alt, und vor dem Angebot liegen mehr als
 * AI_MARKET_REQUOTE.aheadFactor × seine Restmenge in fremden Angeboten mit besserem Preis.
 */
export function aiOrderOutbid(state: GameState, good: TradeGood, order: MarketOrder): boolean {
  return (
    state.tick - order.createdTick >= AI_MARKET_REQUOTE.minAgeTicks &&
    aiOrderAheadAmount(state.markets[good].orders, order) > AI_MARKET_REQUOTE.aheadFactor * order.remaining
  );
}

/**
 * Neuer Preis eines überbotenen Angebots (Phase 142): einen Cent vor dem besten fremden Angebot derselben Seite, aber nie
 * jenseits von `limitCents` (Verkauf: Mindestpreis, Kauf: Höchstpreis). null, wenn das den eigenen Preis nicht verbessert.
 */
export function aiRequotePrice(orders: readonly MarketOrder[], order: MarketOrder, limitCents: number): number | null {
  const prices = orders.filter((o) => o.empireId !== order.empireId && o.side === order.side).map((o) => o.priceCents);
  if (prices.length === 0) return null;
  if (order.side === 'sell') {
    const price = Math.max(Math.min(...prices) - 1, limitCents);
    return price < order.priceCents ? price : null;
  }
  const price = Math.min(Math.max(...prices) + 1, limitCents);
  return price > order.priceCents ? price : null;
}

/**
 * Stellt das eigene Angebot einer Seite neu ein, wenn es überboten ist (Phase 142): zurückziehen und zum Preis aus
 * aiRequotePrice mit der Menge aus `countFor` (berechnet auf dem Stand nach dem Zurückziehen) neu einstellen. Gelingt
 * das Neueinstellen nicht, bleibt das alte Angebot stehen.
 */
function aiRequote(
  state: GameState,
  id: EmpireId,
  good: TradeGood,
  side: TradeSide,
  limitCents: number,
  countFor: (state: GameState, priceCents: number) => number,
): GameState {
  const order = state.markets[good].orders.find((o) => o.empireId === id && o.side === side);
  if (!order || !aiOrderOutbid(state, good, order)) return state;
  const priceCents = aiRequotePrice(state.markets[good].orders, order, limitCents);
  if (priceCents === null) return state;
  const cancelled = tryApply(state, { type: 'CANCEL_ORDER', empireId: id, good, orderId: order.id });
  if (cancelled === state) return state;
  const count = countFor(cancelled, priceCents);
  if (count < MARKET_MIN_ORDER[good]) return state;
  const placed = tryApply(cancelled, { type: 'PLACE_ORDER', empireId: id, good, side, count, priceCents, keepRest: true });
  return placed === cancelled ? state : placed;
}

/**
 * Überbotene Titanium-Angebote neu einstellen (Phase 142). Grenzen wie in aiTrade: Kauf höchstens
 * AI_MARKET_MAX_BUY_FACTOR, Verkauf mindestens AI_MARKET_MIN_SELL_FACTOR × Gleichgewichtspreis, beides im Preisband.
 */
function aiRequoteTitanium(state: GameState, id: EmpireId, profile: AiProfile, target: number): GameState {
  const breakEven = getTitaniumBreakEvenPrice(empireOf(state, id));
  const band = getPriceBand(state.markets.titanium.referencePrice);
  const buyLimit = Math.min(floorSafe(breakEven * AI_MARKET_MAX_BUY_FACTOR * 100), band.maxCents);
  const sellLimit = Math.max(ceilSafe(breakEven * AI_MARKET_MIN_SELL_FACTOR * 100), band.minCents);
  const s = aiRequote(state, id, 'titanium', 'buy', buyLimit, (next, priceCents) => {
    const e = empireOf(next, id);
    const budget = floorSafe((spendable(e, profile) * AI_MARKET_BUDGET_SHARE) / ((priceCents / 100) * (1 + MARKET_FEE)));
    return Math.min(floorSafe(target - e.resources.titanium), budget);
  });
  return aiRequote(s, id, 'titanium', 'sell', sellLimit, (next) => {
    const e = empireOf(next, id);
    return floorSafe(Math.min(e.resources.titanium - target * AI_TITANIUM_SELL_DOWN_TO, spendableTitanium(e, profile)));
  });
}

/**
 * Zieht eigene Angebote zurück, die älter als AI_MARKET_ORDER_MAX_AGE_TICKS sind (sie werden bei Bedarf zum
 * aktuellen Preis neu eingestellt), und Kaufgesuche, sobald das Titanium-Ziel erreicht ist.
 */
function aiCancelOrders(state: GameState, id: EmpireId, target: number): GameState {
  let s = state;
  const titanium = empireOf(s, id).resources.titanium;
  for (const order of state.markets.titanium.orders) {
    if (order.empireId !== id) continue;
    const stale = state.tick - order.createdTick >= AI_MARKET_ORDER_MAX_AGE_TICKS;
    if (stale || (order.side === 'buy' && titanium >= target)) {
      s = tryApply(s, { type: 'CANCEL_ORDER', empireId: id, good: 'titanium', orderId: order.id });
    }
  }
  return s;
}

/** Verkaufsrabatt auf den Durchschnittspreis: marketMargin plus Aufschlag je Vielfachem des Ziels über der Verkaufsschwelle. */
export function aiSellDiscount(profile: AiProfile, titanium: number, target: number): number {
  const surplus = target > 0 ? Math.max(0, titanium / target - AI_TITANIUM_SELL_ABOVE) : 0;
  return Math.min(AI_SELL_MAX_DISCOUNT, profile.marketMargin + AI_SELL_DISCOUNT_PER_SURPLUS * surplus);
}

/**
 * Handelt am Markt bei Mangel oder Überschuss an Titanium (Ziel: aiTitaniumTarget, hängt vom Preis ab).
 * Unter AI_TITANIUM_BUY_BELOW × Ziel stellt sie ein Kaufgesuch bis zum Ziel (höchstens AI_MARKET_BUDGET_SHARE der
 * verfügbaren Credits) zum Durchschnittspreis + marketMargin, aber nie teurer als AI_MARKET_MAX_BUY_FACTOR ×
 * eigener Gleichgewichtspreis. Über AI_TITANIUM_SELL_ABOVE × Ziel bietet sie bis hinunter auf
 * AI_TITANIUM_SELL_DOWN_TO × Ziel an, mit einem Rabatt, der mit dem Überschuss wächst (aiSellDiscount).
 * Alle Preise bleiben im Preisband. Passende fremde Angebote nimmt die Order sofort an. Ohne Mangel kauft sie
 * Schnäppchen (bis AI_MARKET_BARGAIN_FACTOR × min(Durchschnittspreis, Gleichgewichtspreis)).
 * Je Seite hat sie höchstens ein offenes Angebot; überbotene stellt sie knapp vor das beste fremde (aiRequoteTitanium).
 */
export function aiTrade(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const ref = state.markets.titanium.referencePrice;
  // Phase 143: im Anfängerschutz mindestens das Titanium der geplanten Flotte halten
  const e0 = empireOf(state, id);
  const rebuild = aiRebuildPlan(state, e0, profile);
  const target = isNewbieProtected(state, e0)
    ? Math.max(aiTitaniumTarget(e0, ref), aiProtectionPlan(e0, profile, ref).cost.titanium)
    : rebuild
      ? Math.max(aiTitaniumTarget(e0, ref), getShipCost(e0, rebuild.shipType, rebuild.count).titanium)
      : aiTitaniumTarget(e0, ref);
  const s = aiRequoteTitanium(aiCancelOrders(state, id, target), id, profile, target);
  const e = empireOf(s, id);
  const titanium = e.resources.titanium;
  const breakEven = getTitaniumBreakEvenPrice(e);
  const band = getPriceBand(ref);
  const hasOrder = (side: TradeSide) => s.markets.titanium.orders.some((o) => o.empireId === id && o.side === side);
  const budgetCount = (priceCents: number) =>
    floorSafe((spendable(e, profile) * AI_MARKET_BUDGET_SHARE) / ((priceCents / 100) * (1 + MARKET_FEE)));

  // Phase 143: was Minen der Schutzflotte nicht rechtzeitig liefern, mit den Credits für Wachstum kaufen
  const toOrder = aiTicksToOrderNow(s, id, profile);
  if (toOrder !== null && toOrder > 0) {
    const plan = aiProtectionPlan(e, profile, ref);
    const shortfall = floorSafe(aiProtectionTitaniumShortfall(e, profile, plan, toOrder));
    if (shortfall < MARKET_MIN_ORDER.titanium || hasOrder('buy')) return s;
    const priceCents = Math.min(floorSafe(Math.min(ref * (1 + profile.marketMargin), breakEven * AI_MARKET_MAX_BUY_FACTOR) * 100), band.maxCents);
    if (priceCents < band.minCents) return s;
    const affordable = floorSafe(aiProtectionGrowthCredits(e, profile, plan, toOrder) / ((priceCents / 100) * (1 + MARKET_FEE)));
    const count = Math.min(shortfall, affordable);
    if (count < MARKET_MIN_ORDER.titanium) return s;
    return tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'titanium', side: 'buy', count, priceCents, keepRest: true });
  }

  if (titanium < target * AI_TITANIUM_BUY_BELOW) {
    if (hasOrder('buy')) return s;
    const priceCents = Math.min(floorSafe(Math.min(ref * (1 + profile.marketMargin), breakEven * AI_MARKET_MAX_BUY_FACTOR) * 100), band.maxCents);
    if (priceCents < band.minCents) return s;
    const count = Math.min(floorSafe(target - titanium), budgetCount(priceCents));
    if (count < MARKET_MIN_ORDER.titanium) return s;
    return tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'titanium', side: 'buy', count, priceCents, keepRest: true });
  }
  if (titanium > target * AI_TITANIUM_SELL_ABOVE) {
    if (hasOrder('sell')) return s;
    const lowest = breakEven * AI_MARKET_MIN_SELL_FACTOR;
    const priceCents = Math.max(ceilSafe(Math.max(ref * (1 - aiSellDiscount(profile, titanium, target)), lowest) * 100), band.minCents);
    if (priceCents > band.maxCents) return s;
    const count = floorSafe(Math.min(titanium - target * AI_TITANIUM_SELL_DOWN_TO, spendableTitanium(e, profile)));
    if (count < MARKET_MIN_ORDER.titanium) return s;
    return tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'titanium', side: 'sell', count, priceCents, keepRest: true });
  }
  // Schnäppchen: nur sofort Handelbares, kein eigenes Angebot
  const limitCents = floorSafe(Math.min(ref, breakEven) * AI_MARKET_BARGAIN_FACTOR * 100);
  if (titanium >= target * AI_TITANIUM_SELL_DOWN_TO || limitCents < band.minCents) return s;
  const book = sortOrders(s.markets.titanium.orders.filter((o) => o.empireId !== id));
  const available = planOrder(book, 'buy', Number.MAX_SAFE_INTEGER, limitCents).amount;
  const count = Math.min(available, floorSafe(target * AI_TITANIUM_SELL_DOWN_TO - titanium), budgetCount(limitCents));
  if (count < MARKET_MIN_ORDER.titanium) return s;
  return tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'titanium', side: 'buy', count, priceCents: limitCents, keepRest: false });
}

/**
 * Nexium-Vorrat, den die KI anstrebt (Phase 89): AI_NEXIUM_TARGET_PER_QUADRANT je Quadrant, mindestens die Nexium-Kosten
 * der nächsten Forschung laut Plan.
 */
export function aiNexiumTarget(empire: Empire, profile: AiProfile, titaniumPrice: number): number {
  const upgrade = aiChooseUpgrade(empire);
  return aiNexiumReserve(empire, profile, titaniumPrice) + (upgrade ? getBuildingUpgradeCost(empire, upgrade) : 0);
}

/** Rücklage ohne Ausbau (Phase 146): je Quadrant, mindestens die nächste Forschung bzw. das nächste Spezialschiff. */
function aiNexiumReserve(empire: Empire, profile: AiProfile, titaniumPrice: number): number {
  const next = empire.activeResearch ? null : chooseResearch(empire, profile, titaniumPrice);
  return Math.max(empire.quadrants * AI_NEXIUM_TARGET_PER_QUADRANT, next ? getResearchNexiumCost(empire, next) : 0, specialShipNexiumNeed(empire));
}

/**
 * Nächster Ausbau der KI (Phase 146) oder null: ausbaubar und freigeschaltet, mindestens AI_UPGRADE.minBuildings
 * Einrichtungen, Prozent-Einrichtungen vor Docks, sonst der Typ mit den meisten Einrichtungen.
 */
export function aiChooseUpgrade(empire: Empire): UpgradableBuildingId | null {
  if (!AI_UPGRADE.enabled || !isBuildingUpgradeUnlocked(empire)) return null;
  let best: UpgradableBuildingId | null = null;
  const rank = (b: UpgradableBuildingId) => (b === 'dock' ? 0 : 1) * Number.MAX_SAFE_INTEGER / 2 + empire.buildings[b];
  for (const b of UPGRADABLE_BUILDING_IDS) {
    if (empire.buildings[b] < AI_UPGRADE.minBuildings || getRunningUpgrade(empire, b) || getNextBuildingLevel(empire, b) === null) continue;
    if (best === null || rank(b) > rank(best)) best = b;
  }
  return best;
}

/** Baut aus, sobald der Vorrat über der Rücklage die Kosten deckt (Phase 146); nicht im Anfängerschutz und Wiederaufbau. */
export function aiUpgrade(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  if (isNewbieProtected(state, e) || aiRebuilding(state, id, profile)) return state;
  // Phase 151: nur ein Ausbau gleichzeitig; aiNexiumTarget spart währenddessen schon auf den nächsten
  if (hasRunningUpgrade(e)) return state;
  const building = aiChooseUpgrade(e);
  if (!building) return state;
  const reserve = aiNexiumReserve(e, profile, state.markets.titanium.referencePrice);
  if (e.resources.nexium < reserve + getBuildingUpgradeCost(e, building)) return state;
  return tryApply(state, { type: 'UPGRADE_BUILDING', empireId: id, building });
}

/**
 * Überzählige Prozent-Einrichtungen abbauen (Phase 146): Einrichtungen über der Wirkungsgrenze (getBuildingEffectCap)
 * bringen nichts, nach der Verdichtung sind das viele. Grenzen siehe AI_UPGRADE; Ersatz sind Raumhäfen oder Minen, je
 * nachdem, welchem Typ mehr fehlt.
 */
export function aiDemolishSurplus(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  if (!AI_UPGRADE.enabled || isNewbieProtected(state, e) || getFreeQuadrants(e) > 0) return state;
  const targets = aiBuildingTargets(e, profile, state.markets.titanium.referencePrice);
  for (const b of UPGRADABLE_BUILDING_IDS) {
    if (b === 'dock') continue;
    const have = e.buildings[b];
    const cap = getBuildingEffectCap(e, b) ?? have;
    if (have <= cap * (1 + AI_UPGRADE.surplusTolerance)) continue;
    const replacement: BuildingId =
      targets.titaniumMine - e.buildings.titaniumMine > targets.spaceport - e.buildings.spaceport ? 'titaniumMine' : 'spaceport';
    const unit = getBuildingCost(e, replacement, 1);
    const byCredits = unit.credits > 0 ? floorSafe(spendableAfterResearch(state, e, profile) / unit.credits) : Number.MAX_SAFE_INTEGER;
    const limit = Math.max(1, floorSafe(have * AI_UPGRADE.surplusMaxSharePerTurn));
    const count = Math.min(floorSafe(have - cap), limit, byCredits);
    if (count <= 0) continue;
    const demolish = { type: 'DEMOLISH', empireId: id, building: b, count } as const;
    if (!validateAction(state, demolish).ok) continue;
    const demolished = applyAction(state, demolish);
    const build = { type: 'BUILD', empireId: id, building: replacement, count } as const;
    // ein Typ je Zug, damit der Umbau langsam bleibt
    return validateAction(demolished, build).ok ? applyAction(demolished, build) : state;
  }
  return state;
}

/** Nexium für das nächste Spezialschiff, solange die KI noch eines bauen darf (Phase 92); sonst 0. */
function specialShipNexiumNeed(empire: Empire): number {
  const type = getSpecialShipType(empire.race);
  if (!type || empire.research.specialProjects < 1 || countSpecialShips(empire) >= getSpecialShipLimit(empire)) return 0;
  return getShipCost(empire, type, 1).nexium;
}

/**
 * Spezialschiffe der KI (Phase 92): eines je Zug, solange die Grenze es erlaubt und Ressourcen samt Nexium sowie
 * Kapazität reichen (validateAction prüft alles). Vor den übrigen Schiffen, damit die Kapazität nicht schon belegt ist.
 */
export function aiBuildSpecialShips(state: GameState, id: EmpireId): GameState {
  const e = empireOf(state, id);
  const type = getSpecialShipType(e.race);
  if (!type || e.research.specialProjects < 1 || countSpecialShips(e) >= getSpecialShipLimit(e)) return state;
  return tryApply(state, { type: 'BUILD_SHIPS', empireId: id, shipType: type, count: 1 });
}

/**
 * Raffinerien pausieren (Phase 114): Deckt der Nexium-Vorrat das Ziel (aiNexiumTarget), pausiert die KI ihre Raffinerien
 * und spart deren Einsatz an Titanium und Credits; unter AI_REFINERY_BUILD_BELOW × Ziel laufen sie wieder. Dazwischen
 * bleibt der Zustand, damit sie nicht jeden Tick umschaltet.
 */
export function aiPauseRefineries(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  if (e.buildings.refinery <= 0) return state;
  const target = aiNexiumTarget(e, profile, state.markets.titanium.referencePrice);
  const nexium = e.resources.nexium;
  if (!e.refineriesPaused && nexium >= target) return tryApply(state, { type: 'SET_REFINERIES_PAUSED', empireId: id, paused: true });
  if (e.refineriesPaused && nexium < target * AI_REFINERY_BUILD_BELOW) return tryApply(state, { type: 'SET_REFINERIES_PAUSED', empireId: id, paused: false });
  return state;
}

/**
 * Nexium-Handel der KI (Phase 89): Fehlt Nexium für die nächste Forschung, kauft sie den Fehlbetrag sofort – erst
 * wartende Angebote bis zum Preis des System-Händlers, den Rest beim System-Händler (höchstens AI_MARKET_BUDGET_SHARE
 * der verfügbaren Credits). Über AI_NEXIUM_SELL_ABOVE × Ziel bietet sie den Überschuss bis zum Ziel zum
 * Durchschnittspreis − marketMargin an (ein offenes Angebot; veraltete zieht sie zurück, überbotene stellt sie knapp vor
 * das beste fremde, höchstens AI_SELL_MAX_DISCOUNT unter dem Durchschnittspreis).
 */
export function aiTradeNexium(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  let s = state;
  for (const order of state.markets.nexium.orders) {
    if (order.empireId === id && state.tick - order.createdTick >= AI_MARKET_ORDER_MAX_AGE_TICKS) {
      s = tryApply(s, { type: 'CANCEL_ORDER', empireId: id, good: 'nexium', orderId: order.id });
    }
  }
  // Überbotenes Verkaufsangebot (Phase 142): höchstens AI_SELL_MAX_DISCOUNT unter dem Durchschnittspreis
  const sellLimit = Math.max(ceilSafe(s.markets.nexium.referencePrice * (1 - AI_SELL_MAX_DISCOUNT) * 100), getPriceBand(s.markets.nexium.referencePrice).minCents);
  s = aiRequote(s, id, 'nexium', 'sell', sellLimit, (next) => {
    const n = empireOf(next, id);
    return floorSafe(n.resources.nexium - aiNexiumTarget(n, profile, next.markets.titanium.referencePrice));
  });
  const e = empireOf(s, id);
  const market = s.markets.nexium;
  const ref = market.referencePrice;
  const band = getPriceBand(ref);
  const nexium = e.resources.nexium;
  const next = e.activeResearch ? null : chooseResearch(e, profile, s.markets.titanium.referencePrice);
  const missing = next ? getResearchNexiumCost(e, next) - nexium : 0;

  if (missing > 0) {
    let budget = floorSafe(spendable(e, profile) * AI_MARKET_BUDGET_SHARE);
    const book = sortOrders(market.orders.filter((o) => o.empireId !== id));
    const plan = planOrder(book, 'buy', missing, band.maxCents);
    let bought = 0;
    if (plan.amount >= MARKET_MIN_ORDER.nexium && plan.credits + plan.fee <= budget) {
      const before = s;
      s = tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'nexium', side: 'buy', count: plan.amount, priceCents: band.maxCents, keepRest: false });
      if (s !== before) {
        bought = plan.amount;
        budget -= plan.credits + plan.fee;
      }
    }
    const rest = missing - bought;
    if (rest > 0 && getSystemTradeQuote('nexium', ref, 'buy', rest).credits <= budget) {
      s = tryApply(s, { type: 'SYSTEM_TRADE', empireId: id, good: 'nexium', side: 'buy', count: rest });
    }
    return s;
  }

  const target = aiNexiumTarget(e, profile, s.markets.titanium.referencePrice);
  if (nexium <= target * AI_NEXIUM_SELL_ABOVE || market.orders.some((o) => o.empireId === id && o.side === 'sell')) return s;
  const priceCents = Math.max(ceilSafe(ref * (1 - profile.marketMargin) * 100), band.minCents);
  const count = floorSafe(nexium - target);
  if (count < MARKET_MIN_ORDER.nexium || priceCents > band.maxCents) return s;
  return tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'nexium', side: 'sell', count, priceCents, keepRest: true });
}

/**
 * Die KI spart auf ihre nächste Forschung, wenn keine läuft und deren Kosten höchstens
 * researchSavingTicks (Profil) Ticks an Credits-Einnahmen entsprechen. Ist Forschung im Verhältnis
 * zu den Einnahmen teuer, geht Expansion vor.
 */
export function isSavingForResearch(
  empire: Empire,
  profile: AiProfile,
  titaniumPrice: number = getTitaniumBreakEvenPrice(empire),
): boolean {
  if (empire.activeResearch) return false;
  const next = chooseResearch(empire, profile, titaniumPrice);
  return next !== null && getResearchCost(empire, next) <= getCreditsPerTick(empire) * profile.researchSavingTicks;
}

/** Forschungen, deren Ertrag die KI über die Amortisation bewertet (Phase 50). */
export const AI_PAYBACK_RESEARCH: readonly ResearchId[] = ['economicDevelopment', 'deepDrilling'];

/** Höchste Stufe, die der Forschungsplan des Profils für diese Forschung vorsieht (0 = nicht im Plan). */
export function aiResearchTarget(profile: AiProfile, research: ResearchId): number {
  return profile.researchPlan.reduce((max, [r, level]) => (r === research ? Math.max(max, level) : max), 0);
}

/**
 * Ticks, bis sich die nächste Stufe einer Wirtschaftsforschung bezahlt macht: Forschungsdauer + Kosten /
 * Mehrertrag je Tick. Mehrertrag = Raumhäfen bzw. Minen × Grundertrag × Bonus je Stufe; Titanium zählt zum
 * übergebenen Preis. Infinity für andere Forschungen oder ohne Ertrag.
 */
export function aiResearchPaybackTicks(empire: Empire, research: ResearchId, titaniumPrice: number): number {
  const effect = RESEARCH[research].effectPerLevel;
  const gainPerTick =
    research === 'economicDevelopment'
      ? empire.buildings.spaceport * SPACEPORT_CREDITS_PER_TICK * effect
      : research === 'deepDrilling'
        ? empire.buildings.titaniumMine * MINE_TITANIUM_PER_TICK * effect * titaniumPrice
        : 0;
  if (gainPerTick <= 0) return Infinity;
  return getResearchDuration(empire, research) + getResearchCost(empire, research) / gainPerTick;
}

/**
 * Nächste Forschung der KI (Phase 50):
 * 1. Wirtschaftsforschung (AI_PAYBACK_RESEARCH), die sich innerhalb von researchPaybackTicks bezahlt macht – die
 *    mit der kürzesten Amortisation, höchstens bis zur Stufe, die der Plan für sie vorsieht.
 * 2. Sonst der erste Schritt des Forschungsplans, der freigeschaltet und noch nicht erreicht ist.
 * null, wenn der Plan erfüllt ist (Forschungen außerhalb des Plans erforscht die KI nie).
 */
export function chooseResearch(
  empire: Empire,
  profile: AiProfile,
  titaniumPrice: number = getTitaniumBreakEvenPrice(empire),
): ResearchId | null {
  let best: ResearchId | null = null;
  let bestPayback = profile.researchPaybackTicks;
  for (const r of AI_PAYBACK_RESEARCH) {
    if (!isResearchAvailable(empire, r) || empire.research[r] >= aiResearchTarget(profile, r)) continue;
    const payback = aiResearchPaybackTicks(empire, r, titaniumPrice);
    if (payback <= bestPayback) {
      best = r;
      bestPayback = payback;
    }
  }
  if (best) return best;
  for (const [r, level] of profile.researchPlan) {
    if (empire.research[r] < level && isResearchAvailable(empire, r)) return r;
  }
  return null;
}

/**
 * Meisterstufe (Phase 145), wenn der Forschungsplan erfüllt ist: unter den Forschungen des Plans mit Meisterstufen die mit
 * den wenigsten Meisterstufen (bei Gleichstand die frühere im Plan, also nach Profil). null, wenn keine in Frage kommt.
 */
export function chooseMasterResearch(empire: Empire, profile: AiProfile): ResearchId | null {
  let best: ResearchId | null = null;
  for (const [r] of profile.researchPlan) {
    if (!isMasterStep(empire, r) || !isResearchAvailable(empire, r)) continue;
    if (best === null || getMasterLevel(empire, r) < getMasterLevel(empire, best)) best = r;
  }
  return best;
}

export function aiResearch(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  // Phase 143: im Anfängerschutz keine Forschung starten
  if (e.activeResearch || isNewbieProtected(state, e)) return state;
  // Phase 144: während des Wiederaufbaus keine neue Forschung
  if (aiRebuilding(state, id, profile)) return state;
  const price = state.markets.titanium.referencePrice;
  const research = chooseResearch(e, profile, price) ?? chooseMasterResearch(e, profile);
  if (!research || spendable(e, profile) < getResearchCost(e, research)) return state;
  // Meisterstufen nur aus dem Überschuss über dem Nexium-Ziel (Rücklage für Spezialschiffe bleibt)
  const reserve = isMasterStep(e, research) ? aiNexiumTarget(e, profile, price) : 0;
  if (e.resources.nexium < reserve + getResearchNexiumCost(e, research)) return state;
  return tryApply(state, { type: 'START_RESEARCH', empireId: id, research });
}

/** Kauft so viele Schiffe des Typs wie Budget (Credits), Titanium über der Rücklage und Kapazität erlauben. */
function buyShips(state: GameState, id: EmpireId, profile: AiProfile, shipType: ShipTypeId, budget: number, maxCount: number): GameState {
  const e = empireOf(state, id);
  const unit = getShipCost(e, shipType, 1);
  const freeCapacity = getShipCapacity(e) - getUsedCapacity(e);
  const byCredits = unit.credits > 0 ? floorSafe(budget / unit.credits) : Number.MAX_SAFE_INTEGER;
  const byTitanium = unit.titanium > 0 ? floorSafe(spendableTitanium(e, profile) / unit.titanium) : Number.MAX_SAFE_INTEGER;
  const count = Math.min(byCredits, byTitanium, freeCapacity, maxCount);
  if (count <= 0) return state;
  return tryApply(state, { type: 'BUILD_SHIPS', empireId: id, shipType, count });
}

/**
 * Rüstet auf, solange Spionageschiffe, Angriffskraft oder Verteidigungskraft der Schiffe unter dem Profilziel liegen.
 * Zuerst Angriff (stärkstes bezahlbares Angriffsschiff), dann Abwehr (stärkstes bezahlbares Verteidigungsschiff).
 */
export function aiBuildShips(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  // Phase 143: im Anfängerschutz erst zum Bestellzeitpunkt, dann die geplante Flotte
  const toOrder = aiTicksToOrderNow(state, id, profile);
  if (toOrder !== null) return toOrder > 0 ? state : aiProtectionShips(state, id, profile);
  // Phase 144: nach einem Angriff zuerst die fehlende Abwehr
  const rebuild = aiRebuildPlan(state, empireOf(state, id), profile);
  if (rebuild) return aiRebuildShips(state, id, profile, rebuild);
  let s = state;
  let e = empireOf(s, id);

  const spyType = getSpyShipType(e.race);
  const spiesQueued = e.shipQueue.filter((o) => o.shipType === spyType).reduce((sum, o) => sum + o.count, 0);
  const spyTarget = floorSafe(e.quadrants * profile.spiesPerQuadrant);
  const spyDeficit = spyTarget - (e.ships[spyType] ?? 0) - spiesQueued;
  if (spyDeficit > 0) {
    s = buyShips(s, id, profile, spyType, spendableAfterResearch(s, e, profile) * profile.shipBudgetShare, spyDeficit);
    e = empireOf(s, id);
  }

  const targetPower = fleetTargetPower(e, profile);
  let stat: 'attack' | 'defense';
  if (getFleetAttackPower(e, allCombatShips(e)) < targetPower) stat = 'attack';
  else if (shipDefensePower(e) < targetPower) stat = 'defense';
  else return s;

  const budget = spendableAfterResearch(s, e, profile) * profile.shipBudgetShare;
  for (const shipType of combatShipsByStrength(e, stat)) {
    const unit = getShipCost(e, shipType, 1);
    if (unit.credits <= budget && unit.titanium <= spendableTitanium(e, profile)) {
      return buyShips(s, id, profile, shipType, budget, Number.MAX_SAFE_INTEGER);
    }
  }
  return s;
}

/** Kraft eines Schiffs des Typs im Wert stat, mit allen Boni des Imperiums. */
function shipPower(empire: Empire, shipType: ShipTypeId, stat: 'attack' | 'defense'): number {
  return stat === 'attack' ? getFleetAttackPower(empire, { [shipType]: 1 }) : SHIPS[shipType].defense * getDefenseMultiplier(empire);
}

/**
 * Schiffstausch (Phase 79): Ist die Kapazität fast voll (AI_SWAP_FREE_CAPACITY_SHARE) und liegt Angriff oder
 * Verteidigung unter dem Flottenziel, entlässt die KI die schwächsten Schiffe daheim (40 % Erstattung) und baut
 * das stärkste Schiff, das sie ohne die Erstattung sofort bezahlen kann. Bedingungen: Der Ersatz ist im fehlenden
 * Wert mindestens AI_SWAP_MIN_GAIN-mal so stark; entlassen wird nur, was der Ersatz an Plätzen braucht, und nicht
 * mehr als bis zum Flottenziel nötig; der andere Wert fällt dabei nicht unter das Flottenziel (bzw. gar nicht,
 * wenn er schon darunter liegt).
 */
export function aiSwapShips(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  const capacity = getShipCapacity(e);
  const free = Math.max(0, floorSafe(capacity - getUsedCapacity(e)));
  if (free >= Math.max(1, capacity * AI_SWAP_FREE_CAPACITY_SHARE)) return state;

  const target = fleetTargetPower(e, profile);
  const power = { attack: getFleetAttackPower(e, allCombatShips(e)), defense: shipDefensePower(e) };
  const stat = power.attack < target ? 'attack' : power.defense < target ? 'defense' : null;
  if (!stat) return state;
  const other = stat === 'attack' ? 'defense' : 'attack';

  const budget = { credits: spendableAfterResearch(state, e, profile) * profile.shipBudgetShare, titanium: spendableTitanium(e, profile) };
  const best = combatShipsByStrength(e, stat).find((t) => {
    const unit = getShipCost(e, t, 1);
    return unit.credits <= budget.credits && unit.titanium <= budget.titanium;
  });
  if (!best) return state;
  const bestPower = shipPower(e, best, stat);
  const weak = SHIP_TYPE_IDS.filter(
    (t) => (e.ships[t] ?? 0) > 0 && SHIPS[t].kind === 'combat' && !isSpecialShip(t) && shipPower(e, t, stat) * AI_SWAP_MIN_GAIN <= bestPower,
  ).sort((a, b) => shipPower(e, a, stat) - shipPower(e, b, stat) || shipPower(e, a, other) - shipPower(e, b, other))[0];
  if (!weak) return state;

  const unit = getShipCost(e, best, 1);
  const byCredits = unit.credits > 0 ? floorSafe(budget.credits / unit.credits) : Number.MAX_SAFE_INTEGER;
  const byTitanium = unit.titanium > 0 ? floorSafe(budget.titanium / unit.titanium) : Number.MAX_SAFE_INTEGER;
  // Bis zum Flottenziel: freie Plätze bringen bestPower, jeder Tausch bestPower − Kraft des schwachen Schiffs
  const gain = bestPower - shipPower(e, weak, stat);
  const needed = ceilSafe(Math.max(0, target - power[stat] - free * bestPower) / gain);
  // Der andere Wert darf nicht unter das Flottenziel fallen
  const otherLoss = shipPower(e, weak, other) - shipPower(e, best, other);
  const allowed = power[other] - Math.min(power[other], target);
  const byOther = otherLoss > 0 ? floorSafe(allowed / otherLoss) : Number.MAX_SAFE_INTEGER;
  const dismiss = Math.min(e.ships[weak] ?? 0, Math.min(byCredits, byTitanium) - free, needed, byOther);
  if (dismiss <= 0) return state;

  const dismissAction = { type: 'DISMISS_SHIPS', empireId: id, shipType: weak, count: dismiss } as const;
  if (!validateAction(state, dismissAction).ok) return state;
  const dismissed = applyAction(state, dismissAction);
  const build = { type: 'BUILD_SHIPS', empireId: id, shipType: best, count: dismiss + free } as const;
  return validateAction(dismissed, build).ok ? applyAction(dismissed, build) : state;
}

function validTargets(state: GameState, id: EmpireId, check: typeof checkCanAttack): EmpireId[] {
  return getSortedEmpireIds(state).filter((t) => t !== id && check(state, id, t).ok);
}

/**
 * Ist das Ziel für diese KI gesperrt, weil es in den letzten AI_SPY_TARGET_COOLDOWN_TICKS ausspioniert wurde?
 * Menschliche Spieler sperrt die Mission irgendeiner KI für alle KI (keine Berichtsflut); KI-Ziele nur die eigene
 * Mission, weil jede KI seit Phase 63 eigene Berichte braucht. Ohne spyingId zählt jede KI.
 */
export function isSpiedRecentlyByAi(state: GameState, targetId: EmpireId, spyingId?: EmpireId): boolean {
  const target = state.empires[targetId];
  const shared = spyingId === undefined || !target?.isAI;
  return Object.values(state.empires).some((other) => {
    if (!other.isAI || (!shared && other.id !== spyingId)) return false;
    const last = other.lastSpyTickByTarget[targetId];
    return last !== undefined && state.tick - last < AI_SPY_TARGET_COOLDOWN_TICKS;
  });
}

/**
 * Jüngster Bericht über ein Ziel, der jung genug für Entscheidungen ist (Phase 63: die KI kennt andere nur aus
 * Aufklärung, öffentlich ist nur die Punktzahl). Seit Phase 127 zählt auch die geteilte Aufklärung der Allianz
 * (Speicher aus Phase 124, KI-Imperien teilen immer); bei gleichem Alter der eigene.
 */
export function aiFreshIntel(state: GameState, empire: Empire, targetId: EmpireId): KnownIntel | undefined {
  let known = empire.knownIntel[targetId];
  const alliance = findAllianceOf(getAlliances(state), empire.id);
  if (alliance) {
    for (const shared of getAllianceIntel(state)) {
      if (shared.allianceId !== alliance.id || shared.report.targetId !== targetId || shared.sharedBy === empire.id || !shared.report.intel) continue;
      if (!known || shared.tick > known.tick) known = { tick: shared.tick, intel: shared.report.intel };
    }
  }
  if (!known || state.tick - known.tick > AI_INTEL_MAX_AGE_TICKS) return undefined;
  // Phase 144: Hat das Ziel seitdem eine Verteidigung verloren (Angriffs-Status ist öffentlich), kann es aufgerüstet haben
  if (AI_RECON.enabled && state.empires[targetId]?.lostDefenseTicks.some((t) => t >= known.tick)) return undefined;
  return known;
}

/**
 * Geschätzte Verteidigung eines Ziels laut eigenem Bericht; null ohne brauchbaren Bericht. Fehlen im Bericht die
 * Schiffe, schätzt die KI sie aus der öffentlichen Punktzahl (guessShipsFromScore), fehlt die Forschung, nimmt sie
 * ihre eigene an. Eine Mindestverteidigung aus einem verlorenen Angriff (Phase 65) ist die Untergrenze; sie reicht
 * auch ohne Bericht als Schätzung.
 */
export function aiEstimatedDefense(state: GameState, empire: Empire, targetId: EmpireId): number | null {
  const seen = aiSeenTarget(state, empire, targetId);
  const estimate = seen ? getDefensePower(seen) : null;
  const floor = getAiDefenseFloor(empire, targetId, state.tick);
  return floor === null ? estimate : Math.max(estimate ?? 0, floor);
}

/** Das Ziel, wie die KI es aus ihrem Bericht (und der öffentlichen Punktzahl) kennt; null ohne brauchbaren Bericht. */
function aiSeenTarget(state: GameState, empire: Empire, targetId: EmpireId): Empire | null {
  const known = aiFreshIntel(state, empire, targetId);
  if (!known) return null;
  const target = empireOf(state, targetId);
  // Phase 144: Wer kürzlich eine Verteidigung verloren hat (öffentlicher Angriffs-Status), hält im Wiederaufbau seine Flotte daheim
  const rebuilding = AI_REBUILD.enabled && target.lostDefenseTicks.some((t) => state.tick - t <= AI_REBUILD.memoryTicks);
  const homeShare = rebuilding ? 1 : AI_GUESS_HOME_COMBAT_SHARE;
  let intel = known.intel.ships ? known.intel : { ...known.intel, ships: guessShipsFromScore(target.race, getEmpireScore(target), known.intel, homeShare) };
  // … und ihre Angriffsflotten aus dem Bericht kommen heim und bleiben dort
  if (rebuilding && intel.ships && intel.fleets) {
    let ships = intel.ships;
    for (const fleet of intel.fleets) if (!fleet.mission) ships = addShips(ships, fleet.ships);
    intel = { ...intel, ships };
  }
  return empireFromIntel(target, { ...known, intel }, empire.research);
}

/**
 * Ziel für eine Mission nach ihrem Zweck (siehe AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT ff.) unter den erlaubten Zielen, die
 * keine KI kürzlich ausspioniert hat; null, wenn keines passt. Enteilte Rivalen (Phase 149) gehen vor, bei Gleichstand
 * gewinnt die kleinere ID.
 */
export function chooseSpyTarget(state: GameState, id: EmpireId, profile: AiProfile, mission: SpyMission): EmpireId | null {
  const e = empireOf(state, id);
  const candidates = validTargets(state, id, checkCanSpy).filter((t) => !isSpiedRecentlyByAi(state, t, id));
  const rivals = getRunawayRivals(state, id);
  let best: EmpireId | null = null;
  let bestScore = 0;
  const consider = (t: EmpireId, score: number, threshold: number) => {
    if (score < threshold) return;
    const ahead = best === null ? 1 : Number(rivals.has(t)) - Number(rivals.has(best));
    if (ahead > 0 || (ahead === 0 && score > bestScore)) {
      best = t;
      bestScore = score;
    }
  };
  if (mission === 'recon') {
    // Aufklären lohnt nur mit Angriffsflotte; Ziele ohne brauchbaren Bericht, das am längsten nicht aufgeklärte
    // zuerst (nie aufgeklärt vor allen anderen). Seit Phase 80 unabhängig von der Punktzahl: vorher kam der
    // Spitzenreiter als größtes Ziel praktisch nie dran und wurde deshalb auch nie angegriffen.
    if (getFleetAttackPower(e, chooseAttackFleet(e)) <= 0) return null;
    for (const t of candidates) {
      if (aiFreshIntel(state, e, t)) continue;
      const last = e.knownIntel[t];
      consider(t, last ? state.tick - last.tick : Number.POSITIVE_INFINITY, 0);
    }
  } else if (mission === 'theft') {
    for (const t of candidates) {
      const known = aiFreshIntel(state, e, t);
      if (!known) continue;
      const { credits, titanium } = known.intel.resources;
      consider(t, (credits + titanium * MARKET_BASE_PRICE) / Math.max(1, known.intel.quadrants), AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT);
    }
  } else {
    const ownDefense = getDefensePower(e);
    for (const t of candidates) {
      const seen = aiSeenTarget(state, e, t);
      if (!seen) continue;
      const threat = getFleetAttackPower(seen, seen.ships);
      if (threat > ownDefense || rivals.has(t)) consider(t, threat, 0);
    }
  }
  return best;
}

/**
 * Ticks, bis die KI wieder eine Angriffsflotte starten darf (Phase 144): 0, solange weniger als maxAttackFleets eigene
 * Angriffsflotten unterwegs sind, sonst bis die erste zurück ist (Rückflug bzw. Restflug plus Rückflug).
 */
export function aiAttackReadyIn(empire: Empire, profile: AiProfile): number {
  const out = empire.fleets.filter((f) => !f.mission);
  if (out.length < profile.maxAttackFleets) return 0;
  return Math.min(...out.map((f) => (f.phase === 'returning' ? f.ticksLeft : f.ticksLeft + getFleetTravelTicks(empire, f.ships))));
}

/** Abstand zwischen zwei Vorrangstufen bei der Zielwahl der Aufklärung; größer als jedes Alter eines Berichts in Ticks. */
const RECON_PRIORITY_STEP = Number.MAX_SAFE_INTEGER / 4;

/**
 * Ziel einer geplanten Aufklärung (Phase 144): Ist die Angriffsflotte in höchstens AI_RECON.leadTicks bereit und hätte
 * dann kein Ziel einen Bericht, der noch jung genug ist und attackMargin erreicht, klärt die KI ein Ziel auf, das sie
 * angreifen darf und für das der Bericht dann fehlt oder zu alt wäre: Ziele mit Racherecht zuerst, dann enteilte Rivalen
 * (Phase 149; für sie auch, wenn ein anderes Ziel schon lohnt), sonst das am längsten nicht aufgeklärte (nie aufgeklärte vor allen). null, wenn nichts zu planen ist; nicht während des Wiederaufbaus.
 */
export function aiPlannedReconTarget(state: GameState, id: EmpireId, profile: AiProfile): EmpireId | null {
  if (!AI_RECON.enabled) return null;
  const e = empireOf(state, id);
  const readyIn = aiAttackReadyIn(e, profile);
  if (readyIn > AI_RECON.leadTicks || aiRebuilding(state, id, profile)) return null;
  const power = getFleetAttackPower(e, chooseAttackFleet(e, profile.attackFleetShare));
  if (power <= 0) return null;
  const readyTick = state.tick + Math.max(readyIn, SPY_TRAVEL_TICKS);
  const freshAtReady = (t: EmpireId) => {
    const known = aiFreshIntel(state, e, t);
    return known !== undefined && readyTick - known.tick <= AI_INTEL_MAX_AGE_TICKS;
  };
  const targets = validTargets(state, id, checkCanAttack);
  const rivals = getRunawayRivals(state, id);
  const worthwhile = targets.some((t) => {
    if (!freshAtReady(t)) return false;
    const defense = aiEstimatedDefense(state, e, t);
    return defense !== null && (defense <= 0 || power / defense >= profile.attackMargin);
  });
  let best: EmpireId | null = null;
  let bestScore = -1;
  for (const t of targets) {
    if (worthwhile && !rivals.has(t)) continue;
    if (freshAtReady(t) || isSpiedRecentlyByAi(state, t, id) || !checkCanSpy(state, id, t).ok) continue;
    const last = e.knownIntel[t];
    const age = last ? state.tick - last.tick : RECON_PRIORITY_STEP / 2;
    // Racherecht vor allem anderen, dann enteilte Rivalen, danach das älteste bzw. fehlende Wissen
    const priority = hasRevengeRight(state, e, t) ? 2 : rivals.has(t) ? 1 : 0;
    const score = priority * RECON_PRIORITY_STEP + age;
    if (score > bestScore) {
      best = t;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Startet mit Wahrscheinlichkeit spyChancePerTick eine Spionagemission. Die Mission wird gewürfelt, das Ziel
 * nach ihrem Zweck gewählt (chooseSpyTarget); ohne passendes Ziel unterbleibt sie.
 */
export function aiSpy(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  // Die KI schickt nur ihr stärkstes Spionageschiff (das sie auch baut)
  const spyType = getSpyShipType(empireOf(state, id).race);
  const spiesFor = (e: Empire): ShipCounts => ({ [spyType]: Math.max(1, floorSafe((e.ships[spyType] ?? 0) * AI_SPY_SHARE_PER_MISSION)) });
  // Phase 144: geplante Aufklärung vor dem Angriff, ohne Würfel; danach würfelt die KI wie bisher
  const planned = (empireOf(state, id).ships[spyType] ?? 0) > 0 ? aiPlannedReconTarget(state, id, profile) : null;
  const afterPlan = planned ? tryApply(state, { type: 'SPY', empireId: id, targetId: planned, mission: 'recon', spies: spiesFor(empireOf(state, id)) }) : state;

  let [r, s] = roll(afterPlan);
  if (r >= profile.spyChancePerTick) return s;

  const e = empireOf(s, id);
  const available = e.ships[spyType] ?? 0;
  if (available === 0) return s;
  const spies = spiesFor(e);

  [r, s] = roll(s);
  const mission: SpyMission =
    r < AI_SPY_MISSION_THRESHOLDS.recon ? 'recon' : r < AI_SPY_MISSION_THRESHOLDS.theft ? 'theft' : 'sabotage';
  // Ohne passendes Ziel für Raub oder Sabotage sammelt die KI Berichte (Phase 63)
  let targetId = chooseSpyTarget(s, id, profile, mission);
  let sentMission = mission;
  if (!targetId && mission !== 'recon') {
    targetId = chooseSpyTarget(s, id, profile, 'recon');
    sentMission = 'recon';
  }
  if (!targetId) return s;
  // Schattenkuriere (Phase 92) fliegen nur bei Raub mit, seit Phase 140 nur so viele, wie für den vollen Beutezuschlag nötig
  const courier = getSpecialShipType(e.race);
  if (sentMission === 'theft' && courier) {
    const couriers = Math.min(e.ships[courier] ?? 0, getTheftBonusShipsNeeded(courier));
    if (couriers > 0) spies[courier] = couriers;
  }
  return tryApply(s, { type: 'SPY', empireId: id, targetId, mission: sentMission, spies });
}

/** Fähigkeiten von Spezialschiffen, die in der Angriffsflotte wirken: solche Schiffe schickt die KI alle mit (Phase 92/93). */
const FLEET_ABILITIES: ReadonlySet<string> = new Set(['fleetCommand', 'jumpDrive', 'salvage', 'plunder', 'assimilate', 'scorch']);

/** Anteil der Heimat-Kampfschiffe, den die KI auf einen Angriff schickt (Phase 139: Anteil aus dem Profil). */
export function chooseAttackFleet(empire: Empire, share: number = getAiProfile(empire).attackFleetShare): ShipCounts {
  const fleet: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) {
    const n = empire.ships[id] ?? 0;
    if (n === 0 || SHIPS[id].kind !== 'combat') continue;
    // Spezialschiffe, deren Wirkung an der Flotte hängt, fliegen alle mit (auch ohne Angriff, z. B. der Bergungsträger)
    const kind = SHIPS[id].ability?.kind;
    if (kind && FLEET_ABILITIES.has(kind)) {
      fleet[id] = n;
      continue;
    }
    // Reine Verteidiger (Angriff 0) bleiben daheim
    if (SHIPS[id].attack === 0) continue;
    const send = floorSafe(n * share);
    if (send > 0) fleet[id] = send;
  }
  return fleet;
}

/** Phase 139: eigene Angriffsflotten unterwegs (Hin- und Rückflug), Spione zählen nicht. */
export function aiAttackFleetsOut(empire: Empire): number {
  return empire.fleets.filter((f) => !f.mission).length;
}

/**
 * Phase 139: Hat das Imperium eine feindliche Angriffsflotte im Anflug auf sich bemerkt (THREAT_SPOTTED aus eigener oder
 * Allianz-Aufklärung, Ankunft noch nicht erreicht)? Spionageflotten zählen nicht.
 */
export function aiThreatSpotted(state: GameState, id: EmpireId): boolean {
  return state.events.some(
    (e) => e.type === 'THREAT_SPOTTED' && e.empireId === id && e.targetId === id && !e.mission && e.arrivalTick > state.tick,
  );
}

/**
 * Prüft mit Wahrscheinlichkeit attackChancePerTick einen Angriff und greift das Ziel mit dem
 * besten Kräfteverhältnis an, sofern es attackMargin erreicht. Die Verteidigung schätzt sie aus ihren eigenen
 * Aufklärungsberichten (Phase 63, löst E13 ab); Ziele ohne brauchbaren Bericht greift sie nicht an.
 * Ziele mit Racherecht gehen vor, wenn eines von ihnen attackMargin erreicht, danach enteilte Rivalen (Phase 149).
 */
export function aiAttack(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const [r, s] = roll(state);
  if (r >= profile.attackChancePerTick) return s;

  const e = empireOf(s, id);
  // Phase 139: Flotten-Rücklage – erst nach dem Würfeln geprüft, damit der Zufallsstrom der übrigen Züge gleich bleibt
  if (aiAttackFleetsOut(e) >= profile.maxAttackFleets) return s;
  if (profile.holdAttackOnThreat > 0 && aiThreatSpotted(s, id)) return s;
  // Phase 144: während des Wiederaufbaus bleibt die Flotte daheim
  if (aiRebuilding(s, id, profile)) return s;
  const fleet = chooseAttackFleet(e, profile.attackFleetShare);
  const power = getFleetAttackPower(e, fleet);
  if (power <= 0) return s;

  const rivals = getRunawayRivals(s, id);
  const best = { revenge: null as EmpireId | null, rival: null as EmpireId | null, other: null as EmpireId | null };
  const bestRatio = { revenge: profile.attackMargin, rival: profile.attackMargin, other: profile.attackMargin };
  for (const t of validTargets(s, id, checkCanAttack)) {
    const defense = aiEstimatedDefense(s, e, t);
    if (defense === null) continue;
    const ratio = defense > 0 ? power / defense : Number.POSITIVE_INFINITY;
    const group = hasRevengeRight(s, e, t) ? 'revenge' : rivals.has(t) ? 'rival' : 'other';
    if (ratio >= bestRatio[group]) {
      best[group] = t;
      bestRatio[group] = ratio;
    }
  }
  const bestTarget = best.revenge ?? best.rival ?? best.other;
  if (!bestTarget) return s;
  return tryApply(s, { type: 'LAUNCH_ATTACK', empireId: id, targetId: bestTarget, ships: fleet });
}

// ---------------------------------------------------------------------------
// Anfängerschutz (Phase 143)
// ---------------------------------------------------------------------------

/** Flotte, die die KI zum Schutzende noch bestellen will, mit Kosten und Zeitplan (aiProtectionPlan). */
export interface AiProtectionPlan {
  /** Schiffe, die noch zu bestellen sind (vorhandene und im Bau befindliche sind abgezogen) */
  ships: ShipCounts;
  /** Kosten dieser Schiffe mit dem Rabatt der geplanten Konstruktionshallen */
  cost: Resources;
  /** Kosten dieser Schiffe mit den Konstruktionshallen, die schon stehen (beim Bestellen) */
  costNow: Resources;
  /** Konstruktionshallen, die beim Bestellen stehen sollen (vorhandene, wenn sich weitere nicht lohnen) */
  halls: number;
  /** Docks, die für die Kapazität der Flotte nötig sind */
  docks: number;
  /** Ticks vor Schutzende, an denen bestellt wird: längste Bauzeit der geplanten Schiffe (0 ohne Schiffe) */
  orderTicks: number;
}

const NO_COST: Resources = { credits: 0, titanium: 0, nexium: 0 };
const costValue = (cost: Resources, price: number) => cost.credits + cost.titanium * price;

/** Günstigstes Kampfschiff für den Wert stat: größte Kraft je Kosten (Titanium zum Kurs bewertet), ohne Spezialschiffe. */
function cheapestShip(empire: Empire, stat: 'attack' | 'defense', price: number): ShipTypeId | undefined {
  let best: ShipTypeId | undefined;
  let bestRatio = 0;
  for (const t of combatShipsByStrength(empire, stat)) {
    const ratio = shipPower(empire, t, stat) / Math.max(1, costValue(getShipCost(empire, t, 1), price));
    if (ratio > bestRatio) {
      best = t;
      bestRatio = ratio;
    }
  }
  return best;
}

function queuedShips(empire: Empire, shipType: ShipTypeId): number {
  return empire.shipQueue.filter((o) => o.shipType === shipType).reduce((sum, o) => sum + o.count, 0);
}

/**
 * Plan der Schutzflotte (Phase 143) für die Quadranten samt laufender Käufe: Angriffs- und Verteidigungskraft je
 * AI_PROTECTION_FLEET_SHARE × fleetPowerPerQuadrant × Quadranten – zuerst das günstigste Angriffsschiff, seine
 * Verteidigung zählt mit, den Rest das günstigste Verteidigungsschiff –, Spionageschiffe nach spiesPerQuadrant.
 * Konstruktionshallen bis zur Wirkungsgrenze, wenn ihr Rabatt auf diese Flotte mindestens AI_PROTECTION_HALL_MIN_GAIN ×
 * ihre Baukosten spart; Docks, bis die Kapazität reicht.
 */
export function aiProtectionPlan(empire: Empire, profile: AiProfile, price: number): AiProtectionPlan {
  const quadrants = empire.quadrants + getPendingQuadrants(empire);
  const target = quadrants * profile.fleetPowerPerQuadrant * AI_PROTECTION_FLEET_SHARE;
  const ships: ShipCounts = {};
  const add = (t: ShipTypeId, n: number) => {
    if (n > 0) ships[t] = (ships[t] ?? 0) + n;
  };
  const spyType = getSpyShipType(empire.race);
  add(spyType, floorSafe(quadrants * profile.spiesPerQuadrant) - (empire.ships[spyType] ?? 0) - queuedShips(empire, spyType));
  let defenseMissing = target - shipDefensePower(empire);
  const attackMissing = target - getFleetAttackPower(empire, allCombatShips(empire));
  const attacker = cheapestShip(empire, 'attack', price);
  if (attacker && attackMissing > 0) {
    const n = ceilSafe(attackMissing / shipPower(empire, attacker, 'attack'));
    add(attacker, n);
    defenseMissing -= n * shipPower(empire, attacker, 'defense');
  }
  const defender = cheapestShip(empire, 'defense', price);
  if (defender && defenseMissing > 0) add(defender, ceilSafe(defenseMissing / shipPower(empire, defender, 'defense')));

  const types = SHIP_TYPE_IDS.filter((t) => (ships[t] ?? 0) > 0);
  const atSize = { ...empire, quadrants };
  const withHalls = (halls: number): Empire => ({ ...atSize, buildings: { ...empire.buildings, constructionHall: halls } });
  const costWith = (halls: number) => types.reduce((sum, t) => addCost(sum, getShipCost(withHalls(halls), t, 1), ships[t]!), NO_COST);
  const hallsHave = empire.buildings.constructionHall + queuedBuildings(empire, 'constructionHall');
  const hallCap = Math.max(hallsHave, getBuildingEffectCap(atSize, 'constructionHall') ?? 0);
  const saving = costValue(costWith(hallsHave), price) - costValue(costWith(hallCap), price);
  const hallsCost = hallCap > hallsHave ? getBuildingCost(empire, 'constructionHall', hallCap - hallsHave).credits : 0;
  const halls = hallCap > hallsHave && saving >= hallsCost * AI_PROTECTION_HALL_MIN_GAIN ? hallCap : hallsHave;

  const docks = aiDocksFor(atSize, ships);

  const orderTicks = types.length > 0 ? Math.max(...types.map((t) => getShipBuildTicks(empire, t))) : 0;
  return { ships, cost: costWith(halls), costNow: costWith(empire.buildings.constructionHall), halls, docks, orderTicks };
}

/**
 * Docks (vorhandene, laufende und fehlende), damit die Kapazität für die Schiffe zusätzlich zu den belegten reicht
 * (Phase 143, seit Phase 144 auch für den Wiederaufbau-Plan).
 */
function aiDocksFor(empire: Empire, ships: ShipCounts): number {
  const docksHave = empire.buildings.dock + queuedBuildings(empire, 'dock');
  const capacityWith = (docks: number) => getShipCapacity({ ...empire, buildings: { ...empire.buildings, dock: docks } });
  const needed = getUsedCapacity(empire) + SHIP_TYPE_IDS.reduce((sum, t) => sum + (ships[t] ?? 0) * SHIPS[t].capacity, 0);
  const perDock = capacityWith(docksHave + 1) - capacityWith(docksHave);
  return docksHave + (perDock > 0 ? Math.max(0, ceilSafe((needed - capacityWith(docksHave)) / perDock)) : 0);
}

/** Ticks bis zum Bestellen der Schutzflotte (≤ 0: bestellen); null ohne Anfängerschutz (Phase 143). */
export function aiTicksToShipOrder(state: { tick: number }, empire: Empire, plan: AiProtectionPlan): number | null {
  const left = empire.protectedUntilTick - state.tick;
  return left > 0 ? left - plan.orderTicks : null;
}

/** Ticks Vorlauf für Hallen und Docks: Bauzeit plus Quadrantenkauf, damit Platz für sie rechtzeitig ankommt. */
function aiPrepLeadTicks(empire: Empire): number {
  return Math.max(getBuildingTicks(empire, 'constructionHall'), getBuildingTicks(empire, 'dock')) + getAnnexTicks(empire);
}

/** Hallen und Docks, die laut Plan noch fehlen – erst im Vorlauf (aiPrepLeadTicks), Hallen nur, solange sie noch rechtzeitig fertig werden. */
function aiPrepMissing(empire: Empire, plan: AiProtectionPlan, toOrder: number): { halls: number; docks: number } {
  if (toOrder > aiPrepLeadTicks(empire)) return { halls: 0, docks: 0 };
  const hallsHave = empire.buildings.constructionHall + queuedBuildings(empire, 'constructionHall');
  const halls = toOrder >= getBuildingTicks(empire, 'constructionHall') ? Math.max(0, plan.halls - hallsHave) : 0;
  return { halls, docks: Math.max(0, plan.docks - empire.buildings.dock - queuedBuildings(empire, 'dock')) };
}

/**
 * Minen, die bis zum Bestellen zusätzlich nötig sind, damit das Titanium der Schutzflotte reicht (Phase 143):
 * Fehlbetrag = Titanium des Plans − Vorrat über der Rücklage − Förderung bis zum Bestellen (auch der Minen im Bau),
 * geteilt durch die Förderung einer neuen Mine ab ihrer Fertigstellung. 0, wenn eine neue Mine nicht mehr rechtzeitig
 * fördert (dann kauft die KI am Markt, aiTrade).
 */
export function aiProtectionMinesNeeded(empire: Empire, profile: AiProfile, plan: AiProtectionPlan, toOrder: number): number {
  const productive = toOrder - getBuildingTicks(empire, 'titaniumMine');
  if (productive <= 0) return 0;
  const shortfall = aiProtectionTitaniumShortfall(empire, profile, plan, toOrder);
  return shortfall > 0 ? ceilSafe(shortfall / (titaniumPerMine(empire) * productive)) : 0;
}

/** Förderung einer Mine je Tick mit allen Boni (ohne Minen der Grundwert). */
function titaniumPerMine(empire: Empire): number {
  const perTick = getTitaniumPerTick(empire);
  const mines = empire.buildings.titaniumMine;
  return mines > 0 && perTick > 0 ? perTick / mines : MINE_TITANIUM_PER_TICK;
}

/**
 * Titanium, das der Schutzflotte beim Bestellen fehlt (Phase 143): Titanium des Plans − Vorrat über der Rücklage −
 * Förderung bis zum Bestellen, auch der Minen im Bau ab ihrer Fertigstellung. Was Minen nicht mehr rechtzeitig decken,
 * kauft die KI mit Credits (aiTrade, aiProtectionShips).
 */
export function aiProtectionTitaniumShortfall(empire: Empire, profile: AiProfile, plan: AiProtectionPlan, toOrder: number): number {
  const ticks = Math.max(0, toOrder);
  const productive = Math.max(0, ticks - getBuildingTicks(empire, 'titaniumMine'));
  // Vorrat über der Rücklage, auch negativ: liegt er darunter, fehlt auch das
  const stock = empire.resources.titanium - aiReserve(empire, profile).titanium;
  const have = stock + getTitaniumPerTick(empire) * ticks + queuedBuildings(empire, 'titaniumMine') * titaniumPerMine(empire) * productive;
  // beim Bestellen zählen die tatsächlichen Kosten (Hallen, die noch nicht stehen, geben keinen Rabatt)
  const need = toOrder <= 0 ? plan.costNow.titanium : plan.cost.titanium;
  return Math.max(0, need - have);
}

/**
 * Credits für Wachstum (Raumhäfen, Quadranten) vor dem Bestellen (Phase 143): verfügbare Credits, aber höchstens so viel,
 * dass mit den Einnahmen bis zum Bestellen die Kosten der Flotte sowie fehlender Hallen, Docks und Minen bezahlt sind.
 */
export function aiProtectionGrowthCredits(empire: Empire, profile: AiProfile, plan: AiProtectionPlan, toOrder: number): number {
  const now = spendable(empire, profile);
  const missing = aiPrepMissing(empire, plan, 0);
  const halls = Math.max(0, plan.halls - empire.buildings.constructionHall - queuedBuildings(empire, 'constructionHall'));
  const mines = aiProtectionMinesNeeded(empire, profile, plan, toOrder);
  const prep =
    (halls > 0 ? getBuildingCost(empire, 'constructionHall', halls).credits : 0) +
    (missing.docks > 0 ? getBuildingCost(empire, 'dock', missing.docks).credits : 0) +
    (mines > 0 ? getBuildingCost(empire, 'titaniumMine', mines).credits : 0);
  return Math.max(0, Math.min(now, now + getCreditsPerTick(empire) * toOrder - plan.cost.credits - prep));
}

/**
 * Bauen vor dem Bestellen (Phase 143): zuerst fehlende Docks, Konstruktionshallen (aiPrepMissing) und Minen
 * (aiProtectionMinesNeeded) mit allen verfügbaren Credits, dann Raumhäfen auf alle übrigen freien Quadranten mit den
 * Credits für Wachstum (aiProtectionGrowthCredits).
 */
function aiProtectionBuild(state: GameState, id: EmpireId, profile: AiProfile, toOrder: number): GameState {
  let s = state;
  const price = s.markets.titanium.referencePrice;
  for (let i = 0; i < AI_MAX_BUILD_ORDERS_PER_TURN; i++) {
    const e = empireOf(s, id);
    const free = getFreeQuadrants(e);
    if (free <= 0) break;
    const plan = aiProtectionPlan(e, profile, price);
    const prep = aiPrepMissing(e, plan, toOrder);
    const mines = aiProtectionMinesNeeded(e, profile, plan, toOrder);
    const [building, missing, credits]: [BuildingId, number, number] =
      prep.docks > 0
        ? ['dock', prep.docks, spendable(e, profile)]
        : prep.halls > 0
          ? ['constructionHall', prep.halls, spendable(e, profile)]
          : mines > 0
            ? ['titaniumMine', mines, spendable(e, profile)]
            : ['spaceport', free, aiProtectionGrowthCredits(e, profile, plan, toOrder)];
    const action = { type: 'BUILD', empireId: id, building, count: 1 } as const;
    const budget = { credits, titanium: spendableTitanium(e, profile), nexium: 0 };
    const count = affordableCount(s, action, Math.min(missing, free), budget, (n) => getBuildingCost(e, building, n));
    if (count <= 0) break;
    s = applyAction(s, { ...action, count });
  }
  return s;
}

/**
 * Quadranten kaufen vor dem Bestellen (Phase 143): Platz für fehlende Hallen und Docks im Vorlauf mit allen verfügbaren
 * Credits; sonst nur ohne freien Quadranten, mit den Credits für Wachstum und höchstens bis AI_PROTECTION_MAX_PENDING_SHARE
 * laufender Käufe. Ohne Flottenbedingung.
 */
function aiProtectionAnnex(state: GameState, id: EmpireId, profile: AiProfile, toOrder: number): GameState {
  const e = empireOf(state, id);
  const plan = aiProtectionPlan(e, profile, state.markets.titanium.referencePrice);
  const free = getFreeQuadrants(e);
  const pending = getPendingQuadrants(e);
  const prep = aiPrepMissing(e, plan, toOrder);
  const prepLand = prep.halls + prep.docks - free - pending;
  const action = { type: 'ANNEX_QUADRANTS', empireId: id, count: 1 } as const;
  const costOf = (n: number) => ({ credits: getAnnexCost(e, n), titanium: 0, nexium: 0 });
  if (prepLand > 0) {
    const count = affordableCount(state, action, prepLand, { credits: spendable(e, profile), titanium: 0, nexium: 0 }, costOf);
    return count > 0 ? applyAction(state, { ...action, count }) : state;
  }
  if (free > 0) return state;
  const limit = floorSafe(e.quadrants * AI_PROTECTION_MAX_PENDING_SHARE) - pending;
  const budget = { credits: aiProtectionGrowthCredits(e, profile, plan, toOrder), titanium: 0, nexium: 0 };
  const count = affordableCount(state, action, limit, budget, costOf);
  return count > 0 ? applyAction(state, { ...action, count }) : state;
}

/**
 * Kauft beim Bestellen fehlendes Titanium für die Schutzflotte (Phase 143) mit den Credits, die die Flotte selbst nicht
 * braucht (aiBuyTitaniumNow).
 */
function aiProtectionBuyTitanium(state: GameState, id: EmpireId, profile: AiProfile, plan: AiProtectionPlan): GameState {
  const e = empireOf(state, id);
  return aiBuyTitaniumNow(state, id, aiProtectionTitaniumShortfall(e, profile, plan, 0), spendable(e, profile) - plan.costNow.credits);
}

/**
 * Kauft sofort bis zu `amount` Titanium für höchstens `credits` (Phase 143, verallgemeinert in Phase 144): erst aus dem
 * Orderbuch bis zum oberen Rand des Preisbands, den Rest beim System-Händler.
 */
function aiBuyTitaniumNow(state: GameState, id: EmpireId, amount: number, credits: number): GameState {
  let s = state;
  let missing = floorSafe(amount);
  let budget = credits;
  if (missing < MARKET_MIN_ORDER.titanium || budget <= 0) return s;
  const ref = s.markets.titanium.referencePrice;
  const band = getPriceBand(ref);
  const book = sortOrders(s.markets.titanium.orders.filter((o) => o.empireId !== id));
  const fromBook = planOrder(book, 'buy', missing, band.maxCents);
  if (fromBook.amount >= MARKET_MIN_ORDER.titanium && fromBook.credits + fromBook.fee <= budget) {
    const before = s;
    s = tryApply(s, { type: 'PLACE_ORDER', empireId: id, good: 'titanium', side: 'buy', count: fromBook.amount, priceCents: band.maxCents, keepRest: false });
    if (s !== before) {
      missing -= fromBook.amount;
      budget -= fromBook.credits + fromBook.fee;
    }
  }
  const perUnit = getSystemTradeQuote('titanium', ref, 'buy', 1).credits;
  const count = Math.min(missing, perUnit > 0 ? floorSafe(budget / perUnit) : 0);
  return count > 0 ? tryApply(s, { type: 'SYSTEM_TRADE', empireId: id, good: 'titanium', side: 'buy', count }) : s;
}

/** Bestellt die Schutzflotte (Phase 143) mit allen verfügbaren Credits: Verteidigung, Angriff, dann Spionage. */
function aiProtectionShips(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  let s = aiProtectionBuyTitanium(state, id, profile, aiProtectionPlan(empireOf(state, id), profile, state.markets.titanium.referencePrice));
  const plan = aiProtectionPlan(empireOf(s, id), profile, s.markets.titanium.referencePrice);
  const types = SHIP_TYPE_IDS.filter((t) => (plan.ships[t] ?? 0) > 0);
  const rank = (t: ShipTypeId) => (SHIPS[t].kind === 'spy' ? 2 : SHIPS[t].defense >= SHIPS[t].attack ? 0 : 1);
  for (const t of types.sort((a, b) => rank(a) - rank(b))) {
    s = buyShips(s, id, profile, t, spendable(empireOf(s, id), profile), plan.ships[t]!);
  }
  return s;
}

// ---------------------------------------------------------------------------
// Wiederaufbau nach einem Angriff (Phase 144)
// ---------------------------------------------------------------------------

/** Was der KI nach einem Angriff daheim an Abwehr fehlt und womit sie es deckt (aiRebuildPlan). */
export interface AiRebuildPlan {
  /** günstigstes Verteidigungsschiff (Kraft je Kosten, Titanium zum Kurs) */
  shipType: ShipTypeId;
  /** so viele Schiffe davon fehlen */
  count: number;
  /** fehlende Verteidigungskraft */
  missingDefense: number;
}

/**
 * Verteidigung, die beim nächsten Angriff daheim stehen kann (Phase 144): Heimat samt Grundverteidigung der Quadranten,
 * Schiffe im Bau und Flotten auf dem Rückweg (sie sind spätestens nach einer Flugzeit zurück, etwa so lange wie ein Bau).
 */
export function aiRebuildDefense(empire: Empire): number {
  let extra = 0;
  for (const order of empire.shipQueue) extra += order.count * SHIPS[order.shipType].defense;
  for (const fleet of empire.fleets) {
    if (fleet.phase === 'returning' && !fleet.mission) extra += sumShips(fleet.ships, (t) => SHIPS[t].defense);
  }
  return getDefensePower(empire) + extra * getDefenseMultiplier(empire);
}

/**
 * Wiederaufbau-Plan (Phase 144): Hat sich die KI einen Angriff gemerkt (getAiRebuild), soll daheim
 * AI_REBUILD.margin × seine Kraft stehen, höchstens Grundverteidigung + AI_REBUILD.maxTargetFactor × Flottenziel.
 * null, wenn nichts fehlt, nichts gemerkt ist oder der Plan abgeschaltet ist.
 */
export function aiRebuildPlan(state: GameState, empire: Empire, profile: AiProfile): AiRebuildPlan | null {
  if (!AI_REBUILD.enabled) return null;
  const memory = getAiRebuild(empire, state.tick);
  if (!memory) return null;
  const base = getDefensePower({ ...empire, ships: {} });
  const target = Math.min(memory.attackPower * AI_REBUILD.margin, base + AI_REBUILD.maxTargetFactor * fleetTargetPower(empire, profile));
  const missingDefense = target - aiRebuildDefense(empire);
  if (missingDefense <= 0) return null;
  const shipType = aiRebuildShip(empire, state.markets.titanium.referencePrice);
  if (!shipType) return null;
  const power = shipPower(empire, shipType, 'defense');
  if (power <= 0) return null;
  return { shipType, count: ceilSafe(missingDefense / power), missingDefense };
}

/**
 * Schiff für den Wiederaufbau (Phase 144): größte Verteidigung je Kosten, Titanium zum Kurs und der belegte Platz zum
 * Preis eines Docks je Platz – sonst füllen billige schwache Schiffe die Kapazität, und die KI entlässt sie später wieder
 * (aiSwapShips) oder verliert sie durch Verfall.
 */
function aiRebuildShip(empire: Empire, price: number): ShipTypeId | undefined {
  const docks = empire.buildings.dock;
  const capacityWith = (n: number) => getShipCapacity({ ...empire, buildings: { ...empire.buildings, dock: n } });
  const perDock = capacityWith(docks + 1) - capacityWith(docks);
  const slotCost = perDock > 0 ? getBuildingCost(empire, 'dock', 1).credits / perDock : 0;
  let best: ShipTypeId | undefined;
  let bestRatio = 0;
  for (const t of combatShipsByStrength(empire, 'defense')) {
    const ratio = shipPower(empire, t, 'defense') / Math.max(1, costValue(getShipCost(empire, t, 1), price) + SHIPS[t].capacity * slotCost);
    if (ratio > bestRatio) {
      best = t;
      bestRatio = ratio;
    }
  }
  return best;
}

/** Läuft ein Wiederaufbau-Plan (aiRebuildPlan)? Dann keine Annexion, keine neue Forschung, kein eigener Angriff. */
function aiRebuilding(state: GameState, id: EmpireId, profile: AiProfile): boolean {
  return aiRebuildPlan(state, empireOf(state, id), profile) !== null;
}

/** Docks, die für die Schiffe des Wiederaufbau-Plans noch fehlen (0 ohne Plan). */
function aiRebuildDocksMissing(state: GameState, empire: Empire, profile: AiProfile): number {
  const plan = aiRebuildPlan(state, empire, profile);
  if (!plan) return 0;
  return Math.max(0, aiDocksFor(empire, { [plan.shipType]: plan.count }) - empire.buildings.dock - queuedBuildings(empire, 'dock'));
}

/**
 * Bauen während des Wiederaufbaus (Phase 144): nur fehlende Docks für die geplanten Schiffe, mit allen verfügbaren
 * Credits; ohne freien Quadranten kauft die KI Platz dafür (aiAnnex).
 */
function aiRebuildBuild(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  const docks = Math.min(aiRebuildDocksMissing(state, e, profile), getFreeQuadrants(e));
  if (docks <= 0) return state;
  const action = { type: 'BUILD', empireId: id, building: 'dock', count: 1 } as const;
  const budget = { credits: spendable(e, profile), titanium: spendableTitanium(e, profile), nexium: 0 };
  const count = affordableCount(state, action, docks, budget, (n) => getBuildingCost(e, 'dock', n));
  return count > 0 ? applyAction(state, { ...action, count }) : state;
}

/** Quadranten während des Wiederaufbaus (Phase 144): nur Platz für fehlende Docks, die keinen freien Quadranten haben. */
function aiRebuildAnnex(state: GameState, id: EmpireId, profile: AiProfile): GameState {
  const e = empireOf(state, id);
  const land = aiRebuildDocksMissing(state, e, profile) - getFreeQuadrants(e) - getPendingQuadrants(e);
  if (land <= 0) return state;
  const action = { type: 'ANNEX_QUADRANTS', empireId: id, count: 1 } as const;
  const count = affordableCount(state, action, land, { credits: spendable(e, profile), titanium: 0, nexium: 0 }, (n) => ({
    credits: getAnnexCost(e, n),
    titanium: 0,
    nexium: 0,
  }));
  return count > 0 ? applyAction(state, { ...action, count }) : state;
}

/**
 * Bestellt die Schiffe des Wiederaufbau-Plans (Phase 144) mit allen verfügbaren Credits (auch denen, die sonst für die
 * nächste Forschung gespart würden). Fehlt Titanium, kauft die KI so viel zu, wie es die Credits neben den Schiffen erlauben.
 */
function aiRebuildShips(state: GameState, id: EmpireId, profile: AiProfile, plan: AiRebuildPlan): GameState {
  const e = empireOf(state, id);
  const unit = getShipCost(e, plan.shipType, 1);
  const credits = spendable(e, profile);
  const titanium = spendableTitanium(e, profile);
  const perUnit = getSystemTradeQuote('titanium', state.markets.titanium.referencePrice, 'buy', 1).credits;
  // Schiffe, die mit Credits und zugekauftem Titanium (zum Preis des System-Händlers) bezahlbar sind
  const byTitanium = unit.titanium > 0 ? floorSafe(titanium / unit.titanium) : plan.count;
  const byCredits = unit.credits > 0 ? floorSafe(credits / unit.credits) : plan.count;
  const withPurchase = floorSafe((credits + titanium * perUnit) / Math.max(1, unit.credits + unit.titanium * perUnit));
  const count = Math.min(plan.count, byTitanium >= byCredits ? byCredits : Math.max(byTitanium, withPurchase));
  const missing = count * unit.titanium - titanium;
  const s = missing > 0 ? aiBuyTitaniumNow(state, id, missing, credits - count * unit.credits) : state;
  return buyShips(s, id, profile, plan.shipType, spendable(empireOf(s, id), profile), plan.count);
}

// ---------------------------------------------------------------------------
// Einstieg
// ---------------------------------------------------------------------------

/**
 * Ein vollständiger KI-Zug für ein Imperium. Reihenfolge: Bedarfsplanung → Forschung → Abriss → Ausbau → Handel (Titanium, Nexium) →
 * Raffinerien pausieren →
 * Schiffe → Schiffstausch → Expansion
 * → Spionage → Angriff. Forschung kommt zuerst, weil sie nur durch ihre Dauer begrenzt ist (Phase 50); Expansion
 * kommt nach Flotte, damit sie nicht alles aufbraucht.
 */
export function runAiTurn(state: GameState, id: EmpireId, options: AiTurnOptions = {}): GameState {
  // Phase 133: Rassenprofil, ggf. mit Strategie des Imperiums
  const profile = getAiProfile(empireOf(state, id));
  let s = state;
  // Phase 127: Diplomatie zuerst, damit Spionage und Angriff schon die neuen Verbündeten schonen
  if (options.diplomacy !== false) s = aiDiplomacy(s, id, profile);
  s = aiUpdateDemand(s, id, profile);
  s = aiResearch(s, id, profile);
  s = aiDemolish(s, id, profile);
  s = aiDemolishSurplus(s, id, profile);
  s = aiUpgrade(s, id, profile);
  s = aiBuild(s, id, profile);
  s = aiTrade(s, id, profile);
  s = aiTradeNexium(s, id, profile);
  s = aiPauseRefineries(s, id, profile);
  s = aiBuildSpecialShips(s, id);
  s = aiBuildShips(s, id, profile);
  s = aiSwapShips(s, id, profile);
  s = aiAnnex(s, id, profile);
  s = aiSpy(s, id, profile);
  s = aiAttack(s, id, profile);
  return s;
}

/** Schalter für einen KI-Zug; nur die Simulation schaltet etwas ab (Vergleich mit und ohne KI-Allianzen). */
export interface AiTurnOptions {
  /** KI-Allianzen (Phase 127); Standard an */
  diplomacy?: boolean;
}

/** Lässt alle KI-Imperien (sortierte IDs) ziehen. Vor advanceTick aufzurufen. */
export function runAiTurns(state: GameState, options: AiTurnOptions = {}): GameState {
  let s = state;
  for (const id of getSortedEmpireIds(state)) {
    if (s.empires[id]?.isAI) s = runAiTurn(s, id, options);
  }
  return s;
}
