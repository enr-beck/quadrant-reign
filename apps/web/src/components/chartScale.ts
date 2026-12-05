/**
 * Achsenteilung für Liniendiagramme: ein Wertebereich mit runden Teilstrichen (1, 2, 2,5 oder 5 × 10^k).
 * Reine Darstellung, keine Spielregel.
 */

export interface ScaleOptions {
  /** Kleinste Spanne der Achse, damit ein flacher Verlauf nicht über die ganze Höhe springt */
  minSpan?: number;
  /** Nur ganzzahlige Teilstriche (Punkte, Plätze, Quadranten) */
  integer?: boolean;
  /** Untergrenze der Achse, etwa 0 für Mengen oder 1 für Plätze */
  floor?: number;
  /** Höchstzahl der Abschnitte zwischen den Teilstrichen */
  maxIntervals?: number;
}

export interface ChartScale {
  min: number;
  max: number;
  step: number;
  /** Teilstriche von min bis max */
  ticks: number[];
}

const MULTIPLIERS = [1, 2, 2.5, 5];
const DEFAULT_MAX_INTERVALS = 5;

/** Entfernt Gleitkomma-Reste wie 0.30000000000000004. */
function clean(v: number): number {
  return Number(v.toPrecision(12));
}

export function niceScale(values: readonly number[], options: ScaleOptions = {}): ChartScale {
  const { integer = false, floor, maxIntervals = DEFAULT_MAX_INTERVALS } = options;
  // Eine Spanne > 0 ist Pflicht, sonst gibt es keinen Schritt; ganzzahlige Achsen brauchen mindestens 2.
  const fallback = integer ? 2 : 1;
  const minSpan = options.minSpan !== undefined && options.minSpan > 0 ? Math.max(options.minSpan, integer ? 2 : 0) : fallback;
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  if (floor !== undefined && lo < floor) {
    hi += floor - lo;
    lo = floor;
  }

  let exp = Math.floor(Math.log10((hi - lo) / maxIntervals)) - 1;
  for (;;) {
    for (const mult of MULTIPLIERS) {
      const step = clean(mult * 10 ** exp);
      if (integer && !Number.isInteger(step)) continue;
      let min = clean(Math.floor(lo / step) * step);
      if (floor !== undefined && min < floor) min = floor;
      const intervals = Math.max(1, Math.ceil(clean((hi - min) / step)));
      if (intervals > maxIntervals) continue;
      const ticks = Array.from({ length: intervals + 1 }, (_, i) => clean(min + i * step));
      return { min, max: ticks.at(-1)!, step, ticks };
    }
    exp++;
  }
}
