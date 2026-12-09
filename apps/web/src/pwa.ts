/**
 * Installierbare App (0.57.2): registriert den beim Build erzeugten Service Worker (`sw.js`). Im Dev-Server und in
 * Browsern ohne Service Worker passiert nichts; das Spiel läuft dann wie bisher.
 *
 * Update-Ablauf (0.60.1): Ein neuer Service Worker wartet (build/serviceWorker.ts). Erkennt der Client eine neue Version
 * (`version.json`, update.ts), lädt er den neuen Worker gleich im Hintergrund (`requestServiceWorkerUpdate`). „Jetzt neu
 * laden“ aktiviert ihn (`activateUpdate`) und lädt danach die neue Fassung. Andere offene Fenster laden beim Wechsel
 * des Workers ebenfalls neu, weil ihr alter Cache dann gelöscht ist.
 */
import { SKIP_WAITING_MESSAGE } from './swMessages';

/** So lange wartet „Jetzt neu laden“ höchstens auf Installation bzw. Übernahme, danach lädt es trotzdem neu. */
export const SW_INSTALL_TIMEOUT_MS = 15_000;
export const SW_ACTIVATE_TIMEOUT_MS = 5_000;

/** Ausschnitt aus `ServiceWorker`, den der Ablauf braucht (Tests geben eigene Objekte). */
export interface WorkerLike {
  state: string;
  postMessage(message: unknown): void;
  addEventListener(type: 'statechange', listener: () => void): void;
  removeEventListener(type: 'statechange', listener: () => void): void;
}

export interface RegistrationLike {
  installing: WorkerLike | null;
  waiting: WorkerLike | null;
}

export interface ContainerLike {
  addEventListener(type: 'controllerchange', listener: () => void): void;
  removeEventListener(type: 'controllerchange', listener: () => void): void;
}

let registration: Promise<ServiceWorkerRegistration | null> = Promise.resolve(null);
/** Dieses Fenster hat das Update selbst angestoßen und lädt danach gezielt neu (nicht über controllerchange). */
let updatingHere = false;

function serviceWorkerAvailable(): boolean {
  return import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export function registerServiceWorker(): void {
  if (!serviceWorkerAvailable()) return;
  const container = navigator.serviceWorker;
  registration = new Promise((resolve) => {
    window.addEventListener('load', () => {
      container.register('./sw.js').then(resolve, () => {
        // z. B. in privaten Fenstern gesperrt – ohne Offline-Betrieb weiterspielen
        resolve(null);
      });
    });
  });
  // Erste Installation übernimmt eine Seite ohne Worker: kein Grund zum Neuladen. Danach heißt ein Wechsel, dass
  // ein anderes Fenster das Update aktiviert hat und die alten Dateien dieses Fensters nicht mehr im Cache liegen.
  let controlled = !!container.controller;
  container.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (!updatingHere) window.location.reload();
  });
}

/** Neue Version erkannt: den neuen Worker gleich laden, damit „Jetzt neu laden“ nicht warten muss. */
export function requestServiceWorkerUpdate(): void {
  void registration.then((reg) => reg?.update()).catch(() => {
    // offline oder sw.js nicht erreichbar – beim Neuladen versucht es der Browser erneut
  });
}

/** Wartet, bis ein Worker installiert ist (oder scheitert); true, wenn er danach wartet. */
function whenInstalled(worker: WorkerLike, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      worker.removeEventListener('statechange', check);
      resolve(ok);
    };
    const check = () => {
      if (worker.state === 'installed') done(true);
      else if (worker.state === 'redundant' || worker.state === 'activated') done(false);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    worker.addEventListener('statechange', check);
    check();
  });
}

/**
 * Aktiviert einen wartenden (oder gerade installierten) Worker und wartet auf den Wechsel. Liefert true, wenn
 * der neue Worker übernommen hat, false, wenn es keinen gab oder die Zeit ablief. Danach lädt der Aufrufer neu.
 */
export async function activateWaitingWorker(
  reg: RegistrationLike,
  container: ContainerLike,
  timeouts = { install: SW_INSTALL_TIMEOUT_MS, activate: SW_ACTIVATE_TIMEOUT_MS },
): Promise<boolean> {
  if (!reg.waiting && reg.installing) await whenInstalled(reg.installing, timeouts.install);
  const waiting = reg.waiting;
  if (!waiting) return false;
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      container.removeEventListener('controllerchange', changed);
      resolve(ok);
    };
    const changed = () => done(true);
    const timer = setTimeout(() => done(false), timeouts.activate);
    container.addEventListener('controllerchange', changed);
    waiting.postMessage({ type: SKIP_WAITING_MESSAGE });
  });
}

/** „Jetzt neu laden“: neuen Worker aktivieren (falls vorhanden) und dann die neue Fassung unter `href` laden. */
export async function activateUpdate(href: string): Promise<void> {
  if (serviceWorkerAvailable()) {
    updatingHere = true;
    const reg = await registration;
    if (reg) await activateWaitingWorker(reg, navigator.serviceWorker);
  }
  window.location.assign(href);
}
