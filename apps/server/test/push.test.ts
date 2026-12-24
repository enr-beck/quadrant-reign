import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createInitialState, type GameEvent, type GameState, type PushTexts } from '@quadrant-reign/game-core';
import { readConfig, pushSubjectFor } from '../src/config';
import { isAllowedPushEndpoint, PUSH_MIN_INTERVAL_MS, PushService, PushStore, type PushSubscriptionRecord } from '../src/push';
import { base64url, createPushSender, encryptPayload, fromBase64url, generateVapidKeys, isValidVapidKeys, vapidAuthorization, type PushOptions, type PushOutcome, type PushTarget } from '../src/webPush';

/** Ein Browser-Abo: ECDH-Schlüssel und auth-Geheimnis wie bei PushManager.subscribe(). */
function browser() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return { ecdh, p256dh: base64url(ecdh.getPublicKey()), auth: base64url(auth), authBytes: auth };
}

/** Entschlüsselt wie ein Browser (RFC 8291 / RFC 8188, ein Datensatz). */
function decrypt(body: Buffer, b: ReturnType<typeof browser>): string {
  const salt = body.subarray(0, 16);
  const idlen = body.readUInt8(20);
  const asPublic = body.subarray(21, 21 + idlen);
  const ciphertext = body.subarray(21 + idlen);
  const secret = b.ecdh.computeSecret(asPublic);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), b.ecdh.getPublicKey(), asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', secret, b.authBytes, keyInfo, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  expect(plain[plain.length - 1]).toBe(2); // Trennzeichen des letzten Datensatzes
  return plain.subarray(0, plain.length - 1).toString('utf8');
}

const TEXTS: PushTexts = {
  attacked: { title: 'Angriff auf dich', body: 'Öffne den Bericht.', hash: '#reports' },
  messages: { title: 'Direktnachricht', body: '{name} hat dir geschrieben.', hash: '#chat' },
};

function record(endpoint: string, accountId: number, at: number, kinds: PushTexts = TEXTS): PushSubscriptionRecord {
  return { endpoint, accountId, sessionHash: `s${accountId}`, p256dh: 'AAAA', auth: 'BBBB', kinds, createdAt: at, updatedAt: at };
}

describe('Web Push: Verschlüsselung und VAPID', () => {
  it('ein Browser entschlüsselt die Meldung (aes128gcm)', () => {
    const b = browser();
    const payload = JSON.stringify({ title: 'Angriff · Vega', body: 'Umlaute äöü und Emoji 🚀' });
    const body = encryptPayload(b, payload);
    expect(body.readUInt32BE(16)).toBe(4096);
    expect(body.readUInt8(20)).toBe(65);
    expect(decrypt(body, b)).toBe(payload);
    // jede Meldung mit frischem Salz und Schlüssel
    expect(encryptPayload(b, payload).equals(body)).toBe(false);
  });

  it('lehnt unbrauchbare Schlüssel ab', () => {
    expect(() => encryptPayload({ p256dh: base64url(Buffer.alloc(10)), auth: base64url(randomBytes(16)) }, 'x')).toThrow();
    const b = browser();
    expect(() => encryptPayload({ p256dh: b.p256dh, auth: base64url(Buffer.alloc(4)) }, 'x')).toThrow();
  });

  it('VAPID-Token ist mit dem öffentlichen Schlüssel prüfbar und nennt den Push-Dienst', () => {
    const keys = generateVapidKeys();
    expect(isValidVapidKeys(keys)).toBe(true);
    expect(fromBase64url(keys.publicKey)).toHaveLength(65);
    const now = Date.UTC(2026, 11, 21);
    const header = vapidAuthorization(keys, 'https://fcm.googleapis.com/fcm/send/abc', 'mailto:ops@example.org', now);
    const match = /^vapid t=([^,]+), k=(.+)$/.exec(header);
    expect(match?.[2]).toBe(keys.publicKey);
    const [h, c, s] = match![1]!.split('.') as [string, string, string];
    expect(JSON.parse(fromBase64url(h).toString())).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(JSON.parse(fromBase64url(c).toString())).toEqual({ aud: 'https://fcm.googleapis.com', exp: now / 1000 + 12 * 3600, sub: 'mailto:ops@example.org' });
    const publicKey = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: keys.privateJwk.x, y: keys.privateJwk.y }, format: 'jwk' });
    expect(verify('sha256', Buffer.from(`${h}.${c}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, fromBase64url(s))).toBe(true);
    expect(isValidVapidKeys({ ...keys, publicKey: generateVapidKeys().publicKey })).toBe(false);
  });

  it('Versand: Kopfzeilen, 201 = zugestellt, 410 = Abo weg, sonst Fehler', async () => {
    const keys = generateVapidKeys();
    const b = browser();
    const calls: { url: string; init: RequestInit }[] = [];
    let status = 201;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(status === 201 ? null : 'nope', { status });
    }) as unknown as typeof fetch;
    const send = createPushSender({ keys, subject: 'https://game.example', fetchImpl, now: () => 0 });
    const target: PushTarget = { endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/x', p256dh: b.p256dh, auth: b.auth };
    const options: PushOptions = { ttlSeconds: 60, urgency: 'high', topic: 'attacked' };
    expect(await send(target, '{"a":1}', options)).toEqual({ kind: 'sent' });
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers).toMatchObject({ 'Content-Encoding': 'aes128gcm', TTL: '60', Urgency: 'high', Topic: 'attacked' });
    expect(headers.Authorization).toMatch(/^vapid t=.+, k=/);
    expect(decrypt(calls[0]!.init.body as Buffer, b)).toBe('{"a":1}');
    status = 410;
    expect(await send(target, 'x', options)).toEqual({ kind: 'gone', status: 410 });
    status = 500;
    expect(await send(target, 'x', options)).toMatchObject({ kind: 'failed', status: 500, detail: 'nope' });
    expect(await send({ ...target, p256dh: 'kaputt' }, 'x', options)).toEqual({ kind: 'gone', status: 0 });
  });
});

describe('Web Push: erlaubte Push-Dienste', () => {
  it('nur https bei bekannten Push-Diensten', () => {
    for (const ok of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/QH8x',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) expect(isAllowedPushEndpoint(ok), ok).toBe(true);
    for (const bad of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/x',
      'https://evil.example/fcm.googleapis.com',
      'https://fcm.googleapis.com.evil.example/x',
      'https://user:pw@fcm.googleapis.com/x',
      'https://127.0.0.1/x',
      'kein url',
    ]) expect(isAllowedPushEndpoint(bad), bad).toBe(false);
  });
});

describe('Web Push: Datenbank', () => {
  it('VAPID-Schlüssel werden einmal erzeugt und bleiben', () => {
    const store = PushStore.open(':memory:');
    const keys = store.vapidKeys(1);
    expect(store.vapidKeys(2)).toEqual(keys);
  });

  it('Abo ersetzen, höchstens N je Konto (das älteste fällt weg), löschen', () => {
    const store = PushStore.open(':memory:');
    store.save(record('https://fcm.googleapis.com/a', 1, 10), 2);
    store.save(record('https://fcm.googleapis.com/b', 1, 20), 2);
    store.save({ ...record('https://fcm.googleapis.com/a', 1, 30), kinds: { combat: { title: 'Kampf', body: '', hash: '#reports' } } }, 2);
    expect(store.forAccount(1).map((s) => [s.endpoint, s.createdAt, Object.keys(s.kinds)])).toEqual([
      ['https://fcm.googleapis.com/a', 10, ['combat']],
      ['https://fcm.googleapis.com/b', 20, ['attacked', 'messages']],
    ]);
    store.save(record('https://fcm.googleapis.com/c', 1, 40), 2);
    expect(store.forAccount(1).map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/a', 'https://fcm.googleapis.com/c']);
    // Gerät wechselt das Konto: gehört danach dem neuen
    store.save(record('https://fcm.googleapis.com/c', 2, 50), 2);
    expect(store.forAccount(1)).toHaveLength(1);
    expect(store.forAccount(2)).toHaveLength(1);
    store.remove('https://fcm.googleapis.com/a', 2); // fremdes Abo: bleibt
    expect(store.forAccount(1)).toHaveLength(1);
    store.removeAccount(1);
    expect(store.count()).toBe(1);
  });
});

/** Attrappe des Versands: merkt sich Meldungen, Ergebnis einstellbar. */
function fakeSender() {
  const sent: { endpoint: string; payload: Record<string, string>; options: PushOptions }[] = [];
  let outcome: PushOutcome = { kind: 'sent' };
  return {
    sent,
    setOutcome: (o: PushOutcome) => (outcome = o),
    sender: async (target: PushTarget, payload: string, options: PushOptions) => {
      sent.push({ endpoint: target.endpoint, payload: JSON.parse(payload) as Record<string, string>, options });
      return outcome;
    },
  };
}

function service(options: { now?: () => number; sessionValid?: (h: string) => boolean; worldName?: string | null } = {}) {
  const store = PushStore.open(':memory:');
  const fake = fakeSender();
  const logs: string[] = [];
  const push = new PushService({
    store,
    sender: fake.sender,
    keys: store.vapidKeys(0),
    worldName: options.worldName === undefined ? 'Vega' : options.worldName,
    worldPath: options.worldName === null ? null : '/w/vega/',
    sessionValid: options.sessionValid ?? (() => true),
    now: options.now ?? (() => 1_000_000),
    log: (m) => logs.push(m),
  });
  return { store, push, ...fake, logs };
}

function withEvents(state: GameState, events: Omit<GameEvent, 'id' | 'tick'>[]): GameState {
  let next = state.nextEventId;
  const added = events.map((e) => ({ ...e, id: next++, tick: state.tick }) as GameEvent);
  return { ...state, events: [...state.events, ...added], nextEventId: next };
}

describe('Web Push: Versand neuer Ereignisse', () => {
  const base = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }, { name: 'B', race: 'terran', isAI: false }] });
  const [P1, P2] = Object.keys(base.empires) as [string, string];
  const combat = (empireId: string, role: 'attacker' | 'defender') =>
    ({ type: 'COMBAT', empireId, role, opponentId: empireId === P1 ? P2 : P1, opponentName: 'X', report: {} }) as unknown as Omit<GameEvent, 'id' | 'tick'>;

  it('je Konto und Art eine Meldung, nur ohne Verbindung, nur gewählte Arten, Welt im Titel', async () => {
    const { push, store, sent } = service();
    const sub = { endpoint: 'https://fcm.googleapis.com/a', p256dh: 'AAAA', auth: 'BBBB' };
    expect(push.subscribe(1, 's1', sub, TEXTS)).toEqual({ ok: true });
    expect(push.subscribe(1, 's1', { ...sub, endpoint: 'https://evil.example/x' }, TEXTS)).toEqual({ ok: false, code: 'PUSH_INVALID' });
    push.reset(base);
    const state = withEvents(base, [combat(P1, 'defender'), combat(P1, 'defender'), combat(P1, 'attacker'), combat(P2, 'defender')]);
    const empires = [
      { accountId: 1, empireId: P1 },
      { accountId: 2, empireId: P2 },
    ];
    // Konto 1: Angriff (zweimal, eine Meldung) und eigener Kampf (nicht gewählt); Konto 2 hat kein Abo
    expect(push.afterChange(state, empires, () => false)).toBe(1);
    await push.settle();
    expect(sent).toEqual([
      {
        endpoint: sub.endpoint,
        payload: { title: 'Angriff auf dich · Vega', body: 'Öffne den Bericht.', hash: '#reports', tag: 'attacked-Vega', path: '/w/vega/' },
        options: { ttlSeconds: 43200, urgency: 'high', topic: 'attacked' },
      },
    ]);
    // dieselben Ereignisse nicht noch einmal; verbunden: keine Meldung
    expect(push.afterChange(state, empires, () => false)).toBe(0);
    const later = withEvents(state, [combat(P1, 'defender')]);
    expect(push.afterChange(later, empires, (id) => id === 1)).toBe(0);
    expect(store.count()).toBe(1);
  });

  it('höchstens eine Meldung je Art und Minute; neue Season meldet nichts nach', async () => {
    let now = 1_000_000;
    const { push, sent } = service({ now: () => now });
    push.subscribe(1, 's1', { endpoint: 'https://fcm.googleapis.com/a', p256dh: 'AAAA', auth: 'BBBB' }, TEXTS);
    push.notify(1, 'attacked');
    push.notify(1, 'attacked');
    now += PUSH_MIN_INTERVAL_MS;
    push.notify(1, 'attacked');
    push.notify(1, 'combat'); // nicht gewählt
    await push.settle();
    expect(sent).toHaveLength(2);
    push.reset(withEvents(base, [combat(P1, 'defender')]));
    expect(push.afterChange(base, [{ accountId: 1, empireId: P1 }], () => false)).toBe(0);
  });

  it('Direktnachricht mit Namen; ohne Welt kein Zusatz im Titel', async () => {
    const { push, sent } = service({ worldName: null });
    push.subscribe(1, 's1', { endpoint: 'https://fcm.googleapis.com/a', p256dh: 'AAAA', auth: 'BBBB' }, TEXTS);
    push.notify(1, 'messages', { name: 'Imperium Beta' });
    await push.settle();
    expect(sent[0]!.payload).toEqual({ title: 'Direktnachricht', body: 'Imperium Beta hat dir geschrieben.', hash: '#chat', tag: 'messages' });
  });

  it('abgelaufene Sitzung oder Antwort 410 löscht das Abo, Fehler landen im Log', async () => {
    const valid = new Set(['s1', 's2']);
    const { push, store, sent, setOutcome, logs } = service({ sessionValid: (h) => valid.has(h) });
    push.subscribe(1, 's1', { endpoint: 'https://fcm.googleapis.com/a', p256dh: 'AAAA', auth: 'BBBB' }, TEXTS);
    push.subscribe(1, 's2', { endpoint: 'https://fcm.googleapis.com/b', p256dh: 'AAAA', auth: 'BBBB' }, TEXTS);
    valid.delete('s1');
    setOutcome({ kind: 'failed', status: 500, detail: 'kaputt' });
    push.notify(1, 'attacked');
    await push.settle();
    expect(sent.map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/b']);
    expect(store.forAccount(1).map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/b']);
    expect(logs.some((l) => l.includes('kaputt'))).toBe(true);
    setOutcome({ kind: 'gone', status: 410 });
    push.notify(1, 'messages');
    await push.settle();
    expect(store.count()).toBe(0);
  });

  it('Datenexport ohne Adresse und Schlüssel', () => {
    const { push } = service();
    push.subscribe(7, 's7', { endpoint: 'https://web.push.apple.com/geheim', p256dh: 'AAAA', auth: 'BBBB' }, TEXTS);
    expect(push.exportFor(7)).toEqual([{ createdAt: 1_000_000, service: 'web.push.apple.com', kinds: ['attacked', 'messages'] }]);
  });
});

describe('Web Push: Konfiguration', () => {
  it('push.db neben der Kontendatenbank, Absender aus PUSH_SUBJECT oder ALLOWED_ORIGINS', () => {
    const c = readConfig({ ACCOUNTS_FILE: '/srv/data/accounts.db', ALLOWED_ORIGINS: 'http://localhost:5173,https://game.example' });
    expect(c.pushFile.replaceAll('\\', '/')).toBe('/srv/data/push.db');
    expect(c.pushEnabled).toBe(true);
    expect(pushSubjectFor(c)).toBe('https://game.example');
    expect(pushSubjectFor(readConfig({ PUSH_SUBJECT: 'mailto:ops@example.org' }))).toBe('mailto:ops@example.org');
    expect(pushSubjectFor(readConfig({}))).toBeNull();
    expect(() => readConfig({ PUSH_SUBJECT: 'ops@example.org' })).toThrow(/PUSH_SUBJECT/);
    expect(readConfig({ PUSH_ENABLED: 'false' }).pushEnabled).toBe(false);
  });
});
