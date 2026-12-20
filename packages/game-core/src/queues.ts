/**
 * Warteschlange: geplante Aufträge, die starten, sobald Ressourcen und Platz reichen.
 * Kosten, Bauzeiten und Voraussetzungen sind dieselben wie beim direkten Auftrag; bezahlt wird beim Start.
 * Seit Phase 126 eine gemeinsame Liste für alle Arten mit zwei Abarbeitungen (QueueMode, siehe types.ts).
 * Hier stehen die Regeln zum Einreihen, Entfernen, Verschieben und zur Reihenfolge (planQueue); das Abarbeiten steht in tick.ts.
 */
import { BUILDING_UPGRADE_TICKS, BUILDINGS, QUEUE_MAX_ENTRIES, RESEARCH, SHIPS } from './constants';
import { fail, hasOwn, isPositiveInteger, OK, REASONS } from './reasons';
import { getAnnexTicks, getBuildingTicks, getShipBuildTicks, isUpgradableBuilding } from './modifiers';
import { getResearchDuration, hasFreeResearchSlot, isResearchLevelMaxed } from './research';
import type {
  Empire,
  EmpireId,
  PlayerAction,
  QueueDirection,
  QueuedOrder,
  QueueEntry,
  QueueKind,
  QueueMode,
  ResearchId,
  ValidationResult,
} from './types';

export const QUEUE_KINDS: readonly QueueKind[] = ['annex', 'building', 'ship', 'research', 'upgrade'];
export const QUEUE_MODES: readonly QueueMode[] = ['strict', 'firstPossible'];
export const QUEUE_DIRECTIONS: readonly QueueDirection[] = ['up', 'down', 'top', 'to'];

/**
 * Gründe, bei denen der erste Eintrag wartet statt verworfen zu werden: Sie können sich mit der Zeit ändern
 * (Produktion, fertige Bauten, neue Quadranten, Ende der laufenden Forschung).
 */
const WAITING_REASONS: ReadonlySet<string> = new Set([
  REASONS.INSUFFICIENT_CREDITS,
  REASONS.INSUFFICIENT_TITANIUM,
  // Phase 146: Nexium wächst mit der Zeit nach wie Credits (bis dahin wurde ein Eintrag ohne genug Nexium verworfen)
  REASONS.INSUFFICIENT_NEXIUM,
  REASONS.UPGRADE_IN_PROGRESS,
  REASONS.NO_FREE_QUADRANTS,
  REASONS.INSUFFICIENT_CAPACITY,
  REASONS.RESEARCH_IN_PROGRESS,
]);

export function isQueueWaitingReason(reason: string): boolean {
  return WAITING_REASONS.has(reason);
}

/** Wartet ein Eintrag auf Credits, Titanium oder Nexium, hält er in der strengen Reihenfolge alle späteren auf (Phase 126). */
function isResourceWaitingReason(reason: string): boolean {
  return reason === REASONS.INSUFFICIENT_CREDITS || reason === REASONS.INSUFFICIENT_TITANIUM || reason === REASONS.INSUFFICIENT_NEXIUM;
}

export function getQueueMode(empire: Empire): QueueMode {
  return empire.queueMode ?? 'strict';
}

/** Die Einträge einer Art in Startreihenfolge (Ansicht je Art). */
export function queueOf(empire: Empire, kind: QueueKind): QueueEntry[] {
  return empire.queue.filter((e) => e.kind === kind);
}

/**
 * Was ein Eintrag beim nächsten Abarbeiten tut (Phase 126):
 * - start: startet (sofern frühere, die ebenfalls starten, die Ressourcen nicht aufbrauchen)
 * - waiting: wartet selbst (reason sagt worauf)
 * - blocked: wartet auf einen früheren Eintrag (strenge Reihenfolge, oder ungültig, solange ein früherer noch wartet)
 * - drop: wird verworfen (reason)
 */
export type QueueStep = { entry: QueueEntry; step: 'start' } | { entry: QueueEntry; step: 'waiting' | 'drop'; reason: string } | { entry: QueueEntry; step: 'blocked' };

/**
 * Plant einen Durchgang durch die Warteschlange. `check` prüft einen Eintrag gegen den aktuellen Stand; tick.ts ruft
 * stattdessen `stepQueueEntry` je Eintrag mit dem jeweils neuen Stand auf, die Anzeige nimmt diese Vorschau.
 * Regeln: siehe QueueMode. Ein ungültiger Eintrag wird nur verworfen, wenn kein früherer mehr wartet, denn ein früherer
 * (z. B. eine Einrichtung oder Forschung als Voraussetzung) kann ihn noch gültig machen.
 */
export function planQueue(queue: readonly QueueEntry[], mode: QueueMode, check: (entry: QueueEntry) => ValidationResult): QueueStep[] {
  const progress = newQueueProgress();
  return queue.map((entry) => stepQueueEntry(progress, entry, mode, () => check(entry)));
}

/** Zustand eines Durchgangs: welche Arten warten, ob alles steht, ob schon ein Eintrag wartet. */
export interface QueueProgress {
  blockedKinds: Set<QueueKind>;
  stopped: boolean;
  anyKept: boolean;
}

export function newQueueProgress(): QueueProgress {
  return { blockedKinds: new Set(), stopped: false, anyKept: false };
}

/** Ein Schritt von planQueue; prüft den Eintrag nur, wenn er nicht ohnehin hinter einem früheren wartet. */
export function stepQueueEntry(progress: QueueProgress, entry: QueueEntry, mode: QueueMode, check: () => ValidationResult): QueueStep {
  if (mode === 'strict' && (progress.stopped || progress.blockedKinds.has(entry.kind))) {
    progress.anyKept = true;
    return { entry, step: 'blocked' };
  }
  const result = check();
  if (result.ok) return { entry, step: 'start' };
  if (isQueueWaitingReason(result.reason)) {
    progress.anyKept = true;
    progress.blockedKinds.add(entry.kind);
    if (isResourceWaitingReason(result.reason)) progress.stopped = true;
    return { entry, step: 'waiting', reason: result.reason };
  }
  if (progress.anyKept) return { entry, step: 'blocked' };
  return { entry, step: 'drop', reason: result.reason };
}

/** Die Aktion, die ein Eintrag beim Start ausführt. */
export function queuedOrderAction(empireId: EmpireId, order: QueuedOrder): PlayerAction {
  switch (order.kind) {
    case 'building':
      return { type: 'BUILD', empireId, building: order.building, count: order.count };
    case 'ship':
      return { type: 'BUILD_SHIPS', empireId, shipType: order.shipType, count: order.count };
    case 'annex':
      return { type: 'ANNEX_QUADRANTS', empireId, count: order.count };
    case 'research':
      return { type: 'START_RESEARCH', empireId, research: order.research };
    case 'upgrade':
      return { type: 'UPGRADE_BUILDING', empireId, building: order.building };
  }
}

/** Nur die Auftragsdaten eines Eintrags, ohne ID (für Ereignisse). */
export function orderOf(entry: QueueEntry): QueuedOrder {
  switch (entry.kind) {
    case 'building':
      return { kind: 'building', building: entry.building, count: entry.count };
    case 'ship':
      return { kind: 'ship', shipType: entry.shipType, count: entry.count };
    case 'annex':
      return { kind: 'annex', count: entry.count };
    case 'research':
      return { kind: 'research', research: entry.research };
    case 'upgrade':
      return { kind: 'upgrade', building: entry.building };
  }
}

/** Positive ganze Anzahl, die sich exakt speichern lässt */
function isValidCount(count: number): boolean {
  return isPositiveInteger(count) && Number.isSafeInteger(count);
}

/**
 * Forschungsstufen nach allem, was schon geplant ist: erreicht, plus laufende Forschung,
 * plus die ersten `upTo` Einträge der Forschungs-Warteschlange (Standard: alle).
 */
export function getPlannedResearchLevels(empire: Empire, upTo?: number): Record<ResearchId, number> {
  const levels = { ...empire.research };
  if (empire.activeResearch) levels[empire.activeResearch.research] += 1;
  for (const entry of queueOf(empire, 'research').slice(0, upTo)) {
    if (entry.kind === 'research') levels[entry.research] += 1;
  }
  return levels;
}

/** Stufe, die jeder Eintrag der Forschungs-Warteschlange erreicht (gleiche Reihenfolge). */
export function getResearchQueueLevels(empire: Empire): number[] {
  return queueOf(empire, 'research').map((entry, i) =>
    entry.kind === 'research' ? getPlannedResearchLevels(empire, i)[entry.research] + 1 : 0,
  );
}

/** Zeiten eines Eintrags einer Warteschlange (Anzeige der Dauer: Forschung 0.90.3, übrige Arten 0.97.1). */
export interface QueueTime {
  /** Dauer des Auftrags in Ticks (bei Gebäuden, Schiffen und Quadranten unabhängig von der Anzahl) */
  duration: number;
  /**
   * Frühestes Ende in Ticks ab jetzt. Ein Tick zählt zuerst die laufenden Aufträge weiter und startet danach Einträge
   * der Warteschlange, frühestens also am Ende des nächsten Ticks. Forschung läuft nacheinander: mit laufender Forschung
   * beginnt der erste Eintrag nach deren Restzeit, jeder weitere nach dem vorigen; Ausbauten ebenso (Phase 151). Gebäude, Schiffe und Quadranten
   * laufen parallel, jeder Eintrag kann schon im nächsten Tick starten. Wartet ein Eintrag auf Ressourcen, wird es später.
   */
  finishIn: number;
}

function queuedDuration(empire: Empire, entry: QueueEntry): number {
  switch (entry.kind) {
    case 'building':
      return getBuildingTicks(empire, entry.building);
    case 'ship':
      return getShipBuildTicks(empire, entry.shipType);
    case 'annex':
      return getAnnexTicks(empire);
    case 'research':
      return getResearchDuration(empire, entry.research);
    case 'upgrade':
      return BUILDING_UPGRADE_TICKS;
  }
}

/** Dauer und frühestes Ende je Eintrag einer Art (gleiche Reihenfolge wie queueOf). */
export function getQueueTimes(empire: Empire, kind: QueueKind): QueueTime[] {
  const sequential = kind === 'research' || kind === 'upgrade';
  // Restzeit des laufenden Auftrags; ältere Spielstände können noch mehrere Ausbauten gleichzeitig haben
  let elapsed = kind === 'upgrade' ? Math.max(1, ...(empire.upgradeQueue ?? []).map((o) => o.ticksLeft)) : (empire.activeResearch?.ticksLeft ?? 1);
  return queueOf(empire, kind).map((entry) => {
    const duration = queuedDuration(empire, entry);
    if (!sequential) return { duration, finishIn: 1 + duration };
    elapsed += duration;
    return { duration, finishIn: elapsed };
  });
}

/** Forschung nach den geplanten Stufen: Höchststufe und Voraussetzungen. */
function checkPlannedResearch(empire: Empire, id: ResearchId): ValidationResult {
  const planned = getPlannedResearchLevels(empire);
  if (isResearchLevelMaxed(id, planned[id])) return fail(REASONS.RESEARCH_MAX_LEVEL);
  if (RESEARCH[id].requires.some((r) => planned[r.research] < r.level)) return fail(REASONS.RESEARCH_LOCKED);
  if (!hasFreeResearchSlot(empire, id, planned)) return fail(REASONS.RESEARCH_SLOTS_FULL);
  return OK;
}

/** Regeln für QUEUE_ADD: gültiger Auftrag und Platz in seiner Warteschlange. Ressourcen zählen erst beim Start. */
export function checkQueueAdd(empire: Empire, order: QueuedOrder): ValidationResult {
  switch (order.kind) {
    case 'building':
      if (!hasOwn(BUILDINGS, order.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isValidCount(order.count)) return fail(REASONS.INVALID_COUNT);
      break;
    case 'ship':
      if (!hasOwn(SHIPS, order.shipType)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
      if (SHIPS[order.shipType].race !== empire.race) return fail(REASONS.WRONG_RACE);
      if (!isValidCount(order.count)) return fail(REASONS.INVALID_COUNT);
      break;
    case 'annex':
      if (!isValidCount(order.count)) return fail(REASONS.INVALID_COUNT);
      break;
    case 'research':
      if (!hasOwn(RESEARCH, order.research)) return fail(REASONS.UNKNOWN_RESEARCH);
      break;
    case 'upgrade':
      if (!hasOwn(BUILDINGS, order.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isUpgradableBuilding(order.building)) return fail(REASONS.BUILDING_NOT_UPGRADABLE);
      break;
    default:
      return fail(REASONS.UNKNOWN_QUEUE_ORDER);
  }
  if (queueOf(empire, order.kind).length >= QUEUE_MAX_ENTRIES) return fail(REASONS.QUEUE_FULL);
  return order.kind === 'research' ? checkPlannedResearch(empire, order.research) : OK;
}

function findEntry(empire: Empire, entryId: number): number {
  return empire.queue.findIndex((e) => e.id === entryId);
}

/** Zielposition beim Verschieben oder null, wenn es nicht geht (schon ganz vorn/hinten, keiner derselben Art mehr). */
function moveTarget(queue: readonly QueueEntry[], index: number, direction: QueueDirection, sameKind: boolean, position?: number): number | null {
  const kind = queue[index]!.kind;
  const matches = (i: number) => !sameKind || queue[i]!.kind === kind;
  if (direction === 'to') {
    // Position unter den passenden Einträgen → Position in der ganzen Liste; gleiche Stelle = kein Zug
    const slots = queue.flatMap((e, i) => (matches(i) ? [i] : []));
    const target = position === undefined ? undefined : slots[position];
    return target === undefined || target === index ? null : target;
  }
  if (direction === 'top') {
    for (let i = 0; i < index; i++) if (matches(i)) return i;
    return null;
  }
  const step = direction === 'up' ? -1 : 1;
  for (let i = index + step; i >= 0 && i < queue.length; i += step) if (matches(i)) return i;
  return null;
}

export function checkQueueRemove(empire: Empire, entryId: number): ValidationResult {
  return findEntry(empire, entryId) >= 0 ? OK : fail(REASONS.QUEUE_ENTRY_NOT_FOUND);
}

export function checkQueueMove(empire: Empire, entryId: number, direction: QueueDirection, sameKind = false, position?: number): ValidationResult {
  const index = findEntry(empire, entryId);
  if (index < 0) return fail(REASONS.QUEUE_ENTRY_NOT_FOUND);
  if (!QUEUE_DIRECTIONS.includes(direction)) return fail(REASONS.QUEUE_CANNOT_MOVE);
  if (direction === 'to') {
    const kind = empire.queue[index]!.kind;
    const count = sameKind === true ? queueOf(empire, kind).length : empire.queue.length;
    if (!Number.isInteger(position) || position! < 0 || position! >= count) return fail(REASONS.INVALID_QUEUE_POSITION);
  }
  return moveTarget(empire.queue, index, direction, sameKind === true, position) === null ? fail(REASONS.QUEUE_CANNOT_MOVE) : OK;
}

export function checkQueueMode(mode: QueueMode): ValidationResult {
  return QUEUE_MODES.includes(mode) ? OK : fail(REASONS.UNKNOWN_QUEUE_MODE);
}

/** Stellt einen (geprüften) Auftrag ans Ende der Warteschlange. */
export function addToQueue(empire: Empire, order: QueuedOrder): Empire {
  const entry = { ...order, id: empire.nextQueueEntryId } as QueueEntry;
  return { ...empire, queue: [...empire.queue, entry], nextQueueEntryId: empire.nextQueueEntryId + 1 };
}

export function removeFromQueue(empire: Empire, entryId: number): Empire {
  return { ...empire, queue: empire.queue.filter((e) => e.id !== entryId) };
}

/**
 * up/down tauschen mit dem Nachbarn (bzw. dem nächsten derselben Art), top setzt den Eintrag davor.
 * to: der Eintrag landet vor (nach oben) bzw. hinter (nach unten) dem Eintrag, der an der Zielposition steht;
 * Einträge anderer Arten bleiben bei sameKind, wo sie sind.
 */
export function moveInQueue(empire: Empire, entryId: number, direction: QueueDirection, sameKind = false, position?: number): Empire {
  const index = findEntry(empire, entryId);
  if (index < 0) return empire;
  const target = moveTarget(empire.queue, index, direction, sameKind, position);
  if (target === null) return empire;
  const list = [...empire.queue];
  if (direction === 'top' || direction === 'to') {
    const [entry] = list.splice(index, 1);
    // nach unten: hinter den Zieleintrag, der durch das Herausnehmen eine Stelle nach vorn gerückt ist
    list.splice(target, 0, entry!);
  } else {
    [list[index], list[target]] = [list[target]!, list[index]!];
  }
  return { ...empire, queue: list };
}
