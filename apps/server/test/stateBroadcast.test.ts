import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmpireId, PlayerView, ServerMessage } from '@quadrant-reign/game-core';
import type { WebSocket } from 'ws';
import type { Connection } from '../src/handlers/context';
import { sendText, StateBroadcaster } from '../src/handlers/stateBroadcast';
import { DEFAULT_SECURITY } from '../src/security';

// Verteilen der Spielersichten (Phase 167): gebündelt, nur bei Änderungen und mit Rücksicht auf langsame Clients
const { stateBroadcastMs, stateSkipBytes, maxBufferedBytes } = DEFAULT_SECURITY;

class FakeSocket {
  readonly OPEN = 1;
  readyState = 1;
  bufferedAmount = 0;
  messages: ServerMessage[] = [];
  /** nimmt nichts ab: Gesendetes bleibt im Speicher des Servers */
  stuck = false;
  send(text: string): void {
    this.messages.push(JSON.parse(text) as ServerMessage);
    if (this.stuck) this.bufferedAmount += text.length;
  }
  terminate(): void {
    this.readyState = 3;
  }
  types(): string[] {
    return this.messages.splice(0).map((m) => m.type);
  }
}

describe('StateBroadcaster', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup() {
    const clients = new Map<WebSocket, Connection>();
    const views: Record<EmpireId, unknown> = { a: { gold: 1, self: { history: [] } }, b: { gold: 1 }, admin: { gold: 1 } };
    const overview = { log: 0 };
    const add = (empireId: EmpireId) => {
      const socket = new FakeSocket();
      clients.set(socket as unknown as WebSocket, { empireId } as Connection);
      return socket;
    };
    const sockets = { a: add('a'), b: add('b'), admin: add('admin') };
    const state = new StateBroadcaster({
      clients,
      view: (id) => views[id] as PlayerView,
      adminEmpires: () => [],
      adminMessage: () => ({ type: 'ADMIN_STATE', ...overview }) as unknown as ServerMessage,
      isAdmin: (conn) => conn.empireId === 'admin',
      msUntilNextTick: () => 500,
      security: DEFAULT_SECURITY,
      log: () => {},
    });
    const changed = (socket?: FakeSocket) => state.changed(socket as unknown as WebSocket | undefined);
    state.tick(1000);
    for (const socket of Object.values(sockets)) socket.types();
    state.sendAdmin();
    sockets.admin.types();
    return { state, clients, views, overview, changed, ...sockets };
  }

  it('der Handelnde sofort, die anderen gebündelt nach höchstens einer Sekunde und nur bei Änderungen', () => {
    const { views, changed, a, b } = setup();
    for (let gold = 2; gold <= 6; gold++) {
      views.a = { gold };
      views.b = { enemyGold: gold };
      changed(a);
    }
    expect(a.types()).toEqual(Array(5).fill('STATE_UPDATE'));
    expect(b.types()).toEqual([]);
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(b.messages).toMatchObject([{ type: 'STATE_UPDATE', view: { enemyGold: 6 }, adminEmpires: [] }]);
    b.types();
    // der Handelnde kennt den Stand schon
    expect(a.types()).toEqual([]);
    // für b hat sich nichts geändert
    views.a = { gold: 7 };
    changed(a);
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(a.types()).toEqual(['STATE_UPDATE']);
    expect(b.types()).toEqual([]);
    expect(stateBroadcastMs).toBeLessThanOrEqual(1000);
  });

  it('die Übersicht der Admins ebenso gebündelt; ein handelnder Admin bekommt sie sofort', () => {
    const { overview, changed, a, admin } = setup();
    overview.log = 1;
    changed(a);
    expect(admin.types()).toEqual([]);
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(admin.types()).toEqual(['ADMIN_STATE']);
    overview.log = 2;
    changed(admin);
    expect(admin.types()).toEqual(['STATE_UPDATE', 'ADMIN_STATE']);
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(admin.types()).toEqual([]);
  });

  it('ein Tick geht immer an alle und erledigt Ausstehendes', () => {
    const { state, views, changed, a, b } = setup();
    views.b = { gold: 2 };
    changed(a);
    state.tick(1000);
    expect(b.messages).toMatchObject([{ type: 'TICK_UPDATE', msUntilNextTick: 1000, view: { gold: 2 } }]);
    b.types();
    vi.advanceTimersByTime(10 * stateBroadcastMs);
    expect(b.types()).toEqual([]);
  });

  it('ein Client, der nichts abnimmt, bekommt keine weiteren Sichten; danach die aktuelle samt verpasstem Tick', () => {
    const { state, views, changed, a, b } = setup();
    b.stuck = true;
    b.bufferedAmount = stateSkipBytes + 1;
    for (let gold = 2; gold < 50; gold++) {
      views.b = { gold };
      changed(a);
      state.tick(1000);
      vi.advanceTimersByTime(stateBroadcastMs);
    }
    expect(b.types()).toEqual([]);
    b.stuck = false;
    b.bufferedAmount = 0;
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(b.messages).toMatchObject([{ type: 'TICK_UPDATE', msUntilNextTick: 500, view: { gold: 49 } }]);
  });

  it('auch ein Handelnder, der gerade nichts abnimmt, bekommt seine Sicht später', () => {
    const { changed, a } = setup();
    a.bufferedAmount = stateSkipBytes + 1;
    changed(a);
    expect(a.types()).toEqual([]);
    a.bufferedAmount = 0;
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(a.types()).toEqual(['STATE_UPDATE']);
  });

  it('wer den Verlauf selbst führt, bekommt nur neue Messpunkte, die übrigen weiter alles (Phase 167)', () => {
    const { state, views, clients, changed, a, b } = setup();
    const point = (points: number) => ({ points });
    const show = (history: unknown[], gold = 1) => (views.a = views.b = { gold, self: { history } });
    [...clients.values()][0]!.keepsHistory = true;
    let history = [point(1), point(2)];
    show(history);
    state.tick(1);
    // noch nichts bekannt: alles
    expect(a.messages[0]).toMatchObject({ view: { self: { history } } });
    expect(a.messages[0]).not.toHaveProperty('historyTail');
    a.types();
    // älteste fällt weg, neue kommt dazu
    history = [...history.slice(1), point(3)];
    show(history);
    state.tick(1);
    expect(a.messages).toMatchObject([{ type: 'TICK_UPDATE', historyTail: true, view: { gold: 1, self: { history: [point(3)] } } }]);
    expect(b.messages.at(-1)).toMatchObject({ view: { self: { history } } });
    expect(b.messages.at(-1)).not.toHaveProperty('historyTail');
    a.types();
    // ohne Änderung nichts, auch nicht wegen des zuletzt mitgeschickten Messpunkts
    changed();
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(a.types()).toEqual([]);
    show(history, 2);
    changed();
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(a.messages).toMatchObject([{ type: 'STATE_UPDATE', historyTail: true, view: { gold: 2, self: { history: [] } } }]);
    a.types();
    // Verpasstes holt die nächste Sicht nach
    a.bufferedAmount = stateSkipBytes + 1;
    for (const p of [4, 5]) {
      history = [...history, point(p)];
      show(history, 2);
      state.tick(1);
    }
    a.bufferedAmount = 0;
    vi.advanceTimersByTime(stateBroadcastMs);
    expect(a.messages).toMatchObject([{ historyTail: true, view: { self: { history: [point(4), point(5)] } } }]);
    a.types();
    // ganz anderer Verlauf: wieder alles
    show([point(9)]);
    state.tick(1);
    expect(a.messages[0]).not.toHaveProperty('historyTail');
  });

  it('nach dem Schließen kommt nichts mehr', () => {
    const { state, views, changed, b } = setup();
    views.b = { gold: 2 };
    changed();
    state.close();
    vi.advanceTimersByTime(10 * stateBroadcastMs);
    expect(b.types()).toEqual([]);
  });
});

describe('sendText', () => {
  it('trennt einen Client, bei dem sich zu viel staut', () => {
    const socket = new FakeSocket();
    socket.stuck = true;
    const lines: string[] = [];
    const chat = JSON.stringify({ type: 'CHAT_MESSAGE', text: 'x'.repeat(500_000) });
    for (let i = 0; i < 100; i++) sendText(socket as unknown as WebSocket, chat, maxBufferedBytes, (line) => lines.push(line));
    expect(socket.readyState).not.toBe(socket.OPEN);
    expect(socket.bufferedAmount).toBeLessThanOrEqual(maxBufferedBytes + chat.length);
    expect(lines).toHaveLength(1);
  });
});
