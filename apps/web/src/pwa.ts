/**
 * Installierbare App (0.57.2): registriert den beim Build erzeugten Service Worker (`sw.js`). Im Dev-Server und in
 * Browsern ohne Service Worker passiert nichts; das Spiel läuft dann wie bisher.
 *
 * Update-Ablauf (0.60.1): Ein neuer Service Worker wartet (build/serviceWorker.ts). Erkennt der Client eine neue Version
 * (`version.json`, update.ts), lädt er den neuen Worker gleich im Hintergrund (`requestServiceWorkerUpdate`). „Jetzt neu
 * laden“ aktiviert ihn (`activateUpdate`) und lädt danach die neue Fassung. Andere offene Fenster laden beim Wechsel
 * des Workers ebenfalls neu, weil ihr alter Cache dann gelöscht ist.
 */
import { NAVIGATE_MESSAGE, SKIP_WAITING_MESSAGE } from './swMessages';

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

/** Hat dieser Worker die Seite aus dem eigenen Bereich (Phase 165) oder der der Wurzel, der andere Bereiche nur durchlässt? */
export function isOwnWorker(scriptUrl: string | undefined, pageUrl: string): boolean {
  return scriptUrl !== undefined && scriptUrl === new URL('./sw.js', pageUrl).href;
}

export function registerServiceWorker(): void {
  if (!serviceWorkerAvailable()) return;
  const container = navigator.serviceWorker;
  registration = new Promise((resolve) => {
    const register = () => {
      container.register('./sw.js').then(resolve, () => {
        // z. B. in privaten Fenstern gesperrt – ohne Offline-Betrieb weiterspielen
        resolve(null);
      });
      void refreshRootWorker();
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  });
  // Erste Installation übernimmt eine Seite ohne Worker: kein Grund zum Neuladen. Danach heißt ein Wechsel, dass
  // ein anderes Fenster das Update aktiviert hat und die alten Dateien dieses Fensters nicht mehr im Cache liegen.
  // Dasselbe gilt, wenn der Worker des eigenen Bereichs den der Wurzel ablöst (Phase 165).
  const ownControls = () => isOwnWorker(container.controller?.scriptURL, window.location.href);
  let controlled = ownControls();
  container.addEventListener('controllerchange', () => {
    const before = controlled;
    controlled = ownControls();
    if (before && !updatingHere) window.location.reload();
  });
  // Klick auf eine System-Benachrichtigung (systemNotify.ts): der Worker hat das Fenster geholt, hier den Reiter öffnen
  container.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: unknown; hash?: unknown } | null;
    if (data?.type === NAVIGATE_MESSAGE && typeof data.hash === 'string') window.location.hash = data.hash;
  });
}

/** Worker der Wurzel (`/`): Übersicht und Web-Push (src/push.ts) */
export const ROOT_WORKER_URL = '/sw.js';

/**
 * Hält den Worker der Wurzel aktuell (Phase 165): Die Übersicht leitet meist sofort weiter und käme nie dazu, ihn zu
 * erneuern. Dort läuft kein Spiel, deshalb übernimmt ein wartender Worker ohne Nachfrage.
 */
async function refreshRootWorker(): Promise<void> {
  try {
    const root = (await navigator.serviceWorker.getRegistrations()).find((r) => new URL(r.scope).pathname === '/');
    if (!root) return;
    await root.update();
    if (!root.waiting && root.installing) await whenInstalled(root.installing, SW_INSTALL_TIMEOUT_MS);
    root.waiting?.postMessage({ type: SKIP_WAITING_MESSAGE });
  } catch {
    // offline – beim nächsten Start erneut
  }
}

/** Registrierung des Service Workers; null im Dev-Server, ohne Unterstützung oder wenn sie scheiterte. */
export function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  return registration;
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

// ---------------------------------------------------------------------------------------------------------------
// Installieren, Manifest je Sprache, dauerhafter Speicher (0.60.2)
// ---------------------------------------------------------------------------------------------------------------

/** Manifest der Sprache (vom Build erzeugt, build/manifest.ts `manifestFileName`). */
export function manifestHref(lang: string): string {
  return `./manifest.${lang}.webmanifest`;
}

/** Verweist `<link rel="manifest">` auf das Manifest der Sprache (Shortcuts in der richtigen Sprache). */
export function applyManifestLanguage(lang: string): void {
  if (typeof document === 'undefined') return;
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link && link.getAttribute('href') !== manifestHref(lang)) link.setAttribute('href', manifestHref(lang));
}

/** Chromium-Ereignis vor dem Installations-Dialog (nicht in den DOM-Typen) */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode = 'installed' | 'prompt' | 'ios' | 'menu';

export interface InstallEnvironment {
  standalone: boolean;
  installedNow: boolean;
  canPrompt: boolean;
  ios: boolean;
}

/** Was die Ansicht anbietet: schon installiert, eigener Knopf (Chromium), Anleitung für iOS oder Hinweis aufs Browsermenü. */
export function installMode(env: InstallEnvironment): InstallMode {
  if (env.standalone || env.installedNow) return 'installed';
  if (env.canPrompt) return 'prompt';
  return env.ios ? 'ios' : 'menu';
}

/** iPhone, iPod und iPad (iPadOS meldet sich als Mac mit Touch). */
export function isIosDevice(userAgent: string, maxTouchPoints: number): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((fn) => fn());

/** Früh beim Start (main.tsx): Chromium schickt `beforeinstallprompt` nur einmal je Seitenaufruf. */
export function listenForInstall(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyInstall();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedNow = true;
    notifyInstall();
    void requestPersistentStorage();
  });
  // Als App geöffnet: Spielstand ohne Rückfrage dauerhaft machen (Chromium und Safari gewähren das installierten Apps)
  if (isStandalone()) void requestPersistentStorage();
}

/** Klasse am `html`-Element, solange das Spiel als installierte App läuft. */
export const INSTALLED_APP_CLASS = 'installed-app';

/** Felder, in denen das Kontextmenü des Browsers auch in der App bleibt (Kopieren, Einfügen, Rechtschreibung). */
const NATIVE_CONTEXT_MENU_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/** Ob ein Rechtsklick das Menü des Browsers öffnen darf: in Eingabefeldern und auf markiertem Text ja, sonst nein. */
export function allowsNativeContextMenu(target: EventTarget | null, selectedText: string): boolean {
  if (selectedText.trim() !== '') return true;
  return target instanceof Element && target.closest(NATIVE_CONTEXT_MENU_SELECTOR) !== null;
}

/**
 * Früh beim Start (main.tsx): Als installierte App fühlt sich das Spiel wie eine App an. Kein Browser-Kontextmenü, und die
 * Klasse `installed-app` am `html`-Element schaltet in `styles.css` das Nachziehen zum Neuladen ab.
 */
export function setupInstalledApp(): void {
  if (!isStandalone()) return;
  document.documentElement.classList.add(INSTALLED_APP_CLASS);
  document.addEventListener('contextmenu', (event) => {
    if (!allowsNativeContextMenu(event.target, window.getSelection()?.toString() ?? '')) event.preventDefault();
  });
}

export function installEnvironment(): InstallEnvironment {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  return {
    standalone: isStandalone(),
    installedNow,
    canPrompt: deferredPrompt !== null,
    ios: nav ? isIosDevice(nav.userAgent, nav.maxTouchPoints ?? 0) : false,
  };
}

export function subscribeInstall(listener: () => void): () => void {
  installListeners.add(listener);
  return () => installListeners.delete(listener);
}

/** Öffnet den Installations-Dialog des Browsers; true, wenn der Spieler zugestimmt hat. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  notifyInstall();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

/** null: Browser kennt keinen dauerhaften Speicher */
export async function isStoragePersisted(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
