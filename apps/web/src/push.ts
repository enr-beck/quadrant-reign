/**
 * Web-Push im Browser (Phase 158): Abo beim Push-Dienst über den Service Worker anlegen, prüfen und löschen. Nur
 * Browser-Schnittstellen; was gemeldet wird, entscheiden die Einstellungen (game/pushSync.ts) und der Server.
 *
 * Push braucht den Service Worker der installierbaren App (nur im Build, nicht im Dev-Server). Auf iPhone und iPad gibt
 * es Push nur in der installierten App (ab iOS 16.4).
 */
import type { PushSubscriptionData } from '@quadrant-reign/game-core';
import { isIosDevice, ROOT_WORKER_URL, serviceWorkerRegistration, SW_INSTALL_TIMEOUT_MS } from './pwa';

export type PushSupport = 'supported' | 'unsupported' | 'ios-install';

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

/** Kann dieser Browser Push empfangen? Auf iOS nur als installierte App. */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported';
  const ios = isIosDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  if (ios && !isStandalone()) return 'ios-install';
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return 'unsupported';
  return 'supported';
}

/** base64url → Bytes (öffentlicher Schlüssel des Servers für `applicationServerKey`). */
export function base64urlToBytes(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Bytes → base64url */
export function bytesToBase64url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  let raw = '';
  for (const b of new Uint8Array(buffer)) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Gehört das Abo zu diesem Server-Schlüssel? (Nach einem neuen Schlüssel muss es neu angelegt werden.) */
export function sameServerKey(subscription: { options: { applicationServerKey: ArrayBuffer | null } }, key: string): boolean {
  return bytesToBase64url(subscription.options.applicationServerKey) === key;
}

function toData(subscription: PushSubscription): PushSubscriptionData | null {
  const p256dh = bytesToBase64url(subscription.getKey('p256dh'));
  const auth = bytesToBase64url(subscription.getKey('auth'));
  return p256dh && auth ? { endpoint: subscription.endpoint, p256dh, auth } : null;
}

/**
 * Alle Welten teilen sich die Abos eines Kontos (gemeinsame Datenbank und Schlüssel). Damit ein Gerät jede Meldung genau
 * einmal bekommt, gibt es nur ein Abo je Gerät, am Worker der Wurzel (Phase 165); welche Welt sich öffnet, steht in der
 * Meldung. Ein Abo am Worker des eigenen Bereichs wäre doppelt und wird gelöscht.
 */
async function pushManager(): Promise<PushManager | null> {
  const own = await serviceWorkerRegistration();
  if (!own) return null;
  if (new URL(own.scope).pathname === '/') return own.pushManager;
  await own.pushManager
    .getSubscription()
    .then((s) => s?.unsubscribe())
    .catch(() => false);
  const root = await navigator.serviceWorker.register(ROOT_WORKER_URL, { scope: '/' });
  await whenActive(root);
  return root.pushManager;
}

/** Ein Abo braucht einen aktiven Worker; nach der ersten Registrierung dauert das einen Moment. */
function whenActive(reg: ServiceWorkerRegistration): Promise<void> {
  const worker = reg.active ? null : (reg.installing ?? reg.waiting);
  if (!worker) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, SW_INSTALL_TIMEOUT_MS);
    worker.addEventListener('statechange', () => {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return;
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Bestehendes Abo für diesen Schlüssel oder ein neues (braucht die Erlaubnis für Benachrichtigungen). null, wenn es
 * keinen Service Worker gibt oder der Browser ablehnt.
 */
export async function ensurePushSubscription(key: string): Promise<PushSubscriptionData | null> {
  const manager = await pushManager();
  if (!manager) return null;
  let subscription = await manager.getSubscription();
  if (subscription && !sameServerKey(subscription, key)) {
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }
  subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: base64urlToBytes(key) });
  return toData(subscription);
}

/** Löscht das Abo dieses Geräts beim Push-Dienst; liefert seine Adresse (für den Server) oder null, wenn es keins gab. */
export async function removePushSubscription(): Promise<string | null> {
  const manager = await pushManager().catch(() => null);
  const subscription = await manager?.getSubscription().catch(() => null);
  if (!subscription) return null;
  await subscription.unsubscribe().catch(() => false);
  return subscription.endpoint;
}
