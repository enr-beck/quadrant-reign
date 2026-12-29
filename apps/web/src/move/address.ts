/**
 * Adressen des Spiels (Phase 172): Jeder Build kennt seine offizielle Adresse (VITE_WEB_URL). Unter jeder anderen
 * zeigt er die Umzugsseite, so auch unter der früheren, die derselbe Webserver weiter ausliefert.
 */
import { SOLO_WEB_PATH } from '@quadrant-reign/game-core';
import { modeFromPath } from '../mode';

/** Frühere Adresse des Spielservers; gespeicherte Zugänge nennen sie noch. */
const FORMER_SERVER_HOST = '5-222-85-223.sslip.io';

/** Ziel der Umzugsseite: dieselbe Welt bzw. das Einzelspiel unter der offiziellen Adresse; null = hier ist das Spiel richtig. */
export function officialTarget(webUrl: string | undefined, here: { origin: string; pathname: string }): string | null {
  const text = webUrl?.trim();
  if (!text) return null;
  let official: URL;
  try {
    official = new URL(text);
  } catch {
    return null; // Tippfehler in der Einstellung: lieber das Spiel zeigen als niemanden hineinlassen
  }
  if (official.origin === here.origin) return null;
  const mode = modeFromPath(here.pathname);
  return official.origin + (mode.kind === 'world' ? `/w/${mode.id}/` : mode.kind === 'solo' ? SOLO_WEB_PATH : '/');
}

/** Ein Zugang zur früheren Serveradresse gilt am neuen Ort weiter (gleicher Server, gleiche Welt). */
export function currentServerUrl(url: string, serverUrl: string): string {
  try {
    const u = new URL(url);
    if (u.hostname !== FORMER_SERVER_HOST) return url;
    const server = new URL(serverUrl);
    return `${server.protocol}//${server.host}${u.pathname === '/' ? '' : u.pathname}`;
  } catch {
    return url;
  }
}
