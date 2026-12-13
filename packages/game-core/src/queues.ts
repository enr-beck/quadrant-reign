/**
 * Warteschlangen: geplante Aufträge, die der Reihe nach starten, sobald Ressourcen und Platz reichen.
 * Kosten, Bauzeiten und Voraussetzungen sind dieselben wie beim direkten Auftrag; bezahlt wird beim Start.
 * Hier stehen die Regeln zum Einreihen, Entfernen und Verschieben; das Abarbeiten steht in tick.ts.
 */
import { BUILDINGS, QUEUE_MAX_ENTRIES, RESEARCH, SHIPS } from './constants';
import { fail, hasOwn, isPositiveInteger, OK, REASONS } from './reasons';
import { getResearchDuration, hasFreeResearchSlot } from './research';
import type {
  Empire,
  EmpireId,
  PlayerAction,
  QueueDirection,
  QueuedOrder,
  QueueEntry,
  QueueKind,
  ResearchId,
  ValidationResult,
} from './types';

export const QUEUE_KINDS: readonly QueueKind[] = ['annex', 'building', 'ship', 'research'];

/**
 * Gründe, bei denen der erste Eintrag wartet statt verworfen zu werden: Sie können sich mit der Zeit ändern
 * (Produktion, fertige Bauten, neue Quadranten, Ende der laufenden Forschung).
 */
const WAITING_REASONS: ReadonlySet<string> = new Set([
  REASONS.INSUFFICIENT_CREDITS,
  REASONS.INSUFFICIENT_TITANIUM,
  REASONS.NO_FREE_QUADRANTS,
  REASONS.INSUFFICIENT_CAPACITY,
  REASONS.RESEARCH_IN_PROGRESS,
]);

export function isQueueWaitingReason(reason: string): boolean {
  return WAITING_REASONS.has(reason);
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
export function getPlannedResearchLevels(empire: Empire, upTo = empire.queues.research.length): Record<ResearchId, number> {
  const levels = { ...empire.research };
  if (empire.activeResearch) levels[empire.activeResearch.research] += 1;
  for (const entry of empire.queues.research.slice(0, upTo)) {
    if (entry.kind === 'research') levels[entry.research] += 1;
  }
  return levels;
}

/** Stufe, die jeder Eintrag der Forschungs-Warteschlange erreicht (gleiche Reihenfolge). */
export function getResearchQueueLevels(empire: Empire): number[] {
  return empire.queues.research.map((entry, i) =>
    entry.kind === 'research' ? getPlannedResearchLevels(empire, i)[entry.research] + 1 : 0,
  );
}

/** Zeiten eines Eintrags der Forschungs-Warteschlange (Anzeige der Dauer, 0.90.3). */
export interface ResearchQueueTime {
  /** Dauer der Stufe in Ticks */
  duration: number;
  /**
   * Frühestes Ende in Ticks ab jetzt, wenn jeder Eintrag sofort nach dem vorigen startet. Ein Tick zählt zuerst die
   * laufende Forschung weiter und startet danach den nächsten Eintrag: mit laufender Forschung beginnt der erste
   * Eintrag nach deren Restzeit, sonst am Ende des nächsten Ticks. Wartet ein Eintrag auf Ressourcen, wird es später.
   */
  finishIn: number;
}

/** Dauer und frühestes Ende je Eintrag der Forschungs-Warteschlange (gleiche Reihenfolge). */
export function getResearchQueueTimes(empire: Empire): ResearchQueueTime[] {
  let elapsed = empire.activeResearch ? empire.activeResearch.ticksLeft : 1;
  return empire.queues.research.map((entry) => {
    const duration = entry.kind === 'research' ? getResearchDuration(empire, entry.research) : 0;
    elapsed += duration;
    return { duration, finishIn: elapsed };
  });
}

/** Forschung nach den geplanten Stufen: Höchststufe und Voraussetzungen. */
function checkPlannedResearch(empire: Empire, id: ResearchId): ValidationResult {
  const planned = getPlannedResearchLevels(empire);
  if (planned[id] >= RESEARCH[id].maxLevel) return fail(REASONS.RESEARCH_MAX_LEVEL);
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
    default:
      return fail(REASONS.UNKNOWN_QUEUE_ORDER);
  }
  if (empire.queues[order.kind].length >= QUEUE_MAX_ENTRIES) return fail(REASONS.QUEUE_FULL);
  return order.kind === 'research' ? checkPlannedResearch(empire, order.research) : OK;
}

function findEntry(empire: Empire, entryId: number): { kind: QueueKind; index: number } | null {
  for (const kind of QUEUE_KINDS) {
    const index = empire.queues[kind].findIndex((e) => e.id === entryId);
    if (index >= 0) return { kind, index };
  }
  return null;
}

export function checkQueueRemove(empire: Empire, entryId: number): ValidationResult {
  return findEntry(empire, entryId) ? OK : fail(REASONS.QUEUE_ENTRY_NOT_FOUND);
}

export function checkQueueMove(empire: Empire, entryId: number, direction: QueueDirection): ValidationResult {
  const found = findEntry(empire, entryId);
  if (!found) return fail(REASONS.QUEUE_ENTRY_NOT_FOUND);
  if (direction !== 'up' && direction !== 'down') return fail(REASONS.QUEUE_CANNOT_MOVE);
  const target = found.index + (direction === 'up' ? -1 : 1);
  if (target < 0 || target >= empire.queues[found.kind].length) return fail(REASONS.QUEUE_CANNOT_MOVE);
  return OK;
}

/** Stellt einen (geprüften) Auftrag ans Ende seiner Warteschlange. */
export function addToQueue(empire: Empire, order: QueuedOrder): Empire {
  const entry = { ...order, id: empire.nextQueueEntryId } as QueueEntry;
  return {
    ...empire,
    queues: { ...empire.queues, [order.kind]: [...empire.queues[order.kind], entry] },
    nextQueueEntryId: empire.nextQueueEntryId + 1,
  };
}

export function removeFromQueue(empire: Empire, entryId: number): Empire {
  const found = findEntry(empire, entryId);
  if (!found) return empire;
  return { ...empire, queues: { ...empire.queues, [found.kind]: empire.queues[found.kind].filter((e) => e.id !== entryId) } };
}

export function moveInQueue(empire: Empire, entryId: number, direction: QueueDirection): Empire {
  const found = findEntry(empire, entryId);
  if (!found) return empire;
  const target = found.index + (direction === 'up' ? -1 : 1);
  const list = [...empire.queues[found.kind]];
  if (target < 0 || target >= list.length) return empire;
  [list[found.index], list[target]] = [list[target]!, list[found.index]!];
  return { ...empire, queues: { ...empire.queues, [found.kind]: list } };
}

