import type { CombatForceTier, SpyMission } from '../types';

// ---------------------------------------------------------------------------
// Kampf & Flotten (Phase 2)
// ---------------------------------------------------------------------------

/** Flugzeit einer Angriffsflotte zum Ziel und zurück (je Richtung), ohne Hyperraumantrieb. */
export const FLEET_TRAVEL_TICKS = 20;
/** Kürzeste Flugzeit, auch mit Hyperraumantrieb. */
export const MIN_FLEET_TRAVEL_TICKS = 1;

/**
 * Grundverteidigung pro Quadrant (Planetare Abwehr), unabhängig von Schiffen. Phase 46: 5 → 1, Phase 65: 1 → 0 –
 * Verteidigung kommt nur noch aus Schiffen und Planetaren Bollwerken. Ein Wert ungleich 0 wäre seit Phase 75
 * in der Skala der Schiffswerte (×10) anzugeben.
 */
export const QUADRANT_BASE_DEFENSE = 0;

/**
 * Größenschutz (Phase 46): Ist der Angreifer r-mal so groß wie der Verteidiger (Quadranten seit Phase 116, vorher
 * Punkte; r > 1), verliert der Verteidiger nur (1/r)^Exponent seiner Schiffs- und Quadrantenverluste – bei doppelt so
 * großem Angreifer und Exponent 2 also 25 %.
 */
export const SIZE_PROTECTION_EXPONENT = 2;

/** Zufallsschwankung der Kampfkraft je Seite: Faktor in [1 − v, 1 + v]. */
export const COMBAT_RANDOM_VARIANCE = 0.1;

/**
 * Einschätzung im Kampfbericht des Angreifers (Phase 65): statt der Verteidigungskraft nur eine Stufe des
 * Verhältnisses Angriff ÷ Verteidigung (beide mit Glück). Je Stufe die untere Grenze (einschließlich), absteigend;
 * „slightlySuperior“ beginnt knapp über 1, weil bei Gleichstand der Verteidiger gewinnt.
 */
export const COMBAT_FORCE_TIERS: readonly { tier: CombatForceTier; minRatio: number }[] = [
  { tier: 'farSuperior', minRatio: 2 },
  { tier: 'superior', minRatio: 1.25 },
  { tier: 'slightlySuperior', minRatio: 1 },
  { tier: 'slightlyInferior', minRatio: 0.8 },
  { tier: 'inferior', minRatio: 0.5 },
  { tier: 'farInferior', minRatio: 0 },
];

/** Verlustrate des Siegers bei gleich starken Seiten; sinkt mit Überlegenheit. */
export const WINNER_BASE_LOSS_RATE = 0.1;
/** Verlustrate des Verlierers bei gleich starken Seiten; steigt mit Unterlegenheit. */
export const LOSER_BASE_LOSS_RATE = 0.3;
/** Obergrenze des Kräfteverhältnisses für die Verlierer-Verlustrate. */
export const LOSER_LOSS_RATIO_CAP = 2;

/** Anteil der Verteidiger-Quadranten, die bei einem Sieg erobert werden. */
export const CONQUEST_RATE = 0.1;
/**
 * Obergrenze der Eroberung je Sieg als Anteil der eigenen Quadranten des Angreifers (Phase 47): Seit der Korridor nach
 * oben offen ist, soll kein Imperium durch einen einzigen Sieg gegen ein viel größeres auf ein Vielfaches anwachsen.
 * Bei 1 greift die Grenze ohne Rassenbonus erst gegen ein mehr als zehnmal so großes Ziel.
 */
export const CONQUEST_MAX_SHARE_OF_OWN = 1;
/** Kein Imperium fällt durch Eroberung unter diese Quadrantenzahl. */
export const MIN_EMPIRE_QUADRANTS = 10;

// ---------------------------------------------------------------------------
// Spionage (Phase 2)
// ---------------------------------------------------------------------------

export const BASE_SPY_ACTIONS_PER_TICK = 1;
/** Einsatzreserve (Phase 52): fehlgeschlagene feindliche Spione verlieren je Stufe diesen Anteil mehr. */
export const OPERATIONS_RESERVE_ENEMY_SPY_LOSSES = 0.02;
/** Spionageabwehr pro Quadrant, auch ohne eigene Spionageschiffe. Phase 65: 0,5 → 0 – Abwehr nur noch aus Spionageschiffen (Skala seit Phase 75 ×10). */
export const SPY_BASE_DEFENSE_PER_QUADRANT = 0;
export const SPY_MIN_SUCCESS_CHANCE = 0.05;
export const SPY_MAX_SUCCESS_CHANCE = 0.95;
/** Schwierigkeit je Mission als Faktor auf den Spionageangriff. */
export const SPY_MISSION_FACTORS: Readonly<Record<SpyMission, number>> = {
  recon: 1,
  theft: 0.6,
  sabotage: 0.4,
};
/**
 * Phase 159: Höchstzahl an Raub- und Sabotage-Missionen, die ein Imperium im selben Tick auf dasselbe Ziel schicken darf
 * (beide zusammen gezählt; Aufklärung ist frei). Verhindert, dass angesparte Aktionen ein Ziel in einem Tick leerräumen.
 */
export const SPY_HOSTILE_MISSIONS_PER_TARGET_PER_TICK = 3;
/** Missionen, die unter SPY_HOSTILE_MISSIONS_PER_TARGET_PER_TICK fallen. */
export const SPY_HOSTILE_MISSIONS: readonly SpyMission[] = ['theft', 'sabotage'];
/** Flugzeit der Spione zum Ziel und ebenso zurück, in Ticks (Phase 49; für alle Rassen gleich). */
export const SPY_TRAVEL_TICKS = 2;

/**
 * Stufen des Aufklärungsberichts (Phase 63) nach Verhältnis Spionageangriff ÷ Spionageabwehr des Ziels
 * (dieselben Werte wie für die Erfolgschance): darunter Basis (Quadranten, Gebäude, Ressourcen),
 * ab EXTENDED zusätzlich Schiffe daheim, ab FULL zusätzlich Forschung.
 */
export const RECON_EXTENDED_RATIO = 1.25;
export const RECON_FULL_RATIO = 1.5;
/** Verlustraten gegen ein mindestens gleich starkes Ziel; gegen schwächere sinken sie mit Spionageabwehr ÷ Spionageangriff (Phase 150). */
export const SPY_LOSS_RATE_ON_FAILURE = 0.3;
export const SPY_LOSS_RATE_ON_SUCCESS = 0.05;
/**
 * Phase 150: Anteil der Verlustraten, der auch gegen ein wehrloses Ziel bleibt. Aufklärung richtet keinen Schaden an und
 * hat keinen Sockel; Raub und Sabotage kosten immer etwas (0,5 % bei Erfolg, 3 % bei Misserfolg).
 */
export const SPY_LOSS_MIN_FACTOR: Readonly<Record<SpyMission, number>> = {
  recon: 0,
  theft: 0.1,
  sabotage: 0.1,
};

/** Ressourcenraub: Anteil der Ziel-Ressourcen, gedeckelt pro eingesetztem Spion. */
export const THEFT_RATE = 0.05;
export const THEFT_CREDITS_CAP_PER_SPY = 1_000;
export const THEFT_TITANIUM_CAP_PER_SPY = 250;
/** Phase 89: ≈ 1.000 Cr-Wert beim Startkurs, wie bei Credits und Titanium. */
export const THEFT_NEXIUM_CAP_PER_SPY = 10;

/** Sabotage: Anteil zerstörter Kampfschiffe je Typ, gedeckelt pro eingesetztem Spion. */
export const SABOTAGE_RATE = 0.05;
export const SABOTAGE_MAX_SHIPS_PER_SPY = 0.5;

// ---------------------------------------------------------------------------
// Schutzregeln (Phase 2)
// ---------------------------------------------------------------------------

/** Anfängerschutz ab Spielstart in Ticks. */
export const NEWBIE_PROTECTION_TICKS = 96;
