/**
 * Öffentliche Season-Übersicht für die Startseite (Phase 88): eine kurze eigene Verbindung zum Spielserver,
 * die nur SEASONS_INFO_QUERY schickt und nach der Antwort wieder schließt – ohne Anmeldung und Beitritt.
 */
import { parseServerMessage, type PublicSeason, type WorldInfo } from '@quadrant-reign/game-core';
import type { SocketLike } from './feedback';

/** So lange wartet die Abfrage höchstens auf die Antwort */
export const SEASONS_INFO_TIMEOUT_MS = 10_000;

/** `world`/`worlds` seit Phase 152; ein älterer Server ohne Weltkonfiguration liefert sie nicht (dann null bzw. leer). */
export type SeasonsInfoOutcome = { ok: true; current: PublicSeason; past: PublicSeason[]; world: WorldInfo | null; worlds: WorldInfo[] } | { ok: false };

/** Kein Server, Fehler, keine Antwort oder Zeitüberschreitung: `{ ok: false }`. */
export function fetchSeasonsInfo(
  url: string,
  options: { createSocket?: (url: string) => SocketLike; timeoutMs?: number } = {},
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
    s.onopen = () => s.send(JSON.stringify({ type: 'SEASONS_INFO_QUERY', requestId: 1 }));
    s.onmessage = (ev) => {
      let raw: unknown;
      try {
        raw = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const msg = parseServerMessage(raw);
      if (msg?.type === 'SEASONS_INFO') {
        finish({ ok: true, current: msg.current, past: msg.past, world: msg.world ?? null, worlds: Array.isArray(msg.worlds) ? msg.worlds : [] });
      }
      else if (msg?.type === 'ERROR') finish({ ok: false });
    };
    s.onerror = () => finish({ ok: false });
    s.onclose = () => finish({ ok: false });
  });
}
