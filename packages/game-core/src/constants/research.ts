import type { ResearchDef, ResearchId, ResearchRequirement, ResearchTier, ResearchTierDef } from '../types';

// ---------------------------------------------------------------------------
// Forschung
// ---------------------------------------------------------------------------

/** Grundkosten und Dauer je Ebene des Forschungsbaums. */
export const RESEARCH_TIERS: Readonly<Record<ResearchTier, ResearchTierDef>> = {
  1: { baseCost: 60_000, durationTicks: 16 },
  2: { baseCost: 150_000, durationTicks: 24 },
  3: { baseCost: 300_000, durationTicks: 36 },
};
/** Jede erreichte Stufe einer Forschung verteuert die nächste Stufe dieser Forschung um diesen Anteil der Grundkosten. */
export const RESEARCH_COST_GROWTH_PER_LEVEL = 0.25;
/**
 * Höchstzahl begonnener Forschungen je Ebene (Phase 59): Eine Forschung belegt einen Platz ab Stufe 1 oder solange sie
 * läuft. Ebenen ohne Eintrag sind unbegrenzt. Plätze gibt es nur auf Ebenen, die nie Voraussetzung sind.
 */
export const RESEARCH_TIER_SLOTS: Readonly<Partial<Record<ResearchTier, number>>> = { 3: 4 };

const req = (research: ResearchId, level: number): ResearchRequirement => ({ research, level });

// Seit Phase 51 haben alle Forschungen Höchststufe 10; Hyperraumantrieb −1 Tick und Kolonialverwaltung −2,5 % je Stufe,
// damit Stufe 10 nicht alle Flugzeiten auf 1 Tick bzw. die Annexionskosten auf die Hälfte drückt.
export const RESEARCH: Readonly<Record<ResearchId, ResearchDef>> = {
  // Ebene 1 – ohne Voraussetzungen
  economicDevelopment: { id: 'economicDevelopment', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  deepDrilling: { id: 'deepDrilling', tier: 1, effectPerLevel: 0.05, maxLevel: 10, requires: [] },
  weaponTech: { id: 'weaponTech', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },
  defenseBelt: { id: 'defenseBelt', tier: 1, effectPerLevel: 0.04, maxLevel: 10, requires: [] },

  // Ebene 2
  // Phase 54: Annexion je Stufe um effectPerLevel Ticks kürzer (getAnnexTicks, mindestens MIN_BUILD_TICKS); Expansionszweig
  // vor Kolonialverwaltung und Pionierprogramm. Flach statt anteilig: schnelle Rassen (Sylphen) erreichen 1 Tick – gewollter Bonus.
  settlementLogistics: { id: 'settlementLogistics', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('economicDevelopment', 2)] },
  reinforcedShields: { id: 'reinforcedShields', tier: 2, effectPerLevel: 0.04, maxLevel: 10, requires: [req('defenseBelt', 2)] },
  modularShipyards: { id: 'modularShipyards', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  extendedCapacity: { id: 'extendedCapacity', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  // Phase 51, nach der Vorlage: +1 Schiffskapazität je Dock und Stufe
  dockExtension: { id: 'dockExtension', tier: 2, effectPerLevel: 1, maxLevel: 10, requires: [req('deepDrilling', 2)] },
  cloakingFields: { id: 'cloakingFields', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('weaponTech', 2)] },
  defenseGrid: { id: 'defenseGrid', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('defenseBelt', 2)] },

  // Ebene 3
  // Phase 51, nach der Vorlage: Chance je Stufe, den Auftraggeber erfolgreicher Spionage zu erkennen
  traceAnalysis: { id: 'traceAnalysis', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('defenseGrid', 2)] },
  // Phase 52, nach der Vorlage: +0,1 Spionageaktionen je Tick und Stufe
  rapidDeployment: { id: 'rapidDeployment', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('cloakingFields', 2)] },
  // Phase 52: Aktionen Obergrenze des Vorrats je Stufe (dazu OPERATIONS_RESERVE_ENEMY_SPY_LOSSES); bis 0.104 +5, seit 0.105.0 +3
  // (User 2026-12-16: 50 angesparte Aktionen erlaubten Salven, siehe Backlog „Spionage-Salven auf ein Ziel begrenzen“)
  operationsReserve: {
    id: 'operationsReserve', tier: 3, effectPerLevel: 3, maxLevel: 10, requires: [req('cloakingFields', 3), req('defenseGrid', 2)],
  },
  hyperdrive: { id: 'hyperdrive', tier: 3, effectPerLevel: 1, maxLevel: 10, requires: [req('modularShipyards', 3)] },
  // Phase 53, nach der Vorlage: Pioniere erschließen Quadranten je Tick (siehe PIONEER_HALF_EFFECT_QUADRANTS)
  pioneerProgram: { id: 'pioneerProgram', tier: 3, effectPerLevel: 0.1, maxLevel: 10, requires: [req('settlementLogistics', 3)] },
  colonialAdministration: {
    id: 'colonialAdministration', tier: 3, effectPerLevel: 0.025, maxLevel: 10, requires: [req('settlementLogistics', 2)],
  },
  // Phase 58: Kampf- und Logistikzweig hinter Verstärkten Schilden, Erweiterter Planetenkapazität und Dockerweiterung
  // +1 Verteidigung je Quadrant und Stufe (zu QUADRANT_BASE_DEFENSE); bis 0.64 0,5, bis 0.74 0,1 (Phase 75: Kraftwerte ×10)
  planetaryBulwarks: {
    id: 'planetaryBulwarks', tier: 3, effectPerLevel: 1, maxLevel: 10, requires: [req('reinforcedShields', 3), req('extendedCapacity', 2)],
  },
  // Anteil je Stufe am Titanium eigener zerstörter Kampfschiffe, der nach dem Kampf zurückkommt
  salvageTeams: { id: 'salvageTeams', tier: 3, effectPerLevel: 0.015, maxLevel: 10, requires: [req('reinforcedShields', 3), req('weaponTech', 3)] },
  // +3 % gesamte Schiffskapazität je Stufe (nach dem Rassenbonus)
  carrierDocks: { id: 'carrierDocks', tier: 3, effectPerLevel: 0.03, maxLevel: 10, requires: [req('dockExtension', 3), req('extendedCapacity', 3)] },
  // +0,5 Prozentpunkte Eroberungsrate je Stufe (zu CONQUEST_RATE)
  invasionDoctrine: {
    id: 'invasionDoctrine', tier: 3, effectPerLevel: 0.005, maxLevel: 10, requires: [req('weaponTech', 3), req('reinforcedShields', 2)],
  },
  // Phase 89 (Ebene 2): Stufe 1 schaltet die Raffinerie frei; jede Stufe +5 % Nexium-Ertrag (wie Tiefenbohrer bei Minen)
  nexiumSynthesis: {
    id: 'nexiumSynthesis', tier: 2, effectPerLevel: 0.05, maxLevel: 10, requires: [req('deepDrilling', 3), req('economicDevelopment', 2)],
  },
  // Phase 92: reine Freischaltung des Spezialschiffs der eigenen Rasse (eine Stufe, belegt einen Platz der Ebene 3)
  specialProjects: { id: 'specialProjects', tier: 3, effectPerLevel: 0, maxLevel: 1, requires: [req('nexiumSynthesis', 2)] },
};

/**
 * Nexium-Kosten der Forschung (Phase 89): Stufen ab RESEARCH_NEXIUM_FROM_LEVEL einer Forschung der Ebene
 * RESEARCH_NEXIUM_TIER kosten zusätzlich RESEARCH_NEXIUM_PER_LEVEL × (Zielstufe − RESEARCH_NEXIUM_FROM_LEVEL + 1) Nexium
 * (Stufe 6: 500, Stufe 10: 2.500; mit dem Rassenfaktor der Forschungskosten).
 */
export const RESEARCH_NEXIUM_TIER: ResearchTier = 3;
export const RESEARCH_NEXIUM_FROM_LEVEL = 6;
export const RESEARCH_NEXIUM_PER_LEVEL = 500;

/**
 * Meisterstufen (Phase 145): Diese Forschungen der Ebene 3 lassen sich auf Höchststufe weiter erforschen, nur gegen Nexium
 * und nach oben offen (die Stufe zählt über maxLevel hinaus weiter). `effect` ist die Wirkung je Meisterstufe in den
 * Einheiten von effectPerLevel (etwa ⅓ einer normalen Stufe), `maxTotal` deckelt die Summe aller Meisterstufen.
 * Ohne Meisterstufen: Spurenanalyse (Stufe 10 = 100 % Erkennung), Hyperraumantrieb (Flugzeiten bewusst gebremst, Phase 51,
 * User 2026-12-16) und Sonderprojekte.
 */
export const RESEARCH_MASTER: Readonly<Partial<Record<ResearchId, { effect: number; maxTotal?: number }>>> = {
  carrierDocks: { effect: 0.01 },
  planetaryBulwarks: { effect: 0.35 },
  // gesamt höchstens 30 % (Stufe 10: 15 %)
  salvageTeams: { effect: 0.005, maxTotal: 0.15 },
  // gesamt höchstens +3 Prozentpunkte über Stufe 10
  invasionDoctrine: { effect: 0.0015, maxTotal: 0.03 },
  pioneerProgram: { effect: 0.03 },
  rapidDeployment: { effect: 0.03 },
  operationsReserve: { effect: 1 },
  // gesamt höchstens −35 % (Stufe 10: −25 %)
  colonialAdministration: { effect: 0.0075, maxTotal: 0.1 },
};
/** Nexium-Kosten der Meisterstufe m: RESEARCH_MASTER_NEXIUM_BASE × RESEARCH_MASTER_NEXIUM_GROWTH^(m−1) × Rassenfaktor. */
export const RESEARCH_MASTER_NEXIUM_BASE = 10_000;
export const RESEARCH_MASTER_NEXIUM_GROWTH = 1.4;
/** Dauer einer Meisterstufe in Ticks (vor dem Rassenfaktor). */
export const RESEARCH_MASTER_DURATION_TICKS = 24;

/** Minimale Schiffsbauzeit, auch mit Modularen Werften. */
export const MIN_SHIP_BUILD_TICKS = 1;
