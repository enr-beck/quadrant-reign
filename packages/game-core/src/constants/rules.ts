import type { SiegeStatus } from '../types';

// ---------------------------------------------------------------------------
// Späteinsteiger (Beitritt in eine laufende Partie)
// ---------------------------------------------------------------------------

/** Späteinsteiger starten mit diesem Anteil der durchschnittlichen Quadrantenzahl (mindestens STARTING_QUADRANTS). */
export const LATE_JOIN_QUADRANT_SHARE = 0.5;
/** Zusatzkapital je zusätzlichem Quadranten, damit er bebaut werden kann. */
export const LATE_JOIN_CREDITS_PER_QUADRANT = 2_500;
export const LATE_JOIN_TITANIUM_PER_QUADRANT = 300;
/** Zusätzlicher Anfängerschutz: dieser Anteil der seit Spielstart vergangenen Ticks … */
export const LATE_JOIN_PROTECTION_PER_TICK = 0.25;
/** … höchstens so viele Ticks zusätzlich. */
export const LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS = 96;
/** Hinweis auf ungenutztes Startkapital (0.107.0): nur für Beitritte ab diesem Tick … */
export const LATE_JOIN_HINT_MIN_JOIN_TICK = 96;
/** … solange je eigenem Quadranten noch dieser Anteil von LATE_JOIN_CREDITS_PER_QUADRANT an Credits daliegt … */
export const LATE_JOIN_HINT_CREDITS_SHARE = 0.25;
/** … und höchstens so viele Ticks über das Ende des Anfängerschutzes hinaus. */
export const LATE_JOIN_HINT_AFTER_PROTECTION_TICKS = 96;
/**
 * Späteinsteiger-Auftrag (Phase 160): Verteidigungskraft je eigenem Raumquadranten, damit das Startkapital in die Abwehr
 * fließt. 100 entspricht dem Flottenziel einer KI gleicher Größe (fleetPowerPerQuadrant im Grundprofil) und kostet mit
 * dem günstigsten Abwehrschiff jeder Rasse weniger als das Zusatzkapital je Quadrant (Unit-Test).
 */
export const LATE_JOIN_DEFENSE_PER_QUADRANT = 100;
/**
 * Ruhende Imperien (Phase 160): Ein Spieler, der so lange keine eigene Aktion ausgeführt und sich nicht angemeldet hat,
 * ruht. Ein ruhendes Imperium kann weder angegriffen noch ausspioniert werden (anfliegende Flotten kehren um), produziert
 * aber auch nichts: keine Rohstoffe, keine Pioniere, keine Brut. Laufende Bauaufträge werden fertig. Die nächste Aktion
 * oder Anmeldung weckt es sofort. Online rechnet der Server die Stunden je Welt in Ticks um (Regel dormantAfterTicks).
 */
export const DORMANT_AFTER_INACTIVE_HOURS = 72;
/** Ohne Regel im Spielstand (Einzelspiel, Tests): so viele Ticks, entspricht 72 Stunden bei 10-Minuten-Ticks. */
export const DORMANT_AFTER_INACTIVE_TICKS = 432;
/** Untergrenze in Ticks, auch bei sehr langen Ticks. */
export const DORMANT_MIN_TICKS = 24;
/**
 * Größenkorridor für Angriff und Spionage: Die Raumquadranten des Ziels müssen zwischen MIN und MAX × eigene Quadranten
 * liegen (seit Phase 81; vorher Punkte). Seit Phase 47 ist er nach oben offen (`Infinity`): Größere dürfen immer
 * angegriffen werden. Ein endlicher Wert führt die Obergrenze wieder ein (die Oberfläche zeigt dann wieder einen Bereich).
 */
export const SIZE_CORRIDOR_MIN = 0.5;
export const SIZE_CORRIDOR_MAX = Infinity;
/** Mindestabstand zwischen zwei Angriffsstarts auf dasselbe Ziel. */
export const ATTACK_COOLDOWN_TICKS = 12;
/**
 * Racherecht: So viele Ticks nach einem Kampf darf das angegriffene Imperium den Angreifer auch außerhalb
 * des Größenkorridors angreifen und ausspionieren. Ein Gegenangriff verbraucht das Recht.
 */
export const REVENGE_TICKS = 48;
/** Hinweis an den Spieler, wenn ein Racherecht in höchstens so vielen Ticks abläuft (Phase 105). */
export const REVENGE_WARNING_TICKS = 12;

/**
 * Angriffs-Status (Phase 38): Verlorene Verteidigungen der letzten SIEGE_WINDOW_TICKS bestimmen den Status
 * (keine = weiß, eine = gelb, mehr = rot). Im gelben und roten Status verliert der Verteidiger bei einem
 * Angriff weniger: eroberte Quadranten und Schiffsverluste × Faktor. Gegen Gruppenüberfälle.
 */
export const SIEGE_WINDOW_TICKS = 48;
export const SIEGE_LOSS_FACTOR: Readonly<Record<SiegeStatus, number>> = { white: 1, yellow: 0.5, red: 0.25 };

/** Punkte-Gewichte für den Größenkorridor. */
export const SCORE_PER_QUADRANT = 10;
export const SCORE_PER_BUILDING = 5;
/**
 * Punkte je Kampf-/Spionagewert eines Schiffes (attack + defense + spyAttack + spyDefense).
 * Bewusst niedrig: Der Korridor soll vor allem die Imperiumsgröße begrenzen, nicht jede Aufrüstung bestrafen.
 * Phase 75: 0,25 → 0,025, weil die Schiffswerte ×10 sind.
 */
export const SCORE_PER_SHIP_POINT = 0.025;
/**
 * Punkte für Forschung (Phase 85): Jede erreichte Stufe zählt mit ihren Grundkosten (ohne Rassenmodifikator)
 * geteilt durch diesen Wert. Zum Vergleich: Einrichtungen ~500 Credits je Punkt, Quadranten im Spätspiel ~4000.
 * Ebene 1 Stufe 1 = 24 Punkte, Ebene 1 komplett = 510, Ebene 3 komplett = 2550.
 */
export const SCORE_RESEARCH_CREDITS_PER_POINT = 2_500;

/**
 * Siegbedingung einer Season (Phase 125): Hält ein Imperium mindestens den eingestellten Anteil an allen Punkten
 * (Server-Einstellung `seasonVictoryShare` in Prozent, 0 = aus) SEASON_VICTORY_HOLD_TICKS Ticks lang ohne
 * Unterbrechung, endet die Season mit ihm als Sieger – frühestens ab Tick SEASON_VICTORY_MIN_TICK.
 */
export const SEASON_VICTORY_HOLD_TICKS = 48;
export const SEASON_VICTORY_MIN_TICK = 480;
