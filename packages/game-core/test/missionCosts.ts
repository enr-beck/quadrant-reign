/**
 * Kostenmodell der Auftragskette (Phase 55, nur für Tests): spielt MISSIONS der Reihe nach für eine Rasse durch und nimmt
 * je Ziel den billigsten Weg. Liefert die Kosten je Auftrag in Credits (Titanium zu MARKET_BASE_PRICE).
 * - Einrichtungen zum Stückpreis, Quadranten per Annexion, der billigste Schiffstyp der Rasse.
 * - Forschung samt fehlender Voraussetzungen. Für „irgendeine Forschung“ (Stufen, Ebene) nicht die Forschungen, die ein
 *   späterer Auftrag ausdrücklich verlangt – sonst wäre jener schon erledigt und schiene kostenlos.
 * - Verteidigung und Spionageabwehr über den Schiffstyp mit dem besten Preis je Punkt; „Stufe n“ über die billigste Forschung.
 * - Warteschlange, Markt, Spionage, Angriff und Abwehr kosten nichts (Gebühren und Verluste sind kein Kaufpreis).
 */
import { getDefensePower } from '../src/combat';
import { getSpyDefensePower } from '../src/espionage';
import { MARKET_BASE_PRICE, MISSIONS, RESEARCH, RESEARCH_IDS, SHIP_TYPE_IDS, SHIPS, STARTING_BUILDINGS, STARTING_QUADRANTS } from '../src/constants';
import { getMissionProgress } from '../src/missions';
import { getAnnexCost, getBuildingCost, getShipCost } from '../src/modifiers';
import { getResearchCost } from '../src/research';
import { createEmpire } from '../src/state';
import type { Empire, RaceId, Resources, ResearchId, ShipTypeId } from '../src/types';

export const resourceValue = (r: Resources): number => r.credits + r.titanium * MARKET_BASE_PRICE;

/** Forschung auf `level` bringen, Voraussetzungen zuerst; Kosten und neuer Stand. */
function raiseResearch(e: Empire, research: ResearchId, level: number): [number, Empire] {
  let cost = 0;
  let next = e;
  for (const req of RESEARCH[research].requires) {
    const [c, after] = raiseResearch(next, req.research, req.level);
    cost += c;
    next = after;
  }
  while (next.research[research] < level) {
    cost += getResearchCost(next, research);
    next = { ...next, research: { ...next.research, [research]: next.research[research] + 1 } };
  }
  return [cost, next];
}

/** Billigster Weg zu einer Stufe 1 in einer der erlaubten Forschungen. */
function cheapestResearch(e: Empire, allowed: readonly ResearchId[]): [number, Empire] {
  return allowed.map((r) => raiseResearch(e, r, e.research[r] + 1)).sort((a, b) => a[0] - b[0])[0]!;
}

function cheapestShip(e: Empire, kind: 'combat' | 'spy' | null, score: (id: ShipTypeId) => number): ShipTypeId {
  return SHIP_TYPE_IDS.filter((s) => SHIPS[s].race === e.race && (kind === null || SHIPS[s].kind === kind) && score(s) > 0).sort(
    (a, b) => resourceValue(getShipCost(e, a, 1)) / score(a) - resourceValue(getShipCost(e, b, 1)) / score(b),
  )[0]!;
}

function addShips(e: Empire, id: ShipTypeId, count: number): Empire {
  return { ...e, ships: { ...e.ships, [id]: (e.ships[id] ?? 0) + count } };
}

export function missionCosts(race: RaceId): number[] {
  let e: Empire = { ...createEmpire('model', { name: 'Modell', race, isAI: false }), quadrants: STARTING_QUADRANTS, buildings: { ...STARTING_BUILDINGS } };
  const reserved = new Set(MISSIONS.flatMap((m) => (m.goal.type === 'research' ? [m.goal.research] : [])));
  const free = RESEARCH_IDS.filter((r) => !reserved.has(r));
  return MISSIONS.map((mission) => {
    const goal = mission.goal;
    let cost = 0;
    if (getMissionProgress(e, goal).done) return 0;
    // Nur für Späteinsteiger (Phase 160): bezahlt aus dem Zusatzkapital, eigener Test in lateJoin.test.ts
    if (mission.requires?.lateJoin) return 0;
    switch (goal.type) {
      case 'buildings': {
        const target = goal.count + (goal.beyondStart ? STARTING_BUILDINGS[goal.building] : 0);
        const missing = target - e.buildings[goal.building];
        cost = resourceValue(getBuildingCost(e, goal.building, missing));
        e = { ...e, buildings: { ...e.buildings, [goal.building]: target } };
        break;
      }
      case 'quadrants': {
        const target = goal.count + (goal.beyondStart ? STARTING_QUADRANTS : 0);
        cost = getAnnexCost(e, target - e.quadrants);
        e = { ...e, quadrants: target };
        break;
      }
      case 'ships': {
        const id = cheapestShip(e, goal.kind, () => 1);
        const { current, target } = getMissionProgress(e, goal);
        cost = resourceValue(getShipCost(e, id, target - current));
        e = addShips(e, id, target - current);
        break;
      }
      case 'defensePower': {
        const id = cheapestShip(e, 'combat', (s) => SHIPS[s].defense);
        const unit = resourceValue(getShipCost(e, id, 1));
        while (getDefensePower(e) < goal.power) {
          cost += unit;
          e = addShips(e, id, 1);
        }
        break;
      }
      case 'spyDefensePower': {
        const id = cheapestShip(e, null, (s) => SHIPS[s].spyDefense);
        const unit = resourceValue(getShipCost(e, id, 1));
        while (getSpyDefensePower(e) < goal.power) {
          cost += unit;
          e = addShips(e, id, 1);
        }
        break;
      }
      case 'researchMaxLevel': {
        const options = free.map((r) => raiseResearch(e, r, goal.level)).sort((a, b) => a[0] - b[0]);
        [cost, e] = options[0]!;
        break;
      }
      case 'researchLevels':
        while (!getMissionProgress(e, goal).done) {
          const [c, after] = cheapestResearch(e, free);
          cost += c;
          e = after;
        }
        break;
      case 'researchTier':
        [cost, e] = cheapestResearch(e, free.filter((r) => RESEARCH[r].tier === goal.tier));
        break;
      case 'research':
        [cost, e] = raiseResearch(e, goal.research, goal.level);
        break;
      case 'queued':
      case 'trades':
      case 'spyMissions':
      case 'attacks':
      case 'defensesWon':
        break;
    }
    return cost;
  });
}
