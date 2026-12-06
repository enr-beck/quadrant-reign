/**
 * Feedback ohne React: Kontext zusammenstellen und – ohne laufende Online-Partie – über eine kurze
 * eigene Verbindung zum Spielserver schicken (Einzelspiel, Startbildschirm).
 */
import type { ClientMessage, FeedbackContext, FeedbackKind, PlayerView, ProtocolErrorCode } from '@quadrant-reign/game-core';

/** Unterhalb dieser Breite gilt der Bildschirm als schmal (Smartphone) */
export const NARROW_SCREEN_PX = 700;
/** So lange wartet eine Feedback-Verbindung höchstens auf die Antwort */
export const FEEDBACK_TIMEOUT_MS = 10_000;

export interface FeedbackDraft {
  kind: FeedbackKind;
  text: string;
}

export type FeedbackOutcome = { ok: true } | { ok: false; code: ProtocolErrorCode | 'CONNECTION_FAILED' };

/** Was der Dialog anzeigt und mitschickt. */
export function feedbackContext(args: {
  version: string;
  online: boolean;
  language: string;
  view: PlayerView | null;
  tab: string | null;
  width: number;
}): FeedbackContext {
  return {
    version: args.version,
    mode: args.online ? 'online' : 'single',
    language: args.language,
    tick: args.view ? args.view.tick : null,
    race: args.view ? args.view.self.race : null,
    view: args.tab,
    screen: args.width < NARROW_SCREEN_PX ? 'narrow' : 'wide',
  };
}

export function feedbackMessage(requestId: number, draft: FeedbackDraft, context: FeedbackContext): ClientMessage {
  return { type: 'FEEDBACK', requestId, kind: draft.kind, text: draft.text, context };
}

/** Das Nötigste eines WebSockets (im Test ersetzbar). */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send: (data: string) => void;
  close: () => void;
}

/**
 * Öffnet eine Verbindung, schickt nur das Feedback und schließt nach der Antwort wieder.
 * Kein Server, keine Antwort oder Zeitüberschreitung: CONNECTION_FAILED.
 */
export function sendFeedbackOnce(
  url: string,
  draft: FeedbackDraft,
  context: FeedbackContext,
  options: { createSocket?: (url: string) => SocketLike; timeoutMs?: number } = {},
): Promise<FeedbackOutcome> {
  const createSocket = options.createSocket ?? ((u: string) => new WebSocket(u) as unknown as SocketLike);
  return new Promise((resolve) => {
    let done = false;
    let socket: SocketLike | null = null;
    const finish = (outcome: FeedbackOutcome) => {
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
    const timer = setTimeout(() => finish({ ok: false, code: 'CONNECTION_FAILED' }), options.timeoutMs ?? FEEDBACK_TIMEOUT_MS);
    try {
      socket = createSocket(url);
    } catch {
      finish({ ok: false, code: 'CONNECTION_FAILED' });
      return;
    }
    const s = socket;
    s.onopen = () => s.send(JSON.stringify(feedbackMessage(1, draft, context)));
    s.onmessage = (ev) => {
      let msg: { type?: unknown; result?: FeedbackOutcome; code?: ProtocolErrorCode };
      try {
        msg = JSON.parse(String(ev.data)) as typeof msg;
      } catch {
        return;
      }
      if (msg.type === 'FEEDBACK_RESULT' && msg.result) finish(msg.result.ok ? { ok: true } : msg.result);
      else if (msg.type === 'ERROR' && msg.code) finish({ ok: false, code: msg.code });
    };
    s.onerror = () => finish({ ok: false, code: 'CONNECTION_FAILED' });
    s.onclose = () => finish({ ok: false, code: 'CONNECTION_FAILED' });
  });
}
