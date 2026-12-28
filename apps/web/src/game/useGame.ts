import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceTick,
  applyAction,
  getPlayerView,
  runAiTurns,
  validateAction,
  type AccountSeason,
  type AdminAction,
  type AdminLogEntry,
  type AdminView,
  type ChatBlockedEmpire,
  type ChatMessage,
  type ChatReport,
  type ChatReactionId,
  type ChatRoomInfo,
  type ChatRoomOp,
  type ArchivedReportType,
  type EmpireId,
  type FeedbackEntry,
  type HostileFilter,
  type PlayerAction,
  type PlayerView,
  type SeasonSchedule,
  type ServerSettingKey,
  type ServerSettingsView,
  type ProtocolErrorCode,
  type PushSubscriptionData,
  type PushTexts,
  type ValidationResult,
} from '@quadrant-reign/game-core';
import type { AccountResult, PushResult, AdminEmpireDetail, AdminPasswordReset, AdminSeasonArchived, AdminSeasonDetail, AdminSeasons, ChatResult, HostilePage, ReportsPage } from './online';
import { clearSession, loadSession, migrateLegacyKeys, saveSession, type AutoTickSeconds, type LoadResult, type Session } from './persistence';
import type { AchievementsApi } from './achievements';
import { useLocalAchievements } from './useLocalAchievements';
import { createSession, type NewGameOptions } from './setup';

/** Ein Spielzug: erst ziehen die KI-Imperien, dann wird der Tick berechnet. */
export function nextTurnState(session: Session): Session {
  return { ...session, state: advanceTick(runAiTurns(session.state)) };
}

/** Steuerung, die es nur im Einzelspielermodus gibt. */
export interface LocalControls {
  nextTurn: () => void;
  autoTickSeconds: AutoTickSeconds;
  setAutoTick: (seconds: AutoTickSeconds) => void;
  /** Der letzte Stand ließ sich nicht im Browser speichern (Speicher voll oder gesperrt, Phase 167) */
  saveFailed: boolean;
}

/** Verbindungsdaten, die es nur im Online-Modus gibt. */
export interface OnlineInfo {
  serverUrl: string;
  /** Verbindung steht (false = wird wiederhergestellt) */
  connected: boolean;
  /** Lokaler Zeitpunkt des nächsten Server-Ticks (ms) oder null */
  nextTickAt: number | null;
  tickIntervalMs: number;
  /** Hinweis, z. B. vom Server abgelehnte Aktion */
  notice: string | null;
  /** zählt jeden neuen Hinweis (für das Ausblenden nach einer Weile) */
  noticeSeq: number;
  dismissNotice: () => void;
  chat: ChatApi;
  /** nur gesetzt, wenn der Server diese Verbindung als Admin führt */
  admin: AdminApi | null;
  /** Imperien von Admin-Konten, für alle Spieler sichtbar (Etikett „Admin“, Phase 86) */
  adminEmpires: readonly EmpireId[];
  /** nur mit Konto (Imperien ohne Konto haben keine Kontoverwaltung) */
  account: AccountApi | null;
  /** Web-Push (Phase 158); null ohne Konto oder wenn der Server keine Push-Meldungen schickt */
  push: PushApi | null;
  /** Berichtsarchiv des Servers (Phase 66) */
  reports: ReportsApi;
  /** angekündigtes bzw. erreichtes Ende der Season (Phase 90) */
  season: SeasonSchedule;
}

/** Web-Push-Abo dieses Geräts beim Server (Phase 158). */
export interface PushApi {
  /** öffentlicher VAPID-Schlüssel des Servers (base64url) */
  key: string;
  /** Abo anlegen bzw. die gewählten Arten ändern; liefert die Anfrage-Nummer oder null ohne Verbindung */
  subscribe: (subscription: PushSubscriptionData, kinds: PushTexts) => number | null;
  unsubscribe: (endpoint: string) => void;
  /** Antwort auf das zuletzt geschickte Abo */
  lastResult: PushResult | null;
}

/** Ältere eigene Kampf- und Spionageberichte vom Server nachladen. */
export interface ReportsApi {
  /** letzte Antworten (Zuordnung über requestId) */
  pages: ReportsPage[];
  /** Fragt Berichte an (ältere als beforeEventId, optional nur über einen Gegner bzw. einer Art); liefert die Anfrage-Nummer oder null ohne Verbindung. */
  query: (options?: ReportsQuery) => number | null;
}

export interface ReportsQuery {
  beforeEventId?: number;
  opponentId?: EmpireId;
  reportType?: ArchivedReportType;
  limit?: number;
}

/** Kontoverwaltung; die Ergebnisse kommen asynchron vom Server. */
export interface AccountApi {
  username: string;
  /** Ergebnis der letzten Anfrage */
  lastResult: AccountResult | null;
  /** Die Funktionen liefern die Anfrage-Nummer oder null ohne Verbindung. */
  changePassword: (currentPassword: string, newPassword: string) => number | null;
  /** Der Export wird als JSON-Datei heruntergeladen. */
  exportData: () => number | null;
  /** Bei Erfolg endet die Partie und der Startbildschirm erscheint. */
  deleteAccount: (password: string) => number | null;
  /** Phase 125: beendete Seasons des Kontos (null, bis der Server geantwortet hat) */
  seasons: { available: boolean; seasons: AccountSeason[] } | null;
  querySeasons: () => number | null;
}

/** Admin-Zugang einer Online-Partie; Rechte prüft allein der Server. */
export interface AdminApi {
  /** Übersicht aller Imperien (null, bis der Server sie geschickt hat) */
  view: AdminView | null;
  /** Änderungsprotokoll, älteste zuerst */
  log: AdminLogEntry[];
  /** Benutzername je Imperium mit Konto; KI-Imperien fehlen */
  empireAccounts: Record<EmpireId, string>;
  /** Ergebnis der letzten Admin-Aktion */
  lastResult: { requestId: number; result: ValidationResult } | null;
  /** Schickt eine Aktion; liefert die Anfrage-Nummer oder null ohne Verbindung */
  send: (action: AdminAction) => number | null;
  feedback: {
    /** neueste zuerst */
    entries: FeedbackEntry[];
    unread: number;
    /** bis einschließlich dieser ID als gelesen markieren */
    markRead: (upToId: number) => void;
  };
  /** Chat-Meldungen der Spieler, neueste zuerst */
  chatReports: {
    entries: ChatReport[];
    open: number;
    markDone: (id: number) => void;
  };
  /** Protokoll der Angriffe und Spionage: Abfrage und letzte Antwort des Servers */
  hostile: {
    last: HostilePage | null;
    /** Liefert die Anfrage-Nummer oder null ohne Verbindung */
    query: (filter: HostileFilter, beforeId?: number, limit?: number) => number | null;
  };
  /** Alle Details eines Imperiums: Abfrage und letzte Antwort des Servers */
  empireDetail: {
    last: AdminEmpireDetail | null;
    /** Liefert die Anfrage-Nummer oder null ohne Verbindung */
    query: (empireId: EmpireId) => number | null;
  };
  /** Season-Archiv (Phase 70): Übersicht, Details und Zwischenstand archivieren; Abfragen liefern die Anfrage-Nummer oder null */
  seasons: {
    overview: AdminSeasons | null;
    detail: AdminSeasonDetail | null;
    archived: AdminSeasonArchived | null;
    queryOverview: () => number | null;
    queryDetail: (matchId: string) => number | null;
    archive: () => number | null;
    /** Ende der Season festlegen bzw. mit null aufheben (Phase 90); Antwort in `lastResult` */
    /** Phase 125: `nextStartsAt` = Start der nächsten Season nach dem Ende, null = sofort */
    scheduleEnd: (endsAt: number | null, nextStartsAt: number | null) => number | null;
    /** Phase 125: neue Season starten; Antwort in `lastResult`, danach trennt der Server alle Verbindungen */
    startNew: () => number | null;
    /** Phase 153: Eröffnung der Welt setzen bzw. mit null aufheben; Antwort in `lastResult` */
    setOpening: (opensAt: number | null) => number | null;
  };
  /** Server-Einstellungen (Phase 100): Abfrage, Ändern bzw. mit null Zurücksetzen; Antwort in `lastResult` */
  settings: {
    view: ServerSettingsView | null;
    query: () => void;
    set: (key: ServerSettingKey, value: number | null) => number | null;
  };
  /** Passwort eines Kontos zurücksetzen (Phase 112); Antwort in `lastReset` */
  accounts: {
    lastReset: AdminPasswordReset | null;
    resetPassword: (username: string) => number | null;
  };
}

/**
 * Chat der Online-Partie. Räume, Blockieren und Meldungen verwaltet der Server; die Lesemarken je Kanal
 * gelten nur in diesem Browser.
 */
export interface ChatApi {
  /** alle sichtbaren Kanäle, älteste zuerst */
  messages: ChatMessage[];
  /** zählt jeden nachgeladenen Verlauf (CHAT_HISTORY): Solche Nachrichten sind keine neuen Hinweise wert */
  historySeq: number;
  rooms: ChatRoomInfo[];
  blocked: ChatBlockedEmpire[];
  /** ungelesene Nachrichten anderer je Kanal */
  unread: Record<string, number>;
  unreadTotal: number;
  /** Antwort auf den letzten Raum-, Blockier- oder Meldebefehl */
  lastResult: ChatResult | null;
  /** Letzte vom Server abgelehnte Nachricht (Fehlercode, hochzählende Nummer) */
  sendError: { code: ProtocolErrorCode; seq: number } | null;
  /** Schickt eine Nachricht in einen Kanal; false ohne Verbindung */
  send: (channel: string, text: string) => boolean;
  /** Reaktion auf eine Nachricht setzen oder entfernen (Phase 118); false ohne Verbindung */
  react: (messageId: number, emoji: ChatReactionId, on: boolean) => boolean;
  /** Die Befehle liefern die Anfrage-Nummer oder null ohne Verbindung. */
  room: (op: ChatRoomOp, name: string) => number | null;
  block: (empireId: EmpireId, block: boolean) => number | null;
  report: (empireId: EmpireId, reason: string) => number | null;
  /** Alle bisherigen Nachrichten eines Kanals als gelesen merken */
  markSeen: (channel: string) => void;
  /**
   * Ältere Nachrichten je Kanal (Phase 108): ID für die nächste Anfrage oder null am Anfang des Verlaufs;
   * fehlt der Kanal, gilt seine älteste Nachricht im Client.
   */
  older: Record<string, number | null>;
  /** zuletzt beantwortete Anfrage nach älteren Nachrichten */
  olderLoaded: { requestId: number; channel: string } | null;
  /** Fragt ältere Nachrichten eines Kanals vor `beforeId` an; Anfrage-Nummer oder null ohne Verbindung */
  loadOlder: (channel: string, beforeId: number) => number | null;
}

/**
 * Schnittstelle der Ansichten zum Spiel – gleich für beide Modi.
 * Ansichten sehen nur die gefilterte Spielersicht.
 */
export interface GameApi {
  view: PlayerView;
  /** Prüft eine Aktion, ohne etwas zu ändern. */
  check: (action: PlayerAction) => ValidationResult;
  /** Prüft und führt eine Aktion aus (online: schickt sie an den Server). */
  dispatch: (action: PlayerAction) => ValidationResult;
  local: LocalControls | null;
  online: OnlineInfo | null;
  /** Achievements des Kontos bzw. dieses Browsers (Phase 170) */
  achievements: AchievementsApi;
}

export interface LocalGameController {
  game: GameApi | null;
  /** Ergebnis des Ladeversuchs beim Start (für Hinweise auf verworfene Spielstände) */
  initialLoad: LoadResult;
  startNewGame: (options: NewGameOptions) => void;
  abandonGame: () => void;
}

let migrated = false;

/** localStorage (oder null, falls gesperrt); übernimmt beim ersten Zugriff Stände unter alten Schlüsseln. */
export function browserStorage(): Storage | null {
  try {
    const storage = window.localStorage;
    if (!migrated) {
      migrated = true;
      migrateLegacyKeys(storage);
    }
    return storage;
  } catch {
    return null;
  }
}

/**
 * Einzelspielermodus: voller Spielstand im Browser, Ansichten bekommen die Spielersicht daraus. Nur mit `enabled` (unter
 * /solo/, Phase 165): Die Oberfläche einer Welt kann älter sein und darf den Spielstand weder laden noch zurückschreiben.
 */
export function useLocalGame(enabled = true): LocalGameController {
  const [initialLoad] = useState<LoadResult>(() => {
    const s = enabled ? browserStorage() : null;
    return s ? loadSession(s) : { status: 'none' };
  });
  const [session, setSession] = useState<Session | null>(() => (initialLoad.status === 'ok' ? initialLoad.session : null));

  // Spiegel des aktuellen Stands, damit Prüfungen in Event-Handlern nie veraltet sind.
  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Speichern nach jeder Änderung; geht das nicht, läuft das Spiel weiter und zeigt einen Hinweis
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    const s = browserStorage();
    setSaveFailed(session !== null && !(s !== null && saveSession(s, session, Date.now())));
  }, [session]);

  const nextTurn = useCallback(() => {
    setSession((current) => (current ? nextTurnState(current) : current));
  }, []);

  // Auto-Tick
  const autoTick = session?.autoTickSeconds ?? 0;
  useEffect(() => {
    if (autoTick <= 0) return;
    const handle = window.setInterval(nextTurn, autoTick * 1000);
    return () => window.clearInterval(handle);
  }, [autoTick, nextTurn]);

  // Im Einzelspielermodus wird gegen den vollen Stand geprüft (exakt wie beim Ausführen).
  const check = useCallback((action: PlayerAction): ValidationResult => {
    const current = sessionRef.current;
    if (!current) return { ok: false, reason: 'UNKNOWN_EMPIRE' };
    return validateAction(current.state, action);
  }, []);

  const dispatch = useCallback((action: PlayerAction): ValidationResult => {
    const current = sessionRef.current;
    if (!current) return { ok: false, reason: 'UNKNOWN_EMPIRE' };
    const result = validateAction(current.state, action);
    if (!result.ok) return result;
    const next = { ...current, state: applyAction(current.state, action) };
    sessionRef.current = next;
    setSession(next);
    return result;
  }, []);

  const setAutoTick = useCallback((seconds: AutoTickSeconds) => {
    setSession((current) => (current ? { ...current, autoTickSeconds: seconds } : current));
  }, []);

  const startNewGame = useCallback((options: NewGameOptions) => {
    setSession(createSession(options));
  }, []);

  const abandonGame = useCallback(() => {
    const s = browserStorage();
    if (s) clearSession(s);
    setSession(null);
  }, []);

  const achievements = useLocalAchievements(session, browserStorage);
  const view = useMemo(() => (session ? getPlayerView(session.state, session.playerId) : null), [session]);

  const game = useMemo<GameApi | null>(
    () =>
      session && view
        ? {
            view,
            check,
            dispatch,
            local: { nextTurn, autoTickSeconds: session.autoTickSeconds, setAutoTick, saveFailed },
            online: null,
            achievements,
          }
        : null,
    [session, view, check, dispatch, nextTurn, setAutoTick, saveFailed, achievements],
  );

  return { game, initialLoad, startNewGame, abandonGame };
}
