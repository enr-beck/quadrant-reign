/**
 * KI-Allianzen in der Simulation (Phase 127): `npm run simulate -- --alliances 1` rechnet jeden Seed zweimal, mit und
 * ohne KI-Diplomatie (runAiTurns mit `diplomacy: false`), und vergleicht Punkte, Angriffe und Allianzen.
 */
import { getAlliances, getEmpireScore, type EmpireId, type GameState, type HostileAction } from '@quadrant-reign/game-core';

type Group = 'KI' | 'passiv' | 'aktiv';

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

/** Vergleich mit / ohne KI-Allianzen; `on` und `off` je Seed in gleicher Reihenfolge. */
export function formatAlliances(on: readonly AllianceStats[], off: readonly AllianceStats[]): string[] {
  const out: string[] = [];
  out.push('KI-Allianzen (Phase 127): mit Diplomatie vs. ohne (gleiche Seeds), Durchschnitt je Seed:');
  out.push(
    `  Allianzen am Ende ${avgOf(on, (s) => s.alliances).toFixed(1)}, Mitglieder ${mean(on.flatMap((s) => s.sizes)).toFixed(1)}, ` +
      `verbündete KI ${avgOf(on, (s) => s.alliedAi).toFixed(1)} von ${avgOf(on, (s) => s.aiCount).toFixed(0)}` +
      ` (gegründet ${avgOf(on, (s) => s.founded).toFixed(1)}, ausgetreten ${avgOf(on, (s) => s.left).toFixed(1)}, entfernt ${avgOf(on, (s) => s.kicked).toFixed(1)})`,
  );
  const row = (label: string, pick: (s: AllianceStats) => number) =>
    `  ${label.padEnd(28)} mit ${fmt(avgOf(on, pick)).padStart(9)}   ohne ${fmt(avgOf(off, pick)).padStart(9)}`;
  out.push(row('Punkte KI verbündet', (s) => mean(s.scoreAllied)));
  out.push(row('Punkte KI allein', (s) => mean(s.scoreAlone)));
  out.push(row('Punkte KI gesamt', (s) => mean([...s.scoreAllied, ...s.scoreAlone])));
  out.push(row('Punkte aktive Spieler', (s) => mean(s.scoreActive)));
  out.push(row('Punkte passive Spieler', (s) => mean(s.scorePassive)));
  out.push(row('bester Rang aktiver Spieler', (s) => s.bestActiveRank ?? 0));
  out.push(row('Angriffe KI → Mensch', (s) => s.attacksOnHumans));
  out.push(row('Angriffe KI → KI', (s) => s.attacksOnAi));
  return out;
}
