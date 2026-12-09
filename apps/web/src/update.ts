/**
 * Erkennt neue Versionen, während das Spiel offen ist: `version.json` auf dem Server gegen die
 * eingebaute Build-Kennung (vite.config.ts).
 */
import { useCallback, useEffect, useState } from 'react';
import { requestServiceWorkerUpdate } from './pwa';
import { routeHash } from './route';

export interface BuildInfo {
  version: string;
  build: string;
}

export const CURRENT_BUILD: BuildInfo = { version: __APP_VERSION__, build: __APP_BUILD__ };

/** Abstand der regelmäßigen Prüfung */
export const UPDATE_CHECK_INTERVAL_MS = 5 * 60_000;
export const VERSION_URL = './version.json';

export function parseBuildInfo(data: unknown): BuildInfo | null {
  if (typeof data !== 'object' || data === null) return null;
  const { version, build } = data as Record<string, unknown>;
  if (typeof version !== 'string' || typeof build !== 'string' || build === '') return null;
  return { version, build };
}

type FetchLike = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

/** Liest die Build-Kennung des Servers; null bei jedem Fehler (offline, Datei fehlt, ungültig). */
export async function fetchBuildInfo(fetchFn: FetchLike, now = Date.now()): Promise<BuildInfo | null> {
  try {
    // Eigene Adresse je Abruf und no-store: weder Browser noch CDN sollen eine alte Fassung liefern
    const res = await fetchFn(`${VERSION_URL}?t=${now}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return parseBuildInfo(await res.json());
  } catch {
    return null;
  }
}

/** Der Server hat einen anderen Build als dieser Client → das ist die neue Version. */
export function newerBuild(current: BuildInfo, remote: BuildInfo | null): BuildInfo | null {
  return remote && remote.build !== current.build ? remote : null;
}

/**
 * Link zum Neuladen: eine neue Adresse je Build umgeht eine zwischengespeicherte index.html
 * (GitHub Pages hält HTML bis zu 10 Minuten im Cache). Nach dem Laden zeigt sie gleich die Neuigkeiten der neuen Version.
 */
export function reloadHref(update: BuildInfo): string {
  return `?v=${encodeURIComponent(update.build)}${routeHash('news', update.version)}`;
}

/**
 * Prüft beim Start, regelmäßig, beim Zurückkehren in den Tab und wenn der Browser wieder online ist.
 * Liefert die neue Version, solange sie nicht mit „Später“ ausgeblendet wurde.
 */
export function useUpdateCheck(current: BuildInfo = CURRENT_BUILD): { update: BuildInfo | null; dismiss: () => void } {
  const [update, setUpdate] = useState<BuildInfo | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    let active = true;
    const check = async () => {
      const found = newerBuild(current, await fetchBuildInfo((url, init) => fetch(url, init)));
      if (active && found) {
        setUpdate(found);
        // Neuen Service Worker schon laden, damit „Jetzt neu laden“ sofort die neue Fassung aktiviert
        requestServiceWorkerUpdate();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    void check();
    const timer = window.setInterval(() => void check(), UPDATE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [current]);

  const dismiss = useCallback(() => setDismissed(update?.build ?? null), [update]);
  return { update: update && update.build !== dismissed ? update : null, dismiss };
}
