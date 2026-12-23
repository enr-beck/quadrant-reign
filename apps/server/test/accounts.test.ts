import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountStore, AuthService } from '../src/accounts';
import { runAccountsCommand } from '../src/accountsCli';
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

describe('Gelöschte Konten erkennen', () => {
  it('Datenbank einer älteren Version: frühere Löschungen werden einmal nachgetragen, eine alte Version löscht mit Eintrag (Phase 167)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qr-accounts-'));
    const file = join(dir, 'accounts.db');
    try {
      let store = AccountStore.open(file);
      const [a, b, c] = ['Eins', 'Zwei', 'Drei'].map((name) => store.create(name, 'hash', 7)!);
      store.deleteAccount(a!.id);
      store.close();
      // wie vor Phase 167: ohne Liste und Trigger, Schema-Version unverändert
      const raw = new DatabaseSync(file);
      expect(raw.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 });
      raw.exec('DROP TRIGGER accounts_deleted; DROP TABLE deleted_accounts');
      raw.close();
      store = AccountStore.open(file);
      expect([a, b, c].map((x) => store.wasDeleted(x!.id, 7))).toEqual([true, false, false]);
      const other = new DatabaseSync(file);
      other.prepare('DELETE FROM accounts WHERE id = ?').run(b!.id);
      other.close();
      expect(store.wasDeleted(b!.id, 7)).toBe(true);
      store.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('nur ausdrücklich gelöschte Konten gelten als gelöscht', () => {
    const store = AccountStore.open(':memory:');
    // leere Datenbank (z. B. falsche ACCOUNTS_FILE): nichts gilt als gelöscht
    expect(store.wasDeleted(1)).toBe(false);
    const a = store.create('Erster', 'hash', 0)!;
    const b = store.create('Zweiter', 'hash', 0)!;
    store.deleteAccount(a.id);
    expect(store.wasDeleted(a.id)).toBe(true);
    expect(store.wasDeleted(b.id)).toBe(false);
    // ID größer als jede vergebene: Datenbank ist älter als der Spielstand, kein Löschen
    expect(store.wasDeleted(b.id + 1)).toBe(false);
    // Phase 167: übersprungene Nummern (Zähler nach dem Einspielen erhöht) und andere Konten mit derselben Nummer auch nicht
    store.reserveIds(b.id + 5);
    expect(store.wasDeleted(b.id + 1)).toBe(false);
    expect(store.wasDeleted(a.id, 99)).toBe(false);
    expect(store.create('Dritter', 'hash', 0)!.id).toBe(b.id + 6);
    store.close();
  });
});

describe('Kontoverwaltung', () => {
  async function registered() {
    const ctx = service();
    const reg = await ctx.auth.register('Cap', 'geheim123', 1000);
    if (!reg.ok) throw new Error('register');
    const other = await ctx.auth.login('Cap', 'geheim123', 2000);
    if (!other.ok) throw new Error('login');
    return { ...ctx, id: reg.account.id, session: reg.session, other: other.session };
  }

  it('Passwort ändern: prüft das alte, beendet die anderen Sitzungen', async () => {
    const { auth, id, session, other } = await registered();
    expect(await auth.changePassword(id, 'falsch123', 'neues-pw-1', session)).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
    expect(await auth.changePassword(id, 'geheim123', 'kurz', session)).toEqual({ ok: false, code: 'INVALID_PASSWORD' });
    expect(auth.resume(other, 3000).ok).toBe(true);
    expect(await auth.changePassword(id, 'geheim123', 'neues-pw-1', session)).toEqual({ ok: true });
    expect(auth.resume(session, 3000).ok).toBe(true);
    expect(auth.resume(other, 3000).ok).toBe(false);
    expect((await auth.login('Cap', 'geheim123', 4000)).ok).toBe(false);
    expect((await auth.login('Cap', 'neues-pw-1', 4000)).ok).toBe(true);
  });

  it('Zurücksetzen durch den Betreiber: Übergangspasswort, alle Sitzungen enden', async () => {
    const { auth, session, other } = await registered();
    expect(await auth.resetPassword('niemand')).toBeNull();
    const reset = await auth.resetPassword('cap');
    expect(reset?.username).toBe('Cap');
    expect(reset?.password).toMatch(/^[\w-]{16}$/);
    expect(auth.resume(session, 3000).ok).toBe(false);
    expect(auth.resume(other, 3000).ok).toBe(false);
    expect((await auth.login('Cap', 'geheim123', 4000)).ok).toBe(false);
    expect((await auth.login('Cap', reset!.password, 4000)).ok).toBe(true);
  });

  it('Konto löschen: nur mit Passwort, Sitzungen gehen mit', async () => {
    const { auth, store, id, session } = await registered();
    let released = 0;
    expect(await auth.deleteAccount(id, 'falsch123', () => released++)).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
    expect(released).toBe(0);
    expect(await auth.deleteAccount(id, 'geheim123', () => released++)).toEqual({ ok: true });
    expect(released).toBe(1);
    expect(auth.account(id)).toBeNull();
    expect(store.sessionCount(id)).toBe(0);
    expect(auth.resume(session, 3000).ok).toBe(false);
    expect((await auth.register('Cap', 'anderes-pw', 5000)).ok).toBe(true);
  });

  it('Export: Konto und Sitzungen ohne Hashes, die eigene markiert', async () => {
    const { auth, id, session } = await registered();
    expect(auth.exportAccount(id, session)).toEqual({
      account: { username: 'Cap', createdAt: 1000 },
      sessions: [
        { createdAt: 1000, expiresAt: 1000 + 30 * DAY, current: true },
        { createdAt: 2000, expiresAt: 2000 + 30 * DAY, current: false },
      ],
    });
    expect(auth.exportAccount(999, null)).toBeNull();
  });

  it('Kommandozeile: reset-password', async () => {
    const { auth } = await registered();
    const out: string[] = [];
    const err: string[] = [];
    expect(await runAccountsCommand(['reset-password', 'Cap'], auth, (l) => out.push(l), (l) => err.push(l))).toBe(0);
    const password = /: (\S+)$/.exec(out[0]!)![1]!;
    expect((await auth.login('Cap', password, 5000)).ok).toBe(true);
    expect(await runAccountsCommand(['reset-password', 'Niemand'], auth, (l) => out.push(l), (l) => err.push(l))).toBe(1);
    expect(await runAccountsCommand([], auth, (l) => out.push(l), (l) => err.push(l))).toBe(2);
    expect(err).toHaveLength(2);
  });
});

afterEach(() => {
  n = 0;
});
