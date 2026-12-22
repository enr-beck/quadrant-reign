import { describe, expect, it } from 'vitest';
import { parseClientMessage, type PublicSeason } from '@quadrant-reign/game-core';
import type { SocketLike } from '../src/game/feedback';
import { fetchSeasonsInfo } from '../src/game/seasonsInfo';

/** Steuerbarer Socket: Test löst open/message/close selbst aus. */
function fakeSocket() {
  const sent: string[] = [];
  let closed = false;
  const socket: SocketLike = {
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send: (d) => void sent.push(d),
    close: () => {
      closed = true;
    },
  };
  return { socket, sent, isClosed: () => closed };
}

const current: PublicSeason = { startedAt: 1, endedAt: null, plannedEndAt: null, tick: 7, tickSeconds: 900, tickChanged: false, humans: 3, empires: 53, standings: [] };

describe('Season-Übersicht der Startseite (Phase 88)', () => {
  it('fragt nach dem Öffnen ab, liefert die Antwort und schließt', async () => {
    const f = fakeSocket();
    let url = '';
    const p = fetchSeasonsInfo('ws://server', { createSocket: (u) => ((url = u), f.socket) });
    f.socket.onopen!();
    const query = JSON.parse(f.sent[0]!) as unknown;
    // die Anfrage besteht die Prüfung des Servers
    expect(parseClientMessage(query)).toEqual({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    f.socket.onmessage!({ data: 'kein json' });
    f.socket.onmessage!({ data: JSON.stringify({ type: 'SEASONS_INFO', requestId: 1, current, past: [] }) });
    // ein Server ohne Weltkonfiguration (oder älter als Phase 153): keine Welten
    await expect(p).resolves.toEqual({ ok: true, current, past: [], world: null, worlds: [], serverVersion: null });
    expect(url).toBe('ws://server');
    expect(f.isClosed()).toBe(true);
  });

  it('liefert die Welten des Servers mit (Phase 153)', async () => {
    const f = fakeSocket();
    const p = fetchSeasonsInfo('ws://server', { createSocket: () => f.socket });
    f.socket.onopen!();
    const worlds = [
      { id: 'vega', name: 'Vega', path: '/w/vega' },
      { id: 'prisma', name: 'Prisma', path: '/' },
    ];
    f.socket.onmessage!({ data: JSON.stringify({ type: 'SEASONS_INFO', requestId: 1, current, past: [], world: worlds[1], worlds }) });
    await expect(p).resolves.toEqual({ ok: true, current, past: [], world: worlds[1], worlds, serverVersion: null });
  });

  it('liefert die Version des Servers der Welt; „unknown“ zählt als keine Angabe (Phase 157)', async () => {
    for (const [sent, expected] of [['0.111.0', '0.111.0'], ['unknown', null], [5, null]] as const) {
      const f = fakeSocket();
      const p = fetchSeasonsInfo('ws://server', { createSocket: () => f.socket });
      f.socket.onopen!();
      f.socket.onmessage!({ data: JSON.stringify({ type: 'SEASONS_INFO', requestId: 1, current, past: [], serverVersion: sent }) });
      await expect(p).resolves.toMatchObject({ ok: true, serverVersion: expected });
    }
  });

  it('fragt mit Sitzung auch nach dem Imperium des Kontos (Phase 153)', async () => {
    for (const [answer, empire] of [['Weltenbummler', 'Weltenbummler'], [null, null], [undefined, null]] as const) {
      const f = fakeSocket();
      const p = fetchSeasonsInfo('ws://server', { createSocket: () => f.socket, session: 'geheim' });
      f.socket.onopen!();
      expect(parseClientMessage(JSON.parse(f.sent[0]!) as unknown)).toEqual({ type: 'SEASONS_INFO_QUERY', requestId: 1, session: 'geheim' });
      f.socket.onmessage!({ data: JSON.stringify({ type: 'SEASONS_INFO', requestId: 1, current, past: [], world: null, worlds: [], empire: answer }) });
      await expect(p).resolves.toMatchObject({ ok: true, empire });
    }
  });

  it('Fehler, Verbindungsabbruch und Zeitüberschreitung: ok false', async () => {
    const a = fakeSocket();
    const pa = fetchSeasonsInfo('ws://server', { createSocket: () => a.socket });
    a.socket.onmessage!({ data: JSON.stringify({ type: 'ERROR', code: 'VERSION_MISMATCH' }) });
    await expect(pa).resolves.toEqual({ ok: false });

    const b = fakeSocket();
    const pb = fetchSeasonsInfo('ws://server', { createSocket: () => b.socket });
    b.socket.onclose!();
    await expect(pb).resolves.toEqual({ ok: false });

    const c = fakeSocket();
    await expect(fetchSeasonsInfo('ws://server', { createSocket: () => c.socket, timeoutMs: 5 })).resolves.toEqual({ ok: false });
    expect(c.isClosed()).toBe(true);

    await expect(
      fetchSeasonsInfo('ws://server', {
        createSocket: () => {
          throw new Error('ungültige Adresse');
        },
      }),
    ).resolves.toEqual({ ok: false });
  });
});
