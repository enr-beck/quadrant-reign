/**
 * Öffentliche Season-Übersicht für die Startseite (Phase 88): eine kurze eigene Verbindung zum Spielserver,
 * die nur SEASONS_INFO_QUERY schickt und nach der Antwort wieder schließt – ohne Anmeldung und Beitritt.
 */
import { parseServerMessage, type PublicSeason, type WorldInfo } from '@quadrant-reign/game-core';
import type { SocketLike } from './feedback';

/** So lange wartet die Abfrage höchstens auf die Antwort */
export const SEASONS_INFO_TIMEOUT_MS = 10_000;

/** `world`/`worlds` seit Phase 153; ein älterer Server ohne Weltkonfiguration liefert sie nicht (dann null bzw. leer). */
export type SeasonsInfoOutcome =
  | {
      ok: true;
      current: PublicSeason;
      past: PublicSeason[];
      world: WorldInfo | null;
      worlds: WorldInfo[];
      /** nur bei einer Abfrage mit Sitzung: Imperium des Kontos in dieser Welt, null ohne (Phase 153) */
      empire?: string | null;
      /** Version des Servers dieser Welt (Phase 157); null bei älteren Servern oder ohne Angabe */
      serverVersion: string | null;
    }
  | { ok: false };

/** Kein Server, Fehler, keine Antwort oder Zeitüberschreitung: `{ ok: false }`. Mit `session` meldet der Server auch das Imperium des Kontos. */
export function fetchSeasonsInfo(
  url: string,
  options: { createSocket?: (url: string) => SocketLike; timeoutMs?: number; session?: string } = {},
): Promise<SeasonsInfoOutcome> {
  const createSocket = options.createSocket ?? ((u: string) => new WebSocket(u) as unknown as SocketLike);
  return new Promise((resolve) => {
    let done = false;
    let socket: SocketLike | null = null;
    const finish = (outcome: SeasonsInfoOutcome) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.onmessage = null;
        socket.close();
      }
      resolve(outcome);
    };
    const timer = setTimeout(() => finish({ ok: false }), options.timeoutMs ?? SEASONS_INFO_TIMEOUT_MS);
    try {
      socket = createSocket(url);
    } catch {
      finish({ ok: false });
      return;
    }
    const s = socket;
    s.onopen = () => s.send(JSON.stringify({ type: 'SEASONS_INFO_QUERY', requestId: 1, ...(options.session === undefined ? {} : { session: options.session }) }));
    s.onmessage = (ev) => {
      let raw: unknown;
      try {
        raw = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const msg = parseServerMessage(raw);
      if (msg?.type === 'SEASONS_INFO') {
        const worlds = Array.isArray(msg.worlds) ? msg.worlds : [];
        const empire = options.session === undefined ? {} : { empire: typeof msg.empire === 'string' ? msg.empire : null };
        const serverVersion = typeof msg.serverVersion === 'string' && msg.serverVersion !== 'unknown' ? msg.serverVersion : null;
        finish({ ok: true, current: msg.current, past: msg.past, world: msg.world ?? null, worlds, serverVersion, ...empire });
      }
      else if (msg?.type === 'ERROR') finish({ ok: false });
    };
    s.onerror = () => finish({ ok: false });
    s.onclose = () => finish({ ok: false });
  });
}
