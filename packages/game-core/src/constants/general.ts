import type { BuildingId } from '../types';

export const STATE_VERSION = 26;

/** Standard-Bauzeit in Ticks für jede Einrichtung, jedes Schiff und jeden Quadrantenkauf (Phase 31). */
export const STANDARD_BUILD_TICKS = 20;

/** Höchstzahl an Einträgen je Warteschlange (Einrichtungen, Schiffe, Quadranten, Forschung) */
export const QUEUE_MAX_ENTRIES = 10;

// ---------------------------------------------------------------------------
// Start-Werte
// ---------------------------------------------------------------------------

export const STARTING_QUADRANTS = 50;
export const STARTING_CREDITS = 50_000;
export const STARTING_TITANIUM = 10_000;
export const STARTING_BUILDINGS: Readonly<Record<BuildingId, number>> = {
  spaceport: 10,
  titaniumMine: 5,
  dock: 0,
  scoutStation: 0,
  constructionHall: 0,
  naniteFactory: 0,
  resourceBunker: 0,
  undergroundHangar: 0,
  intelligenceCenter: 0,
  refinery: 0,
};

// ---------------------------------------------------------------------------
// Sonstiges
// ---------------------------------------------------------------------------

/** Maximale Anzahl gespeicherter Ereignisse je Imperium (älteste fallen raus). */
export const MAX_EVENTS_PER_EMPIRE = 100;

/** Toleranz beim Auf-/Abrunden von Kostenformeln (gleicht Gleitkomma-Fehler wie 1950.0000000000002 aus). */
export const ROUNDING_EPSILON = 1e-9;

/** Kommandozentrale (Phase 120): Nachbarn über und unter dem eigenen Platz im Ranglisten-Ausschnitt. */
export const OVERVIEW_RANKING_NEIGHBOURS = 2;

/** Kommandozentrale (Phase 120): letzte feindliche Aktionen im Panel „Schutz & Bedrohung“. */
export const OVERVIEW_HOSTILE_EVENTS = 3;

/** Kommandozentrale (Phase 121): Kursänderung über den Verlauf, unter der der Markt-Ticker „gleichbleibend“ zeigt (Anteil). */
export const OVERVIEW_MARKET_FLAT_SHARE = 0.01;
