import { describe, expect, it } from 'vitest';
import { parsePushTexts, PUSH_KINDS } from '@quadrant-reign/game-core';
import { serviceWorkerSource } from '../build/serviceWorker';
import { pushTexts, PUSH_TARGETS } from '../src/game/pushSync';
import { DEFAULT_NOTIFICATIONS, parseNotificationSettings } from '../src/game/notifications';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { base64urlToBytes, bytesToBase64url, sameServerKey } from '../src/push';
import { parseRoute } from '../src/route';

describe('Web-Push im Client (Phase 158)', () => {
  it('Voreinstellung: Push auf dem Gerät aus, gewählt sind Angriffe, eigene Kämpfe und Direktnachrichten', () => {
    expect(DEFAULT_NOTIFICATIONS.push).toBe(false);
    expect(PUSH_KINDS.filter((k) => DEFAULT_NOTIFICATIONS.kinds[k].push)).toEqual(['attacked', 'combat', 'messages']);
    // gespeicherte Einstellungen von vor Phase 158 bekommen die Voreinstellung
    const old = parseNotificationSettings({ kinds: { attacked: { text: true, sound: false, system: true } }, volume: 0.3, muted: false });
    expect(old.push).toBe(false);
    expect(old.kinds.attacked.push).toBe(true);
    // Reaktionen haben nie Push
    expect(parseNotificationSettings({ kinds: { reactions: { push: true } } }).kinds.reactions.push).toBe(false);
    expect(parseNotificationSettings({ push: true, kinds: { market: { push: true } } })).toMatchObject({ push: true, kinds: { market: { push: true } } });
  });

  it('Texte der gewählten Arten in der Sprache des Geräts, gültig für den Server', () => {
    const texts = pushTexts(de, DEFAULT_NOTIFICATIONS);
    expect(Object.keys(texts)).toEqual(['attacked', 'combat', 'messages']);
    expect(texts.attacked).toEqual({ title: 'Angriff auf dich', body: de.notify.pushBodies.attacked, hash: '#reports' });
    expect(texts.messages?.body).toContain('{name}');
    const all = { ...DEFAULT_NOTIFICATIONS, kinds: Object.fromEntries(Object.entries(DEFAULT_NOTIFICATIONS.kinds).map(([k, c]) => [k, { ...c, push: true }])) as typeof DEFAULT_NOTIFICATIONS.kinds };
    for (const m of [de, en]) {
      const full = pushTexts(m, all);
      expect(Object.keys(full)).toEqual([...PUSH_KINDS]);
      expect(parsePushTexts(full)).toEqual(full);
    }
    // jedes Sprungziel ist ein Reiter
    for (const kind of PUSH_KINDS) expect(parseRoute(`#${PUSH_TARGETS[kind]}`)).toMatchObject({ kind: 'tab', tab: PUSH_TARGETS[kind] });
  });

  it('Schlüssel in base64url hin und zurück, Abo passt zum Server-Schlüssel', () => {
    const key = 'BOr8yVPu2D8kQ3a-MHH0_8JbG4j3h1Yb3ZqQ6vJmQ8Zk3c2b9t1x0WcQm8rV4bS5yZcY1kE7Hj2uP3nL6Aq9sT0';
    const bytes = base64urlToBytes(key);
    expect(bytes).toHaveLength(65);
    expect(bytesToBase64url(bytes.buffer)).toBe(key);
    expect(sameServerKey({ options: { applicationServerKey: bytes.buffer } }, key)).toBe(true);
    expect(sameServerKey({ options: { applicationServerKey: null } }, key)).toBe(false);
  });

  it('Service Worker zeigt Push-Meldungen an', () => {
    const source = serviceWorkerSource('test', []);
    expect(source).toContain("addEventListener('push'");
    expect(source).toContain('showNotification(title');
    expect(source).toContain('"./icons/icon-192.png"');
  });
});
