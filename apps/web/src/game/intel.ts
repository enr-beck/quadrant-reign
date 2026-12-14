import {
  estimateDefenseFromIntel,
  estimateSpyDefenseFromIntel,
  getIntelLevel,
  type EmpireId,
  type IntelSnapshot,
  type KnownIntel,
  type PlayerView,
  type PublicEmpire,
} from '@quadrant-reign/game-core';

export type { KnownIntel };

/** Aufklärungsstand mit Quelle (Phase 124): `sharedBy` = Verbündeter, der ihn geteilt hat; fehlt beim eigenen. */
export interface SourcedIntel extends KnownIntel {
  sharedBy?: EmpireId;
}

/** Letzter eigener Aufklärungsstand: aus dem Wissensstand (Phase 63), sonst – für Spielstände davor – aus den Ereignissen. */
function ownIntel(view: PlayerView, targetId: EmpireId): KnownIntel | null {
  const known = view.self.knownIntel?.[targetId];
  if (known) return known;
  const events = view.events;
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]!;
    if (ev.type === 'SPY_REPORT' && ev.report.targetId === targetId && ev.report.intel) {
      return { tick: ev.tick, intel: ev.report.intel };
    }
  }
  return null;
}

/**
 * Letzter erfolgreicher Aufklärungsbericht über ein Ziel (oder null): der neuere aus eigenem Stand und geteilter
 * Aufklärung der Allianz (Phase 124); bei gleichem Tick der eigene.
 */
export function latestIntel(view: PlayerView, targetId: EmpireId): SourcedIntel | null {
  let best: SourcedIntel | null = ownIntel(view, targetId);
  for (const ev of view.allianceReports ?? []) {
    if (ev.report.targetId !== targetId || !ev.report.intel) continue;
    if (!best || ev.tick > best.tick) best = { tick: ev.tick, intel: ev.report.intel, sharedBy: ev.empireId };
  }
  return best;
}

/** Ziele mit Aufklärung (eigene oder geteilte), ohne das eigene Imperium und unbekannte. */
export function intelTargets(view: PlayerView): EmpireId[] {
  const ids = new Set<EmpireId>(Object.keys(view.self.knownIntel ?? {}));
  for (const ev of view.allianceReports ?? []) if (ev.report.intel) ids.add(ev.report.targetId);
  return [...ids].filter((id) => id !== view.playerId && view.empires[id] !== undefined);
}

/**
 * Geschätzte Verteidigungskraft laut Aufklärungsbericht (ohne Zufallsschwankung; Formeln aus game-core).
 * Nicht aufgeklärte Schiffe und Forschung zählen als 0 – dann ist der Wert eine Untergrenze (isLowerBound).
 */
export function estimateDefense(target: PublicEmpire, known: KnownIntel): number {
  return estimateDefenseFromIntel(target, known);
}

/** Geschätzte Spionageabwehr laut Aufklärungsbericht (ebenso eine Untergrenze, wenn etwas fehlt). */
export function estimateSpyDefense(target: PublicEmpire, known: KnownIntel): number {
  return estimateSpyDefenseFromIntel(target, known);
}

/** Fehlen im Bericht Schiffe oder Forschung (Phase 63), sind die Schätzungen nur Untergrenzen. */
export function isLowerBound(known: KnownIntel): boolean {
  return getIntelLevel(known.intel) !== 'full';
}

/** Ein erfolgreicher eigener Aufklärungsbericht mit allem, was der Kampfrechner braucht. */
export interface ReconReport {
  eventId: number;
  tick: number;
  targetId: EmpireId;
  snapshot: IntelSnapshot;
  /** Phase 124: von einem Verbündeten geteilt */
  sharedBy?: EmpireId;
}

/**
 * Erfolgreiche Aufklärungsberichte des Spielers und von Verbündeten geteilte (Phase 124), neueste zuerst. Die Rasse
 * kommt aus der Spielersicht; Berichte über Imperien, die es nicht mehr gibt, fehlen.
 */
export function reconReports(view: PlayerView): ReconReport[] {
  const result: ReconReport[] = [];
  for (const ev of [...view.events, ...(view.allianceReports ?? [])]) {
    if (ev.type !== 'SPY_REPORT' || !ev.report.intel) continue;
    const target = view.empires[ev.report.targetId];
    if (!target) continue;
    result.push({
      eventId: ev.id,
      tick: ev.tick,
      targetId: target.id,
      snapshot: { ...ev.report.intel, race: target.race, tick: ev.tick, targetId: target.id },
      ...(ev.empireId !== view.playerId ? { sharedBy: ev.empireId } : {}),
    });
  }
  return result.sort((a, b) => b.tick - a.tick || b.eventId - a.eventId);
}
