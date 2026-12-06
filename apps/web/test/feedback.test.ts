import { describe, expect, it } from 'vitest';
import { createInitialState, getPlayerView, parseClientMessage } from '@quadrant-reign/game-core';
import { feedbackContext, feedbackMessage, NARROW_SCREEN_PX, sendFeedbackOnce, type SocketLike } from '../src/game/feedback';
import { INITIAL_ONLINE_STATE, onlineReducer, type OnlineState } from '../src/game/online';

const state = createInitialState({ seed: 1, players: [{ name: 'Test', race: 'lumen', isAI: false }] });
const view = getPlayerView(state, Object.keys(state.empires)[0]!);

describe('Feedback-Kontext', () => {
  it('mit Partie: Tick, Rasse, Reiter', () => {
    const c = feedbackContext({ version: '0.28.0', online: true, language: 'de', view, tab: 'market', width: 1280 });
    expect(c).toEqual({ version: '0.28.0', mode: 'online', language: 'de', tick: view.tick, race: 'lumen', view: 'market', screen: 'wide' });
  });

  it('Startbildschirm: ohne Partie, schmaler Bildschirm', () => {
    const c = feedbackContext({ version: '0.28.0', online: false, language: 'en', view: null, tab: null, width: NARROW_SCREEN_PX - 1 });
    expect(c).toMatchObject({ mode: 'single', tick: null, race: null, view: null, screen: 'narrow' });
  });

  it('die Nachricht besteht die Prüfung des Servers', () => {
    const c = feedbackContext({ version: '0.28.0', online: false, language: 'de', view, tab: 'overview', width: 400 });
    const msg = feedbackMessage(7, { kind: 'bug', text: 'Knopf fehlt' }, c);
    expect(parseClientMessage(JSON.parse(JSON.stringify(msg)))).toEqual(msg);
  });
});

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

describe('Feedback ohne Online-Partie', () => {
  const context = feedbackContext({ version: '0.28.0', online: false, language: 'de', view: null, tab: null, width: 1000 });
  const draft = { kind: 'idea' as const, text: 'Mehr Rassen' };

  it('schickt nach dem Öffnen und schließt nach der Antwort', async () => {
    const f = fakeSocket();
    let url = '';
    const p = sendFeedbackOnce('ws://server', draft, context, { createSocket: (u) => ((url = u), f.socket) });
    f.socket.onopen!();
    expect(JSON.parse(f.sent[0]!)).toMatchObject({ type: 'FEEDBACK', kind: 'idea', text: 'Mehr Rassen' });
    f.socket.onmessage!({ data: JSON.stringify({ type: 'FEEDBACK_RESULT', requestId: 1, result: { ok: true } }) });
    await expect(p).resolves.toEqual({ ok: true });
    expect(url).toBe('ws://server');
    expect(f.isClosed()).toBe(true);
  });

  it('Ablehnung des Servers kommt mit Code zurück', async () => {
    const f = fakeSocket();
    const p = sendFeedbackOnce('ws://server', draft, context, { createSocket: () => f.socket });
    f.socket.onopen!();
    f.socket.onmessage!({ data: 'kein json' });
    f.socket.onmessage!({ data: JSON.stringify({ type: 'FEEDBACK_RESULT', requestId: 1, result: { ok: false, code: 'FEEDBACK_RATE_LIMITED' } }) });
    await expect(p).resolves.toEqual({ ok: false, code: 'FEEDBACK_RATE_LIMITED' });
  });

  it('Fehler-Nachricht, Verbindungsabbruch und Zeitüberschreitung', async () => {
    const a = fakeSocket();
    const pa = sendFeedbackOnce('ws://server', draft, context, { createSocket: () => a.socket });
    a.socket.onmessage!({ data: JSON.stringify({ type: 'ERROR', code: 'VERSION_MISMATCH' }) });
    await expect(pa).resolves.toEqual({ ok: false, code: 'VERSION_MISMATCH' });

    const b = fakeSocket();
    const pb = sendFeedbackOnce('ws://server', draft, context, { createSocket: () => b.socket });
    b.socket.onclose!();
    await expect(pb).resolves.toEqual({ ok: false, code: 'CONNECTION_FAILED' });

    const c = fakeSocket();
    const pc = sendFeedbackOnce('ws://server', draft, context, { createSocket: () => c.socket, timeoutMs: 5 });
    await expect(pc).resolves.toEqual({ ok: false, code: 'CONNECTION_FAILED' });
    expect(c.isClosed()).toBe(true);

    const pd = sendFeedbackOnce('kaputt', draft, context, {
      createSocket: () => {
        throw new Error('bad url');
      },
    });
    await expect(pd).resolves.toEqual({ ok: false, code: 'CONNECTION_FAILED' });
  });
});

describe('Reducer: Feedback-Nachrichten', () => {
  const entry = {
    id: 3,
    at: 1,
    kind: 'bug' as const,
    text: 'x',
    context: { version: '0.28.0', mode: 'online' as const, language: 'de', tick: 1, race: null, view: null, screen: 'wide' as const },
    username: null,
    empireId: null,
    empireName: null,
    read: false,
  };

  it('merkt sich die Antwort auf das eigene Feedback', () => {
    const s = onlineReducer(INITIAL_ONLINE_STATE, { type: 'message', receivedAt: 0, message: { type: 'FEEDBACK_RESULT', requestId: 4, result: { ok: true } } });
    expect(s.feedbackResult).toEqual({ requestId: 4, result: { ok: true } });
  });

  it('Feedback-Liste nur für Admins', () => {
    const msg = { type: 'message' as const, receivedAt: 0, message: { type: 'ADMIN_FEEDBACK' as const, entries: [entry], unread: 1 } };
    expect(onlineReducer(INITIAL_ONLINE_STATE, msg).adminFeedback).toEqual([]);
    const admin: OnlineState = { ...INITIAL_ONLINE_STATE, admin: true };
    const s = onlineReducer(admin, msg);
    expect(s.adminFeedback).toEqual([entry]);
    expect(s.adminFeedbackUnread).toBe(1);
  });
});
