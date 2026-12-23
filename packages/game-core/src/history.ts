/**
 * Verlauf je Imperium: am Ende jedes Ticks ein Messpunkt mit Punkten, Platz, Quadranten und Ressourcen.
 * Der Verlauf gehört zum Imperium und erreicht über die Spielersicht nur dessen Besitzer.
 */
import { EMPIRE_HISTORY_TICKS } from './constants';
import { floorSafe } from './math';
import { toPublicEmpire } from './protection';
import { getRanking } from './ranking';
import type { Empire, EmpireId, EmpireSample, GameState, PublicEmpire } from './types';

/** Messpunkte aller Imperien für ihren Stand in Tick `tick`; der Platz kommt aus der Rangliste über alle Imperien. */
export function getEmpireSamples(empires: Readonly<Record<EmpireId, Empire>>, tick: number): Record<EmpireId, EmpireSample> {
  const pub: Record<EmpireId, PublicEmpire> = {};
  for (const [id, empire] of Object.entries(empires)) pub[id] = toPublicEmpire(empire, tick);
  const samples: Record<EmpireId, EmpireSample> = {};
  for (const entry of getRanking(pub)) {
    const empire = empires[entry.empire.id]!;
    samples[empire.id] = {
      points: entry.points,
      rank: entry.rank,
      quadrants: empire.quadrants,
      credits: floorSafe(empire.resources.credits),
      titanium: floorSafe(empire.resources.titanium),
    };
  }
  return samples;
}

/** Hängt an den Verlauf jedes Imperiums den aktuellen Messpunkt an (höchstens EMPIRE_HISTORY_TICKS Werte). */
export function withSamples(
  empires: Readonly<Record<EmpireId, Empire>>,
  tick: number,
  append: (history: readonly EmpireSample[], sample: EmpireSample) => EmpireSample[],
): Record<EmpireId, Empire> {
  const samples = getEmpireSamples(empires, tick);
  const result: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(empires)) {
    result[id] = { ...empire, history: append(empire.history, samples[id]!) };
  }
  return result;
}

/** Hängt Messpunkte an und behält die neuesten EMPIRE_HISTORY_TICKS (auch im Client, siehe `historyTail` im Protokoll). */
export function appendHistory(history: readonly EmpireSample[], samples: readonly EmpireSample[]): EmpireSample[] {
  return [...history, ...samples].slice(-EMPIRE_HISTORY_TICKS);
}

const appendSample = (history: readonly EmpireSample[], sample: EmpireSample): EmpireSample[] => appendHistory(history, [sample]);

/** Tickende: jedes Imperium bekommt einen Messpunkt für den gerade abgeschlossenen Tick. */
export function recordEmpireHistory(state: GameState): GameState {
  return { ...state, empires: withSamples(state.empires, state.tick, appendSample) };
}

/** Beginnt den Verlauf aller Imperien neu mit ihrem aktuellen Stand (neue Partie, ältere Spielstände). */
export function startEmpireHistory(empires: Readonly<Record<EmpireId, Empire>>, tick: number): Record<EmpireId, Empire> {
  return withSamples(empires, tick, (_history, sample) => [sample]);
}
