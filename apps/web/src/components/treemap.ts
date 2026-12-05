/**
 * Squarified-Treemap-Layout (Bruls, Huizing, van Wijk): teilt ein Rechteck in Kacheln, deren Flächen
 * proportional zu den Werten sind, mit möglichst quadratischen Seitenverhältnissen.
 * Reine Darstellungslogik ohne Spielregeln.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TreemapTile<T> extends Rect {
  item: T;
}

interface Sized<T> {
  item: T;
  area: number;
}

/** Schlechtestes Seitenverhältnis einer Reihe entlang einer Seite der Länge `side`. */
function worst(areas: readonly number[], side: number): number {
  const sum = areas.reduce((a, b) => a + b, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  const s2 = side * side;
  const sum2 = sum * sum;
  return Math.max((s2 * max) / sum2, sum2 / (s2 * min));
}

/** Legt eine Reihe an die kürzere Seite und gibt das restliche Rechteck zurück. */
function layoutRow<T>(row: readonly Sized<T>[], rect: Rect, out: TreemapTile<T>[]): Rect {
  const sum = row.reduce((a, r) => a + r.area, 0);
  if (rect.w >= rect.h) {
    // Spalte am linken Rand
    const colW = sum / rect.h;
    let y = rect.y;
    for (const r of row) {
      const h = r.area / colW;
      out.push({ item: r.item, x: rect.x, y, w: colW, h });
      y += h;
    }
    return { x: rect.x + colW, y: rect.y, w: rect.w - colW, h: rect.h };
  }
  // Zeile am oberen Rand
  const rowH = sum / rect.w;
  let x = rect.x;
  for (const r of row) {
    const w = r.area / rowH;
    out.push({ item: r.item, x, y: rect.y, w, h: rowH });
    x += w;
  }
  return { x: rect.x, y: rect.y + rowH, w: rect.w, h: rect.h - rowH };
}

/**
 * Kacheln für `items` im Rechteck `bounds`. Werte ≤ 0 bekommen keine Kachel.
 * Die Reihenfolge der Eingabe bleibt erhalten (für das typische Layout absteigend sortiert übergeben).
 */
export function squarify<T>(items: readonly T[], value: (item: T) => number, bounds: Rect): TreemapTile<T>[] {
  const positive = items.filter((item) => value(item) > 0);
  const total = positive.reduce((a, item) => a + value(item), 0);
  if (total <= 0 || bounds.w <= 0 || bounds.h <= 0) return [];
  const scale = (bounds.w * bounds.h) / total;
  const sized = positive.map((item) => ({ item, area: value(item) * scale }));

  const out: TreemapTile<T>[] = [];
  let rect = bounds;
  let row: Sized<T>[] = [];
  for (const next of sized) {
    const side = Math.min(rect.w, rect.h);
    if (row.length === 0 || worst([...row.map((r) => r.area), next.area], side) <= worst(row.map((r) => r.area), side)) {
      row.push(next);
    } else {
      rect = layoutRow(row, rect, out);
      row = [next];
    }
  }
  if (row.length > 0) layoutRow(row, rect, out);
  return out;
}
