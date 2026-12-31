/**
 * Nachrichtenprotokoll zwischen Client und Server (JSON über WebSocket).
 * Reine Typen und Strukturprüfung – keine Netzwerkbibliothek.
 */
import { isChatReaction, parseChannel, type ChatReactionId } from './chat';
import { MAX_EMPIRE_NAME_LENGTH, MAX_REPORT_REASON_LENGTH } from './constants';
import { parseEmblem } from './emblem';
import { isArchivedReportType, isHostileKind, type ArchivedReportType } from './hostility';
import { PUSH_BODY_MAX_LENGTH, PUSH_ENDPOINT_MAX_LENGTH, PUSH_HASH_MAX_LENGTH, PUSH_KEY_MAX_LENGTH, PUSH_TITLE_MAX_LENGTH } from './constants';
import { isPushKind, type PushKind } from './notify';
import type { VictoryStreak } from './victory';
import type { AchievementValues } from './achievements';
import type { AchievementId, AchievementTier, AdminAction, AdminEmpireChanges, AdminLogEntry, AdminView, BuildingId, Emblem, Empire, EmpireId, GameEvent, HostileFilter, HostileLogEntry, PlayerAction, PlayerView, QueuedOrder, RaceId, ShipCounts, ValidationResult } from './types';

/** Wird bei inkompatiblen Änderungen am Protokoll oder an der PlayerView erhöht. */
export const PROTOCOL_VERSION = 58;

/** Höchstens so viele Einträge liefert eine Abfrage des Protokolls der Angriffe und Spionage (auch der Standard). */
export const HOSTILE_QUERY_MAX_LIMIT = 100;

/** Höchstens so viele Berichte liefert eine Abfrage des eigenen Berichtsarchivs (auch der Standard, Phase 66). */
export const REPORT_QUERY_MAX_LIMIT = 50;

/** Längste Kennung einer Partie in ADMIN_SEASON_QUERY (UUIDs haben 36 Zeichen). */
export const MAX_MATCH_ID_LENGTH = 64;

/** So viele ältere Chatnachrichten liefert der Server je Anfrage CHAT_OLDER (Phase 108). */
export const CHAT_OLDER_PAGE_SIZE = 50;

/** Längste Chatnachricht in Zeichen (nach dem Bereinigen). */
export const MAX_CHAT_MESSAGE_LENGTH = 300;

/** Eine Chatnachricht der Partie. Der Name kommt vom Server aus dem Spielstand. */
export interface ChatMessage {
  /** fortlaufend steigend (über alle Kanäle) */
  id: number;
  /** Kanal: `general`, `room:<schlüssel>` oder `dm:<a>:<b>` (siehe chat.ts) */
  channel: string;
  empireId: EmpireId;
  name: string;
  text: string;
  /** Serverzeit in ms seit Epoche */
  sentAt: number;
  /** Reaktionen (Phase 118): nur Emojis mit mindestens einer Reaktion, in der Reihenfolge von CHAT_REACTIONS; fehlt = keine */
  reactions?: ChatReaction[];
}

/** Reaktionen mit einem Emoji auf eine Nachricht; ohne Imperien, die der Empfänger blockiert hat. */
export interface ChatReaction {
  emoji: ChatReactionId;
  /** Reagierende in der Reihenfolge ihrer Reaktion; Namen aus dem Spielstand */
  by: { empireId: EmpireId; name: string }[];
}

/** Ein Raum, in dem der Spieler Mitglied ist. */
export interface ChatRoomInfo {
  key: string;
  /** Name, wie er angelegt wurde */
  name: string;
  members: number;
}

/** Ein vom Spieler blockiertes Imperium mit seinem aktuellen Namen. */
export interface ChatBlockedEmpire {
  empireId: EmpireId;
  name: string;
}

/** Meldung eines Spielers an die Spielleitung (nur Admins sehen sie). */
export interface ChatReport {
  id: number;
  /** Serverzeit in ms seit Epoche */
  at: number;
  reporterId: EmpireId;
  /** null, wenn das Konto des Melders inzwischen gelöscht ist */
  reporterName: string | null;
  reportedId: EmpireId;
  reportedName: string;
  reason: string;
  /** die letzten Nachrichten des Gemeldeten, die der Melder sehen konnte (älteste zuerst) */
  context: ChatMessage[];
  /** Zeitpunkt, zu dem ein Admin sie erledigt hat; null = offen */
  handledAt: number | null;
}

// ---------------------------------------------------------------------------
// Feedback (Grenzen teilen sich Web und Server; keine Spielregel)
// ---------------------------------------------------------------------------

export const FEEDBACK_KINDS = ['bug', 'idea', 'balance', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** Längster Feedback-Text in Zeichen (nach dem Bereinigen). */
export const FEEDBACK_MAX_LENGTH = 2000;
/** Längste Angabe im Kontext (Version, Reiter …) in Zeichen */
const FEEDBACK_CONTEXT_FIELD_LENGTH = 40;

/** Was der Client zum Feedback mitschickt; der Dialog zeigt es vorher an. */
export interface FeedbackContext {
  version: string;
  mode: 'single' | 'online';
  language: string;
  /** Tick der Partie oder null (Startbildschirm) */
  tick: number | null;
  race: RaceId | null;
  /** offener Reiter oder null */
  view: string | null;
  screen: 'narrow' | 'wide';
}

/** Gespeichertes Feedback, wie es Admins sehen. Konto und Imperium setzt der Server aus der Verbindung. */
export interface FeedbackEntry {
  id: number;
  /** Serverzeit in ms seit Epoche */
  at: number;
  kind: FeedbackKind;
  text: string;
  context: FeedbackContext;
  username: string | null;
  empireId: EmpireId | null;
  empireName: string | null;
  read: boolean;
}

/**
 * Server-Einstellungen, die ein Admin zur Laufzeit ändern kann (Phase 100). Standard ist der Wert aus der
 * Umgebungsvariable; eine Änderung speichert der Server als Überschreibung. Alles andere (Port, Dateien, Sicherheit,
 * Admin-Konten) bleibt Umgebungsvariable mit Neustart.
 */
export const SERVER_SETTING_KEYS = [
  'tickSeconds',
  'maxPlayers',
  'aiPerRace',
  'chatHistory',
  'chatRoomsPerPlayer',
  'chatReportsPerHour',
  'chatKeepDays',
  'hostilityKeepDays',
  'backupIntervalMinutes',
  'backupKeep',
  'seasonSampleTicks',
  /** Siegbedingung (Phase 125): Anteil an allen Punkten in Prozent, 0 = aus */
  'seasonVictoryShare',
  /** Höchstgröße einer KI-Allianz (Phase 127); der Server schreibt sie nach GameState.rules */
  'aiAllianceMaxMembers',
  /** Höchstanteil verbündeter KI in Prozent (Phase 127); der Server schreibt ihn nach GameState.rules */
  'aiAllianceMaxShare',
] as const;
export type ServerSettingKey = (typeof SERVER_SETTING_KEYS)[number];

export function isServerSettingKey(value: unknown): value is ServerSettingKey {
  return typeof value === 'string' && (SERVER_SETTING_KEYS as readonly string[]).includes(value);
}

/** Eine Einstellung mit gültigem Wert, Standard (Umgebungsvariable) und erlaubtem Bereich. */
export interface ServerSetting {
  key: ServerSettingKey;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  /** ein Admin hat den Standard überschrieben */
  overridden: boolean;
}

/** Änderung einer Einstellung; `after` null = auf den Standard zurückgesetzt (gilt dann `value`). */
export interface ServerSettingChange {
  at: number;
  /** Benutzername des Admins */
  admin: string;
  key: ServerSettingKey;
  before: number;
  after: number;
  reset: boolean;
}

export interface ServerSettingsView {
  settings: ServerSetting[];
  /** neueste zuerst */
  history: ServerSettingChange[];
}

/** Archivierte Season, wie Admins sie sehen (Phase 70); ohne Dateipfade des Servers. */
export interface SeasonSummary {
  matchId: string;
  /** Tick beim Archivieren */
  tick: number;
  /** Zeitpunkt des Abschlusses; null bei einem Zwischenstand */
  endedAt: number | null;
  archivedAt: number;
  tickSeconds: number | null;
  /** Tickdauer wurde während der Season geändert; `tickSeconds` ist dann die zuletzt gültige (Phase 100) */
  tickChanged: boolean;
  version: string;
  empires: number;
  humans: number;
}

/** Laufende Partie in der Season-Übersicht der Admins (Phase 70). */
export interface CurrentSeason {
  matchId: string;
  tick: number;
  tickSeconds: number;
  /** Tickdauer wurde in dieser Season schon geändert (Phase 100) */
  tickChanged: boolean;
  version: string;
  empires: number;
  humans: number;
  /** Zahl der Messpunkte im Archiv */
  samples: number;
  /** Tick des neuesten Messpunkts; null ohne Messpunkt */
  lastSampleTick: number | null;
  /** letzter Zwischenstand bzw. Abschluss dieser Partie; null, wenn sie noch nicht archiviert ist */
  archivedAt: number | null;
}

/**
 * Platz in der öffentlichen Endrangliste einer beendeten Season (Phase 104): nur, was die Rangliste im Spiel ohnehin
 * zeigt, ohne Kennungen von Imperium oder Konto.
 */
export interface PublicStanding {
  rank: number;
  points: number;
  name: string;
  race: string;
  /** null bei Ranglisten, die vor Phase 71 archiviert wurden */
  emblem: Emblem | null;
  isAI: boolean;
  quadrants: number;
}

/**
 * Spielwelt (Phase 153): Jede Welt ist ein eigener Serverprozess mit eigener Tickzeit und eigenen Seasons.
 * `path` ist die Adresse relativ zur Adresse des Spielservers (`/` = dieselbe, z. B. `/w/vega`). Die Reihenfolge der
 * Liste ist die Anzeigereihenfolge. Der Name ist ein Eigenname und wird nicht übersetzt.
 */
export interface WorldInfo {
  id: string;
  name: string;
  path: string;
}

/**
 * Season in der öffentlichen Übersicht auf der Startseite (Phase 88): Zahlen und Zeitpunkte (ms seit 1970), keine Kennung.
 * Beendete Seasons bringen seit Phase 104 ihren Endstand mit (Hall of Fame).
 */
export interface PublicSeason {
  /** Start der Partie; geschätzt bei Partien vor Phase 88, null, wenn auch das nicht geht (Archiv ohne Tickdauer) */
  startedAt: number | null;
  /** Ende der Season; null, solange sie läuft (bzw. bei einem archivierten Zwischenstand) */
  endedAt: number | null;
  /** angekündigtes Ende (Admin-Ansicht, Phase 90); nur bei der laufenden, noch nicht beendeten Season, sonst null */
  plannedEndAt: number | null;
  /** Tick der laufenden Partie bzw. beim Abschluss */
  tick: number;
  /** Sekunden je Tick; null, wenn ein altes Archiv ihn nicht kennt */
  tickSeconds: number | null;
  /** Tickdauer wurde während der Season geändert; `tickSeconds` ist die zuletzt gültige (Phase 100) */
  tickChanged: boolean;
  /** menschliche Spieler */
  humans: number;
  /** alle Imperien einschließlich KI */
  empires: number;
  /** Endrangliste (Phase 104), alle Imperien nach Platz; leer, solange die Season läuft. Sieger: `getSeasonWinners` */
  standings: PublicStanding[];
  /** Phase 153: Eröffnung der Welt (ms seit 1970); fehlt, wenn sie schon offen ist. Bis dahin keine Ticks und kein Beitritt */
  opensAt?: number;
}

/**
 * Eröffnung ohne Datum, „Termin folgt“ (Phase 175): fester Wert für `opensAt` weit in der Zukunft (1.1.9999, UTC).
 * Bewusst eine Zahl und kein eigenes Feld: Ältere Oberflächen und Server, auch nach dem Zurückgehen auf eine frühere
 * Version, behandeln die Welt damit weiter als geschlossen. Der Wert steht in Spielständen und darf sich nie ändern.
 */
export const OPENING_TO_BE_ANNOUNCED = Date.UTC(9999, 0, 1);

/** Wartet die Welt auf ihre Eröffnung, ohne dass ein Termin feststeht (Phase 175)? */
export function isOpeningUnannounced(opensAt: number | null | undefined): boolean {
  return opensAt === OPENING_TO_BE_ANNOUNCED;
}

/**
 * Angekündigtes Ende der laufenden Season (Phase 90), ms seit 1970. `endsAt`: geplantes Ende, null ohne Termin;
 * `endedAt`: tatsächliches Ende, null, solange sie läuft. Nach dem Ende ist die Welt eingefroren (keine Ticks, keine Aktionen).
 */
export interface SeasonSchedule {
  endsAt: number | null;
  endedAt: number | null;
  /**
   * Phase 125: Start der nächsten Season (ms seit 1970); fehlt, wenn sie direkt beim Ende startet. Nach dem Ende bleibt
   * die alte Galaxie bis dahin eingefroren (Pause).
   */
  nextStartsAt?: number;
  /** Phase 125: Start dieser Season (ms seit 1970); der Client erkennt daran einen Season-Wechsel */
  startedAt?: number;
  /** Phase 125: Siegbedingung in Prozent aller Punkte; fehlt, wenn sie aus ist */
  victoryShare?: number;
  /** Phase 125: laufende Serie des Führenden über der Schwelle; fehlt ohne */
  victoryStreak?: VictoryStreak;
  /** Phase 125: Sieger, wenn die Season durch die Siegbedingung geendet hat */
  winnerId?: EmpireId;
  /**
   * Phase 153: Eröffnung der Welt (ms seit 1970); fehlt, wenn sie offen ist. Bis dahin laufen keine Ticks, neue Imperien
   * gründen nur Admins; zur Eröffnung startet eine frische Season. `OPENING_TO_BE_ANNOUNCED`: Termin folgt (Phase 175).
   */
  opensAt?: number;
}

/** Eine beendete Season aus Sicht eines Kontos (Phase 125, „meine Seasons“). */
export interface AccountSeason {
  /** Ende der Season (ms seit 1970) */
  endedAt: number;
  startedAt: number | null;
  name: string;
  race: string;
  rank: number;
  points: number;
  /** Zahl aller Imperien der Season */
  empires: number;
}

/** Platz eines Imperiums in der Rangliste einer Season. */
export interface SeasonStanding {
  rank: number;
  points: number;
  empireId: EmpireId;
  name: string;
  race: string;
  /** Wappen (Phase 71); null bei Ranglisten, die vor Phase 71 archiviert wurden */
  emblem: Emblem | null;
  isAI: boolean;
  quadrants: number;
  quadrantPoints: number;
  buildingPoints: number;
  shipPoints: number;
  /** Phase 85; 0 bei Ranglisten, die vorher archiviert wurden */
  researchPoints: number;
  /** Summe aller Forschungsstufen */
  researchLevels: number;
}

/** Rassen-Auswertung einer Season: je Rasse, KI und Menschen getrennt. */
export interface SeasonRaceSummary {
  race: string;
  isAI: boolean;
  count: number;
  avgRank: number;
  bestRank: number;
  avgPoints: number;
  avgQuadrantPoints: number;
  avgBuildingPoints: number;
  avgShipPoints: number;
  /** Phase 105; 0 bei Ranglisten vor Phase 85 */
  avgResearchPoints: number;
  attacksWon: number;
  attacksLost: number;
  defensesWon: number;
  defensesLost: number;
}

/** Verlauf eines Imperiums (ausgedünnte Messpunkte, älteste zuerst). */
export interface SeasonSeries {
  empireId: EmpireId;
  name: string;
  samples: { tick: number; points: number; rank: number }[];
}

/**
 * Bereinigt einen Feedback-Text: Zeilenumbrüche bleiben (höchstens eine Leerzeile in Folge), andere
 * Steuerzeichen und Richtungszeichen fallen weg, Leerraum am Rand wird entfernt. null, wenn leer oder zu lang.
 */
export function normalizeFeedbackText(text: string): string | null {
  const cleaned = text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g, ' ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (cleaned.length === 0 || [...cleaned].length > FEEDBACK_MAX_LENGTH) return null;
  return cleaned;
}

function isFeedbackKind(value: unknown): value is FeedbackKind {
  return typeof value === 'string' && (FEEDBACK_KINDS as readonly string[]).includes(value);
}

/** Kurze Textangabe im Kontext: ohne Steuerzeichen, gekürzt. */
function contextText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, FEEDBACK_CONTEXT_FIELD_LENGTH);
  return cleaned === '' ? null : cleaned;
}

/** Prüft den Kontext eines Feedbacks; unbekannte Felder fallen weg, ungültige Angaben werden zu null. */
export function parseFeedbackContext(value: unknown): FeedbackContext | null {
  if (!isRecord(value)) return null;
  const version = contextText(value.version);
  const language = contextText(value.language);
  if (!version || !language || (value.mode !== 'single' && value.mode !== 'online')) return null;
  const tick = isFiniteNumber(value.tick) && value.tick >= 0 ? Math.floor(value.tick) : null;
  return {
    version,
    mode: value.mode,
    language,
    tick,
    // Die Rasse wird nur angezeigt; eine unbekannte ID schadet nicht, bleibt aber kurz
    race: contextText(value.race) as RaceId | null,
    view: contextText(value.view),
    screen: value.screen === 'narrow' ? 'narrow' : 'wide',
  };
}

// ---------------------------------------------------------------------------
// Konten (Grenzen teilen sich Web und Server; keine Spielregel)
// ---------------------------------------------------------------------------

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;

/** Buchstaben, Ziffern, Unterstrich und Bindestrich */
const USERNAME_PATTERN = /^[\p{L}\p{N}_-]+$/u;

/** Bereinigt einen Benutzernamen (NFC, ohne Leerraum am Rand); null, wenn er die Regeln nicht erfüllt. */
export function normalizeUsername(name: string): string | null {
  const cleaned = name.normalize('NFC').trim();
  const length = [...cleaned].length;
  if (length < USERNAME_MIN_LENGTH || length > USERNAME_MAX_LENGTH || !USERNAME_PATTERN.test(cleaned)) return null;
  return cleaned;
}

/** Schlüssel für die Eindeutigkeit: Groß-/Kleinschreibung spielt keine Rolle. */
export function usernameKey(name: string): string {
  return name.normalize('NFC').trim().toLowerCase();
}

export function isValidPassword(password: string): boolean {
  const length = [...password].length;
  return length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH;
}

/** WebSocket-Close-Code: dasselbe Imperium wurde in einer anderen Verbindung übernommen. */
export const CLOSE_CODE_REPLACED = 4000;

/** WebSocket-Close-Code: das Konto der Verbindung wurde gelöscht (auf einem anderen Gerät). */
export const CLOSE_CODE_ACCOUNT_DELETED = 4001;

/** WebSocket-Close-Code (Phase 125): Ein Admin hat eine neue Season gestartet; der Client verbindet sich neu. */
export const CLOSE_CODE_NEW_SEASON = 4002;

/** Kontoverwaltung eines angemeldeten Kontos (Antwort ACCOUNT_RESULT). */
export type AccountRequestKind = 'changePassword' | 'exportData' | 'deleteAccount';

/**
 * Datenexport eines Kontos (Auskunft nach DSGVO): alles, was der Server zu einem Konto speichert,
 * ohne Geheimnisse (keine Passwort- und Sitzungs-Hashes).
 */
export interface AccountExport {
  /**
   * 2: mit Feedback (Phase 28); 3: Chat mit Kanälen, Räume, Blockierliste und Meldungen (Phase 36); 4: mit Berichtsarchiv (Phase 66);
   * 5: mit eigenen Chat-Reaktionen (Phase 118); 6: mit Push-Abos (Phase 158)
   */
  format: 7;
  /** Serverzeit in ms seit Epoche */
  exportedAt: number;
  account: { username: string; createdAt: number };
  /** angemeldete Geräte; `current` = diese Verbindung */
  sessions: { createdAt: number; expiresAt: number; current: boolean }[];
  /** Imperium des Kontos in dieser Partie, so wie der Spieler es sieht */
  empire: PlayerView | null;
  /** eigene Nachrichten im gespeicherten Chatverlauf (alle Kanäle) */
  chat: ChatMessage[];
  /** Räume, in denen das Imperium Mitglied ist */
  chatRooms: string[];
  /** vom Imperium blockierte Imperien */
  chatBlocked: ChatBlockedEmpire[];
  /** Meldungen, die das Imperium geschickt hat */
  chatReports: { at: number; reportedName: string; reason: string }[];
  /** eigene Reaktionen auf Chatnachrichten (Phase 118), älteste zuerst */
  chatReactions: { at: number; messageId: number; emoji: ChatReactionId }[];
  /** Einträge im Änderungsprotokoll der Spielleitung, die das Imperium betreffen oder von ihm stammen */
  adminLog: AdminLogEntry[];
  /** alle archivierten Kampf- und Spionageberichte des Imperiums, älteste zuerst (Phase 66) */
  reports: GameEvent[];
  /** Feedback, das mit diesem Konto geschickt wurde */
  feedback: { at: number; kind: FeedbackKind; text: string; context: FeedbackContext }[];
  /** Push-Abos des Kontos (Phase 158): Anlage, Push-Dienst (nur der Rechnername, die Adresse ist geheim) und gewählte Arten */
  pushSubscriptions: { createdAt: number; service: string; kinds: PushKind[] }[];
  /** Achievements des Kontos aus allen Welten (Phase 170): erreichte Stufen, beste Werte und Plätze in beendeten Seasons */
  achievements: { earned: EarnedAchievement[]; best: AchievementValues; seasons: { rank: number; endedAt: number; world: string | null }[] };
}

// ---------------------------------------------------------------------------
// Achievements (Phase 170)
// ---------------------------------------------------------------------------

/** Erreichte Stufe eines Achievements am Konto. */
export interface EarnedAchievement {
  id: AchievementId;
  tier: AchievementTier;
  /** Zeitpunkt (ms seit 1970); bei Medaillen das Ende der letzten Season mit diesem Platz */
  at: number;
  /** Name der Welt; null, wenn der Server keine Welten kennt */
  world: string | null;
  /** nur Medaillen: wie oft dieser Platz schon erreicht wurde */
  count?: number;
}

// ---------------------------------------------------------------------------
// Web-Push (Phase 158)
// ---------------------------------------------------------------------------

/** Push-Abo eines Browsers: Adresse beim Push-Dienst und die beiden Schlüssel (base64url, wie `PushSubscription.toJSON()`). */
export interface PushSubscriptionData {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Titel, Text und Sprungziel (Hash-Adresse) einer Push-Meldung; Platzhalter `{world}`, bei Direktnachrichten auch `{name}`. */
export interface PushText {
  title: string;
  body: string;
  hash: string;
}

/** Texte je gewählter Art; eine Art ohne Eintrag kommt nicht als Push. */
export type PushTexts = Partial<Record<PushKind, PushText>>;

const BASE64URL = /^[A-Za-z0-9_-]+$/;
const PUSH_HASH = /^#[a-z0-9/-]*$/;

/** Struktur eines Push-Abos (Längen, base64url); ob der Push-Dienst erlaubt ist, prüft der Server. */
export function parsePushSubscription(value: unknown): PushSubscriptionData | null {
  if (!isRecord(value)) return null;
  const { endpoint, p256dh, auth } = value;
  if (!isString(endpoint) || endpoint.length === 0 || endpoint.length > PUSH_ENDPOINT_MAX_LENGTH) return null;
  for (const key of [p256dh, auth]) if (!isString(key) || key.length > PUSH_KEY_MAX_LENGTH || !BASE64URL.test(key)) return null;
  return { endpoint, p256dh: p256dh as string, auth: auth as string };
}

/** Texte je Art; unbekannte Arten, zu lange Texte oder ein ungültiges Sprungziel machen die ganze Nachricht ungültig. */
export function parsePushTexts(value: unknown): PushTexts | null {
  if (!isRecord(value)) return null;
  const result: PushTexts = {};
  for (const [kind, raw] of Object.entries(value)) {
    if (!isPushKind(kind) || !isRecord(raw)) return null;
    const { title, body, hash } = raw;
    if (!isString(title) || title.trim() === '' || title.length > PUSH_TITLE_MAX_LENGTH) return null;
    if (!isString(body) || body.length > PUSH_BODY_MAX_LENGTH) return null;
    if (!isString(hash) || hash.length > PUSH_HASH_MAX_LENGTH || !PUSH_HASH.test(hash)) return null;
    result[kind] = { title, body, hash };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Client → Server
// ---------------------------------------------------------------------------

/** Anmeldung: neues Konto, Benutzername und Passwort oder gespeicherte Sitzung. */
export type AuthRequest =
  | { mode: 'login' | 'register'; username: string; password: string }
  | { mode: 'session'; session: string };

export type ClientMessage =
  /** Anmelden vor dem Beitritt; Antwort AUTH_OK oder ERROR. */
  | ({ type: 'AUTH'; protocol: number } & AuthRequest)
  /**
   * Beitreten. Ohne Anmeldung nur mit `token` (bestehendes Imperium ohne Konto).
   * Angemeldet: Das Imperium des Kontos wird übernommen; hat das Konto keins, verknüpft `token` ein
   * bestehendes Imperium, sonst legen Name und Rasse ein neues an.
   * `keepsHistory` (freiwillig, Phase 167): Der Client führt den Verlauf seines Imperiums selbst weiter und versteht
   * `historyTail`; ältere Server übergehen das Feld.
   */
  | { type: 'JOIN'; protocol: number; name: string; race: RaceId; token?: string; emblem?: Emblem; keepsHistory?: true }
  /** Sitzung beenden; der Server löscht sie und schließt die Verbindung. */
  | { type: 'LOGOUT' }
  /** `action.empireId` wird vom Server durch das Imperium der Verbindung ersetzt. */
  | { type: 'ACTION'; requestId: number; action: PlayerAction }
  /** Chatnachricht in einen Kanal (allgemein, Raum mit Mitgliedschaft, Direktnachricht); der Server bereinigt den Text. */
  | { type: 'CHAT_SEND'; channel: string; text: string }
  /** Raum anlegen, betreten oder verlassen. Antwort CHAT_RESULT, bei Erfolg auch CHAT_STATE (und CHAT_HISTORY des Raums). */
  | { type: 'CHAT_ROOM'; requestId: number; op: ChatRoomOp; room: string }
  /** Ältere Nachrichten eines sichtbaren Kanals mit kleinerer ID als `beforeId` (Phase 108). Antwort CHAT_OLDER_PAGE. */
  | { type: 'CHAT_OLDER'; requestId: number; channel: string; beforeId: number }
  /** Reaktion auf eine sichtbare Nachricht setzen (on) oder entfernen (Phase 118). Ohne Antwort; Fehler als ERROR. */
  | { type: 'CHAT_REACT'; messageId: number; emoji: ChatReactionId; on: boolean }
  /** Imperium blockieren oder freigeben. Antwort CHAT_RESULT und CHAT_STATE. */
  | { type: 'CHAT_BLOCK'; requestId: number; empireId: EmpireId; block: boolean }
  /** Imperium an die Spielleitung melden. Antwort CHAT_RESULT. */
  | { type: 'CHAT_REPORT'; requestId: number; empireId: EmpireId; reason: string }
  /** Admin: Meldung als erledigt markieren */
  | { type: 'ADMIN_CHAT_REPORT_DONE'; id: number }
  /** Eingriff der Spielleitung; der Server prüft, ob die Verbindung Admin-Rechte hat. */
  | { type: 'ADMIN_ACTION'; requestId: number; action: AdminAction }
  /** Passwort ändern (angemeldet); alle anderen Sitzungen des Kontos enden. */
  | { type: 'CHANGE_PASSWORD'; requestId: number; currentPassword: string; newPassword: string }
  /** Datenexport des Kontos anfordern (angemeldet); Antwort ACCOUNT_RESULT mit `export`. */
  | { type: 'EXPORT_DATA'; requestId: number }
  /** Konto löschen (angemeldet, mit Passwort); die KI übernimmt das Imperium, der Server schließt die Verbindung. */
  | { type: 'DELETE_ACCOUNT'; requestId: number; password: string }
  /**
   * Push-Abo dieses Geräts anlegen oder ändern (Phase 158, angemeldet). `kinds` enthält nur die gewählten Arten, je Art
   * Titel, Text und Sprungziel in der Sprache des Geräts. Antwort PUSH_RESULT.
   */
  | { type: 'PUSH_SUBSCRIBE'; requestId: number; subscription: PushSubscriptionData; kinds: PushTexts }
  /** Push-Abo dieses Geräts löschen (Phase 158); ohne Antwort */
  | { type: 'PUSH_UNSUBSCRIBE'; endpoint: string }
  /** Feedback an den Betreiber; auch vor Anmeldung und Beitritt (Einzelspiel). Antwort FEEDBACK_RESULT. */
  | { type: 'FEEDBACK'; requestId: number; kind: FeedbackKind; text: string; context: FeedbackContext }
  /** Admin: Feedback bis einschließlich dieser ID als gelesen markieren */
  | { type: 'ADMIN_FEEDBACK_READ'; upToId: number }
  /**
   * Admin: Protokoll der Angriffe und Spionage abfragen, neueste zuerst. `beforeId` lädt ältere Einträge
   * (nur Einträge mit kleinerer ID), `limit` höchstens HOSTILE_QUERY_MAX_LIMIT. Antwort ADMIN_HOSTILE_LOG.
   */
  | { type: 'ADMIN_HOSTILE_QUERY'; requestId: number; filter: HostileFilter; beforeId?: number; limit?: number }
  /** Admin: alle Details eines Imperiums und seine letzten Nachrichten im allgemeinen Chat (Phase 49). Antwort ADMIN_EMPIRE_DETAIL. */
  | { type: 'ADMIN_EMPIRE_QUERY'; requestId: number; empireId: EmpireId }
  /** Admin: laufende Partie und archivierte Seasons (Phase 70). Antwort ADMIN_SEASONS. */
  | { type: 'ADMIN_SEASONS_QUERY'; requestId: number }
  /** Öffentliche Season-Übersicht für die Startseite; ohne Anmeldung und Beitritt (Phase 88). Antwort SEASONS_INFO. */
  /**
   * Mit `session` (Phase 153) meldet die Antwort zusätzlich das Imperium dieses Kontos in dieser Welt (`empire`), für die
   * Weltauswahl im Spielmenü. Die Abfrage meldet dabei nicht an.
   */
  | { type: 'SEASONS_INFO_QUERY'; requestId: number; session?: string }
  /** Admin: Rangliste, Rassen-Auswertung und Verlauf einer Season (auch der laufenden Partie). Antwort ADMIN_SEASON. */
  | { type: 'ADMIN_SEASON_QUERY'; requestId: number; matchId: string }
  /** Admin: Zwischenstand der laufenden Partie archivieren (wie `npm run season -- archive`). Antwort ADMIN_SEASON_ARCHIVED. */
  | { type: 'ADMIN_SEASON_ARCHIVE'; requestId: number }
  /**
   * Admin: Ende der laufenden Season festlegen (ms seit 1970) oder mit null aufheben (Phase 90). Zum Termin hält der
   * Server die Ticks an und archiviert die Season als beendet. Antwort ADMIN_RESULT; danach SEASON_UPDATE an alle.
   * `nextStartsAt` (Phase 125): Start der nächsten Season nach dem Ende; fehlt oder null = sofort beim Ende.
   */
  | { type: 'ADMIN_SEASON_SCHEDULE'; requestId: number; endsAt: number | null; nextStartsAt?: number | null }
  /** Admin: Eröffnung der Welt setzen, verschieben oder (null) aufheben (Phase 153). Antwort ADMIN_RESULT. */
  | { type: 'ADMIN_WORLD_OPENING'; requestId: number; opensAt: number | null }
  /**
   * Admin: neue Season starten (Phase 125). Eine laufende Season endet dabei sofort und wird archiviert; der Server
   * legt eine neue Partie an und trennt alle Verbindungen (die Clients verbinden sich neu). Antwort ADMIN_RESULT.
   */
  | { type: 'ADMIN_SEASON_NEW'; requestId: number }
  /** Angemeldet: beendete Seasons des eigenen Kontos (Phase 125). Antwort ACCOUNT_SEASONS. */
  | { type: 'ACCOUNT_SEASONS_QUERY'; requestId: number }
  /** Angemeldet: Achievements des eigenen Kontos (Phase 170). Antwort ACHIEVEMENTS. */
  | { type: 'ACHIEVEMENTS_QUERY'; requestId: number }
  /** Admin: Server-Einstellungen abfragen (Phase 100). Antwort ADMIN_SETTINGS. */
  | { type: 'ADMIN_SETTINGS_QUERY' }
  /**
   * Admin: Einstellung ändern oder mit null auf den Standard zurücksetzen (Phase 100). Antwort ADMIN_RESULT;
   * danach ADMIN_SETTINGS an alle Admins und bei der Tickdauer TICK_TIMING an alle.
   */
  | { type: 'ADMIN_SETTING_SET'; requestId: number; key: ServerSettingKey; value: number | null }
  /**
   * Admin: Passwort eines Kontos zurücksetzen (Phase 112). Der Server setzt ein Übergangspasswort, beendet alle Sitzungen
   * und trennt offene Verbindungen des Kontos. Antwort ADMIN_PASSWORD_RESET.
   */
  | { type: 'ADMIN_RESET_PASSWORD'; requestId: number; username: string }
  /**
   * Ältere eigene Kampf- und Spionageberichte aus dem Archiv des Servers (Phase 66), neueste zuerst: nur Berichte mit
   * kleinerer Ereignis-ID als `beforeEventId`, `limit` höchstens REPORT_QUERY_MAX_LIMIT. Antwort REPORTS_PAGE.
   * Optional nur Berichte über einen Gegner (`opponentId`, siehe getReportOpponent) bzw. einer Art (`reportType`, Phase 67).
   */
  | { type: 'REPORTS_QUERY'; requestId: number; beforeEventId?: number; limit?: number; opponentId?: EmpireId; reportType?: ArchivedReportType };

// ---------------------------------------------------------------------------
// Server → Client
// ---------------------------------------------------------------------------

export type ProtocolErrorCode =
  | 'INVALID_MESSAGE'
  | 'PROTOCOL_MISMATCH'
  | 'NOT_JOINED'
  | 'ALREADY_JOINED'
  | 'UNKNOWN_TOKEN'
  | 'INVALID_NAME'
  /** Wappen beim Beitritt ungültig (Phase 67) */
  | 'INVALID_EMBLEM'
  | 'GAME_FULL'
  /** zu viele Nachrichten in kurzer Zeit; die Nachricht wurde verworfen */
  | 'RATE_LIMITED'
  /** unerwarteter Fehler im Server bei dieser Nachricht (Phase 166) */
  | 'SERVER_ERROR'
  /** von dieser Adresse wurden zuletzt zu viele neue Imperien angelegt */
  | 'TOO_MANY_EMPIRES'
  /** Phase 153: Die Welt ist noch nicht eröffnet; neue Imperien gründen bis dahin nur Admins */
  | 'WORLD_NOT_OPEN'
  /** zu viele Chatnachrichten in kurzer Zeit; die Nachricht wurde verworfen */
  | 'CHAT_RATE_LIMITED'
  /** Chatnachricht leer oder zu lang */
  | 'INVALID_CHAT'
  /** Admin-Nachricht ohne Admin-Recht */
  | 'NOT_ADMIN'
  /** Benutzername erfüllt die Regeln nicht */
  | 'INVALID_USERNAME'
  /** Passwort zu kurz oder zu lang */
  | 'INVALID_PASSWORD'
  | 'USERNAME_TAKEN'
  /** Benutzername oder Passwort falsch (bewusst ohne Unterscheidung) */
  | 'BAD_CREDENTIALS'
  /** gespeicherte Sitzung abgelaufen oder abgemeldet */
  | 'SESSION_EXPIRED'
  /** zu viele Anmeldeversuche oder neue Konten von dieser Adresse */
  | 'AUTH_RATE_LIMITED'
  /** neues Imperium nur mit Konto */
  | 'ACCOUNT_REQUIRED'
  /** das Imperium gehört schon einem Konto */
  | 'ALREADY_LINKED'
  | 'ALREADY_AUTHENTICATED'
  /** eine Anmeldung dieser Verbindung wird noch geprüft */
  | 'AUTH_PENDING'
  /** Kontoverwaltung ohne Anmeldung (z. B. Imperium ohne Konto) */
  | 'NOT_AUTHENTICATED'
  /** Feedback leer, zu lang oder ohne gültige Art */
  | 'INVALID_FEEDBACK'
  /** zu viel Feedback von dieser Adresse oder insgesamt in der letzten Stunde */
  | 'FEEDBACK_RATE_LIMITED'
  /** Raumname ungültig (Länge, Zeichen) */
  | 'INVALID_ROOM'
  /** Raum mit diesem Namen gibt es schon (beim Anlegen) */
  | 'ROOM_EXISTS'
  /** Raum gibt es nicht (beim Betreten) */
  | 'ROOM_NOT_FOUND'
  /** schon in CHAT_ROOMS_PER_PLAYER Räumen */
  | 'ROOM_LIMIT'
  /** Kanal ungültig oder der Spieler ist kein Mitglied */
  | 'NOT_IN_CHANNEL'
  /** der Empfänger nimmt keine Direktnachrichten von diesem Spieler an (bewusst ohne Grund) */
  | 'DM_REFUSED'
  /** der Spieler hat den Empfänger selbst blockiert */
  | 'TARGET_BLOCKED'
  /** Imperium unbekannt oder der Spieler selbst */
  | 'INVALID_TARGET'
  /** Grund einer Meldung leer oder zu lang */
  | 'INVALID_REPORT'
  /** zu viele Meldungen in der letzten Stunde */
  | 'REPORT_RATE_LIMITED'
  /** schon CHAT_REACTIONS_PER_MESSAGE verschiedene Reaktionen auf diese Nachricht (Phase 118) */
  | 'REACTION_LIMIT'
  /** die Season ist beendet: keine neuen Imperien mehr (Phase 90) */
  | 'SEASON_ENDED'
  /** Phase 158: Der Server verschickt keine Push-Meldungen */
  | 'PUSH_UNAVAILABLE'
  /** Phase 158: Push-Abo ungültig (unbekannter Push-Dienst, kein https) */
  | 'PUSH_INVALID';

export type ChatRoomOp = 'create' | 'join' | 'leave';

export type ServerMessage =
  | {
      type: 'WELCOME';
      playerId: EmpireId;
      /** Geheimnis zum Wiederverbinden – nur bei Imperien ohne Konto */
      token?: string;
      /** angemeldetes Konto oder null (Imperium ohne Konto) */
      username: string | null;
      view: PlayerView;
      tickIntervalMs: number;
      /** Millisekunden bis zum nächsten Tick (relativ, damit Uhrabweichungen keine Rolle spielen) */
      msUntilNextTick: number;
      /** Verbindung hat Admin-Rechte (Serverkonfiguration ADMIN_ACCOUNTS) */
      admin: boolean;
      /** Imperien, deren Konto Admin ist (Etikett „Admin“ am Namen, Phase 86) */
      adminEmpires: EmpireId[];
      /** angekündigtes bzw. erreichtes Ende der Season (Phase 90) */
      season: SeasonSchedule;
      /** Öffentlicher VAPID-Schlüssel für Push-Abos (Phase 158, base64url); fehlt, wenn der Server keine Push-Meldungen schickt */
      pushKey?: string;
    }
  /**
   * Anmeldung erfolgreich. `session` ist das Geheimnis für spätere Anmeldungen (ersetzt das Passwort);
   * `empireId` ist das Imperium des Kontos in dieser Partie oder null.
   */
  | {
      type: 'AUTH_OK';
      username: string;
      session: string;
      empireId: EmpireId | null;
      empireName: string | null;
      /** Phase 125: Start der laufenden Season (Hinweis „Neue Season gestartet“ schon vor dem Beitritt) */
      seasonStartedAt?: number;
    }
  /** `historyTail` (Phase 167, nur nach `keepsHistory`): `view.self.history` enthält nur die Messpunkte, die der Client noch nicht hat */
  | { type: 'TICK_UPDATE'; view: PlayerView; msUntilNextTick: number; adminEmpires: EmpireId[]; historyTail?: true }
  /** an alle: das Ende der Season wurde angekündigt, geändert, aufgehoben oder ist erreicht (Phase 90) */
  | { type: 'SEASON_UPDATE'; season: SeasonSchedule }
  /** Tickdauer geändert (Phase 100): neue Dauer und Zeit bis zum nächsten Tick */
  | { type: 'TICK_TIMING'; tickIntervalMs: number; msUntilNextTick: number }
  | { type: 'STATE_UPDATE'; view: PlayerView; adminEmpires: EmpireId[]; historyTail?: true }
  | { type: 'ACTION_RESULT'; requestId: number; result: ValidationResult }
  /** `requestId` nur bei SERVER_ERROR auf eine Anfrage mit Nummer: Diese Anfrage bekommt keine andere Antwort mehr (Phase 167) */
  | { type: 'ERROR'; code: ProtocolErrorCode; requestId?: number }
  /**
   * Chatverlauf: ohne `channel` direkt nach WELCOME die letzten Nachrichten aller sichtbaren Kanäle (ersetzt den Verlauf),
   * mit `channel` nur dieser Kanal, z. B. nach dem Betreten eines Raums (wird ergänzt)
   */
  | { type: 'CHAT_HISTORY'; messages: ChatMessage[]; channel?: string }
  | { type: 'CHAT_MESSAGE'; message: ChatMessage }
  /** Reaktionen einer Nachricht haben sich geändert (Phase 118); an jeden, der die Nachricht sieht, ohne seine Blockierten */
  | { type: 'CHAT_REACTIONS'; messageId: number; channel: string; reactions: ChatReaction[] }
  /**
   * Antwort auf CHAT_OLDER: höchstens CHAT_OLDER_PAGE_SIZE Nachrichten, älteste zuerst, ohne Blockierte. `nextBeforeId` ist
   * der Wert für die nächste Anfrage (kleinste gelesene ID) oder null, wenn der Verlauf hier beginnt.
   */
  | { type: 'CHAT_OLDER_PAGE'; requestId: number; channel: string; messages: ChatMessage[]; nextBeforeId: number | null }
  /** eigene Räume und Blockierliste; nach WELCOME und nach jeder Änderung */
  | { type: 'CHAT_STATE'; rooms: ChatRoomInfo[]; blocked: ChatBlockedEmpire[] }
  /** Antwort auf CHAT_ROOM, CHAT_BLOCK und CHAT_REPORT; `channel` = betretener oder angelegter Raum */
  | { type: 'CHAT_RESULT'; requestId: number; result: { ok: true; channel?: string } | { ok: false; code: ProtocolErrorCode } }
  /** nur an Admins: Meldungen (neueste zuerst) und die Zahl offener (nach dem Beitritt und jeder Änderung) */
  | { type: 'ADMIN_CHAT_REPORTS'; reports: ChatReport[]; open: number }
  /** nur an Admins: alle Imperien mit ihren Werten und das Änderungsprotokoll, älteste zuerst (nach dem Beitritt, jedem Tick und jeder Änderung); `accounts` = Benutzername je Imperium mit Konto (Phase 147) */
  | { type: 'ADMIN_STATE'; admin: AdminView; log: AdminLogEntry[]; accounts: Record<EmpireId, string> }
  | { type: 'ADMIN_RESULT'; requestId: number; result: ValidationResult }
  /** Antwort auf CHANGE_PASSWORD, EXPORT_DATA und DELETE_ACCOUNT; der Export nur bei Erfolg von EXPORT_DATA */
  | {
      type: 'ACCOUNT_RESULT';
      requestId: number;
      request: AccountRequestKind;
      result: { ok: true } | { ok: false; code: ProtocolErrorCode };
      export?: AccountExport;
    }
  /** Antwort auf PUSH_SUBSCRIBE (Phase 158) */
  | { type: 'PUSH_RESULT'; requestId: number; result: { ok: true } | { ok: false; code: ProtocolErrorCode } }
  | { type: 'FEEDBACK_RESULT'; requestId: number; result: { ok: true } | { ok: false; code: ProtocolErrorCode } }
  /** Antwort auf SEASONS_INFO_QUERY (Phase 88): laufende Season und beendete Seasons, neueste zuerst */
  | {
      type: 'SEASONS_INFO';
      requestId: number;
      current: PublicSeason;
      past: PublicSeason[];
      /** Welt dieses Servers (Phase 153); null bei einem Server ohne Weltkonfiguration */
      world: WorldInfo | null;
      /** alle Welten in Anzeigereihenfolge (Phase 153); leer ohne Weltkonfiguration */
      worlds: WorldInfo[];
      /**
       * Nur bei einer Abfrage mit `session` (Phase 153): Name des Imperiums dieses Kontos in dieser Welt, null ohne
       * Imperium oder bei einer ungültigen Sitzung
       */
      empire?: string | null;
      /** Version des Servers dieser Welt (Phase 157: Welten können auf verschiedenen Versionen laufen); fehlt bei älteren Servern */
      serverVersion?: string;
      /** Protokollnummer des Servers (Phase 165): Die Übersicht erkennt daran, ob sie sich hier anmelden kann; fehlt bei älteren Servern */
      protocol?: number;
    }
  /** Antwort auf ACCOUNT_SEASONS_QUERY (Phase 125): beendete Seasons des Kontos, neueste zuerst; `available` false ohne Archiv */
  | { type: 'ACCOUNT_SEASONS'; requestId: number; available: boolean; seasons: AccountSeason[] }
  /** Antwort auf ACHIEVEMENTS_QUERY (Phase 170): erreichte Stufen und bester Wert je Achievement; `available` false ohne Datenbank */
  | { type: 'ACHIEVEMENTS'; requestId: number; available: boolean; earned: EarnedAchievement[]; best: AchievementValues }
  /** Neu erreichte Stufen des Kontos (Phase 170): sofort oder, wenn das Konto nicht verbunden war, nach dem nächsten Beitritt */
  | { type: 'ACHIEVEMENTS_EARNED'; earned: { id: AchievementId; tier: AchievementTier }[] }
  /** nur an Admins: das neueste Feedback (neueste zuerst) und die Zahl ungelesener Einträge (nach dem Beitritt und jeder Änderung) */
  | { type: 'ADMIN_FEEDBACK'; entries: FeedbackEntry[]; unread: number }
  /** nur an Admins: Antwort auf ADMIN_HOSTILE_QUERY, neueste zuerst; `hasMore`: es gibt ältere passende Einträge */
  | { type: 'ADMIN_HOSTILE_LOG'; requestId: number; entries: HostileLogEntry[]; hasMore: boolean }
  /**
   * nur an Admins: Antwort auf ADMIN_EMPIRE_QUERY – das vollständige Imperium (null, wenn es die ID nicht gibt) und seine
   * letzten Nachrichten im allgemeinen Chat, älteste zuerst. Direktnachrichten und Räume bleiben privat.
   */
  | { type: 'ADMIN_EMPIRE_DETAIL'; requestId: number; tick: number; empire: Empire | null; chat: ChatMessage[] }
  /** nur an Admins: Antwort auf ADMIN_SEASONS_QUERY; `available`: false, wenn der Server kein Season-Archiv führt */
  | { type: 'ADMIN_SEASONS'; requestId: number; available: boolean; current: CurrentSeason; seasons: SeasonSummary[] }
  /** nur an Admins: Server-Einstellungen (Antwort auf ADMIN_SETTINGS_QUERY und nach jeder Änderung, Phase 100) */
  | { type: 'ADMIN_SETTINGS'; settings: ServerSettingsView }
  /** nur an den anfragenden Admin (Phase 112): Übergangspasswort; username/password null, wenn es das Konto nicht gibt */
  | { type: 'ADMIN_PASSWORD_RESET'; requestId: number; username: string | null; password: string | null }
  /**
   * nur an Admins: Antwort auf ADMIN_SEASON_QUERY. Für die laufende Partie kommen Rangliste und Rassen-Auswertung aus dem
   * aktuellen Spielstand (`live`), sonst aus dem Archiv; `season` null und leere Listen, wenn die Partie unbekannt ist.
   * `series`: Verlauf der besten Imperien, ausgedünnt.
   */
  | {
      type: 'ADMIN_SEASON';
      requestId: number;
      matchId: string;
      live: boolean;
      season: SeasonSummary | null;
      standings: SeasonStanding[];
      races: SeasonRaceSummary[];
      series: SeasonSeries[];
    }
  /** nur an Admins: Antwort auf ADMIN_SEASON_ARCHIVE; bei Erfolg die archivierte Season */
  | { type: 'ADMIN_SEASON_ARCHIVED'; requestId: number; season: SeasonSummary | null }
  /**
   * Antwort auf REPORTS_QUERY: archivierte Berichte des eigenen Imperiums, neueste zuerst, in der Fassung der Spielersicht;
   * `hasMore`: es gibt ältere. `available`: false, wenn der Server kein Archiv führt.
   */
  | { type: 'REPORTS_PAGE'; requestId: number; events: GameEvent[]; hasMore: boolean; available: boolean };

// ---------------------------------------------------------------------------
// Prüfung eingehender Nachrichten
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Zählliste (Schiffe, bei Admin-Aktionen auch Einrichtungen): Objekt aus Zahlen. Ob Schlüssel und Anzahlen gültig sind, prüfen validateAction bzw. validateAdminAction. */
function parseShips(value: unknown): ShipCounts | null {
  if (!isRecord(value)) return null;
  const ships: Record<string, number> = {};
  for (const [key, count] of Object.entries(value)) {
    if (!isFiniteNumber(count)) return null;
    // defineProperty statt Zuweisung: ein Schlüssel "__proto__" bleibt eine harmlose eigene Eigenschaft
    Object.defineProperty(ships, key, { value: count, enumerable: true, writable: true, configurable: true });
  }
  return ships as ShipCounts;
}

/**
 * Prüft die Struktur einer Aktion (Feldtypen) und baut sie neu auf; unbekannte Felder fallen weg.
 * Die Spielregeln selbst prüft anschließend validateAction.
 */
export function parseAction(value: unknown): PlayerAction | null {
  if (!isRecord(value) || !isString(value.type) || !isString(value.empireId)) return null;
  const empireId = value.empireId;
  switch (value.type) {
    case 'ANNEX_QUADRANTS':
      return isFiniteNumber(value.count) ? { type: 'ANNEX_QUADRANTS', empireId, count: value.count } : null;
    case 'BUILD':
    case 'DEMOLISH': {
      if (!isString(value.building) || !isFiniteNumber(value.count)) return null;
      const type = value.type === 'BUILD' ? 'BUILD' : 'DEMOLISH';
      return { type, empireId, building: value.building as BuildingId, count: value.count };
    }
    case 'UPGRADE_BUILDING':
      return isString(value.building) ? { type: 'UPGRADE_BUILDING', empireId, building: value.building as never } : null;
    case 'BUILD_SHIPS':
    case 'DISMISS_SHIPS': {
      if (!isString(value.shipType) || !isFiniteNumber(value.count)) return null;
      const type = value.type === 'BUILD_SHIPS' ? 'BUILD_SHIPS' : 'DISMISS_SHIPS';
      return { type, empireId, shipType: value.shipType as never, count: value.count };
    }
    case 'START_RESEARCH':
    case 'ABANDON_RESEARCH': {
      if (!isString(value.research)) return null;
      const type = value.type === 'START_RESEARCH' ? 'START_RESEARCH' : 'ABANDON_RESEARCH';
      return { type, empireId, research: value.research as never };
    }
    case 'LAUNCH_ATTACK': {
      const ships = parseShips(value.ships);
      return isString(value.targetId) && ships ? { type: 'LAUNCH_ATTACK', empireId, targetId: value.targetId, ships } : null;
    }
    case 'RECALL_FLEET':
      return isFiniteNumber(value.fleetId) ? { type: 'RECALL_FLEET', empireId, fleetId: value.fleetId } : null;
    case 'SPY': {
      const spies = parseShips(value.spies);
      return isString(value.targetId) && isString(value.mission) && spies
        ? { type: 'SPY', empireId, targetId: value.targetId, mission: value.mission as never, spies, ...(value.share === true ? { share: true } : {}) }
        : null;
    }
    case 'PLACE_ORDER':
      return isString(value.good) && isString(value.side) && isFiniteNumber(value.count) && isFiniteNumber(value.priceCents) && typeof value.keepRest === 'boolean'
        ? {
            type: 'PLACE_ORDER',
            empireId,
            good: value.good as never,
            side: value.side as never,
            count: value.count,
            priceCents: value.priceCents,
            keepRest: value.keepRest,
          }
        : null;
    case 'SYSTEM_TRADE':
      return isString(value.good) && isString(value.side) && isFiniteNumber(value.count)
        ? { type: 'SYSTEM_TRADE', empireId, good: value.good as never, side: value.side as never, count: value.count }
        : null;
    case 'CANCEL_ORDER':
      return isString(value.good) && isFiniteNumber(value.orderId) ? { type: 'CANCEL_ORDER', empireId, good: value.good as never, orderId: value.orderId } : null;
    case 'SET_REFINERIES_PAUSED':
      return typeof value.paused === 'boolean' ? { type: 'SET_REFINERIES_PAUSED', empireId, paused: value.paused } : null;
    case 'SET_NOTES':
      return isString(value.text) ? { type: 'SET_NOTES', empireId, text: value.text } : null;
    case 'SET_OVERVIEW_LAYOUT':
      // Aufbau prüft validateAction streng (checkOverviewLayout)
      return value.layout === null || Array.isArray(value.layout) ? { type: 'SET_OVERVIEW_LAYOUT', empireId, layout: value.layout as never } : null;
    case 'QUEUE_ADD': {
      const order = parseQueuedOrder(value.order);
      return order ? { type: 'QUEUE_ADD', empireId, order } : null;
    }
    case 'QUEUE_REMOVE':
      return isFiniteNumber(value.entryId) ? { type: 'QUEUE_REMOVE', empireId, entryId: value.entryId } : null;
    case 'CANCEL_RUNNING': {
      const order = parseQueuedOrder(value.order);
      return order && isFiniteNumber(value.index) ? { type: 'CANCEL_RUNNING', empireId, order, index: value.index } : null;
    }
    case 'QUEUE_MOVE':
      return isFiniteNumber(value.entryId) && isString(value.direction)
        ? { type: 'QUEUE_MOVE', empireId, entryId: value.entryId, direction: value.direction as never,
            ...(isFiniteNumber(value.index) ? { index: value.index } : {}),
            ...(value.sameKind === true ? { sameKind: true } : {}) }
        : null;
    case 'SET_QUEUE_MODE':
      return isString(value.mode) ? { type: 'SET_QUEUE_MODE', empireId, mode: value.mode as never } : null;
    case 'END_PROTECTION':
    case 'ALLIANCE_LEAVE':
      return { type: value.type, empireId };
    case 'ALLIANCE_FOUND':
      return isString(value.name) && isString(value.tag) ? { type: 'ALLIANCE_FOUND', empireId, name: value.name, tag: value.tag } : null;
    case 'ALLIANCE_INVITE':
    case 'ALLIANCE_CANCEL_INVITE':
    case 'ALLIANCE_KICK':
      return isString(value.targetId) ? { type: value.type, empireId, targetId: value.targetId } : null;
    case 'ALLIANCE_ACCEPT':
    case 'ALLIANCE_DECLINE':
      return isFiniteNumber(value.allianceId) ? { type: value.type, empireId, allianceId: value.allianceId } : null;
    case 'ALLIANCE_SET_PROFILE':
      return isString(value.description) && isString(value.recruiting)
        ? { type: 'ALLIANCE_SET_PROFILE', empireId, description: value.description, recruiting: value.recruiting as never }
        : null;
    case 'ALLIANCE_JOIN':
    case 'ALLIANCE_APPLY':
    case 'ALLIANCE_WITHDRAW_APPLICATION':
      return isFiniteNumber(value.allianceId) ? { type: value.type, empireId, allianceId: value.allianceId } : null;
    case 'ALLIANCE_APPLICATION_ACCEPT':
    case 'ALLIANCE_APPLICATION_REJECT':
      return isString(value.targetId) ? { type: value.type, empireId, targetId: value.targetId } : null;
    case 'ALLIANCE_SHARE_REPORT':
      return isFiniteNumber(value.eventId) ? { type: 'ALLIANCE_SHARE_REPORT', empireId, eventId: value.eventId } : null;
    default:
      return null;
  }
}

/** Struktur eines Warteschlangen-Auftrags; IDs und Anzahlen prüft validateAction. */
function parseQueuedOrder(value: unknown): QueuedOrder | null {
  if (!isRecord(value) || !isString(value.kind)) return null;
  switch (value.kind) {
    case 'building':
      return isString(value.building) && isFiniteNumber(value.count) ? { kind: 'building', building: value.building as never, count: value.count } : null;
    case 'ship':
      return isString(value.shipType) && isFiniteNumber(value.count) ? { kind: 'ship', shipType: value.shipType as never, count: value.count } : null;
    case 'annex':
      return isFiniteNumber(value.count) ? { kind: 'annex', count: value.count } : null;
    case 'research':
      return isString(value.research) ? { kind: 'research', research: value.research as never } : null;
    case 'upgrade':
      return isString(value.building) ? { kind: 'upgrade', building: value.building as never } : null;
    default:
      return null;
  }
}

/** Optionale Zahl: fehlt (undefined) oder ist eine endliche Zahl; sonst ungültig. */
function optionalNumber(value: unknown): { ok: true; value: number | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, value: undefined };
  return isFiniteNumber(value) ? { ok: true, value } : { ok: false };
}

/**
 * Prüft die Struktur einer Admin-Aktion und baut sie neu auf; unbekannte Felder fallen weg.
 * Ob die Werte erlaubt sind, prüft validateAdminAction, ob die Verbindung Admin ist, der Server.
 */
export function parseAdminAction(value: unknown): AdminAction | null {
  if (!isRecord(value) || value.type !== 'ADMIN_SET_EMPIRE' || !isString(value.targetId) || !isRecord(value.changes)) return null;
  const changes = parseAdminChanges(value.changes);
  if (!changes) return null;
  if (value.deltas === undefined) return { type: 'ADMIN_SET_EMPIRE', targetId: value.targetId, changes };
  const deltas = isRecord(value.deltas) ? parseAdminChanges(value.deltas) : null;
  return deltas ? { type: 'ADMIN_SET_EMPIRE', targetId: value.targetId, changes, deltas } : null;
}

function parseAdminChanges(raw: Record<string, unknown>): AdminEmpireChanges | null {
  const changes: AdminEmpireChanges = {};
  for (const key of ['credits', 'titanium', 'nexium', 'quadrants'] as const) {
    const parsed = optionalNumber(raw[key]);
    if (!parsed.ok) return null;
    if (parsed.value !== undefined) changes[key] = parsed.value;
  }
  for (const key of ['buildings', 'ships'] as const) {
    if (raw[key] === undefined) continue;
    const counts = parseShips(raw[key]);
    if (!counts) return null;
    changes[key] = counts as never;
  }
  return changes;
}

/** Bereinigt einen Imperiumsnamen; null, wenn er leer oder zu lang ist. */
export function normalizeEmpireName(name: string): string | null {
  // Steuerzeichen entfernen, Leerraum zusammenfassen
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length === 0 || cleaned.length > MAX_EMPIRE_NAME_LENGTH) return null;
  return cleaned;
}

/**
 * Bereinigt eine Chatnachricht: ohne Steuerzeichen und Steuerzeichen der Schreibrichtung (die sonst
 * folgenden Text umdrehen könnten), Leerraum zusammengefasst, eine Zeile. null, wenn leer oder zu lang.
 */
export function normalizeChatText(text: string): string | null {
  return cleanLine(text, MAX_CHAT_MESSAGE_LENGTH);
}

/** Bereinigt den Grund einer Meldung wie eine Chatnachricht; null, wenn leer oder länger als MAX_REPORT_REASON_LENGTH. */
export function normalizeReportReason(text: string): string | null {
  return cleanLine(text, MAX_REPORT_REASON_LENGTH);
}

function cleanLine(text: string, maxLength: number): string | null {
  const cleaned = text
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length === 0 || [...cleaned].length > maxLength) return null;
  return cleaned;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** Filter der Protokollabfrage: nur bekannte Felder, IDs als Text, Art aus HOSTILE_KINDS. */
function parseHostileFilter(value: unknown): HostileFilter | null {
  if (value === undefined) return {};
  if (!isRecord(value)) return null;
  const filter: HostileFilter = {};
  for (const key of ['targetId', 'actorId', 'involvedId'] as const) {
    const id = value[key];
    if (id === undefined) continue;
    if (!isString(id)) return null;
    filter[key] = id;
  }
  if (value.kind !== undefined) {
    if (!isHostileKind(value.kind)) return null;
    filter.kind = value.kind;
  }
  return filter;
}

/**
 * Prüft eine eingehende Client-Nachricht (bereits per JSON.parse gelesen).
 * Gibt eine sauber aufgebaute Nachricht zurück oder null bei ungültiger Struktur.
 * Ob Rasse oder Name gültig sind, entscheidet der Server (eigene Fehlercodes).
 */
export function parseClientMessage(value: unknown): ClientMessage | null {
  if (!isRecord(value) || !isString(value.type)) return null;
  switch (value.type) {
    case 'JOIN': {
      if (!isFiniteNumber(value.protocol) || !isString(value.name) || !isString(value.race)) return null;
      if (value.token !== undefined && !isString(value.token)) return null;
      const msg: Extract<ClientMessage, { type: 'JOIN' }> = { type: 'JOIN', protocol: value.protocol, name: value.name, race: value.race as RaceId };
      if (value.token !== undefined) msg.token = value.token;
      // Phase 67: optionales Wappen (nur Struktur; die Bereiche prüft der Server mit isValidEmblem)
      if (value.emblem !== undefined) {
        const emblem = parseEmblem(value.emblem);
        if (!emblem) return null;
        msg.emblem = emblem;
      }
      if (value.keepsHistory === true) msg.keepsHistory = true;
      return msg;
    }
    case 'ACTION': {
      if (!isFiniteNumber(value.requestId)) return null;
      const action = parseAction(value.action);
      return action ? { type: 'ACTION', requestId: value.requestId, action } : null;
    }
    case 'AUTH': {
      if (!isFiniteNumber(value.protocol)) return null;
      if (value.mode === 'session') {
        return isString(value.session) ? { type: 'AUTH', protocol: value.protocol, mode: 'session', session: value.session } : null;
      }
      if ((value.mode === 'login' || value.mode === 'register') && isString(value.username) && isString(value.password)) {
        return { type: 'AUTH', protocol: value.protocol, mode: value.mode, username: value.username, password: value.password };
      }
      return null;
    }
    case 'LOGOUT':
      return { type: 'LOGOUT' };
    case 'CHANGE_PASSWORD':
      return isFiniteNumber(value.requestId) && isString(value.currentPassword) && isString(value.newPassword)
        ? { type: 'CHANGE_PASSWORD', requestId: value.requestId, currentPassword: value.currentPassword, newPassword: value.newPassword }
        : null;
    case 'EXPORT_DATA':
      return isFiniteNumber(value.requestId) ? { type: 'EXPORT_DATA', requestId: value.requestId } : null;
    case 'PUSH_SUBSCRIBE': {
      const subscription = parsePushSubscription(value.subscription);
      const kinds = parsePushTexts(value.kinds);
      return isFiniteNumber(value.requestId) && subscription && kinds ? { type: 'PUSH_SUBSCRIBE', requestId: value.requestId, subscription, kinds } : null;
    }
    case 'PUSH_UNSUBSCRIBE':
      return isString(value.endpoint) && value.endpoint.length <= PUSH_ENDPOINT_MAX_LENGTH ? { type: 'PUSH_UNSUBSCRIBE', endpoint: value.endpoint } : null;
    case 'DELETE_ACCOUNT':
      return isFiniteNumber(value.requestId) && isString(value.password) ? { type: 'DELETE_ACCOUNT', requestId: value.requestId, password: value.password } : null;
    case 'CHAT_SEND':
      return isString(value.text) && isString(value.channel) && parseChannel(value.channel)
        ? { type: 'CHAT_SEND', channel: value.channel, text: value.text }
        : null;
    case 'CHAT_ROOM':
      // Den Raumnamen prüft der Server (eigener Fehlercode INVALID_ROOM)
      return isFiniteNumber(value.requestId) && isString(value.room) && (value.op === 'create' || value.op === 'join' || value.op === 'leave')
        ? { type: 'CHAT_ROOM', requestId: value.requestId, op: value.op, room: value.room }
        : null;
    case 'CHAT_OLDER':
      return isFiniteNumber(value.requestId) && isString(value.channel) && parseChannel(value.channel) && isPositiveInt(value.beforeId)
        ? { type: 'CHAT_OLDER', requestId: value.requestId, channel: value.channel, beforeId: value.beforeId }
        : null;
    case 'CHAT_REACT':
      return isPositiveInt(value.messageId) && isChatReaction(value.emoji) && typeof value.on === 'boolean'
        ? { type: 'CHAT_REACT', messageId: value.messageId, emoji: value.emoji, on: value.on }
        : null;
    case 'CHAT_BLOCK':
      return isFiniteNumber(value.requestId) && isString(value.empireId) && typeof value.block === 'boolean'
        ? { type: 'CHAT_BLOCK', requestId: value.requestId, empireId: value.empireId, block: value.block }
        : null;
    case 'CHAT_REPORT':
      return isFiniteNumber(value.requestId) && isString(value.empireId) && isString(value.reason)
        ? { type: 'CHAT_REPORT', requestId: value.requestId, empireId: value.empireId, reason: value.reason }
        : null;
    case 'ADMIN_CHAT_REPORT_DONE':
      return isPositiveInt(value.id) ? { type: 'ADMIN_CHAT_REPORT_DONE', id: value.id } : null;
    case 'ADMIN_ACTION': {
      if (!isFiniteNumber(value.requestId)) return null;
      const action = parseAdminAction(value.action);
      return action ? { type: 'ADMIN_ACTION', requestId: value.requestId, action } : null;
    }
    case 'FEEDBACK': {
      // Den Text (leer, zu lang) prüft der Server und antwortet mit INVALID_FEEDBACK
      const context = parseFeedbackContext(value.context);
      if (!isFiniteNumber(value.requestId) || !isString(value.text) || !isFeedbackKind(value.kind) || !context) return null;
      return { type: 'FEEDBACK', requestId: value.requestId, kind: value.kind, text: value.text, context };
    }
    case 'ADMIN_FEEDBACK_READ':
      return isFiniteNumber(value.upToId) ? { type: 'ADMIN_FEEDBACK_READ', upToId: value.upToId } : null;
    case 'ADMIN_EMPIRE_QUERY':
      return isFiniteNumber(value.requestId) && isString(value.empireId) ? { type: 'ADMIN_EMPIRE_QUERY', requestId: value.requestId, empireId: value.empireId } : null;
    case 'ADMIN_SEASONS_QUERY':
      return isFiniteNumber(value.requestId) ? { type: 'ADMIN_SEASONS_QUERY', requestId: value.requestId } : null;
    case 'ADMIN_SETTINGS_QUERY':
      return { type: 'ADMIN_SETTINGS_QUERY' };
    case 'ADMIN_RESET_PASSWORD':
      return isFiniteNumber(value.requestId) && isString(value.username)
        ? { type: 'ADMIN_RESET_PASSWORD', requestId: value.requestId, username: value.username }
        : null;
    case 'ADMIN_SETTING_SET':
      return isFiniteNumber(value.requestId) && isServerSettingKey(value.key) && (value.value === null || (typeof value.value === 'number' && Number.isInteger(value.value)))
        ? { type: 'ADMIN_SETTING_SET', requestId: value.requestId, key: value.key, value: value.value }
        : null;
    case 'SEASONS_INFO_QUERY':
      if (!isFiniteNumber(value.requestId)) return null;
      if (value.session === undefined) return { type: 'SEASONS_INFO_QUERY', requestId: value.requestId };
      return isString(value.session) ? { type: 'SEASONS_INFO_QUERY', requestId: value.requestId, session: value.session } : null;
    case 'ADMIN_SEASON_QUERY':
      return isFiniteNumber(value.requestId) && isString(value.matchId) && value.matchId.length > 0 && value.matchId.length <= MAX_MATCH_ID_LENGTH
        ? { type: 'ADMIN_SEASON_QUERY', requestId: value.requestId, matchId: value.matchId }
        : null;
    case 'ADMIN_SEASON_ARCHIVE':
      return isFiniteNumber(value.requestId) ? { type: 'ADMIN_SEASON_ARCHIVE', requestId: value.requestId } : null;
    case 'ADMIN_SEASON_NEW':
      return isFiniteNumber(value.requestId) ? { type: 'ADMIN_SEASON_NEW', requestId: value.requestId } : null;
    case 'ACHIEVEMENTS_QUERY':
      return isFiniteNumber(value.requestId) ? { type: 'ACHIEVEMENTS_QUERY', requestId: value.requestId } : null;
    case 'ACCOUNT_SEASONS_QUERY':
      return isFiniteNumber(value.requestId) ? { type: 'ACCOUNT_SEASONS_QUERY', requestId: value.requestId } : null;
    case 'ADMIN_SEASON_SCHEDULE':
      if (!isFiniteNumber(value.requestId) || !(value.endsAt === null || isPositiveInt(value.endsAt))) return null;
      if (value.nextStartsAt !== undefined && value.nextStartsAt !== null && !isPositiveInt(value.nextStartsAt)) return null;
      return {
        type: 'ADMIN_SEASON_SCHEDULE',
        requestId: value.requestId,
        endsAt: value.endsAt,
        ...(isPositiveInt(value.nextStartsAt) ? { nextStartsAt: value.nextStartsAt } : {}),
      };
    case 'ADMIN_WORLD_OPENING':
      return isFiniteNumber(value.requestId) && (value.opensAt === null || isPositiveInt(value.opensAt))
        ? { type: 'ADMIN_WORLD_OPENING', requestId: value.requestId, opensAt: value.opensAt }
        : null;
    case 'ADMIN_HOSTILE_QUERY': {
      const filter = parseHostileFilter(value.filter);
      if (!isFiniteNumber(value.requestId) || !filter) return null;
      const msg: ClientMessage = { type: 'ADMIN_HOSTILE_QUERY', requestId: value.requestId, filter };
      if (value.beforeId !== undefined) {
        if (!isPositiveInt(value.beforeId)) return null;
        msg.beforeId = value.beforeId;
      }
      if (value.limit !== undefined) {
        if (!isPositiveInt(value.limit) || value.limit > HOSTILE_QUERY_MAX_LIMIT) return null;
        msg.limit = value.limit;
      }
      return msg;
    }
    case 'REPORTS_QUERY': {
      if (!isFiniteNumber(value.requestId)) return null;
      const msg: ClientMessage = { type: 'REPORTS_QUERY', requestId: value.requestId };
      if (value.beforeEventId !== undefined) {
        if (!isPositiveInt(value.beforeEventId)) return null;
        msg.beforeEventId = value.beforeEventId;
      }
      if (value.limit !== undefined) {
        if (!isPositiveInt(value.limit) || value.limit > REPORT_QUERY_MAX_LIMIT) return null;
        msg.limit = value.limit;
      }
      if (value.opponentId !== undefined) {
        if (!isString(value.opponentId)) return null;
        msg.opponentId = value.opponentId;
      }
      if (value.reportType !== undefined) {
        if (!isArchivedReportType(value.reportType)) return null;
        msg.reportType = value.reportType;
      }
      return msg;
    }
    default:
      return null;
  }
}

/** Liest eine Server-Nachricht (Client-Seite); prüft nur den Typ, der Server gilt als vertrauenswürdig. */
export function parseServerMessage(value: unknown): ServerMessage | null {
  if (!isRecord(value) || !isString(value.type)) return null;
  return Object.prototype.hasOwnProperty.call(SERVER_MESSAGE_TYPES, value.type) ? (value as unknown as ServerMessage) : null;
}

/** Alle Nachrichtentypen des Servers; der Record erzwingt per Typecheck, dass ein neuer Typ hier ergänzt wird (Phase 90). */
const SERVER_MESSAGE_TYPES: Record<ServerMessage['type'], true> = {
  AUTH_OK: true,
  WELCOME: true,
  TICK_UPDATE: true,
  ACCOUNT_SEASONS: true,
  ACHIEVEMENTS: true,
  ACHIEVEMENTS_EARNED: true,
  SEASON_UPDATE: true,
  TICK_TIMING: true,
  STATE_UPDATE: true,
  ACTION_RESULT: true,
  ERROR: true,
  CHAT_HISTORY: true,
  CHAT_MESSAGE: true,
  CHAT_REACTIONS: true,
  CHAT_OLDER_PAGE: true,
  CHAT_STATE: true,
  CHAT_RESULT: true,
  ADMIN_CHAT_REPORTS: true,
  ADMIN_STATE: true,
  ADMIN_RESULT: true,
  ACCOUNT_RESULT: true,
  FEEDBACK_RESULT: true,
  ADMIN_FEEDBACK: true,
  ADMIN_HOSTILE_LOG: true,
  ADMIN_EMPIRE_DETAIL: true,
  REPORTS_PAGE: true,
  ADMIN_SEASONS: true,
  ADMIN_SETTINGS: true,
  ADMIN_PASSWORD_RESET: true,
  ADMIN_SEASON: true,
  ADMIN_SEASON_ARCHIVED: true,
  SEASONS_INFO: true,
  PUSH_RESULT: true,
};
