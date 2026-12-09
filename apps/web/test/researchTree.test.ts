import { describe, expect, it } from 'vitest';
import { RESEARCH, RESEARCH_IDS } from '@quadrant-reign/game-core';
import { edgePath, TREE_TIERS, treeColumns, treeEdges } from '../src/views/researchTree';

describe('Forschungsbaum-Anordnung', () => {
  it('zeigt jede Forschung genau einmal in der Spalte ihrer Ebene', () => {
    const columns = treeColumns();
    expect(columns).toHaveLength(TREE_TIERS.length);
    expect(columns.flat().sort()).toEqual([...RESEARCH_IDS].sort());
    columns.forEach((ids, i) => ids.forEach((id) => expect(RESEARCH[id].tier).toBe(TREE_TIERS[i])));
  });

  it('hat eine Linie je Voraussetzung, immer von einer niedrigeren Ebene nach rechts', () => {
    const edges = treeEdges();
    expect(edges).toHaveLength(RESEARCH_IDS.reduce((n, id) => n + RESEARCH[id].requires.length, 0));
    for (const edge of edges) expect(RESEARCH[edge.from].tier).toBeLessThan(RESEARCH[edge.to].tier);
  });

  it('stellt Forschungen neben ihre Voraussetzungen (weniger Kreuzungen)', () => {
    const [tier1, tier2] = treeColumns();
    // Kinder des Tiefenbohrers vor denen der Waffentechnologie und des Verteidigungsgürtels
    expect(tier2!.indexOf('modularShipyards')).toBeLessThan(tier2!.indexOf('cloakingFields'));
    expect(tier2!.indexOf('cloakingFields')).toBeLessThan(tier2!.indexOf('defenseGrid'));
    expect(tier1).toEqual(RESEARCH_IDS.filter((id) => RESEARCH[id].tier === 1));
  });

  it('zeichnet eine S-Kurve von rechts nach links bzw. von unten nach oben', () => {
    const origin = { left: 10, top: 20 };
    expect(edgePath({ left: 10, right: 110, top: 20, bottom: 60 }, { left: 150, right: 250, top: 100, bottom: 140 }, origin)).toBe(
      'M100,20 C120,20 120,100 140,100',
    );
    expect(edgePath({ left: 10, right: 110, top: 20, bottom: 60 }, { left: 10, right: 110, top: 100, bottom: 140 }, origin)).toBe(
      'M50,40 C50,60 50,60 50,80',
    );
  });
});
