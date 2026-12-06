import { describe, expect, it } from 'vitest';
import { CLOSE_CODE_REPLACED, createInitialState, getPlayerView, PROTOCOL_VERSION, type AdminLogEntry, type AdminView, type PlayerView, type ServerMessage } from '@quadrant-reign/game-core';
import {
  clearOnlineRecord,
  defaultServerUrl,
  INITIAL_ONLINE_STATE,
  joinMessage,
  loadOnlineRecord,
  ONLINE_KEY,
  onlineReducer,
  reconnectDelayMs,
  saveOnlineRecord,
  type OnlineEvent,
  type OnlineState,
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

const connect: OnlineEvent = { type: 'connect', request: { url: URL, name: 'Ich', race: 'terran' } };
const welcome: OnlineEvent = {
  type: 'message',
  receivedAt: 1_000,
  message: { type: 'WELCOME', playerId: 'empire-01', token: 'geheim', view, tickIntervalMs: 30_000, msUntilNextTick: 12_000, admin: false },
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
      { type: 'message', receivedAt: 50_000, message: { type: 'TICK_UPDATE', view: laterView, msUntilNextTick: 30_000 } },
    ]);
    expect(s.view).toBe(laterView);
    expect(s.nextTickAt).toBe(80_000);
    expect(run([{ type: 'message', receivedAt: 0, message: { type: 'STATE_UPDATE', view } }], s).view).toBe(view);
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

describe('joinMessage', () => {
  it('neuer Beitritt mit Name und Rasse', () => {
    expect(joinMessage(run([connect]))).toEqual({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Ich', race: 'terran' });
  });

  it('nach dem Beitritt und beim Fortsetzen mit Token', () => {
    expect(joinMessage(run([connect, welcome]))).toMatchObject({ token: 'geheim' });
    expect(joinMessage(run([{ type: 'connect', request: { url: URL, token: 'alt' } }]))).toMatchObject({ token: 'alt' });
  });

  it('ohne Anfrage keine Nachricht', () => {
    expect(joinMessage(INITIAL_ONLINE_STATE)).toBeNull();
  });
});

describe('gespeicherter Zugang', () => {
  it('Speichern, Laden, Löschen', () => {
    const storage = memoryStorage();
    expect(loadOnlineRecord(storage)).toBeNull();
    const record = { url: URL, token: 't', playerId: 'empire-04', name: 'Ich', active: true };
    saveOnlineRecord(storage, record);
    expect(loadOnlineRecord(storage)).toEqual(record);
    clearOnlineRecord(storage);
    expect(loadOnlineRecord(storage)).toBeNull();
  });

  it('defekte oder unvollständige Daten gelten als nicht vorhanden', () => {
    const storage = memoryStorage();
    storage.setItem(ONLINE_KEY, '{kaputt');
    expect(loadOnlineRecord(storage)).toBeNull();
    storage.setItem(ONLINE_KEY, JSON.stringify({ url: URL, token: 5 }));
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
  const adminView: AdminView = { tick: 3, empires: [] };
  const msg = (message: ServerMessage): OnlineEvent => ({ type: 'message', message, receivedAt: 2_000 });
  const adminWelcome = msg({ ...(welcome as Extract<OnlineEvent, { type: 'message' }>).message, admin: true } as ServerMessage);

  const log: AdminLogEntry[] = [
    { id: 1, at: 5, tick: 2, adminId: 'empire-04', adminName: 'Cap', targetId: 'empire-05', targetName: 'Test', fields: [{ field: 'quadrants', before: 597, after: 1597 }] },
  ];

  it('Admin-Recht kommt aus WELCOME, Übersicht, Protokoll und Ergebnis aus eigenen Nachrichten', () => {
    let s = run([connect, adminWelcome]);
    expect(s).toMatchObject({ admin: true, adminView: null, adminLog: [], adminResult: null });
    s = onlineReducer(s, msg({ type: 'ADMIN_STATE', admin: adminView, log }));
    expect(s.adminView).toBe(adminView);
    expect(s.adminLog).toBe(log);
    s = onlineReducer(s, msg({ type: 'ADMIN_RESULT', requestId: 4, result: { ok: false, reason: 'NO_CHANGES' } }));
    expect(s.adminResult).toEqual({ requestId: 4, result: { ok: false, reason: 'NO_CHANGES' } });
    // Wiederverbinden behält die Übersicht bis zur neuen
    expect(onlineReducer(s, adminWelcome).adminView).toBe(adminView);
  });

  it('ohne Admin-Recht wird eine Übersicht ignoriert und beim Wiederverbinden verworfen', () => {
    let s = run([connect, welcome, msg({ type: 'ADMIN_STATE', admin: adminView, log })]);
    expect(s).toMatchObject({ admin: false, adminView: null, adminLog: [] });
    s = run([adminWelcome, msg({ type: 'ADMIN_STATE', admin: adminView, log }), welcome], s);
    expect(s).toMatchObject({ admin: false, adminView: null, adminLog: [] });
  });
});
