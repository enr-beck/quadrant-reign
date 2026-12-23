/**
 * Schutzregeln für Angriffe und Spionage: Anfängerschutz, Größenkorridor, Angriffs-Cooldown, Angriffs-Status.
 */
import {
  ATTACK_COOLDOWN_TICKS,
  REVENGE_TICKS,
  REVENGE_WARNING_TICKS,
  BUILDING_IDS,
  DORMANT_AFTER_INACTIVE_HOURS,
  DORMANT_AFTER_INACTIVE_TICKS,
  DORMANT_MIN_TICKS,
  SIEGE_LOSS_FACTOR,
  SIEGE_WINDOW_TICKS,
  SCORE_PER_BUILDING,
  SCORE_PER_QUADRANT,
  SCORE_PER_SHIP_POINT,
  SCORE_RESEARCH_CREDITS_PER_POINT,
  RESEARCH,
  RESEARCH_COST_GROWTH_PER_LEVEL,
  RESEARCH_IDS,
  RESEARCH_TIERS,
  SHIP_TYPE_IDS,
  SHIPS,
  SIZE_CORRIDOR_MAX,
  SIZE_PROTECTION_EXPONENT,
  SIZE_CORRIDOR_MIN,
} from './constants';
import { aiAllianceMaxMembers, allianceIdsByMember, findAllianceOf, getAllianceExits, getAlliances, isFormerAllyProtected } from './alliances';
import { fail, hasOwn, OK, REASONS } from './reasons';
import { getMarketView } from './market';
import { sumShips } from './ships';
import type { Alliance, AllianceExit, AllianceId, BuildingId, Empire, EmpireId, GameEvent, GameState, PlayerView, PublicEmpire, ResearchId, ShipCounts, ShipTypeId, SiegeStatus, ValidationResult, MarketView, TradeGood } from './types';

const shipValue = (id: ShipTypeId): number => SHIPS[id].attack + SHIPS[id].defense + SHIPS[id].spyAttack + SHIPS[id].spyDefense;

function shipPoints(ships: ShipCounts): number {
  return sumShips(ships, shipValue);
}

/**
 * Forschungspunkte (Phase 85): Summe der Grundkosten aller erreichten Stufen (ohne Rassenmodifikator) geteilt durch
 * SCORE_RESEARCH_CREDITS_PER_POINT. Stufe k (ab 1) kostet baseCost × (1 + Wachstum × (k − 1)).
 */
export function getResearchScore(research: Partial<Record<ResearchId, number>>): number {
  let credits = 0;
  for (const id of RESEARCH_IDS) credits += researchCredits(id, research[id] ?? 0);
  return credits / SCORE_RESEARCH_CREDITS_PER_POINT;
}

/** Grundkosten aller Stufen einer Forschung bis `raw`. */
function researchCredits(id: ResearchId, raw: number): number {
  if (raw <= 0) return 0;
  // Meisterstufen (Phase 145) zählen je Stufe wie die letzte normale Stufe (Kosten von maxLevel − 1 auf maxLevel)
  const max = RESEARCH[id].maxLevel;
  const level = Math.min(raw, max);
  const base = RESEARCH_TIERS[RESEARCH[id].tier].baseCost;
  return base * (level + (RESEARCH_COST_GROWTH_PER_LEVEL * level * (level - 1)) / 2) + (raw - level) * base * (1 + RESEARCH_COST_GROWTH_PER_LEVEL * (max - 1));
}

/** Punkte eines Imperiums aufgeteilt nach Quadranten, Gebäuden, Schiffen (Flotten unterwegs zählen mit) und Forschung. */
export interface EmpireScoreParts {
  quadrants: number;
  buildings: number;
  ships: number;
  /** Phase 85 */
  research: number;
}

type ScoreInput = Pick<Empire, 'quadrants' | 'buildings' | 'ships' | 'fleets' | 'research'>;

/**
 * Zwischenspeicher der Punkte je Imperium-Objekt (Laufzeit, Phase 79): KI-Züge prüfen jedes Ziel und rechnen sonst
 * dieselben Punkte tausendfach je Tick neu. Der State ist unveränderlich; ein Treffer gilt trotzdem nur, wenn
 * Quadranten, Gebäude, Schiffe und Flotten noch dieselben Objekte bzw. Werte sind. Reiner Cache ohne Einfluss auf
 * Ergebnisse (deterministisch).
 */
const scoreCache = new WeakMap<object, { input: ScoreInput; parts: EmpireScoreParts }>();

export function getEmpireScoreParts(empire: ScoreInput): EmpireScoreParts {
  const hit = scoreCache.get(empire);
  if (
    hit &&
    hit.input.quadrants === empire.quadrants &&
    hit.input.buildings === empire.buildings &&
    hit.input.ships === empire.ships &&
    hit.input.fleets === empire.fleets &&
    hit.input.research === empire.research
  ) {
    return { ...hit.parts };
  }
  const parts = computeScoreParts(empire);
  scoreCache.set(empire, {
    input: { quadrants: empire.quadrants, buildings: empire.buildings, ships: empire.ships, fleets: empire.fleets, research: empire.research },
    parts,
  });
  return { ...parts };
}

function computeScoreParts(empire: ScoreInput): EmpireScoreParts {
  let buildings = 0;
  for (const id of BUILDING_IDS) buildings += empire.buildings[id];
  let ships = shipPoints(empire.ships);
  for (const fleet of empire.fleets) ships += shipPoints(fleet.ships);
  return {
    quadrants: empire.quadrants * SCORE_PER_QUADRANT,
    buildings: buildings * SCORE_PER_BUILDING,
    ships: ships * SCORE_PER_SHIP_POINT,
    research: getResearchScore(empire.research),
  };
}

/** Ein Posten der Punkte: Anzahl × Punkte je Stück = Punkte. */
export interface ScoreItem {
  count: number;
  each: number;
  points: number;
}

/** Punkte je Posten (Aufschlüsselung in der Rangliste, 0.107.0); nur vorhandene Posten, Schiffe samt Flotten unterwegs. */
export interface EmpireScoreDetails {
  quadrants: ScoreItem;
  buildings: ({ id: BuildingId } & ScoreItem)[];
  ships: ({ id: ShipTypeId } & ScoreItem)[];
  research: { id: ResearchId; level: number; points: number }[];
}

export function getEmpireScoreDetails(empire: ScoreInput): EmpireScoreDetails {
  const item = (count: number, each: number): ScoreItem => ({ count, each, points: count * each });
  const shipCount = (id: ShipTypeId) => empire.fleets.reduce((sum, fleet) => sum + (fleet.ships[id] ?? 0), empire.ships[id] ?? 0);
  return {
    quadrants: item(empire.quadrants, SCORE_PER_QUADRANT),
    buildings: BUILDING_IDS.map((id) => ({ id, ...item(empire.buildings[id], SCORE_PER_BUILDING) })).filter((r) => r.count > 0),
    ships: SHIP_TYPE_IDS.map((id) => ({ id, ...item(shipCount(id), shipValue(id) * SCORE_PER_SHIP_POINT) })).filter((r) => r.count > 0),
    research: RESEARCH_IDS.map((id) => {
      const level = empire.research[id] ?? 0;
      return { id, level, points: researchCredits(id, level) / SCORE_RESEARCH_CREDITS_PER_POINT };
    }).filter((r) => r.level > 0),
  };
}

/** Punkte eines Imperiums für Rangliste und Größenschutz (Flotten unterwegs und Forschung zählen mit). */
export function getEmpireScore(empire: ScoreInput): number {
  const parts = getEmpireScoreParts(empire);
  return parts.quadrants + parts.buildings + parts.ships + parts.research;
}

/**
 * Größenschutz (Phase 46): Faktor auf die Schiffs- und Quadrantenverluste des Verteidigers, wenn der Angreifer mehr
 * Quadranten hat – (Verteidiger / Angreifer)^SIZE_PROTECTION_EXPONENT, sonst 1. Seit Phase 116 nach Quadranten wie der
 * Angriffskorridor (vorher Punkte: Flotte und Forschung des Angreifers senkten seine Eroberung).
 */
export function getSizeProtectionFactor(attackerQuadrants: number, defenderQuadrants: number): number {
  if (attackerQuadrants <= defenderQuadrants || attackerQuadrants <= 0) return 1;
  return Math.pow(Math.max(0, defenderQuadrants) / attackerQuadrants, SIZE_PROTECTION_EXPONENT);
}

/** Öffentliche Daten eines Imperiums (für alle Spieler sichtbar) zum Tick `tick`. */
export function toPublicEmpire(empire: Empire, tick: number, allianceId?: AllianceId, dormantAfter = DORMANT_AFTER_INACTIVE_TICKS): PublicEmpire {
  return {
    id: empire.id,
    name: empire.name,
    race: empire.race,
    isAI: empire.isAI,
    emblem: empire.emblem,
    score: getEmpireScore(empire),
    quadrants: empire.quadrants,
    protectedUntilTick: empire.protectedUntilTick,
    siege: getSiegeStatus({ tick }, empire),
    ...(isDormant(empire, tick, dormantAfter) ? { dormant: true as const } : {}),
    ...(allianceId !== undefined ? { allianceId } : {}),
  };
}

/**
 * Ruht das Imperium (Phase 160)? Nur Spieler, deren letzte Aktion oder Anmeldung mindestens `afterTicks`
 * (getDormantAfterTicks) zurückliegt; ohne bekannten Zeitpunkt (vor dem ersten Tick) nie. Öffentliche Imperien tragen das
 * Ergebnis als `dormant`.
 */
export function isDormant(empire: Pick<Empire, 'isAI' | 'lastActionTick'>, tick: number, afterTicks = DORMANT_AFTER_INACTIVE_TICKS): boolean {
  return !empire.isAI && empire.lastActionTick !== undefined && tick - empire.lastActionTick >= afterTicks;
}

/** Ticks ohne Aktion bis zum Ruhen: Regel im Spielstand (ganze Zahl, mindestens DORMANT_MIN_TICKS), sonst DORMANT_AFTER_INACTIVE_TICKS. */
export function getDormantAfterTicks(state: Pick<GameState, 'rules'>): number {
  const value = state.rules?.dormantAfterTicks;
  return value === undefined || !Number.isInteger(value) ? DORMANT_AFTER_INACTIVE_TICKS : Math.max(DORMANT_MIN_TICKS, value);
}

/** DORMANT_AFTER_INACTIVE_HOURS in Ticks einer Welt mit `tickMs` Millisekunden je Tick (für die Regel des Servers). */
export function dormantTicksForInterval(tickMs: number): number {
  if (!(tickMs > 0)) return DORMANT_AFTER_INACTIVE_TICKS;
  return Math.max(DORMANT_MIN_TICKS, Math.round((DORMANT_AFTER_INACTIVE_HOURS * 3_600_000) / tickMs));
}

/** Akzeptiert den vollen Spielstand wie auch eine Spielersicht (beide haben `tick`). */
export function isNewbieProtected(state: { tick: number }, empire: { protectedUntilTick: number }): boolean {
  return state.tick < empire.protectedUntilTick;
}

/**
 * Größenkorridor (seit Phase 81 nach Raumquadranten statt Punkten): Bereich der Quadrantenzahl (einschließlich der
 * Grenzen), in dem Ziele für Angriff und Spionage liegen dürfen.
 */
export function getQuadrantCorridor(ownQuadrants: number): { min: number; max: number } {
  return { min: ownQuadrants * SIZE_CORRIDOR_MIN, max: ownQuadrants * SIZE_CORRIDOR_MAX };
}

/** Liegt die Quadrantenzahl des Ziels im erlaubten Bereich relativ zur eigenen? */
export function checkQuadrantCorridor(ownQuadrants: number, targetQuadrants: number): ValidationResult {
  const { min, max } = getQuadrantCorridor(ownQuadrants);
  if (targetQuadrants < min) return fail(REASONS.TARGET_TOO_SMALL);
  if (targetQuadrants > max) return fail(REASONS.TARGET_TOO_LARGE);
  return OK;
}

/** Liegt das Ziel im erlaubten Quadrantenbereich relativ zum Angreifer? */
export function checkSizeCorridor(attacker: Pick<Empire, 'quadrants'>, target: Pick<Empire, 'quadrants'>): ValidationResult {
  return checkQuadrantCorridor(attacker.quadrants, target.quadrants);
}

/**
 * Was die Regeln über eine Aktion wissen müssen: das handelnde Imperium vollständig,
 * alle anderen nur öffentlich. Lässt sich aus dem vollen Stand wie aus einer Spielersicht bauen,
 * damit Server und Client mit demselben Code prüfen.
 */
export interface RuleContext {
  tick: number;
  /** Markt einer Ware aus Sicht des Handelnden (auf dem vollen Stand erst beim ersten Zugriff berechnet) */
  market: (good: TradeGood) => MarketView;
  actor: Empire;
  target: (id: EmpireId) => PublicEmpire | undefined;
  /** Allianzen (Phase 91); aus der Spielersicht mit gefilterten Einladungen */
  alliances: readonly Alliance[];
  /** Sperren nach Austritt (Phase 124); aus der Spielersicht nur die eigenen */
  allianceExits: readonly AllianceExit[];
  /** Phase 124: anfliegende Flotten (nur auf dem vollen Stand) */
  hasIncomingFleet?: (fromIds: readonly EmpireId[], targetId: EmpireId) => boolean;
  /** Phase 124: eigenes Ereignis nach ID (geteilte Berichte) */
  ownEvent?: (eventId: number) => GameEvent | undefined;
  /** Phase 127: Höchstgröße einer KI-Allianz (nur auf dem vollen Stand) */
  aiMaxMembers?: number;
}

export function contextFromState(state: GameState, actorId: EmpireId): RuleContext | undefined {
  const actor = hasOwn(state.empires, actorId) ? state.empires[actorId] : undefined;
  if (!actor) return undefined;
  const alliances = getAlliances(state);
  const allianceIds = allianceIdsByMember(alliances);
  const dormantAfter = getDormantAfterTicks(state);
  return {
    tick: state.tick,
    market: (good) => getMarketView(state.markets[good], actorId),
    actor,
    target: (id) => (hasOwn(state.empires, id) ? toPublicEmpire(state.empires[id]!, state.tick, allianceIds.get(id), dormantAfter) : undefined),
    alliances,
    allianceExits: getAllianceExits(state),
    hasIncomingFleet: (fromIds, targetId) =>
      fromIds.some((id) => hasOwn(state.empires, id) && state.empires[id]!.fleets.some((f) => f.phase === 'outbound' && f.targetId === targetId)),
    ownEvent: (eventId) => state.events.find((e) => e.id === eventId && e.empireId === actorId),
    aiMaxMembers: aiAllianceMaxMembers(state),
  };
}

export function contextFromView(view: PlayerView): RuleContext {
  return {
    tick: view.tick,
    market: (good) => view.markets[good],
    actor: view.self,
    target: (id) => (hasOwn(view.empires, id) ? view.empires[id] : undefined),
    alliances: view.alliances ?? [],
    allianceExits: view.allianceExits ?? [],
    ownEvent: (eventId) => view.events.find((e) => e.id === eventId && e.empireId === view.playerId),
  };
}

/** Gemeinsame Prüfungen für Angriff und Spionage. */
function checkTarget(ctx: RuleContext, targetId: EmpireId): ValidationResult {
  const target = ctx.target(targetId);
  if (!target) return fail(REASONS.UNKNOWN_TARGET);
  if (ctx.actor.id === targetId) return fail(REASONS.SELF_TARGET);
  // Allianzmitglieder greifen sich nicht an und spionieren sich nicht aus (Phase 91)
  const own = findAllianceOf(ctx.alliances, ctx.actor.id);
  if (own?.members.includes(targetId)) return fail(REASONS.TARGET_ALLIED);
  // Kurz nach Austritt oder Rauswurf auch nicht die ehemaligen Verbündeten (Phase 124)
  if (isFormerAllyProtected(ctx.allianceExits, ctx.tick, ctx.actor.id, targetId)) return fail(REASONS.TARGET_FORMER_ALLY);
  if (isNewbieProtected(ctx, ctx.actor)) return fail(REASONS.ATTACKER_PROTECTED);
  if (isNewbieProtected(ctx, target)) return fail(REASONS.TARGET_PROTECTED);
  // Ruhende Imperien (Phase 160) sind aus dem Spiel genommen, bis ihr Spieler zurückkehrt; auch Rache gilt dort nicht
  if (target.dormant === true) return fail(REASONS.TARGET_DORMANT);
  // Racherecht hebt nur den Korridor auf; Anfängerschutz und Cooldown gelten weiter.
  if (hasRevengeRight(ctx, ctx.actor, targetId)) return OK;
  return checkSizeCorridor(ctx.actor, target);
}

/** Restliche Ticks des Racherechts von `empire` gegen `targetId` (0 = keines). */
export function getRevengeTicksLeft(state: { tick: number }, empire: Empire, targetId: EmpireId): number {
  const until = hasOwn(empire.revengeUntilByTarget, targetId) ? empire.revengeUntilByTarget[targetId] : undefined;
  return until === undefined ? 0 : Math.max(0, until - state.tick);
}

export function hasRevengeRight(state: { tick: number }, empire: Empire, targetId: EmpireId): boolean {
  return getRevengeTicksLeft(state, empire, targetId) > 0;
}

/**
 * Racherechte, die bald ablaufen (Phase 105): noch höchstens REVENGE_WARNING_TICKS Ticks, das kürzeste zuerst.
 * `until` ist der erste Tick ohne Racherecht.
 */
export function getExpiringRevenge(state: { tick: number }, empire: Empire): { targetId: EmpireId; until: number; ticksLeft: number }[] {
  const result: { targetId: EmpireId; until: number; ticksLeft: number }[] = [];
  for (const [targetId, until] of Object.entries(empire.revengeUntilByTarget)) {
    if (until === undefined) continue;
    const ticksLeft = until - state.tick;
    if (ticksLeft > 0 && ticksLeft <= REVENGE_WARNING_TICKS) result.push({ targetId, until, ticksLeft });
  }
  return result.sort((a, b) => a.ticksLeft - b.ticksLeft || a.targetId.localeCompare(b.targetId));
}

/** Racherecht des Verteidigers gegen den Angreifer nach einem Kampf in Tick `tick`. */
export function grantRevenge(defender: Empire, attackerId: EmpireId, tick: number): Empire {
  return { ...defender, revengeUntilByTarget: { ...defender.revengeUntilByTarget, [attackerId]: tick + REVENGE_TICKS } };
}

/** Ein Gegenangriff verbraucht das Racherecht gegen dieses Ziel. */
export function consumeRevenge(attacker: Empire, targetId: EmpireId): Empire {
  if (!hasOwn(attacker.revengeUntilByTarget, targetId)) return attacker;
  const { [targetId]: _used, ...rest } = attacker.revengeUntilByTarget;
  return { ...attacker, revengeUntilByTarget: rest };
}

// ---------------------------------------------------------------------------
// Angriffs-Status (Phase 38)
// ---------------------------------------------------------------------------

/** Verlorene Verteidigungen innerhalb der letzten SIEGE_WINDOW_TICKS (einschließlich des aktuellen Ticks). */
function recentLostDefenses(state: { tick: number }, empire: Pick<Empire, 'lostDefenseTicks'>): number[] {
  return empire.lostDefenseTicks.filter((t) => state.tick - t < SIEGE_WINDOW_TICKS);
}

/** Angriffs-Status: keine verlorene Verteidigung im Fenster = weiß, eine = gelb, mehr = rot. */
export function getSiegeStatus(state: { tick: number }, empire: Pick<Empire, 'lostDefenseTicks'>): SiegeStatus {
  const count = recentLostDefenses(state, empire).length;
  return count === 0 ? 'white' : count === 1 ? 'yellow' : 'red';
}

/** Faktor auf eroberte Quadranten und Schiffsverluste des Verteidigers (1 = volle Verluste). */
export function getSiegeLossFactor(state: { tick: number }, empire: Pick<Empire, 'lostDefenseTicks'>): number {
  return SIEGE_LOSS_FACTOR[getSiegeStatus(state, empire)];
}

/** Tick, ab dem das Imperium wieder weiß ist (die jüngste verlorene Verteidigung fällt aus dem Fenster); null, wenn es weiß ist. */
export function getSiegeEndTick(state: { tick: number }, empire: Pick<Empire, 'lostDefenseTicks'>): number | null {
  const recent = recentLostDefenses(state, empire);
  return recent.length === 0 ? null : Math.max(...recent) + SIEGE_WINDOW_TICKS;
}

/** Merkt eine verlorene Verteidigung in Tick `tick`; Einträge außerhalb des Fensters fallen weg. */
export function recordLostDefense(defender: Empire, tick: number): Empire {
  return { ...defender, lostDefenseTicks: [...recentLostDefenses({ tick }, defender), tick] };
}

export function getAttackCooldownRemaining(state: { tick: number }, attacker: Empire, targetId: EmpireId): number {
  const last = attacker.lastAttackTickByTarget[targetId];
  if (last === undefined) return 0;
  return Math.max(0, last + ATTACK_COOLDOWN_TICKS - state.tick);
}

/** Darf das handelnde Imperium das Ziel angreifen? (ohne Prüfung der Flotte selbst) */
export function checkAttackRules(ctx: RuleContext, targetId: EmpireId): ValidationResult {
  const base = checkTarget(ctx, targetId);
  if (!base.ok) return base;
  if (getAttackCooldownRemaining(ctx, ctx.actor, targetId) > 0) return fail(REASONS.ATTACK_COOLDOWN);
  return OK;
}

/** Darf das handelnde Imperium das Ziel ausspionieren? (ohne Prüfung der Spione selbst) */
export function checkSpyRules(ctx: RuleContext, targetId: EmpireId): ValidationResult {
  return checkTarget(ctx, targetId);
}

/** Darf `attackerId` das Ziel angreifen? (voller Spielstand) */
export function checkCanAttack(state: GameState, attackerId: EmpireId, targetId: EmpireId): ValidationResult {
  const ctx = contextFromState(state, attackerId);
  return ctx ? checkAttackRules(ctx, targetId) : fail(REASONS.UNKNOWN_EMPIRE);
}

/** Darf `attackerId` das Ziel ausspionieren? (voller Spielstand) */
export function checkCanSpy(state: GameState, attackerId: EmpireId, targetId: EmpireId): ValidationResult {
  const ctx = contextFromState(state, attackerId);
  return ctx ? checkSpyRules(ctx, targetId) : fail(REASONS.UNKNOWN_EMPIRE);
}

/** Angriffsprüfung aus Sicht des Spielers (Client). */
export function checkCanAttackInView(view: PlayerView, targetId: EmpireId): ValidationResult {
  return checkAttackRules(contextFromView(view), targetId);
}

/** Spionageprüfung aus Sicht des Spielers (Client). */
export function checkCanSpyInView(view: PlayerView, targetId: EmpireId): ValidationResult {
  return checkSpyRules(contextFromView(view), targetId);
}
