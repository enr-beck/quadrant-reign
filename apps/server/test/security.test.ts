import { describe, expect, it } from 'vitest';
import {
  clientIp,
  ConnectionCounter,
  hashesEqual,
  hashToken,
  isOriginAllowed,
  SlidingWindowLimiter,
  TokenBucket,
} from '../src/security';

describe('TokenBucket', () => {
  it('erlaubt einen Schub bis burst und füllt mit der Rate nach', () => {
    const b = new TokenBucket(2, 3, 0);
    expect([b.take(0), b.take(0), b.take(0), b.take(0)]).toEqual([true, true, true, false]);
    expect(b.take(400)).toBe(false); // 0,8 Token
    expect(b.take(500)).toBe(true); // 1,0 Token
    expect(b.take(10_000)).toBe(true);
    expect(b.take(10_000)).toBe(true);
    expect(b.take(10_000)).toBe(true);
    expect(b.take(10_000)).toBe(false); // nicht mehr als burst angespart
  });

  it('übersteht Zeitsprünge rückwärts', () => {
    const b = new TokenBucket(1, 1, 1000);
    expect(b.take(1000)).toBe(true);
    expect(b.take(0)).toBe(false);
  });
});

describe('ConnectionCounter', () => {
  it('zählt pro IP und gesamt', () => {
    const c = new ConnectionCounter();
    c.add('a');
    c.add('a');
    c.add('b');
    expect([c.count('a'), c.count('b'), c.total]).toEqual([2, 1, 3]);
    c.remove('a');
    c.remove('b');
    c.remove('b'); // doppelt abmelden bleibt folgenlos
    expect([c.count('a'), c.count('b'), c.total]).toEqual([1, 0, 1]);
  });
});

describe('SlidingWindowLimiter', () => {
  it('erlaubt höchstens limit Ereignisse im Fenster, pro Schlüssel', () => {
    const l = new SlidingWindowLimiter(2, 1000);
    expect(l.allows('a', 0)).toBe(true);
    l.record('a', 0);
    l.record('a', 500);
    expect(l.allows('a', 900)).toBe(false);
    expect(l.allows('b', 900)).toBe(true);
    expect(l.allows('a', 1000)).toBe(true); // erstes Ereignis ist aus dem Fenster
  });
});

describe('isOriginAllowed', () => {
  it('lässt Clients ohne Origin zu', () => {
    expect(isOriginAllowed(undefined, 'localhost')).toBe(true);
    expect(isOriginAllowed(undefined, ['https://game.example'])).toBe(true);
  });

  it('localhost: nur lokale Seiten auf beliebigem Port', () => {
    for (const o of ['http://localhost:5173', 'http://127.0.0.1', 'https://[::1]:8080']) {
      expect(isOriginAllowed(o, 'localhost')).toBe(true);
    }
    for (const o of ['https://evil.example', 'http://localhost.evil.example', 'null', 'file://', 'kein url']) {
      expect(isOriginAllowed(o, 'localhost')).toBe(false);
    }
  });

  it('Liste: nur exakte Einträge; * erlaubt alles', () => {
    const list = ['https://game.example'];
    expect(isOriginAllowed('https://game.example', list)).toBe(true);
    expect(isOriginAllowed('https://game.example:444', list)).toBe(false);
    expect(isOriginAllowed('http://game.example', list)).toBe(false);
    expect(isOriginAllowed('https://evil.example', '*')).toBe(true);
  });
});

describe('clientIp', () => {
  const req = (headers: Record<string, string | string[]>, remoteAddress = '10.0.0.1') =>
    ({ headers, socket: { remoteAddress } }) as unknown as Parameters<typeof clientIp>[0];

  it('nutzt X-Forwarded-For nur hinter einem vertrauten Proxy', () => {
    const r = req({ 'x-forwarded-for': '203.0.113.5, 10.0.0.2' });
    expect(clientIp(r, false)).toBe('10.0.0.1');
    expect(clientIp(r, true)).toBe('203.0.113.5');
    expect(clientIp(req({}), true)).toBe('10.0.0.1');
  });
});

describe('Token-Hashes', () => {
  it('hasht deterministisch und vergleicht korrekt', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashesEqual(hashToken('abc'), hashToken('abc'))).toBe(true);
    expect(hashesEqual(hashToken('abc'), hashToken('abd'))).toBe(false);
    expect(hashesEqual('kurz', hashToken('abc'))).toBe(false);
  });
});
