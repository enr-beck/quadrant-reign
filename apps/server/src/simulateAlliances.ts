/**
 * KI-Allianzen in der Simulation (Phase 127): `npm run simulate -- --alliances 1` rechnet jeden Seed zweimal, mit und
 * ohne KI-Diplomatie (runAiTurns mit `diplomacy: false`), und vergleicht Punkte, Angriffe und Allianzen.
 */
import { getAlliances, getEmpireScore, type EmpireId, type GameState, type HostileAction } from '@quadrant-reign/game-core';

import type { Group } from './simulateCli';

/** Kennzahlen eines Laufs am Ende. */
export interface AllianceStats {
  /** Anzahl KI-Allianzen am Ende */
  alliances: number;
  /** Mitglieder je Allianz am Ende */
  sizes: number[];
  /** KI-Imperien in einer Allianz am Ende */
  alliedAi: number;
  aiCount: number;
  /** Punkte am Ende je Gruppe; KI getrennt nach verbündet / allein */
  scoreAllied: number[];
  scoreAlone: number[];
  scoreActive: number[];
  scorePassive: number[];
  /** Rang (1 = Erster) des besten aktiven Spielers */
  bestActiveRank: number | null;
  /** Angriffe: KI → Mensch, KI → KI */
  attacksOnHumans: number;
  attacksOnAi: number;
  /** Allianz-Ereignisse über die Partie (aus Sicht des betroffenen Imperiums): gegründet, verlassen, entfernt */
  founded: number;
  left: number;
  kicked: number;
}

export function collectAllianceStats(final: GameState, groupOf: Record<EmpireId, Group>, actions: readonly HostileAction[]): AllianceStats {
  const ids = Object.keys(final.empires).sort();
  const alliances = getAlliances(final);
  const allied = new Set(alliances.flatMap((a) => a.members));
  const score = (id: EmpireId) => getEmpireScore(final.empires[id]!);
  const ai = ids.filter((id) => groupOf[id] === 'KI');
  const ranked = [...ids].sort((a, b) => score(b) - score(a));
  const activeRanks = ranked.map((id, i) => (groupOf[id] === 'aktiv' ? i + 1 : null)).filter((r): r is number => r !== null);
  const events = final.events.filter((e) => e.type === 'ALLIANCE' && e.subjectId === e.empireId);
  const count = (change: string) => events.filter((e) => e.type === 'ALLIANCE' && e.change === change).length;
  const attacks = actions.filter((a) => a.kind === 'attack' && groupOf[a.actorId] === 'KI');
  return {
    alliances: alliances.length,
    sizes: alliances.map((a) => a.members.length),
    alliedAi: ai.filter((id) => allied.has(id)).length,
    aiCount: ai.length,
    scoreAllied: ai.filter((id) => allied.has(id)).map(score),
    scoreAlone: ai.filter((id) => !allied.has(id)).map(score),
    scoreActive: ids.filter((id) => groupOf[id] === 'aktiv').map(score),
    scorePassive: ids.filter((id) => groupOf[id] === 'passiv').map(score),
    bestActiveRank: activeRanks.length > 0 ? Math.min(...activeRanks) : null,
    attacksOnHumans: attacks.filter((a) => groupOf[a.targetId] !== 'KI').length,
    attacksOnAi: attacks.filter((a) => groupOf[a.targetId] === 'KI').length,
    founded: count('founded'),
    left: count('left'),
    kicked: count('kicked'),
  };
}

const mean = (values: readonly number[]) => (values.length === 0 ? 0 : values.reduce((s, v) => s + v, 0) / values.length);
const fmt = (n: number) => Math.round(n).toLocaleString('de-DE');
const avgOf = (stats: readonly AllianceStats[], pick: (s: AllianceStats) => number) => mean(stats.map(pick));

/** Durchschnitt je Seed (Phase 129: Grundlage für Text und Archiv). */
export interface AllianceSummary {
  alliances: number;
  members: number;
  alliedAi: number;
  aiCount: number;
  founded: number;
  left: number;
  kicked: number;
  scoreAllied: number;
  scoreAlone: number;
  scoreAi: number;
  scoreActive: number;
  scorePassive: number;
  bestActiveRank: number;
  attacksOnHumans: number;
  attacksOnAi: number;
}

export function summarizeAlliances(stats: readonly AllianceStats[]): AllianceSummary {
  const avg = (pick: (s: AllianceStats) => number) => avgOf(stats, pick);
  return {
    alliances: avg((s) => s.alliances),
    members: mean(stats.flatMap((s) => s.sizes)),
    alliedAi: avg((s) => s.alliedAi),
    aiCount: avg((s) => s.aiCount),
    founded: avg((s) => s.founded),
    left: avg((s) => s.left),
    kicked: avg((s) => s.kicked),
    scoreAllied: avg((s) => mean(s.scoreAllied)),
    scoreAlone: avg((s) => mean(s.scoreAlone)),
    scoreAi: avg((s) => mean([...s.scoreAllied, ...s.scoreAlone])),
    scoreActive: avg((s) => mean(s.scoreActive)),
    scorePassive: avg((s) => mean(s.scorePassive)),
    bestActiveRank: avg((s) => s.bestActiveRank ?? 0),
    attacksOnHumans: avg((s) => s.attacksOnHumans),
    attacksOnAi: avg((s) => s.attacksOnAi),
  };
}

/** Vergleich mit / ohne KI-Allianzen aus den Durchschnitten je Seed. */
export function formatAllianceSummary(on: AllianceSummary, off: AllianceSummary): string[] {
  const out: string[] = [];
  out.push('KI-Allianzen (Phase 127): mit Diplomatie vs. ohne (gleiche Seeds), Durchschnitt je Seed:');
  out.push(
    `  Allianzen am Ende ${on.alliances.toFixed(1)}, Mitglieder ${on.members.toFixed(1)}, ` +
      `verbündete KI ${on.alliedAi.toFixed(1)} von ${on.aiCount.toFixed(0)}` +
      ` (gegründet ${on.founded.toFixed(1)}, ausgetreten ${on.left.toFixed(1)}, entfernt ${on.kicked.toFixed(1)})`,
  );
  const row = (label: string, key: keyof AllianceSummary) => `  ${label.padEnd(28)} mit ${fmt(on[key]).padStart(9)}   ohne ${fmt(off[key]).padStart(9)}`;
  out.push(row('Punkte KI verbündet', 'scoreAllied'));
  out.push(row('Punkte KI allein', 'scoreAlone'));
  out.push(row('Punkte KI gesamt', 'scoreAi'));
  out.push(row('Punkte aktive Spieler', 'scoreActive'));
  out.push(row('Punkte passive Spieler', 'scorePassive'));
  out.push(row('bester Rang aktiver Spieler', 'bestActiveRank'));
  out.push(row('Angriffe KI → Mensch', 'attacksOnHumans'));
  out.push(row('Angriffe KI → KI', 'attacksOnAi'));
  return out;
}
