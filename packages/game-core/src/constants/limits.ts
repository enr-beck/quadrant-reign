import type { RaceId } from '../types';

// ---------------------------------------------------------------------------
// Multiplayer
// ---------------------------------------------------------------------------

/** Höchster Wert, den die Spielleitung für Ressourcen, Quadranten, Einrichtungen oder Schiffe setzen kann */
export const ADMIN_MAX_VALUE = 1_000_000_000_000;

/** Maximale Länge eines Imperiumsnamens (nach Bereinigung) */
export const MAX_EMPIRE_NAME_LENGTH = 40;

/** Allianzen (Phase 91): höchstens so viele Mitglieder einschließlich Gründer; offene Einladungen zählen mit. */
export const ALLIANCE_MAX_MEMBERS = 5;
/** Länge des Allianznamens in Zeichen (nach Bereinigung) */
export const ALLIANCE_NAME_MIN_LENGTH = 3;
export const ALLIANCE_NAME_MAX_LENGTH = 30;
/** Länge des Allianz-Kürzels (nur Buchstaben und Ziffern) */
export const ALLIANCE_TAG_MIN_LENGTH = 2;
export const ALLIANCE_TAG_MAX_LENGTH = 5;
/**
 * Phase 124: Nach Austritt oder Rauswurf greifen sich das ehemalige Mitglied und die verbliebenen Mitglieder so viele
 * Ticks lang nicht an und spionieren sich nicht aus (gegen „austreten, angreifen, wieder eintreten“).
 */
export const ALLIANCE_EXIT_PROTECTION_TICKS = 24;
/** Phase 124: Wiedereintritt in dieselbe Allianz erst nach so vielen Ticks */
export const ALLIANCE_REJOIN_COOLDOWN_TICKS = 96;
/**
 * Phase 124: So viele geteilte Aufklärungsberichte merkt sich eine Allianz höchstens (je Ziel nur der neueste, bei mehr
 * Zielen fallen die ältesten weg). Ein Bericht ist etwa 0,5 KB groß; 30 je Allianz halten den Spielstand klein.
 */
export const ALLIANCE_SHARED_REPORTS_MAX = 30;
/** Phase 134: Länge der Allianzbeschreibung in Zeichen (eine Zeile, nach Bereinigung; leer = keine) */
export const ALLIANCE_DESCRIPTION_MAX_LENGTH = 200;
/** Phase 134: höchstens so viele offene Bewerbungen je Allianz bzw. je Spieler */
export const ALLIANCE_APPLICATIONS_MAX = 10;
export const ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX = 3;
/**
 * Phase 134: Hat der Gründer so viele Ticks keine Aktion ausgeführt, geht die Führung an das am längsten dabei
 * gebliebene aktive Mitglied (bei 10-Minuten-Ticks drei Tage).
 */
export const ALLIANCE_FOUNDER_INACTIVE_TICKS = 432;

/**
 * Reaktionen im Chat (Phase 118): fester Satz in Anzeigereihenfolge (nur Kennungen, das Emoji kennt das Web) und
 * höchstens so viele verschiedene Reaktionen eines Imperiums auf eine Nachricht.
 */
export const CHAT_REACTIONS = ['like', 'love', 'laugh', 'wow', 'sad', 'fire'] as const;
export const CHAT_REACTIONS_PER_MESSAGE = 3;

/** Länge eines Raumnamens im Chat in Zeichen */
export const ROOM_NAME_MIN_LENGTH = 2;
export const ROOM_NAME_MAX_LENGTH = 20;

/** Längster Grund einer Meldung im Chat in Zeichen (nach dem Bereinigen) */
export const MAX_REPORT_REASON_LENGTH = 300;

/**
 * Anzahl der KI-Gegner im Einzelspiel. Gemessen (0.61.2): mit 15 KI ≈ 3 ms je Tick (KI-Züge + advanceTick)
 * und ≈ 1 MB Spielstand nach 600 Ticks – passt in den Browserspeicher.
 */
export const SINGLE_PLAYER_MIN_OPPONENTS = 3;
export const SINGLE_PLAYER_MAX_OPPONENTS = 15;

/**
 * Namen der KI-Imperien: sprachneutrale Eigennamen. Imperiumsnamen sind Spieldaten, die alle Spieler gleich sehen,
 * und werden nicht übersetzt.
 */
/** Bausteine eines KI-Namens einer Rasse (Phase 76): Präfix + Suffix ergeben ein Wort, gelegentlich mit Zusatz. */
export interface AiNameParts {
  prefixes: readonly string[];
  suffixes: readonly string[];
  epithets: readonly string[];
}

/**
 * Bausteine der KI-Namen je Rasse (Phase 76, vorher 5 feste Namen je Rasse): je 12 × 12 Grundnamen im Klang der Rasse.
 * Präfixe beginnen groß, Suffixe klein; der Zusatz steht nach dem Wort („Vyrnath Ignis“).
 */
export const AI_NAME_PARTS: Readonly<Record<RaceId, AiNameParts>> = {
  terran: {
    prefixes: ['Sol', 'Ter', 'Veg', 'Prox', 'Atlant', 'Concord', 'Aur', 'Nov', 'Centaur', 'Lun', 'Merid', 'Castr'],
    suffixes: ['ia', 'ara', 'ion', 'ora', 'ica', 'um', 'ea', 'ana', 'ita', 'eon', 'is', 'enna'],
    epithets: ['Concordia', 'Republica', 'Foedus', 'Unio', 'Prima', 'Libera', 'Nova', 'Magna'],
  },
  drakonid: {
    prefixes: ['Khar', 'Vyr', 'Azh', 'Skar', 'Drak', 'Thol', 'Gor', 'Voss', 'Zhar', 'Krag', 'Rhaz', 'Mor'],
    suffixes: ['nath', 'rak', 'oth', 'gar', 'ax', 'ur', 'esh', 'kar', 'ok', 'ar', 'ynn', 'mor'],
    epithets: ['Ignis', 'Draconis', 'Rex', 'Furor', 'Ferox', 'Igniferus', 'Squama', 'Terror'],
  },
  nyxari: {
    prefixes: ['Vel', 'Syl', 'Thal', 'Ior', 'Nyx', 'Ael', 'Lyr', 'Ith', 'Vael', 'Elen', 'Mir', 'Cael'],
    suffixes: ['athen', 'aris', 'enor', 'ara', 'iel', 'ion', 'orin', 'ethra', 'ys', 'ael', 'iris', 'unel'],
    epithets: ['Prime', 'Vael', 'Astra', 'Umbrae', 'Lunaris', 'Serena', 'Velata', 'Silvae'],
  },
  collective: {
    prefixes: ['Syn', 'Nex', 'Omi', 'Ax', 'Dat', 'Kern', 'Vekt', 'Prax', 'Cyb', 'Log', 'Matr', 'Quant'],
    suffixes: ['thex', 'us', 'kron', 'iom', 'ix', 'ion', 'ar', 'ode', 'ex', 'ia', 'um', 'ech'],
    epithets: ['Prime', 'Delta', 'Sigma', 'Omega', 'Septem', 'Theta', 'Null', 'Kappa'],
  },
  korund: {
    prefixes: ['Dur', 'Kald', 'Bas', 'Ferr', 'Thra', 'Grom', 'Brak', 'Hald', 'Petr', 'Ost', 'Gran', 'Kor'],
    suffixes: ['gan', 'or', 'heim', 'altis', 'ain', 'und', 'ek', 'ar', 'um', 'ad', 'ost', 'rin'],
    epithets: ['Petra', 'Ferrum', 'Lapis', 'Magma', 'Saxum', 'Montis', 'Profundis', 'Adamas'],
  },
  lumen: {
    prefixes: ['Lum', 'Aurel', 'Sol', 'Cod', 'Clar', 'Luc', 'Zen', 'Orl', 'Rad', 'Splend', 'Cand', 'Ith'],
    suffixes: ['ion', 'en', 'aris', 'ith', 'ora', 'ex', 'ium', 'ael', 'an', 'ys', 'entia', 'ar'],
    epithets: ['Aeterna', 'Lucis', 'Solaris', 'Zenith', 'Sanctum', 'Veritas', 'Ordo', 'Clara'],
  },
  sylph: {
    prefixes: ['Zeph', 'Aer', 'Vent', 'Cael', 'Hal', 'Lir', 'Aur', 'Bris', 'Zir', 'Fen', 'Nim', 'Sif'],
    suffixes: ['yrion', 'ia', 'is', 'ara', 'cyra', 'ira', 'ael', 'enne', 'os', 'ys', 'alia', 'uma'],
    epithets: ['Aura', 'Vent', 'Caelum', 'Zephyr', 'Lira', 'Ventis', 'Alba', 'Nimbus'],
  },
  chitari: {
    prefixes: ["Chi'", 'Vex', 'Krr', 'Ssk', 'Mand', 'Thrix', "Kz'", 'Xik', 'Tchk', 'Zzar', 'Kla', 'Rrik'],
    suffixes: ['tar', 'kara', 'thassa', 'ix', 'arra', 'ik', 'ett', 'ssa', 'ax', 'tik', 'rak', 'ezz'],
    epithets: ['Prime', 'Brut', 'Nidus', 'Colonia', 'Regina', 'Vespa', 'Formis', 'Chitin'],
  },
  pyrarch: {
    prefixes: ['Pyr', 'Cind', 'Flamm', 'Ign', 'Embr', 'Ard', 'Cal', 'Fulg', 'Brand', 'Ash', 'Vulk', 'Scor'],
    suffixes: ['ara', 'ral', 'ark', 'ion', 'is', 'ens', 'ax', 'or', 'una', 'eth', 'ix', 'um'],
    epithets: ['Ignara', 'Ardens', 'Ignis', 'Flamma', 'Cinis', 'Incendia', 'Vulcanis', 'Fervens'],
  },
  umbrite: {
    prefixes: ['Umbr', 'Vesp', 'Teneb', 'Crep', 'Morr', 'Noct', 'Obsc', 'Skot', 'Grav', 'Mal', 'Nihl', 'Calig'],
    suffixes: ['a', 'era', 'ris', 'us', 'owen', 'is', 'ar', 'eth', 'ion', 'ath', 'ul', 'ira'],
    epithets: ['Noctis', 'Umbra', 'Tenebris', 'Obscura', 'Crepuscula', 'Silentia', 'Nox', 'Vesperis'],
  },
};
/** Anteil der KI-Namen mit Zusatz (Phase 76). */
export const AI_NAME_EPITHET_CHANCE = 0.3;
/** So oft wird ein zufälliger KI-Name gezogen, bevor ein belegter Name mit Zählung versehen wird („Vyrnath 2“). */
export const AI_NAME_MAX_ATTEMPTS = 50;

// ---------------------------------------------------------------------------
// Verlauf des eigenen Imperiums
// ---------------------------------------------------------------------------

/** Anzahl Ticks, für die je Imperium ein Messpunkt (Punkte, Platz, Quadranten, Ressourcen) gespeichert wird. */
export const EMPIRE_HISTORY_TICKS = 1000;

// ---------------------------------------------------------------------------
// Imperiums-Wappen (Phase 67)
// ---------------------------------------------------------------------------

/** Anzahl der Grundformen (Schild, Kreis, Sechseck, Raute, Banner); Bilder und Namen liegen im Web. */
export const EMBLEM_SHAPE_COUNT = 5;
/** Anzahl der Teilungen/Muster (einfarbig, waagerecht, senkrecht, diagonal, Kreuz, Sparren, Ring); 0 = einfarbig */
export const EMBLEM_PATTERN_COUNT = 7;
/** Anzahl der Symbole */
export const EMBLEM_SYMBOL_COUNT = 12;
/** Anzahl der Farben der Wappen-Palette (0.99.0: 16, die neuen hinten angehängt) */
export const EMBLEM_COLOR_COUNT = 16;
/**
 * Farbpaare der Wappen-Palette mit zu wenig Kontrast (0.99.0): Muster bzw. Symbol in der einen Farbe wären auf einem
 * Feld der anderen bei 32 px kaum zu sehen. Gilt nur für neu gewählte oder gewürfelte Wappen, gespeicherte bleiben gültig.
 * Abgeleitet aus der Palette im Web (ähnlicher Farbton und ähnliche Helligkeit); ein Unit-Test im Web prüft den Abgleich.
 * Indizes: 0 Rot, 1 Orange, 2 Gold, 3 Hellgrün, 4 Dunkelgrün, 5 Türkis, 6 Himmelblau, 7 Marineblau, 8 Violett, 9 Magenta, 10 Weiß, 11 Schwarz,
 * 12 Rosa, 13 Bordeaux, 14 Braun, 15 Lavendel.
 */
export const EMBLEM_LOW_CONTRAST_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1], // Rot / Orange
  [0, 9], // Rot / Magenta
  [1, 2], // Orange / Gold
  [1, 3], // Orange / Hellgrün
  [1, 9], // Orange / Magenta
  [2, 3], // Gold / Hellgrün
  [2, 10], // Gold / Weiß
  [3, 5], // Hellgrün / Türkis
  [3, 6], // Hellgrün / Himmelblau
  [4, 5], // Dunkelgrün / Türkis
  [5, 6], // Türkis / Himmelblau
  [6, 10], // Himmelblau / Weiß
  [7, 8], // Marineblau / Violett
  [7, 11], // Marineblau / Schwarz
  [8, 9], // Violett / Magenta
  [0, 13], // Rot / Bordeaux
  [0, 14], // Rot / Braun
  [1, 12], // Orange / Rosa
  [4, 14], // Dunkelgrün / Braun
  [5, 15], // Türkis / Lavendel
  [6, 12], // Himmelblau / Rosa
  [6, 15], // Himmelblau / Lavendel
  [7, 13], // Marineblau / Bordeaux
  [7, 14], // Marineblau / Braun
  [8, 13], // Violett / Bordeaux
  [8, 14], // Violett / Braun
  [9, 14], // Magenta / Braun
  [11, 13], // Schwarz / Bordeaux
  [12, 15], // Rosa / Lavendel
  [13, 14], // Bordeaux / Braun
];

/** Höchstlänge der eigenen Notizen in Zeichen (Phase 121) */
export const EMPIRE_NOTES_MAX_LENGTH = 2000;

// ---------------------------------------------------------------------------------------------------------------
// Web-Push (Phase 158): Grenzen der Abo-Daten, die ein Client schickt
// ---------------------------------------------------------------------------------------------------------------

/** Höchstlänge der Push-Adresse (Endpoint) in Zeichen */
export const PUSH_ENDPOINT_MAX_LENGTH = 1000;
/** Höchstlänge der Schlüssel eines Abos (base64url; p256dh hat 87, auth 22 Zeichen) */
export const PUSH_KEY_MAX_LENGTH = 200;
/** Höchstlänge des Titels einer Push-Meldung in Zeichen (vor dem Einsetzen der Welt) */
export const PUSH_TITLE_MAX_LENGTH = 80;
/** Höchstlänge des Texts einer Push-Meldung in Zeichen (vor dem Einsetzen von Welt bzw. Name) */
export const PUSH_BODY_MAX_LENGTH = 200;
/** Höchstlänge des Sprungziels (Hash-Adresse wie `#reports`) */
export const PUSH_HASH_MAX_LENGTH = 40;
