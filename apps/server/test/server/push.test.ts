import { afterEach, describe, expect, it } from 'vitest';
import { dmChannel, PROTOCOL_VERSION, type PushTexts } from '@quadrant-reign/game-core';
import { PushService, PushStore } from '../../src/push';
import type { PushOptions, PushTarget } from '../../src/webPush';
import { closeAll, connect, PASSWORD, start } from './helpers';

// Spielserver: Web-Push (Phase 158)
afterEach(closeAll);

const TEXTS: PushTexts = { messages: { title: 'Direktnachricht', body: '{name} hat dir geschrieben.', hash: '#chat' } };
const SUB = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'AAAA', auth: 'BBBB' };

function pushSetup() {
  const store = PushStore.open(':memory:');
  const sent: { target: PushTarget; payload: Record<string, string>; options: PushOptions }[] = [];
  const push = new PushService({
    store,
    keys: store.vapidKeys(0),
    worldName: 'Vega',
    sessionValid: () => true,
    sender: async (target, payload, options) => {
      sent.push({ target, payload: JSON.parse(payload) as Record<string, string>, options });
      return { kind: 'sent' };
    },
  });
  return { store, push, sent };
}

describe('Web-Push', () => {
  it('Schlüssel im WELCOME, Abo anlegen, Direktnachricht an ein Konto ohne Verbindung', async () => {
    const { store, push, sent } = pushSetup();
    await start(60_000, {}, { push });
    const a = await connect();
    const welcomeA = await a.join('Alpha');
    expect(welcomeA.pushKey).toBe(push.publicKey);
    const result = a.next('PUSH_RESULT');
    a.send({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription: SUB, kinds: TEXTS });
    expect(await result).toEqual({ type: 'PUSH_RESULT', requestId: 1, result: { ok: true } });
    expect(store.count()).toBe(1);
    // unbekannter Push-Dienst
    const bad = a.next('PUSH_RESULT');
    a.send({ type: 'PUSH_SUBSCRIBE', requestId: 2, subscription: { ...SUB, endpoint: 'https://evil.example/x' }, kinds: TEXTS });
    expect((await bad).result).toEqual({ ok: false, code: 'PUSH_INVALID' });

    const b = await connect();
    const welcomeB = await b.join('Beta');
    const channel = dmChannel(welcomeA.playerId, welcomeB.playerId);
    // Alpha ist verbunden: kein Push
    const seen = a.next('CHAT_MESSAGE');
    b.send({ type: 'CHAT_SEND', channel, text: 'Hallo' });
    await seen;
    await push.settle();
    expect(sent).toHaveLength(0);
    // Alpha geht: Push mit Namen und Welt
    a.close();
    await a.closed();
    const echo = b.next('CHAT_MESSAGE');
    b.send({ type: 'CHAT_SEND', channel, text: 'Bist du da?' });
    await echo;
    await push.settle();
    expect(sent.map((s) => s.payload)).toEqual([{ title: 'Direktnachricht · Vega', body: 'Beta hat dir geschrieben.', hash: '#chat', tag: 'messages-Vega' }]);
    expect(sent[0]!.target.endpoint).toBe(SUB.endpoint);
  });

  it('ohne Anmeldung bzw. ohne Push-Dienst abgelehnt; Abmelden des Geräts und Konto löschen entfernen Abos', async () => {
    await start(60_000);
    const t = await connect();
    const welcome = await t.join('Token');
    expect(welcome.pushKey).toBeUndefined();
    const unavailable = t.next('PUSH_RESULT');
    t.send({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription: SUB, kinds: TEXTS });
    expect((await unavailable).result).toEqual({ ok: false, code: 'PUSH_UNAVAILABLE' });
    await closeAll();

    const { store, push } = pushSetup();
    await start(60_000, {}, { push });
    // vor der Anmeldung
    const anon = await connect();
    const noAccount = anon.next('PUSH_RESULT');
    anon.send({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription: SUB, kinds: TEXTS });
    expect((await noAccount).result).toEqual({ ok: false, code: 'NOT_AUTHENTICATED' });

    const a = await connect();
    await a.join('Alpha');
    for (const [requestId, endpoint] of [[1, SUB.endpoint], [2, `${SUB.endpoint}2`]] as const) {
      const ok = a.next('PUSH_RESULT');
      a.send({ type: 'PUSH_SUBSCRIBE', requestId, subscription: { ...SUB, endpoint }, kinds: TEXTS });
      await ok;
    }
    expect(store.count()).toBe(2);
    a.send({ type: 'PUSH_UNSUBSCRIBE', endpoint: SUB.endpoint });
    // Nachrichten kommen in Reihenfolge an: nach der Antwort ist auch das Löschen erledigt
    const exported = a.next('ACCOUNT_RESULT');
    a.send({ type: 'EXPORT_DATA', requestId: 3 });
    expect((await exported).export?.pushSubscriptions).toEqual([{ createdAt: expect.any(Number), service: 'fcm.googleapis.com', kinds: ['messages'] }]);
    expect(store.count()).toBe(1);
    const deleted = a.next('ACCOUNT_RESULT');
    a.send({ type: 'DELETE_ACCOUNT', requestId: 4, password: PASSWORD });
    expect((await deleted).result).toEqual({ ok: true });
    expect(store.count()).toBe(0);
  });

  it('kaputte Abo-Nachrichten gelten als ungültig', async () => {
    const { push } = pushSetup();
    await start(60_000, {}, { push });
    const a = await connect();
    await a.join('Alpha');
    const err = a.next('ERROR');
    a.send({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription: SUB, kinds: { messages: { title: 'x', body: 'y', hash: 'javascript:alert(1)' } } });
    expect((await err).code).toBe('INVALID_MESSAGE');
    expect(PROTOCOL_VERSION).toBe(58);
  });
});
