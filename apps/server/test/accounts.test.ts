import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountStore, AuthService } from '../src/accounts';
import { hashPassword, verifyPassword } from '../src/passwords';
import { hashToken } from '../src/security';

/** Schnelle Parameter nur für Tests */
const FAST = { N: 1024, r: 8, p: 1 };
const DAY = 24 * 60 * 60 * 1000;

let n = 0;
function service(store = AccountStore.open(':memory:')) {
  return { store, auth: new AuthService(store, { sessionTtlMs: 30 * DAY, scrypt: FAST, createToken: () => `session-${++n}` }) };
}

describe('Passwörter', () => {
  it('Hash mit Salz; nur das richtige Passwort passt', async () => {
    const a = await hashPassword('geheim123', FAST);
    const b = await hashPassword('geheim123', FAST);
    expect(a).toMatch(/^scrypt\$1024\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword('geheim123', a)).toBe(true);
    expect(await verifyPassword('geheim124', a)).toBe(false);
    expect(await verifyPassword('geheim123', 'kaputt')).toBe(false);
    expect(await verifyPassword('geheim123', 'scrypt$x$8$1$aa$bb')).toBe(false);
  });

  it('Standardparameter (N = 2^15) funktionieren', async () => {
    const hash = await hashPassword('geheim123');
    expect(hash.startsWith('scrypt$32768$8$1$')).toBe(true);
    expect(await verifyPassword('geheim123', hash)).toBe(true);
  });
});

describe('Konten', () => {
  it('Registrieren, Anmelden, Sitzung fortsetzen, Abmelden', async () => {
    const { auth } = service();
    const reg = await auth.register('  Cap ', 'geheim123', 1000);
    expect(reg).toMatchObject({ ok: true, account: { username: 'Cap' } });
    if (!reg.ok) return;
    const login = await auth.login('cap', 'geheim123', 2000);
    expect(login).toMatchObject({ ok: true, account: { id: reg.account.id, username: 'Cap' } });
    if (!login.ok) return;
    expect(login.session).not.toBe(reg.session);
    expect(auth.resume(reg.session, 3000)).toEqual({ ok: true, account: reg.account, session: reg.session });
    auth.logout(reg.session);
    expect(auth.resume(reg.session, 4000)).toEqual({ ok: false, code: 'SESSION_EXPIRED' });
    // die andere Sitzung bleibt gültig
    expect(auth.resume(login.session, 4000).ok).toBe(true);
  });

  it('prüft Namen, Passwort und Eindeutigkeit ohne Groß-/Kleinschreibung', async () => {
    const { auth } = service();
    expect(await auth.register('ab', 'geheim123', 0)).toEqual({ ok: false, code: 'INVALID_USERNAME' });
    expect(await auth.register('Cap', 'kurz', 0)).toEqual({ ok: false, code: 'INVALID_PASSWORD' });
    expect((await auth.register('Cap', 'geheim123', 0)).ok).toBe(true);
    expect(await auth.register('CAP', 'anderes123', 0)).toEqual({ ok: false, code: 'USERNAME_TAKEN' });
  });

  it('falsches Passwort und unbekannter Name geben denselben Fehler', async () => {
    const { auth } = service();
    await auth.register('Cap', 'geheim123', 0);
    expect(await auth.login('Cap', 'falsch123', 0)).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
    expect(await auth.login('Niemand', 'geheim123', 0)).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
    expect(await auth.login('x', 'geheim123', 0)).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
  });

  it('Sitzungen laufen ab und verlängern sich bei Nutzung', async () => {
    const { auth, store } = service();
    const reg = await auth.register('Cap', 'geheim123', 0);
    if (!reg.ok) throw new Error('register');
    expect(auth.resume(reg.session, 29 * DAY).ok).toBe(true); // verlängert bis Tag 59
    expect(auth.resume(reg.session, 58 * DAY).ok).toBe(true);
    expect(auth.resume(reg.session, 58 * DAY + 30 * DAY).ok).toBe(false);
    expect(store.sessionCount(reg.account.id)).toBe(0); // abgelaufene werden gelöscht
  });

  it('speichert Sitzungen nur als Hash und übersteht einen Neustart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'qr-accounts-'));
    try {
      const file = join(dir, 'sub', 'accounts.db');
      const first = service(AccountStore.open(file));
      const reg = await first.auth.register('Cap', 'geheim123', 0);
      if (!reg.ok) throw new Error('register');
      first.store.close();
      const second = service(AccountStore.open(file));
      expect(second.auth.resume(reg.session, 1).ok).toBe(true);
      expect(second.auth.resume(hashToken(reg.session), 1).ok).toBe(false);
      expect((await second.auth.login('Cap', 'geheim123', 2)).ok).toBe(true);
      second.store.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

afterEach(() => {
  n = 0;
});
