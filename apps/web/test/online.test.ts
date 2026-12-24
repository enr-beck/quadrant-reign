import { describe, expect, it } from 'vitest';
import { CLOSE_CODE_ACCOUNT_DELETED, CLOSE_CODE_REPLACED, createInitialState, EMPIRE_HISTORY_TICKS, getPlayerView, PROTOCOL_VERSION, type AdminLogEntry, type AdminView, type PlayerView, type ServerMessage } from '@quadrant-reign/game-core';
import {
  clearOnlineRecord,
  defaultServerUrl,
  exportFileName,
  INITIAL_ONLINE_STATE,
  joinMessage,
  loadOnlineRecord,
  openingMessage,
  ONLINE_KEY,
  onlineReducer,
  reconnectDelayMs,
  REPORT_PAGES_KEPT,
  saveOnlineRecord,
  type OnlineEvent,
  type OnlineState,
  recordForServer,
  serverSelectionEnabled,
} from '../src/game/online';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const view: PlayerView = getPlayerView(
  createInitialState({ seed: 1, players: [{ name: 'Ich', race: 'terran', isAI: false }] }),
  'empire-01',
);
const laterView: PlayerView = { ...view, tick: view.tick + 1 };

const URL = 'ws://localhost:8787';

function run(events: OnlineEvent[], start: OnlineState = INITIAL_ONLINE_STATE): OnlineState {
  return events.reduce(onlineReducer, start);
}

/** Imperium ohne Konto (Altbestand): Beitritt mit Token */
const connect: OnlineEvent = { type: 'connect', request: { url: URL, token: 'geheim' } };
const welcome: OnlineEvent = {
  type: 'message',
  receivedAt: 1_000,
  message: { type: 'WELCOME', playerId: 'empire-01', token: 'geheim', username: null, view, tickIntervalMs: 30_000, msUntilNextTick: 12_000, admin: false, adminEmpires: [], season: { endsAt: null, endedAt: null } },
};
const login: OnlineEvent = { type: 'connect', request: { url: URL, mode: 'login', username: 'Cap', password: 'geheim123' } };
const authOk = (empireId: string | null): OnlineEvent => ({
  type: 'message',
  receivedAt: 0,
  message: { type: 'AUTH_OK', username: 'Cap', session: 'sitzung', empireId, empireName: empireId ? 'Ich' : null },
});
const accountWelcome: OnlineEvent = {
  type: 'message',
  receivedAt: 1_000,
  message: { type: 'WELCOME', playerId: 'empire-01', username: 'Cap', view, tickIntervalMs: 30_000, msUntilNextTick: 12_000, admin: false, adminEmpires: [], season: { endsAt: null, endedAt: null } },
};

describe('onlineReducer', () => {
  it('Beitritt: connecting → joined mit Sicht, Token und lokalem Tick-Zeitpunkt', () => {
    const s = run([connect]);
    expect(s.phase).toBe('connecting');
    const joined = onlineReducer(s, welcome);
    expect(joined).toMatchObject({
      phase: 'joined',
      token: 'geheim',
      playerId: 'empire-01',
      view,
      tickIntervalMs: 30_000,
      nextTickAt: 13_000,
      error: null,
    });
  });

  it('übernimmt neue Sichten aus Tick- und Zustandsnachrichten', () => {
    const s = run([
      connect,
      welcome,
      { type: 'message', receivedAt: 50_000, message: { type: 'TICK_UPDATE', view: laterView, msUntilNextTick: 30_000, adminEmpires: ['empire-02'] } },
    ]);
    expect(s.view).toBe(laterView);
    expect(s.nextTickAt).toBe(80_000);
    // Phase 86: Admin-Imperien kommen mit jeder Zustandsnachricht
    expect(s.adminEmpires).toEqual(['empire-02']);
    const updated = run([{ type: 'message', receivedAt: 0, message: { type: 'STATE_UPDATE', view, adminEmpires: [] } }], s);
    expect(updated.view).toBe(view);
    expect(updated.adminEmpires).toEqual([]);
  });

  it('hängt neue Messpunkte an den vorhandenen Verlauf an, sonst gilt der ganze aus der Nachricht (Phase 167)', () => {
    const point = (points: number) => ({ points, rank: 1, quadrants: 1, credits: 0, titanium: 0 });
    const withHistory = (...points: number[]): PlayerView => ({ ...view, self: { ...view.self, history: points.map(point) } });
    const update = (v: PlayerView, tail?: true): OnlineEvent => ({ type: 'message', receivedAt: 0, message: { type: 'STATE_UPDATE', view: v, adminEmpires: [], ...(tail ? { historyTail: tail } : {}) } });
    const joined = run([connect, welcome, update(withHistory(1, 2))]);
    expect(run([update(withHistory(3), true)], joined).view!.self.history.map((h) => h.points)).toEqual([1, 2, 3]);
    expect(run([update(withHistory(), true)], joined).view!.self.history).toHaveLength(2);
    expect(run([update(withHistory(7))], joined).view!.self.history.map((h) => h.points)).toEqual([7]);
    const long = run([update(withHistory(...Array.from({ length: EMPIRE_HISTORY_TICKS }, (_, i) => i)))], joined);
    expect(run([update(withHistory(-1), true)], long).view!.self.history).toHaveLength(EMPIRE_HISTORY_TICKS);
  });

  it('Tickdauer geändert: neue Dauer und nächster Tick; Einstellungen nur für Admins (Phase 100)', () => {
    const s = run([
      connect,
      welcome,
      { type: 'message', receivedAt: 5_000, message: { type: 'TICK_TIMING', tickIntervalMs: 60_000, msUntilNextTick: 40_000 } },
    ]);
    expect(s.tickIntervalMs).toBe(60_000);
    expect(s.nextTickAt).toBe(45_000);
    const settings = { settings: [], history: [] };
    expect(run([{ type: 'message', receivedAt: 0, message: { type: 'ADMIN_SETTINGS', settings } }], s).adminSettings).toBeNull();
    const admin = run([connect, { ...welcome, message: { ...(welcome as { message: object }).message, admin: true } } as OnlineEvent]);
    expect(run([{ type: 'message', receivedAt: 0, message: { type: 'ADMIN_SETTINGS', settings } }], admin).adminSettings).toBe(settings);
  });

  it('abgelehnte Aktionen und Protokollfehler im Spiel werden zum Hinweis', () => {
    let s = run([connect, welcome]);
    s = onlineReducer(s, {
      type: 'message',
      receivedAt: 0,
      message: { type: 'ACTION_RESULT', requestId: 1, result: { ok: false, reason: 'INSUFFICIENT_CREDITS' } },
    });
    expect(s.notice).toBe('INSUFFICIENT_CREDITS');
    expect(onlineReducer(s, { type: 'dismissNotice' }).notice).toBeNull();
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'INVALID_MESSAGE' } });
    expect(s).toMatchObject({ phase: 'joined', notice: 'INVALID_MESSAGE' });
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'RATE_LIMITED' } });
    expect(s).toMatchObject({ phase: 'joined', notice: 'RATE_LIMITED' });
    const ok = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ACTION_RESULT', requestId: 2, result: { ok: true } } });
    expect(ok).toBe(s);
  });

  it('abgelehnte Chatnachrichten landen beim Chat, nicht in der Statusleiste', () => {
    let s = run([connect, welcome]);
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'DM_REFUSED' } });
    expect(s.notice).toBeNull();
    expect(s.chatSendError).toEqual({ code: 'DM_REFUSED', seq: 1 });
    // derselbe Fehler noch einmal: neue Nummer, damit der Chat ihn erneut anzeigt
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'DM_REFUSED' } });
    expect(s.chatSendError).toEqual({ code: 'DM_REFUSED', seq: 2 });
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'CHAT_RATE_LIMITED' } });
    expect(s).toMatchObject({ notice: null, chatSendError: { code: 'CHAT_RATE_LIMITED', seq: 3 } });
  });

  it('Fehler beim Beitritt beenden den Versuch', () => {
    const s = run([connect, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'GAME_FULL' } }]);
    expect(s).toMatchObject({ phase: 'failed', error: 'GAME_FULL' });
    const limited = run([connect, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'TOO_MANY_EMPIRES' } }]);
    expect(limited).toMatchObject({ phase: 'failed', error: 'TOO_MANY_EMPIRES' });
    // das anschließende Schließen ändert nichts mehr
    expect(onlineReducer(s, { type: 'socketClosed', code: 1000 })).toBe(s);
  });

  it('Server nicht erreichbar', () => {
    expect(run([connect, { type: 'socketClosed', code: 1006 }])).toMatchObject({ phase: 'failed', error: 'CONNECTION_FAILED' });
  });

  it('Verbindungsabbruch im Spiel → reconnecting mit wachsendem Zähler, Sicht bleibt', () => {
    let s = run([connect, welcome, { type: 'socketClosed', code: 1006 }]);
    expect(s).toMatchObject({ phase: 'reconnecting', retries: 0, view });
    s = onlineReducer(s, { type: 'socketClosed', code: 1006 });
    expect(s.retries).toBe(1);
    s = onlineReducer(s, { ...welcome, message: { ...(welcome as Extract<OnlineEvent, { type: 'message' }>).message, view: laterView } as never });
    expect(s).toMatchObject({ phase: 'joined', retries: 0, view: laterView });
  });

  it('Übernahme durch ein anderes Fenster beendet ohne Wiederverbinden', () => {
    expect(run([connect, welcome, { type: 'socketClosed', code: CLOSE_CODE_REPLACED }])).toMatchObject({
      phase: 'failed',
      error: 'REPLACED',
    });
  });

  it('unbekanntes Token beim Wiederverbinden beendet den Versuch', () => {
    const s = run([
      connect,
      welcome,
      { type: 'socketClosed', code: 1006 },
      { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'UNKNOWN_TOKEN' } },
    ]);
    expect(s).toMatchObject({ phase: 'failed', error: 'UNKNOWN_TOKEN' });
  });

  it('leave setzt alles zurück', () => {
    expect(run([connect, welcome, { type: 'leave' }])).toEqual(INITIAL_ONLINE_STATE);
  });
});

describe('onlineReducer – Konten', () => {
  it('Anmelden mit Imperium: Sitzung ersetzt das Passwort, danach Beitritt', () => {
    let s = run([login, authOk('empire-01')]);
    expect(s).toMatchObject({ phase: 'connecting', session: 'sitzung', username: 'Cap', request: { url: URL, session: 'sitzung' } });
    expect(JSON.stringify(s)).not.toContain('geheim123');
    s = onlineReducer(s, accountWelcome);
    expect(s).toMatchObject({ phase: 'joined', username: 'Cap', token: null, playerId: 'empire-01' });
  });

  it('Anmelden ohne Imperium: wartet auf Gründen oder Übernehmen; Fehler dort beenden nichts', () => {
    let s = run([login, authOk(null)]);
    expect(s.phase).toBe('authenticated');
    s = onlineReducer(s, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'INVALID_NAME' } });
    expect(s).toMatchObject({ phase: 'authenticated', error: 'INVALID_NAME' });
    expect(onlineReducer(s, accountWelcome)).toMatchObject({ phase: 'joined', error: null });
  });

  it('falsches Passwort beendet den Versuch; abgelaufene Sitzung wird verworfen', () => {
    expect(run([login, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'BAD_CREDENTIALS' } }])).toMatchObject({
      phase: 'failed',
      error: 'BAD_CREDENTIALS',
    });
    const resume: OnlineEvent = { type: 'connect', request: { url: URL, session: 'alt' } };
    expect(run([resume, { type: 'message', receivedAt: 0, message: { type: 'ERROR', code: 'SESSION_EXPIRED' } }])).toMatchObject({
      phase: 'failed',
      error: 'SESSION_EXPIRED',
      session: null,
    });
  });

  it('Verbindungsabbruch nach der Anmeldung: mit Sitzung erneut versuchen', () => {
    expect(run([login, authOk(null), { type: 'socketClosed', code: 1006 }])).toMatchObject({ phase: 'reconnecting', session: 'sitzung' });
    const s = run([login, authOk('empire-01'), accountWelcome, { type: 'socketClosed', code: 1006 }]);
    expect(s.phase).toBe('reconnecting');
    // Wiederverbinden: AUTH_OK hält „reconnecting“, bis WELCOME kommt
    expect(onlineReducer(s, authOk('empire-01')).phase).toBe('reconnecting');
  });
});

describe('onlineReducer – Kontoverwaltung', () => {
  it('merkt sich das Ergebnis der letzten Anfrage, ohne die Partie zu stören', () => {
    const s = run([login, authOk('empire-01'), accountWelcome]);
    const next = onlineReducer(s, {
      type: 'message',
      receivedAt: 0,
      message: { type: 'ACCOUNT_RESULT', requestId: 4, request: 'changePassword', result: { ok: false, code: 'BAD_CREDENTIALS' } },
    });
    expect(next).toMatchObject({ phase: 'joined', notice: null, accountResult: { requestId: 4, request: 'changePassword', result: { ok: false, code: 'BAD_CREDENTIALS' } } });
  });

  it('Konto gelöscht (hier oder auf anderem Gerät): zurück zum Start mit Hinweis, kein Wiederverbinden', () => {
    const s = run([login, authOk('empire-01'), accountWelcome]);
    expect(onlineReducer(s, { type: 'leave', error: 'ACCOUNT_DELETED' })).toEqual({ ...INITIAL_ONLINE_STATE, error: 'ACCOUNT_DELETED' });
    expect(onlineReducer(s, { type: 'socketClosed', code: CLOSE_CODE_ACCOUNT_DELETED })).toEqual({ ...INITIAL_ONLINE_STATE, error: 'ACCOUNT_DELETED' });
  });

  it('Dateiname des Datenexports', () => {
    expect(exportFileName('Cap', Date.UTC(2026, 11, 6, 23, 59))).toBe('quadrant-reign-Cap-2026-12-06.json');
  });
});

describe('openingMessage und joinMessage', () => {
  it('Anmelden mit Passwort, mit Sitzung, sonst Token', () => {
    expect(openingMessage(run([login]))).toEqual({
      type: 'AUTH',
      protocol: PROTOCOL_VERSION,
      mode: 'login',
      username: 'Cap',
      password: 'geheim123',
    });
    expect(openingMessage(run([login, authOk('empire-01')]))).toEqual({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session: 'sitzung' });
    expect(openingMessage(run([{ type: 'connect', request: { url: URL, session: 's' } }]))).toMatchObject({ mode: 'session', session: 's' });
    expect(openingMessage(run([connect]))).toEqual({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', token: 'geheim', keepsHistory: true });
    expect(openingMessage(INITIAL_ONLINE_STATE)).toBeNull();
  });

  it('Beitritt: übernehmen, gründen oder per Token', () => {
    expect(joinMessage({})).toEqual({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', keepsHistory: true });
    expect(joinMessage({ name: 'Reich', race: 'nyxari' })).toEqual({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Reich', race: 'nyxari', keepsHistory: true });
    expect(joinMessage({ token: 't' })).toMatchObject({ token: 't' });
  });
});

describe('gespeicherter Zugang', () => {
  it('Speichern, Laden, Löschen', () => {
    const storage = memoryStorage();
    expect(loadOnlineRecord(storage)).toBeNull();
    const record = { url: URL, active: true, session: 's', username: 'Cap', token: null, playerId: null, name: 'Ich' };
    saveOnlineRecord(storage, record);
    expect(loadOnlineRecord(storage)).toEqual(record);
    // Format vor Phase 24 (nur Token) wird weiter gelesen
    storage.setItem(ONLINE_KEY, JSON.stringify({ url: URL, token: 't', playerId: 'empire-04', name: 'Alt', active: true }));
    expect(loadOnlineRecord(storage)).toEqual({ url: URL, active: true, session: null, username: null, token: 't', playerId: 'empire-04', name: 'Alt' });
    clearOnlineRecord(storage);
    expect(loadOnlineRecord(storage)).toBeNull();
  });

  it('Vertrag (Phase 165): Format von 0.113.0 bleibt lesbar, Felder neuerer Fassungen bleiben stehen', () => {
    const storage = memoryStorage();
    // Dieses Beispiel nie ändern: Welten mit älterer Oberfläche lesen und schreiben genau diese Felder
    const V1 = { url: 'wss://game.example/w/vega', active: true, session: 's', username: 'Cap', token: null, playerId: 'empire-04', name: 'Liga' };
    storage.setItem('quadrant-reign.online', JSON.stringify({ ...V1, later: { a: 1 } }));
    expect(loadOnlineRecord(storage)).toEqual(V1);
    saveOnlineRecord(storage, { ...V1, url: 'wss://game.example' });
    expect(JSON.parse(storage.getItem('quadrant-reign.online')!)).toEqual({ ...V1, url: 'wss://game.example', later: { a: 1 } });
    // Neue Anmeldung: nichts von der alten Sitzung übernehmen
    saveOnlineRecord(storage, { ...V1, session: 'neu' });
    expect(JSON.parse(storage.getItem('quadrant-reign.online')!)).toEqual({ ...V1, session: 'neu' });
  });

  it('defekte oder unvollständige Daten gelten als nicht vorhanden', () => {
    const storage = memoryStorage();
    storage.setItem(ONLINE_KEY, '{kaputt');
    expect(loadOnlineRecord(storage)).toBeNull();
    storage.setItem(ONLINE_KEY, JSON.stringify({ url: URL, token: 5 }));
    expect(loadOnlineRecord(storage)).toBeNull();
    storage.setItem(ONLINE_KEY, JSON.stringify({ url: URL, active: true, session: 's' }));
    expect(loadOnlineRecord(storage)).toBeNull();
  });
});

describe('Hilfsfunktionen', () => {
  it('reconnectDelayMs wächst exponentiell bis 10 s', () => {
    expect([0, 1, 2, 3, 4, 10].map(reconnectDelayMs)).toEqual([1_000, 2_000, 4_000, 8_000, 10_000, 10_000]);
  });

  it('defaultServerUrl nutzt Build-Variable oder den aktuellen Host', () => {
    expect(defaultServerUrl({ VITE_GAME_SERVER_URL: 'wss://spiel.example' }, 'x')).toBe('wss://spiel.example');
    expect(defaultServerUrl({}, '192.168.0.5')).toBe('ws://192.168.0.5:8787');
    expect(defaultServerUrl({}, undefined)).toBe('ws://localhost:8787');
    expect(defaultServerUrl({}, 'spiel.example', 'https:')).toBe('wss://spiel.example:8787');
    expect(defaultServerUrl({}, 'spiel.example', 'http:')).toBe('ws://spiel.example:8787');
  });

});

describe('onlineReducer – Admin', () => {
  const adminView: AdminView = { tick: 3, empires: [], incomingFleets: [] };
  const msg = (message: ServerMessage): OnlineEvent => ({ type: 'message', message, receivedAt: 2_000 });
  const adminWelcome = msg({ ...(welcome as Extract<OnlineEvent, { type: 'message' }>).message, admin: true } as ServerMessage);

  const log: AdminLogEntry[] = [
    { id: 1, at: 5, tick: 2, adminId: 'empire-04', adminName: 'Cap', targetId: 'empire-05', targetName: 'Test', fields: [{ field: 'quadrants', before: 597, after: 1597 }] },
  ];

  const accounts = { 'empire-04': 'cap_konto' };

  it('Admin-Recht kommt aus WELCOME, Übersicht, Protokoll und Ergebnis aus eigenen Nachrichten', () => {
    let s = run([connect, adminWelcome]);
    expect(s).toMatchObject({ admin: true, adminView: null, adminLog: [], adminEmpireAccounts: {}, adminResult: null });
    s = onlineReducer(s, msg({ type: 'ADMIN_STATE', admin: adminView, log, accounts }));
    expect(s.adminView).toBe(adminView);
    expect(s.adminEmpireAccounts).toBe(accounts);
    expect(s.adminLog).toBe(log);
    s = onlineReducer(s, msg({ type: 'ADMIN_RESULT', requestId: 4, result: { ok: false, reason: 'NO_CHANGES' } }));
    expect(s.adminResult).toEqual({ requestId: 4, result: { ok: false, reason: 'NO_CHANGES' } });
    // Wiederverbinden behält die Übersicht bis zur neuen
    expect(onlineReducer(s, adminWelcome).adminView).toBe(adminView);
  });

  it('ohne Admin-Recht wird eine Übersicht ignoriert und beim Wiederverbinden verworfen', () => {
    let s = run([connect, welcome, msg({ type: 'ADMIN_STATE', admin: adminView, log, accounts })]);
    expect(s).toMatchObject({ admin: false, adminView: null, adminLog: [] });
    expect(s.adminEmpireAccounts).toEqual({});
    s = run([adminWelcome, msg({ type: 'ADMIN_STATE', admin: adminView, log, accounts }), welcome], s);
    expect(s).toMatchObject({ admin: false, adminView: null, adminLog: [] });
    expect(s.adminEmpireAccounts).toEqual({});
  });

  it('Antwort auf eine Abfrage des Protokolls der Angriffe: nur für Admins, beim Verlust des Rechts verworfen', () => {
    const page = msg({ type: 'ADMIN_HOSTILE_LOG', requestId: 9, entries: [], hasMore: true });
    let s = run([connect, adminWelcome, page]);
    expect(s.adminHostile).toEqual({ requestId: 9, entries: [], hasMore: true });
    s = onlineReducer(s, welcome);
    expect(s.adminHostile).toBeNull();
    expect(run([connect, welcome, page]).adminHostile).toBeNull();
  });

  it('Antworten der Season-Ansicht: nur für Admins, beim Verlust des Rechts verworfen (Phase 70)', () => {
    const current = { matchId: 'm', tick: 1, tickSeconds: 60, tickChanged: false, version: 'x', empires: 2, humans: 1, samples: 0, lastSampleTick: null, archivedAt: null };
    const overview = msg({ type: 'ADMIN_SEASONS', requestId: 1, available: true, current, seasons: [] });
    const detail = msg({ type: 'ADMIN_SEASON', requestId: 2, matchId: 'm', live: true, season: null, standings: [], races: [], series: [] });
    const archived = msg({ type: 'ADMIN_SEASON_ARCHIVED', requestId: 3, season: null });
    let s = run([connect, adminWelcome, overview, detail, archived]);
    expect(s.adminSeasons).toEqual({ requestId: 1, available: true, current, seasons: [] });
    expect(s.adminSeason).toEqual({ requestId: 2, matchId: 'm', live: true, season: null, standings: [], races: [], series: [] });
    expect(s.adminSeasonArchived).toEqual({ requestId: 3, season: null });
    s = onlineReducer(s, welcome);
    expect(s).toMatchObject({ adminSeasons: null, adminSeason: null, adminSeasonArchived: null });
    expect(run([connect, welcome, overview, detail, archived])).toMatchObject({ adminSeasons: null, adminSeason: null, adminSeasonArchived: null });
  });

  it('Seite aus dem Berichtsarchiv: für alle Spieler, beim neuen Beitritt verworfen (Phase 66)', () => {
    const page = msg({ type: 'REPORTS_PAGE', requestId: 4, events: [], hasMore: false, available: true });
    let s = run([connect, welcome, page]);
    expect(s.reportsPages).toEqual([{ requestId: 4, events: [], hasMore: false, available: true }]);
    // mehrere Antworten bleiben (Liste und Verlauf gleichzeitig), höchstens REPORT_PAGES_KEPT
    for (let i = 0; i < REPORT_PAGES_KEPT + 2; i++) s = onlineReducer(s, msg({ type: 'REPORTS_PAGE', requestId: 10 + i, events: [], hasMore: false, available: true }));
    expect(s.reportsPages).toHaveLength(REPORT_PAGES_KEPT);
    expect(s.reportsPages.at(-1)!.requestId).toBe(11 + REPORT_PAGES_KEPT);
    s = onlineReducer(s, welcome);
    expect(s.reportsPages).toEqual([]);
  });
});

describe('fester Spielserver', () => {
  const record = { url: 'wss://alt.trycloudflare.com', active: true, session: 's', username: 'Cap', token: null, playerId: 'empire-04', name: 'Liga' };

  it('Serverwahl nur mit VITE_SERVER_SELECTION=true', () => {
    expect(serverSelectionEnabled({})).toBe(false);
    expect(serverSelectionEnabled({ VITE_SERVER_SELECTION: 'false' })).toBe(false);
    expect(serverSelectionEnabled({ VITE_SERVER_SELECTION: 'true' })).toBe(true);
  });

  it('gespeicherte Anmeldung bei einem anderen Server wird ohne Serverwahl verworfen', () => {
    expect(recordForServer(record, 'wss://5-222-85-223.sslip.io')).toBeNull();
    expect(recordForServer({ ...record, url: 'wss://5-222-85-223.sslip.io' }, 'wss://5-222-85-223.sslip.io')?.username).toBe('Cap');
    // mit Serverwahl bleibt jede Anmeldung
    expect(recordForServer(record, null)).toBe(record);
    expect(recordForServer(null, 'wss://5-222-85-223.sslip.io')).toBeNull();
  });

  it('eine Anmeldung in einer anderen Welt desselben Servers bleibt (Phase 153)', () => {
    const vega = { ...record, url: 'wss://5-222-85-223.sslip.io/w/vega' };
    expect(recordForServer(vega, 'wss://5-222-85-223.sslip.io')).toBe(vega);
    expect(recordForServer({ ...record, url: 'ws://5-222-85-223.sslip.io/w/vega' }, 'wss://5-222-85-223.sslip.io')).toBeNull();
  });
});
