import type { AchievementDef, AchievementId } from '../types';

// ---------------------------------------------------------------------------
// Achievements (Phase 170)
// ---------------------------------------------------------------------------

/**
 * Achievements und ihre Schwellen. `tiers`: vier Stufen Bronze, Silber, Gold, Platin, jede ab ihrem Wert; `single`:
 * erreicht oder nicht; `medals`: Platz am Ende einer Season (Bronze Platz 3, Silber Platz 2, Gold Platz 1), jede Medaille
 * für sich und mehrfach erreichbar. `onlineOnly` fehlt im Einzelspiel.
 */
export const ACHIEVEMENTS: Readonly<Record<AchievementId, AchievementDef>> = {
  points: { id: 'points', kind: 'tiers', thresholds: [10_000, 100_000, 500_000, 1_000_000] },
  quadrants: { id: 'quadrants', kind: 'tiers', thresholds: [1_000, 5_000, 10_000, 20_000] },
  /** höchste Stufe einer Forschung (Meisterstufen zählen weiter) */
  researchLevel: { id: 'researchLevel', kind: 'tiers', thresholds: [5, 10, 15, 20] },
  /** Zahl der Forschungen der dritten Ebene auf Höchststufe */
  topResearch: { id: 'topResearch', kind: 'tiers', thresholds: [1, 2, 3, 4] },
  /** Zahl der erfüllten Schritte aus ACHIEVEMENT_UPGRADE_STEPS */
  buildingLevels: { id: 'buildingLevels', kind: 'tiers', thresholds: [1, 2, 3, 4] },
  attackPower: { id: 'attackPower', kind: 'tiers', thresholds: [10_000, 250_000, 2_500_000, 10_000_000] },
  defensePower: { id: 'defensePower', kind: 'tiers', thresholds: [10_000, 250_000, 2_500_000, 10_000_000] },
  /** mit einem Angriff eroberte Quadranten */
  conquest: { id: 'conquest', kind: 'tiers', thresholds: [10, 100, 500, 1_000] },
  /** Beute eines Raubs als Credits-Wert zum Startkurs */
  theft: { id: 'theft', kind: 'tiers', thresholds: [10_000, 250_000, 2_500_000, 5_000_000] },
  /** mit einer Sabotage zerstörte Schiffe */
  sabotage: { id: 'sabotage', kind: 'tiers', thresholds: [10, 100, 1_000, 5_000] },
  /** gewonnene Angriffe in einer Season */
  attacksWon: { id: 'attacksWon', kind: 'tiers', thresholds: [1, 10, 25, 50] },
  /** abgewehrte Angriffe in einer Season */
  defensesWon: { id: 'defensesWon', kind: 'tiers', thresholds: [1, 5, 10, 25] },
  seasonRank: { id: 'seasonRank', kind: 'medals', thresholds: [], onlineOnly: true },
  allianceJoined: { id: 'allianceJoined', kind: 'single', thresholds: [1], onlineOnly: true },
  allianceFounded: { id: 'allianceFounded', kind: 'single', thresholds: [1], onlineOnly: true },
};

/** Schritte des Achievements „Gebäudestufen“: mindestens `types` Einrichtungstypen auf Stufe `level`. */
export const ACHIEVEMENT_UPGRADE_STEPS: readonly { types: number; level: number }[] = [
  { types: 1, level: 2 },
  { types: 1, level: 3 },
  { types: 3, level: 3 },
  { types: 5, level: 3 },
];

/** Stufe eines Achievements der dritten Forschungsebene; kurze Forschungen (Höchststufe darunter) zählen nicht. */
export const ACHIEVEMENT_TOP_RESEARCH_LEVEL = 10;

/** So viele Plätze einer beendeten Season bekommen eine Medaille (1 = Gold, 2 = Silber, 3 = Bronze). */
export const SEASON_MEDAL_RANKS = 3;
/** Nur Seasons mit mindestens so vielen Ticks vergeben Medaillen (abgebrochene Runden zählen nicht). */
export const SEASON_MEDAL_MIN_TICKS = 480;
