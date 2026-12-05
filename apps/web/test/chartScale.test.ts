import { describe, expect, it } from 'vitest';
import { niceScale } from '../src/components/chartScale';

describe('niceScale', () => {
  it('Kurse: kleine Spanne mit Nachkommastellen', () => {
    const s = niceScale([4], { minSpan: 0.5 });
    expect(s.ticks).toEqual([3.6, 3.8, 4, 4.2, 4.4]);
    expect(s.min).toBeLessThanOrEqual(3.75);
    expect(s.max).toBeGreaterThanOrEqual(4.25);
  });

  it('große Beträge bekommen runde Schritte', () => {
    const s = niceScale([123_456, 987_654], { floor: 0 });
    expect(s.step).toBe(200_000);
    expect(s.ticks).toEqual([0, 200_000, 400_000, 600_000, 800_000, 1_000_000]);
  });

  it('enthält immer alle Werte und höchstens maxIntervals Abschnitte', () => {
    const cases: number[][] = [[0, 1], [3, 7, 11], [1, 1_000_001], [0.12, 0.13], [99, 101], [5_000, 5_003]];
    for (const values of cases) {
      const s = niceScale(values);
      expect(s.min).toBeLessThanOrEqual(Math.min(...values));
      expect(s.max).toBeGreaterThanOrEqual(Math.max(...values));
      expect(s.ticks.length - 1).toBeLessThanOrEqual(5);
      expect(s.ticks[0]).toBe(s.min);
      expect(s.ticks.at(-1)).toBe(s.max);
    }
  });

  it('ganzzahlig: keine Schritte unter 1 und kein 2,5', () => {
    for (const values of [[50], [50, 52], [10, 15], [1, 8]]) {
      const s = niceScale(values, { integer: true });
      expect(Number.isInteger(s.step)).toBe(true);
      for (const t of s.ticks) expect(Number.isInteger(t)).toBe(true);
    }
  });

  it('Plätze: Untergrenze 1 wird nicht unterschritten und ist ein Teilstrich', () => {
    expect(niceScale([1], { integer: true, floor: 1 }).ticks).toEqual([1, 2, 3]);
    const s = niceScale([1, 8], { integer: true, floor: 1 });
    expect(s.ticks[0]).toBe(1);
    expect(s.max).toBeGreaterThanOrEqual(8);
  });

  it('Spanne 0 oder negative minSpan fallen auf einen Standard zurück', () => {
    expect(niceScale([0], { minSpan: 0, integer: true, floor: 0 }).ticks).toEqual([0, 1, 2]);
    expect(niceScale([5], { minSpan: -1 }).max).toBeGreaterThan(5);
  });

  it('relative minSpan: 575 → 580 Punkte füllen nicht die ganze Höhe', () => {
    const s = niceScale([575, 580], { integer: true, floor: 0, minSpan: 58 });
    expect(s.max - s.min).toBeGreaterThanOrEqual(58);
  });

  it('Mengen: Untergrenze 0', () => {
    const s = niceScale([0, 0], { floor: 0 });
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThan(0);
  });
});
