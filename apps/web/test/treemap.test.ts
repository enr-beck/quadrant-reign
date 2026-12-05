import { describe, expect, it } from 'vitest';
import { squarify, type Rect } from '../src/components/treemap';

const bounds: Rect = { x: 10, y: 20, w: 600, h: 400 };
const id = (v: number) => v;
const overlap = (a: Rect, b: Rect) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6;

describe('squarify', () => {
  const values = [500, 300, 200, 120, 80, 40, 10, 5];
  const tiles = squarify(values, id, bounds);
  const total = values.reduce((a, b) => a + b, 0);

  it('eine Kachel je Wert, Reihenfolge bleibt', () => {
    expect(tiles.map((t) => t.item)).toEqual(values);
  });

  it('Flächen proportional zu den Werten, zusammen das ganze Rechteck', () => {
    for (const t of tiles) expect(t.w * t.h).toBeCloseTo((t.item / total) * bounds.w * bounds.h, 6);
    expect(tiles.reduce((a, t) => a + t.w * t.h, 0)).toBeCloseTo(bounds.w * bounds.h, 6);
  });

  it('alle Kacheln liegen im Rechteck und überlappen sich nicht', () => {
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(bounds.x - 1e-6);
      expect(t.y).toBeGreaterThanOrEqual(bounds.y - 1e-6);
      expect(t.x + t.w).toBeLessThanOrEqual(bounds.x + bounds.w + 1e-6);
      expect(t.y + t.h).toBeLessThanOrEqual(bounds.y + bounds.h + 1e-6);
    }
    for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) expect(overlap(tiles[i]!, tiles[j]!)).toBe(false);
  });

  it('das größte Imperium liegt links oben', () => {
    expect(tiles[0]).toMatchObject({ x: bounds.x, y: bounds.y });
  });

  it('gleiche Werte ergeben annähernd quadratische Kacheln', () => {
    const square = squarify([1, 1, 1, 1], id, { x: 0, y: 0, w: 100, h: 100 });
    for (const t of square) expect(Math.max(t.w / t.h, t.h / t.w)).toBeLessThan(1.01);
  });

  it('Werte ≤ 0 und leere Flächen ergeben keine Kacheln', () => {
    expect(squarify([5, 0, -1], id, bounds).map((t) => t.item)).toEqual([5]);
    expect(squarify([], id, bounds)).toEqual([]);
    expect(squarify([0], id, bounds)).toEqual([]);
    expect(squarify([1], id, { x: 0, y: 0, w: 0, h: 10 })).toEqual([]);
  });

  it('ein einzelner Wert füllt das ganze Rechteck', () => {
    const [t, ...rest] = squarify([7], id, bounds);
    expect(rest).toEqual([]);
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(t![k]).toBeCloseTo(bounds[k], 9);
  });
});
