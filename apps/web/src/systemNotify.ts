/**
 * System-Benachrichtigungen und Zähler auf dem App-Symbol (0.60.3). Nur Browser-Schnittstellen, keine Spielregeln:
 * Was gemeldet wird, entscheidet game/notifications.ts, den Text game/notificationText.ts.
 *
 * - Mit Service Worker (installierte App, Produktion) über `registration.showNotification`: Ein Klick landet im
 *   Service Worker, der das Fenster nach vorn holt und per Nachricht `NAVIGATE` den Reiter öffnet (pwa.ts).
 * - Ohne (Dev-Server, Browser ohne Worker) über `new Notification` mit eigenem Klick.
 */
import { serviceWorkerRegistration } from './pwa';

export type PermissionState = NotificationPermission | 'unsupported';

export function notificationPermission(): PermissionState {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/** Fragt nach der Erlaubnis; nur nach einer Nutzeraktion aufrufen (Browser verlangen das). */
export async function requestNotificationPermission(): Promise<PermissionState> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface SystemNotification {
  title: string;
  body: string;
  /** Hash-Adresse beim Antippen, z. B. `#reports/12` */
  hash: string;
  /** gleiche Art ersetzt die vorige Benachrichtigung statt sie zu stapeln */
  tag: string;
}

const ICON = './icons/icon-192.png';

export async function showSystemNotification(n: SystemNotification): Promise<void> {
  if (notificationPermission() !== 'granted') return;
  const options: NotificationOptions = { body: n.body, tag: n.tag, icon: ICON, data: { hash: n.hash } };
  try {
    const reg = await serviceWorkerRegistration();
    if (reg) {
      await reg.showNotification(n.title, options);
      return;
    }
    const notification = new Notification(n.title, options);
    notification.onclick = () => {
      window.focus();
      window.location.hash = n.hash;
      notification.close();
    };
  } catch {
    // z. B. Android-Chrome ohne Worker (new Notification ist dort verboten) – der Hinweis im Spiel bleibt
  }
}

/** Zahl auf dem App-Symbol (installierte App; Chromium, Safari ab iOS 16.4); 0 entfernt sie. */
export function setAppBadge(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  const done = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
  done?.catch(() => {
    // ohne Erlaubnis bzw. nicht installiert: nichts zu tun
  });
}
