/**
 * Phase 136: Ein Rückruf nimmt zurück, was der Start einer Flotte ausgelöst hat. Angriffe: Angriffssperre auf das
 * Ziel, verbrauchtes Racherecht, Angriffsstatistik. Spione: Spionageaktion, Missionsstatistik, KI-Spionagesperre.
 */
import { hasOwn } from './reasons';
import { refundSpyAction } from './spyActions';
import type { Empire, EmpireId, Fleet, FleetLaunch } from './types';

type LastTickMap = Partial<Record<EmpireId, number>>;

/** Was der Start auslöst; vor dem Start zu bestimmen. */
export function describeLaunch(empire: Empire, targetId: EmpireId, tick: number, kind: 'attack' | 'spy'): FleetLaunch {
  const lastTicks: LastTickMap = kind === 'attack' ? empire.lastAttackTickByTarget : empire.lastSpyTickByTarget;
  const launch: FleetLaunch = { tick };
  const previousTick = lastTicks[targetId];
  if (previousTick !== undefined) launch.previousTick = previousTick;
  if (kind === 'attack' && hasOwn(empire.revengeUntilByTarget, targetId)) {
    const until = empire.revengeUntilByTarget[targetId];
    if (until !== undefined && until > tick) launch.revengeUntil = until;
  }
  return launch;
}

/** Setzt den Start-Tick zurück, wenn er noch von diesem Start stammt (sonst gilt ein späterer Start weiter). */
function restoreLastTick(lastTicks: LastTickMap, targetId: EmpireId, launch: FleetLaunch): LastTickMap {
  if (lastTicks[targetId] !== launch.tick) return lastTicks;
  const { [targetId]: _launched, ...rest } = lastTicks;
  return launch.previousTick === undefined ? rest : { ...rest, [targetId]: launch.previousTick };
}

/** Nimmt die Folgen des Starts zurück; Flotten älterer Spielstände ohne `launch` bleiben unverändert. */
export function undoLaunch(empire: Empire, fleet: Fleet, tick: number): Empire {
  const launch = fleet.launch;
  if (!launch) return empire;
  const targetId = fleet.targetId;
  if (fleet.mission) {
    return {
      ...empire,
      spyActions: refundSpyAction(empire),
      stats: { ...empire.stats, spyMissions: Math.max(0, empire.stats.spyMissions - 1) },
      lastSpyTickByTarget: restoreLastTick(empire.lastSpyTickByTarget, targetId, launch),
    };
  }
  let revengeUntilByTarget = empire.revengeUntilByTarget;
  if (launch.revengeUntil !== undefined && launch.revengeUntil > tick) {
    const current = revengeUntilByTarget[targetId];
    revengeUntilByTarget = { ...revengeUntilByTarget, [targetId]: Math.max(current ?? 0, launch.revengeUntil) };
  }
  return {
    ...empire,
    revengeUntilByTarget,
    stats: { ...empire.stats, attacks: Math.max(0, empire.stats.attacks - 1) },
    lastAttackTickByTarget: restoreLastTick(empire.lastAttackTickByTarget, targetId, launch),
  };
}
