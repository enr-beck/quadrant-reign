import { LATE_JOIN_DEFENSE_PER_QUADRANT } from './rules';
import type { FirstStepDef, MissionDef, MissionId, MissionRequirements } from '../types';

// ---------------------------------------------------------------------------
// Aufträge – feste Kette; die ersten acht führen als Tutorial durch das Spiel
// ---------------------------------------------------------------------------

/** Kurzform für Voraussetzungen aus erledigten Aufträgen. */
const after = (...missions: MissionId[]): MissionRequirements => ({ missions });

/**
 * Aufträge (Phase 56: mit Voraussetzungen, mehrere gleichzeitig). Das Tutorial (die ersten TUTORIAL_MISSION_COUNT) bleibt eine
 * Kette, alle späteren setzen sein Ende voraus. Die Reihenfolge ist eine mögliche Spielreihenfolge: Voraussetzungen stehen
 * immer davor (das Kostenmodell im Test spielt sie so durch).
 */
export const MISSIONS: readonly MissionDef[] = [
  // Die ersten drei Bauziele zählen ab dem Startbestand: „Baue 5 weitere …“ (vorher 15 Häfen, 8 Minen, 60 Quadranten insgesamt)
  { id: 'buildSpaceports', goal: { type: 'buildings', building: 'spaceport', count: 5, beyondStart: true }, reward: { credits: 15_000, titanium: 0, nexium: 0 } },
  { id: 'buildMines', goal: { type: 'buildings', building: 'titaniumMine', count: 3, beyondStart: true }, reward: { credits: 5_000, titanium: 2_000, nexium: 0 }, requires: after('buildSpaceports') },
  { id: 'queueOrder', goal: { type: 'queued', count: 1 }, reward: { credits: 5_000, titanium: 0, nexium: 0 }, requires: after('buildMines') },
  { id: 'annexQuadrants', goal: { type: 'quadrants', count: 10, beyondStart: true }, reward: { credits: 30_000, titanium: 0, nexium: 0 }, requires: after('queueOrder') },
  { id: 'firstTrade', goal: { type: 'trades', count: 1 }, reward: { credits: 5_000, titanium: 0, nexium: 0 }, requires: after('annexQuadrants') },
  { id: 'buildFleet', goal: { type: 'ships', kind: 'combat', count: 10 }, reward: { credits: 10_000, titanium: 1_000, nexium: 0 }, requires: after('firstTrade') },
  { id: 'firstResearch', goal: { type: 'researchLevels', count: 1 }, reward: { credits: 70_000, titanium: 0, nexium: 0 }, requires: after('buildFleet') },
  { id: 'buildSpies', goal: { type: 'ships', kind: 'spy', count: 5 }, reward: { credits: 10_000, titanium: 1_000, nexium: 0 }, requires: after('firstResearch') },
  { id: 'firstSpyMission', goal: { type: 'spyMissions', count: 1 }, reward: { credits: 15_000, titanium: 0, nexium: 0 }, requires: after('buildSpies') },
  // Etwa die Angriffskraft einer KI gleicher Größe (fleetPowerPerQuadrant × Startquadranten), vor dem Ende des Anfängerschutzes
  { id: 'defendEmpire', goal: { type: 'defensePower', power: 5_000 }, reward: { credits: 170_000, titanium: 0, nexium: 0 }, requires: after('firstSpyMission') },
  { id: 'firstAttack', goal: { type: 'attacks', count: 1 }, reward: { credits: 20_000, titanium: 2_000, nexium: 0 }, requires: after('defendEmpire') },
  // Ab hier nach dem Tutorial: mehrere Aufträge gleichzeitig
  { id: 'reach100Quadrants', goal: { type: 'quadrants', count: 100 }, reward: { credits: 100_000, titanium: 4_000, nexium: 0 }, requires: after('firstAttack') },
  { id: 'buildNaniteFactories', goal: { type: 'buildings', building: 'naniteFactory', count: 3 }, reward: { credits: 20_000, titanium: 0, nexium: 0 }, requires: after('firstAttack') },
  { id: 'researchTier2', goal: { type: 'researchTier', tier: 2 }, reward: { credits: 300_000, titanium: 5_000, nexium: 0 }, requires: after('firstAttack') },
  { id: 'buildScoutStations', goal: { type: 'buildings', building: 'scoutStation', count: 10 }, reward: { credits: 40_000, titanium: 5_000, nexium: 0 }, requires: after('firstAttack') },
  // Kein Kauf nötig, hängt davon ab, ob man angegriffen wird: feste Belohnung
  { id: 'repelAttack', goal: { type: 'defensesWon', count: 1 }, reward: { credits: 50_000, titanium: 0, nexium: 0 }, requires: after('firstAttack') },
  // 2.500 (Phase 75: ×10) braucht einige Abwehrschiffe – erst, wenn das Reich groß genug ist, dass sich Spionage lohnt
  { id: 'spyDefense', goal: { type: 'spyDefensePower', power: 2_500 }, reward: { credits: 230_000, titanium: 0, nexium: 0 }, requires: after('reach100Quadrants') },
  // Erscheint, sobald die Voraussetzung der Forschung erfüllt ist
  {
    id: 'researchSettlementLogistics',
    goal: { type: 'research', research: 'settlementLogistics', level: 1 },
    reward: { credits: 250_000, titanium: 0, nexium: 0 },
    requires: { missions: ['firstAttack'], conditions: [{ type: 'research', research: 'economicDevelopment', level: 2 }] },
  },
  { id: 'reach200Quadrants', goal: { type: 'quadrants', count: 200 }, reward: { credits: 450_000, titanium: 8_000, nexium: 0 }, requires: after('reach100Quadrants') },
  { id: 'researchTier3', goal: { type: 'researchTier', tier: 3 }, reward: { credits: 500_000, titanium: 10_000, nexium: 0 }, requires: after('researchTier2') },
  // Erst, wenn eine Forschung halb ausgebaut ist
  {
    id: 'researchLevel10',
    goal: { type: 'researchMaxLevel', level: 10 },
    reward: { credits: 1_300_000, titanium: 0, nexium: 0 },
    requires: { missions: ['researchTier2'], conditions: [{ type: 'researchMaxLevel', level: 5 }] },
  },
  { id: 'reach500Quadrants', goal: { type: 'quadrants', count: 500 }, reward: { credits: 2_600_000, titanium: 0, nexium: 0 }, requires: after('reach200Quadrants') },
  // Phase 160: nur für Späteinsteiger, sofort neben dem Tutorial – das Startkapital in die Abwehr lenken, solange der Schutz läuft.
  // Das Zusatzkapital deckt die Kosten schon (Unit-Test), die Belohnung ist ein Anreiz und zählt nicht zum Kostenmodell.
  {
    id: 'lateJoinDefense',
    goal: { type: 'defensePerQuadrant', power: LATE_JOIN_DEFENSE_PER_QUADRANT },
    reward: { credits: 100_000, titanium: 0, nexium: 0 },
    requires: { lateJoin: true },
  },
];
/** Anzahl der Aufträge, die zum Tutorial gehören (die ersten in MISSIONS, bis zum ersten Angriff). */
export const TUTORIAL_MISSION_COUNT = 11;
/**
 * Checkliste „Erste Schritte“ in der Hilfe (0.90.0), in der Reihenfolge des Tutorials. Jeder Schritt gilt als erledigt,
 * sobald seine Tutorial-Aufträge erledigt sind; „empire“ (Imperium gegründet) hat keinen und ist mit Spielstand immer erledigt.
 * „protection“: den Anfängerschutz nutzen, um eine Verteidigung aufzustellen (Auftrag defendEmpire).
 */
export const FIRST_STEPS: readonly FirstStepDef[] = [
  { id: 'empire', missions: [] },
  { id: 'economy', missions: ['buildSpaceports', 'buildMines'] },
  { id: 'quadrants', missions: ['annexQuadrants'] },
  { id: 'fleet', missions: ['buildFleet'] },
  { id: 'research', missions: ['firstResearch'] },
  { id: 'protection', missions: ['defendEmpire'] },
];
/**
 * Phase 55: Aufträge, für die man baut, kauft oder forscht, geben mindestens so viel zurück, wie sie der teuersten Rasse
 * auf dem billigsten Weg kosten, mal diesem Faktor (Titanium zu MARKET_BASE_PRICE). Geprüft im Unit-Test missionRewards.
 */
export const MISSION_REWARD_COST_FACTOR = 1.1;
