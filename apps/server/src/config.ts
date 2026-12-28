/** Serverkonfiguration aus Umgebungsvariablen (mit Standardwerten). */
import { dirname, join } from 'node:path';
import {
  AI_ALLIANCE_MAX_MEMBERS,
  AI_ALLIANCE_MAX_MEMBERS_MAX,
  AI_ALLIANCE_MAX_MEMBERS_MIN,
  AI_ALLIANCE_MAX_SHARE_PERCENT,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MAX,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MIN,
  normalizeUsername,
  type ServerSettingKey,
} from '@quadrant-reign/game-core';
import { DEFAULT_SECURITY, type OriginPolicy, type SecurityOptions } from './security';

export interface TlsFiles {
  certFile: string;
  keyFile: string;
}

export interface ServerConfig {
  port: number;
  /** Adresse, an die der Server bindet; null = alle */
  host: string | null;
  tickSeconds: number;
  dataFile: string;
  aiOpponents: number;
  /** Mindestzahl an KI-Imperien je Rasse; fehlende kommen beim Start dazu (0 = aus) */
  aiPerRace: number;
  maxPlayers: number;
  /** Chatnachrichten je Kanal, die ein Spieler beim Beitritt bekommt */
  chatHistory: number;
  /** Chaträume, in denen ein Spieler höchstens gleichzeitig Mitglied ist */
  chatRoomsPerPlayer: number;
  /** Meldungen von Spielern, die ein Spieler je Stunde abschicken darf */
  chatReportsPerHour: number;
  /** Datei der Chat-Datenbank (SQLite) */
  chatFile: string;
  /** so viele Tage bleiben Chatnachrichten gespeichert; 0 = unbegrenzt */
  chatKeepDays: number;
  /** Datei der Server-Einstellungen, die Admins zur Laufzeit ändern (Phase 100); ohne Angabe `settings.json` neben dem Spielstand */
  settingsFile: string;
  /** Seed für eine neue Partie; ohne Angabe zufällig */
  seed: number | null;
  /** Konten mit Admin-Rechten (Benutzernamen); leer = kein Admin */
  adminAccounts: string[];
  /** Datei der Kontendatenbank (SQLite); mehrere Welten teilen sich eine (Phase 153) */
  accountsFile: string;
  /**
   * Kontendatenbank in die Sicherungen dieser Welt aufnehmen (Phase 153, BACKUP_ACCOUNTS). Teilen sich mehrere Welten
   * eine Kontendatenbank, sichert und spielt sie nur eine Welt zurück, damit ein Wiederherstellen einer Welt nicht die
   * Konten aller Welten zurücksetzt.
   */
  backupAccounts: boolean;
  /** Web-Push an (Phase 158, PUSH_ENABLED); aus = keine Abos und keine Meldungen */
  pushEnabled: boolean;
  /** Datei der Push-Abos und VAPID-Schlüssel (Phase 158, PUSH_FILE); ohne Angabe `push.db` neben der Kontendatenbank (von allen Welten geteilt) */
  pushFile: string;
  /** Absender im VAPID-Token (Phase 158, PUSH_SUBJECT: `mailto:…` oder https-Adresse); null = erster https-Eintrag aus ALLOWED_ORIGINS */
  pushSubject: string | null;
  /** Achievements der Konten (Phase 170, ACHIEVEMENTS_FILE); ohne Angabe `achievements.db` neben der Kontendatenbank (von allen Welten geteilt) */
  achievementsFile: string;
  /** Liste aller Spielwelten (Phase 153, WORLDS_FILE); null = Server ohne Weltkonfiguration */
  worldsFile: string | null;
  /** Welt dieses Prozesses (Phase 153, WORLD_ID); nur zusammen mit worldsFile */
  worldId: string | null;
  /** Datei der Feedback-Datenbank (SQLite) */
  feedbackFile: string;
  /** Datei des Protokolls der Angriffe und Spionage (SQLite) */
  hostilityFile: string;
  /** so viele Tage bleiben Einträge im Protokoll der Angriffe und Spionage; 0 = unbegrenzt */
  hostilityKeepDays: number;
  /** Datei des Season-Archivs (SQLite, Phase 69); ohne Angabe `seasons.db` neben dem Spielstand */
  seasonsFile: string;
  /** alle so viele Ticks ein Messpunkt je Imperium im Season-Archiv; 0 = aus */
  seasonSampleTicks: number;
  /** Siegbedingung (Phase 125): Anteil an allen Punkten in Prozent, 0 = aus */
  seasonVictoryShare: number;
  /** Höchstgröße einer KI-Allianz (Phase 127), wird in den Spielstand geschrieben (GameState.rules) */
  aiAllianceMaxMembers: number;
  /** Höchstanteil verbündeter KI in Prozent (Phase 127), wird in den Spielstand geschrieben (GameState.rules) */
  aiAllianceMaxShare: number;
  /** Gültigkeit einer Sitzung in Tagen ab der letzten Nutzung */
  sessionDays: number;
  /** gespeicherte Einträge im Änderungsprotokoll der Spielleitung */
  adminLogSize: number;
  /** null = unverschlüsselt (ws://), z. B. hinter einem Reverse-Proxy mit TLS */
  tls: TlsFiles | null;
  /** Ordner der Sicherungen; null = `backups` neben DATA_FILE */
  backupDir: string | null;
  /** Abstand automatischer Sicherungen; 0 = keine (auch nicht beim Start) */
  backupIntervalMinutes: number;
  /** so viele neueste Sicherungssets bleiben erhalten */
  backupKeep: number;
  /** so viele neueste Sicherungen „…-before-restore“ bleiben nach einem Wiederherstellen (Phase 113) */
  backupKeepBeforeRestore: number;
  /** /health meldet „stalled“, wenn so viele Tick-Intervalle ohne erfolgreichen Tick vergangen sind */
  healthStallTicks: number;
  /** Vorgabe für das Season-Ende (ms seit 1970), wenn die Partie noch keins hat und es in der Zukunft liegt; null = keine (Phase 88/90) */
  seasonEndAt: number | null;
  /** Speichern, das länger dauert, wird als Warnung geloggt */
  saveWarnMs: number;
  /**
   * Nur für Browser-Tests: `POST /test/tick` von localhost löst sofort einen Tick aus. Nie im Betrieb setzen –
   * jeder auf dem Rechner könnte sonst die Zeit vorspulen.
   */
  testTickEndpoint: boolean;
  /** Nur für Browser-Tests: jedes beigetretene Konto hat Admin-Rechte. Nie im Betrieb setzen. */
  testAllAdmins: boolean;
  security: SecurityOptions;
}

export const DEFAULT_CONFIG: ServerConfig = {
  port: 8787,
  host: null,
  tickSeconds: 30,
  dataFile: 'data/game.json',
  aiOpponents: 3,
  aiPerRace: 0,
  maxPlayers: 8,
  chatHistory: 100,
  chatRoomsPerPlayer: 10,
  chatReportsPerHour: 5,
  chatFile: 'data/chat.db',
  chatKeepDays: 90,
  settingsFile: join('data', 'settings.json'),
  seed: null,
  adminAccounts: [],
  accountsFile: 'data/accounts.db',
  backupAccounts: true,
  pushEnabled: true,
  pushFile: join('data', 'push.db'),
  pushSubject: null,
  achievementsFile: join('data', 'achievements.db'),
  worldsFile: null,
  worldId: null,
  feedbackFile: 'data/feedback.db',
  hostilityFile: 'data/hostility.db',
  hostilityKeepDays: 90,
  seasonsFile: join('data', 'seasons.db'),
  seasonSampleTicks: 100,
  seasonVictoryShare: 0,
  aiAllianceMaxMembers: AI_ALLIANCE_MAX_MEMBERS,
  aiAllianceMaxShare: AI_ALLIANCE_MAX_SHARE_PERCENT,
  sessionDays: 30,
  adminLogSize: 200,
  tls: null,
  backupDir: null,
  backupIntervalMinutes: 60,
  backupKeep: 48,
  backupKeepBeforeRestore: 5,
  healthStallTicks: 3,
  seasonEndAt: null,
  saveWarnMs: 250,
  testTickEndpoint: false,
  testAllAdmins: false,
  security: DEFAULT_SECURITY,
};

/**
 * Einstellungen, die Admins zur Laufzeit ändern können (Phase 100): Umgebungsvariable des Standardwerts und erlaubter
 * Bereich. Dieselben Grenzen gelten beim Start (readConfig) und für Änderungen im Admin-Bereich.
 */
export const SETTING_RANGES: Record<ServerSettingKey, { env: string; min: number; max: number }> = {
  tickSeconds: { env: 'TICK_SECONDS', min: 1, max: 86_400 },
  maxPlayers: { env: 'MAX_PLAYERS', min: 1, max: 64 },
  aiPerRace: { env: 'AI_PER_RACE', min: 0, max: 5 },
  chatHistory: { env: 'CHAT_HISTORY', min: 0, max: 10_000 },
  chatRoomsPerPlayer: { env: 'CHAT_ROOMS_PER_PLAYER', min: 1, max: 100 },
  chatReportsPerHour: { env: 'CHAT_REPORTS_PER_HOUR', min: 1, max: 100 },
  chatKeepDays: { env: 'CHAT_KEEP_DAYS', min: 0, max: 36_500 },
  hostilityKeepDays: { env: 'HOSTILITY_KEEP_DAYS', min: 0, max: 36_500 },
  backupIntervalMinutes: { env: 'BACKUP_INTERVAL_MINUTES', min: 0, max: 10_080 },
  backupKeep: { env: 'BACKUP_KEEP', min: 1, max: 10_000 },
  seasonSampleTicks: { env: 'SEASON_SAMPLE_TICKS', min: 0, max: 100_000 },
  seasonVictoryShare: { env: 'SEASON_VICTORY_SHARE', min: 0, max: 100 },
  aiAllianceMaxMembers: { env: 'AI_ALLIANCE_MAX_MEMBERS', min: AI_ALLIANCE_MAX_MEMBERS_MIN, max: AI_ALLIANCE_MAX_MEMBERS_MAX },
  aiAllianceMaxShare: { env: 'AI_ALLIANCE_MAX_SHARE', min: AI_ALLIANCE_MAX_SHARE_PERCENT_MIN, max: AI_ALLIANCE_MAX_SHARE_PERCENT_MAX },
};

/** Ordner der Sicherungen: BACKUP_DIR oder `backups` neben dem Spielstand. */
export function backupDirFor(config: Pick<ServerConfig, 'backupDir' | 'dataFile'>): string {
  return config.backupDir ?? join(dirname(config.dataFile), 'backups');
}

function intFrom(value: string | undefined, fallback: number, min: number, max: number, name: string): number {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Ungültiger Wert für ${name}: "${value}" (erlaubt: ganze Zahl ${min}–${max})`);
  }
  return n;
}

function boolFrom(value: string | undefined, fallback: boolean, name: string): boolean {
  const v = value?.trim().toLowerCase();
  if (!v) return fallback;
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  throw new Error(`Ungültiger Wert für ${name}: "${value}" (erlaubt: 1/0, true/false)`);
}

/** Leer = nur localhost, `*` = alle, sonst kommagetrennte Liste wie `https://game.example`. */
function originsFrom(value: string | undefined): OriginPolicy {
  const v = value?.trim();
  if (!v) return DEFAULT_SECURITY.allowedOrigins;
  if (v === '*') return '*';
  const list = v
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o !== '');
  for (const o of list) {
    let origin: string | null = null;
    try {
      origin = new URL(o).origin;
    } catch {
      // unten gemeldet
    }
    if (origin !== o) {
      throw new Error(`Ungültiger Eintrag in ALLOWED_ORIGINS: "${o}" (erwartet z. B. https://game.example ohne Pfad und ohne / am Ende)`);
    }
  }
  return list;
}

/** Kommagetrennte Benutzernamen wie `Cap,Mod-2`. */
function adminAccountsFrom(value: string | undefined): string[] {
  const list = (value ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  for (const name of list) {
    if (!normalizeUsername(name)) throw new Error(`Ungültiger Eintrag in ADMIN_ACCOUNTS: "${name}" (Benutzername)`);
  }
  return list;
}

/** ISO-Zeitpunkt wie `2027-03-01T18:00:00+01:00`; leer = kein geplantes Ende. */
function timeFrom(value: string | undefined, name: string): number | null {
  const v = value?.trim();
  if (!v) return null;
  // nur vollständige ISO-Angaben mit Datum, damit z. B. „morgen“ oder reine Zahlen nicht still als Zeit gelten
  const ms = /^\d{4}-\d{2}-\d{2}/.test(v) ? Date.parse(v) : NaN;
  if (!Number.isFinite(ms)) throw new Error(`Ungültiger Wert für ${name}: "${value}" (erwartet ISO-Zeit wie 2027-03-01T18:00:00+01:00)`);
  return ms;
}

function tlsFrom(env: Record<string, string | undefined>): TlsFiles | null {
  const certFile = env.TLS_CERT_FILE?.trim();
  const keyFile = env.TLS_KEY_FILE?.trim();
  if (!certFile && !keyFile) return null;
  if (!certFile || !keyFile) throw new Error('TLS_CERT_FILE und TLS_KEY_FILE müssen zusammen gesetzt werden');
  return { certFile, keyFile };
}

function pushSubjectFrom(value: string | undefined): string | null {
  const subject = value?.trim();
  if (!subject) return null;
  if (!/^mailto:\S+@\S+$/.test(subject) && !/^https:\/\/\S+$/.test(subject)) throw new Error(`Ungültiger Wert für PUSH_SUBJECT: "${subject}" (mailto:… oder https://…)`);
  return subject;
}

/** Absender für Web-Push (Phase 158): PUSH_SUBJECT oder der erste https-Ursprung aus ALLOWED_ORIGINS; null, wenn keiner passt. */
export function pushSubjectFor(config: Pick<ServerConfig, 'pushSubject' | 'security'>): string | null {
  if (config.pushSubject) return config.pushSubject;
  const origins = config.security.allowedOrigins;
  if (!Array.isArray(origins)) return null;
  return (origins as readonly string[]).find((o) => o.startsWith('https://')) ?? null;
}

export function readConfig(env: Record<string, string | undefined>): ServerConfig {
  const d = DEFAULT_SECURITY;
  const setting = (key: ServerSettingKey) => {
    const r = SETTING_RANGES[key];
    return intFrom(env[r.env], DEFAULT_CONFIG[key], r.min, r.max, r.env);
  };
  return {
    port: intFrom(env.PORT, DEFAULT_CONFIG.port, 0, 65_535, 'PORT'),
    host: env.HOST?.trim() || DEFAULT_CONFIG.host,
    tickSeconds: setting('tickSeconds'),
    dataFile: env.DATA_FILE?.trim() || DEFAULT_CONFIG.dataFile,
    aiOpponents: intFrom(env.AI_OPPONENTS, DEFAULT_CONFIG.aiOpponents, 1, 12, 'AI_OPPONENTS'),
    aiPerRace: setting('aiPerRace'),
    maxPlayers: setting('maxPlayers'),
    chatHistory: setting('chatHistory'),
    chatRoomsPerPlayer: setting('chatRoomsPerPlayer'),
    chatReportsPerHour: setting('chatReportsPerHour'),
    chatFile: env.CHAT_FILE?.trim() || DEFAULT_CONFIG.chatFile,
    chatKeepDays: setting('chatKeepDays'),
    // ohne SETTINGS_FILE neben dem Spielstand (wie SEASONS_FILE)
    settingsFile: env.SETTINGS_FILE?.trim() || join(dirname(env.DATA_FILE?.trim() || DEFAULT_CONFIG.dataFile), 'settings.json'),
    seed: env.SEED?.trim() ? intFrom(env.SEED, 0, 0, 2 ** 32 - 1, 'SEED') : null,
    adminAccounts: adminAccountsFrom(env.ADMIN_ACCOUNTS),
    accountsFile: env.ACCOUNTS_FILE?.trim() || DEFAULT_CONFIG.accountsFile,
    backupAccounts: boolFrom(env.BACKUP_ACCOUNTS, DEFAULT_CONFIG.backupAccounts, 'BACKUP_ACCOUNTS'),
    pushEnabled: boolFrom(env.PUSH_ENABLED, DEFAULT_CONFIG.pushEnabled, 'PUSH_ENABLED'),
    pushFile: env.PUSH_FILE?.trim() || join(dirname(env.ACCOUNTS_FILE?.trim() || DEFAULT_CONFIG.accountsFile), 'push.db'),
    pushSubject: pushSubjectFrom(env.PUSH_SUBJECT),
    achievementsFile: env.ACHIEVEMENTS_FILE?.trim() || join(dirname(env.ACCOUNTS_FILE?.trim() || DEFAULT_CONFIG.accountsFile), 'achievements.db'),
    worldsFile: env.WORLDS_FILE?.trim() || DEFAULT_CONFIG.worldsFile,
    worldId: env.WORLD_ID?.trim() || DEFAULT_CONFIG.worldId,
    feedbackFile: env.FEEDBACK_FILE?.trim() || DEFAULT_CONFIG.feedbackFile,
    hostilityFile: env.HOSTILITY_FILE?.trim() || DEFAULT_CONFIG.hostilityFile,
    hostilityKeepDays: setting('hostilityKeepDays'),
    // ohne SEASONS_FILE neben dem Spielstand, damit das Archiv bei relativem Standard nicht im Release-Ordner landet
    seasonsFile: env.SEASONS_FILE?.trim() || join(dirname(env.DATA_FILE?.trim() || DEFAULT_CONFIG.dataFile), 'seasons.db'),
    seasonSampleTicks: setting('seasonSampleTicks'),
    seasonVictoryShare: setting('seasonVictoryShare'),
    aiAllianceMaxMembers: setting('aiAllianceMaxMembers'),
    aiAllianceMaxShare: setting('aiAllianceMaxShare'),
    sessionDays: intFrom(env.SESSION_DAYS, DEFAULT_CONFIG.sessionDays, 1, 3650, 'SESSION_DAYS'),
    adminLogSize: intFrom(env.ADMIN_LOG_SIZE, DEFAULT_CONFIG.adminLogSize, 0, 100_000, 'ADMIN_LOG_SIZE'),
    tls: tlsFrom(env),
    backupDir: env.BACKUP_DIR?.trim() || DEFAULT_CONFIG.backupDir,
    backupIntervalMinutes: setting('backupIntervalMinutes'),
    backupKeep: setting('backupKeep'),
    backupKeepBeforeRestore: intFrom(env.BACKUP_KEEP_BEFORE_RESTORE, DEFAULT_CONFIG.backupKeepBeforeRestore, 1, 1_000, 'BACKUP_KEEP_BEFORE_RESTORE'),
    healthStallTicks: intFrom(env.HEALTH_STALL_TICKS, DEFAULT_CONFIG.healthStallTicks, 1, 1_000, 'HEALTH_STALL_TICKS'),
    seasonEndAt: timeFrom(env.SEASON_END_AT, 'SEASON_END_AT'),
    saveWarnMs: intFrom(env.SAVE_WARN_MS, DEFAULT_CONFIG.saveWarnMs, 1, 600_000, 'SAVE_WARN_MS'),
    testTickEndpoint: boolFrom(env.TEST_TICK_ENDPOINT, DEFAULT_CONFIG.testTickEndpoint, 'TEST_TICK_ENDPOINT'),
    testAllAdmins: boolFrom(env.TEST_ALL_ADMINS, DEFAULT_CONFIG.testAllAdmins, 'TEST_ALL_ADMINS'),
    security: {
      allowedOrigins: originsFrom(env.ALLOWED_ORIGINS),
      trustProxy: boolFrom(env.TRUST_PROXY, d.trustProxy, 'TRUST_PROXY'),
      maxConnections: intFrom(env.MAX_CONNECTIONS, d.maxConnections, 1, 100_000, 'MAX_CONNECTIONS'),
      maxConnectionsPerIp: intFrom(env.MAX_CONNECTIONS_PER_IP, d.maxConnectionsPerIp, 1, 10_000, 'MAX_CONNECTIONS_PER_IP'),
      messagesPerSecond: intFrom(env.MESSAGES_PER_SECOND, d.messagesPerSecond, 1, 1000, 'MESSAGES_PER_SECOND'),
      messageBurst: intFrom(env.MESSAGE_BURST, d.messageBurst, 1, 10_000, 'MESSAGE_BURST'),
      newEmpiresPerIpPerHour: intFrom(env.NEW_EMPIRES_PER_IP_PER_HOUR, d.newEmpiresPerIpPerHour, 1, 10_000, 'NEW_EMPIRES_PER_IP_PER_HOUR'),
      loginAttemptsPerIpPerHour: intFrom(env.LOGIN_ATTEMPTS_PER_IP_PER_HOUR, d.loginAttemptsPerIpPerHour, 1, 100_000, 'LOGIN_ATTEMPTS_PER_IP_PER_HOUR'),
      accountsPerIpPerHour: intFrom(env.ACCOUNTS_PER_IP_PER_HOUR, d.accountsPerIpPerHour, 1, 10_000, 'ACCOUNTS_PER_IP_PER_HOUR'),
      chatMessagesPerMinute: intFrom(env.CHAT_MESSAGES_PER_MINUTE, d.chatMessagesPerMinute, 1, 6_000, 'CHAT_MESSAGES_PER_MINUTE'),
      chatBurst: intFrom(env.CHAT_BURST, d.chatBurst, 1, 1_000, 'CHAT_BURST'),
      chatReactionsPerMinute: intFrom(env.CHAT_REACTIONS_PER_MINUTE, d.chatReactionsPerMinute, 1, 6_000, 'CHAT_REACTIONS_PER_MINUTE'),
      chatReactionBurst: intFrom(env.CHAT_REACTION_BURST, d.chatReactionBurst, 1, 1_000, 'CHAT_REACTION_BURST'),
      feedbackPerIpPerHour: intFrom(env.FEEDBACK_PER_IP_PER_HOUR, d.feedbackPerIpPerHour, 1, 1_000, 'FEEDBACK_PER_IP_PER_HOUR'),
      feedbackPerHour: intFrom(env.FEEDBACK_PER_HOUR, d.feedbackPerHour, 1, 100_000, 'FEEDBACK_PER_HOUR'),
      joinTimeoutMs: intFrom(env.JOIN_TIMEOUT_SECONDS, d.joinTimeoutMs / 1000, 1, 3600, 'JOIN_TIMEOUT_SECONDS') * 1000,
      heartbeatMs: intFrom(env.HEARTBEAT_SECONDS, d.heartbeatMs / 1000, 1, 3600, 'HEARTBEAT_SECONDS') * 1000,
      requestLogWindowMs: intFrom(env.REQUEST_LOG_WINDOW_SECONDS, d.requestLogWindowMs / 1000, 1, 86_400, 'REQUEST_LOG_WINDOW_SECONDS') * 1000,
      requestLogRejectedThreshold: intFrom(env.REQUEST_LOG_REJECTED_THRESHOLD, d.requestLogRejectedThreshold, 1, 100_000, 'REQUEST_LOG_REJECTED_THRESHOLD'),
      requestLogMaxSenders: intFrom(env.REQUEST_LOG_MAX_SENDERS, d.requestLogMaxSenders, 1, 10_000, 'REQUEST_LOG_MAX_SENDERS'),
      // nicht einstellbar (Phase 167)
      stateBroadcastMs: d.stateBroadcastMs,
      stateSkipBytes: d.stateSkipBytes,
      maxBufferedBytes: d.maxBufferedBytes,
    },
  };
}
