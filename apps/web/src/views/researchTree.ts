/**
 * Anordnung der Baumansicht in der Forschung: eine Spalte je Ebene, Linien von jeder Voraussetzung zur
 * Forschung, die sie verlangt. Reine Darstellung – die Abhängigkeiten selbst kommen aus game-core.
 */
import { RESEARCH, RESEARCH_IDS, RESEARCH_TIERS, type ResearchId, type ResearchTier } from '@quadrant-reign/game-core';

export const TREE_TIERS = Object.keys(RESEARCH_TIERS).map(Number) as ResearchTier[];

export interface TreeEdge {
  key: string;
  from: ResearchId;
  to: ResearchId;
}

/**
 * Forschungen je Ebene, so sortiert, dass sich Linien möglichst wenig kreuzen: Jede Forschung steht auf der
 * mittleren Höhe ihrer Voraussetzungen (Baryzentrum); ohne Voraussetzungen bleibt die Reihenfolge aus game-core.
 */
export function treeColumns(): ResearchId[][] {
  const position = new Map<ResearchId, number>();
  return TREE_TIERS.map((tier) => {
    const ids = RESEARCH_IDS.filter((id) => RESEARCH[id].tier === tier);
    const span = Math.max(ids.length - 1, 1);
    const key = (id: ResearchId, index: number): number => {
      const known = RESEARCH[id].requires.map((r) => position.get(r.research)).filter((p): p is number => p !== undefined);
      return known.length > 0 ? known.reduce((a, b) => a + b, 0) / known.length : index / span;
    };
    const sorted = ids
      .map((id, index) => ({ id, key: key(id, index), index }))
      .sort((a, b) => a.key - b.key || a.index - b.index)
      .map((entry) => entry.id);
    sorted.forEach((id, index) => position.set(id, index / span));
    return sorted;
  });
}

/** Eine Linie je Voraussetzung. */
export function treeEdges(): TreeEdge[] {
  return RESEARCH_IDS.flatMap((to) => RESEARCH[to].requires.map((r) => ({ key: `${r.research}>${to}`, from: r.research, to })));
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * SVG-Pfad zwischen zwei Knoten, Koordinaten relativ zum Baum: von der rechten Kante der Voraussetzung zur
 * linken Kante der Forschung als S-Kurve; liegt das Ziel nicht rechts davon, von unten nach oben.
 */
export function edgePath(from: Box, to: Box, origin: { left: number; top: number }): string {
  const r = (v: number) => Math.round(v * 10) / 10;
  if (to.left > from.right) {
    const x1 = from.right - origin.left;
    const y1 = (from.top + from.bottom) / 2 - origin.top;
    const x2 = to.left - origin.left;
    const y2 = (to.top + to.bottom) / 2 - origin.top;
    const dx = (x2 - x1) / 2;
    return `M${r(x1)},${r(y1)} C${r(x1 + dx)},${r(y1)} ${r(x2 - dx)},${r(y2)} ${r(x2)},${r(y2)}`;
  }
  const x1 = (from.left + from.right) / 2 - origin.left;
  const y1 = from.bottom - origin.top;
  const x2 = (to.left + to.right) / 2 - origin.left;
  const y2 = to.top - origin.top;
  const dy = (y2 - y1) / 2;
  return `M${r(x1)},${r(y1)} C${r(x1)},${r(y1 + dy)} ${r(x2)},${r(y2 - dy)} ${r(x2)},${r(y2)}`;
}
