/**
 * Verteilt die Spielersichten (Phase 167). Eine Sicht ist groß, deshalb:
 * - Der Handelnde bekommt seine sofort, alle anderen gebündelt nach höchstens `stateBroadcastMs` und nur, wenn sich für
 *   sie etwas geändert hat. Ein Tick geht immer an alle.
 * - Wer Gesendetes nicht abnimmt, bekommt keine weiteren Sichten, bis der Rückstand abgebaut ist; danach nur die aktuelle.
 */
import { createHash } from 'node:crypto';
import type { WebSocket } from 'ws';
import type { EmpireId, PlayerView, ServerMessage } from '@quadrant-reign/game-core';
import type { SecurityOptions } from '../security';
import type { Connection } from './context';

type StateMessageType = 'STATE_UPDATE' | 'TICK_UPDATE';

/** Was eine Verbindung zuletzt bekommen hat; Fingerabdruck statt Text, damit der Speicher klein bleibt */
interface Sent {
  view: string | null;
  admin: string | null;
  /** nicht zugestellt, weil der Client nichts abnahm: wird nachgeholt, auch ohne Änderung */
  missed: StateMessageType | null;
}

export interface StateBroadcasterOptions {
  clients: ReadonlyMap<WebSocket, Connection>;
  view: (empireId: EmpireId) => PlayerView;
  adminEmpires: () => EmpireId[];
  adminMessage: () => ServerMessage;
  isAdmin: (conn: Connection) => boolean;
  msUntilNextTick: () => number;
  security: Pick<SecurityOptions, 'stateBroadcastMs' | 'stateSkipBytes' | 'maxBufferedBytes'>;
  log: (message: string) => void;
}

/** Sendet, wenn die Verbindung offen ist; staut sich beim Client zu viel, wird er getrennt (er verbindet sich selbst neu). */
export function sendText(socket: WebSocket, text: string, maxBufferedBytes: number, log: (message: string) => void): void {
  if (socket.readyState !== socket.OPEN) return;
  if (socket.bufferedAmount > maxBufferedBytes) {
    log(`Getrennt (nimmt nichts ab, ${Math.round(socket.bufferedAmount / 1024)} KB im Rückstand)`);
    socket.terminate();
    return;
  }
  socket.send(text);
}

const fingerprint = (text: string): string => createHash('sha1').update(text).digest('base64');

export class StateBroadcaster {
  private readonly sent = new WeakMap<WebSocket, Sent>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(private readonly options: StateBroadcasterOptions) {}

  /** Der Spielstand hat sich geändert: an `actor` sofort, an alle anderen gebündelt. */
  changed(actor?: WebSocket): void {
    const conn = actor ? this.options.clients.get(actor) : undefined;
    if (actor && conn) {
      this.guarded(conn, () => this.sendState(actor, conn, 'STATE_UPDATE', this.options.adminEmpires(), true));
      if (this.options.isAdmin(conn)) this.guarded(conn, () => this.sendAdminText(actor, JSON.stringify(this.options.adminMessage()), true));
    }
    this.schedule();
  }

  /** Neuer Tick: an alle, Ausstehendes ist damit erledigt. */
  tick(msUntilNextTick: number): void {
    this.cancel();
    const admins = this.options.adminEmpires();
    this.each((socket, conn) => this.sendState(socket, conn, 'TICK_UPDATE', admins, true, msUntilNextTick));
  }

  /** Übersicht sofort an alle Admins. */
  sendAdmin(): void {
    this.sendAdmins(true);
  }

  /** Übersicht an einen Admin (beim Beitritt). */
  sendAdminTo(socket: WebSocket): void {
    this.sendAdminText(socket, JSON.stringify(this.options.adminMessage()), true);
  }

  /** Diese Sicht hat der Client auf anderem Weg bekommen (WELCOME). */
  noteSent(socket: WebSocket, view: PlayerView, adminEmpires: EmpireId[]): void {
    this.sentTo(socket).view = fingerprint(JSON.stringify(view) + JSON.stringify(adminEmpires));
  }

  close(): void {
    this.closed = true;
    this.cancel();
  }

  private flush(): void {
    const admins = this.options.adminEmpires();
    this.each((socket, conn) => {
      const missed = this.sentTo(socket).missed;
      this.sendState(socket, conn, missed ?? 'STATE_UPDATE', admins, missed !== null);
    });
    this.sendAdmins(false);
  }

  private sendState(socket: WebSocket, conn: Connection, type: StateMessageType, adminEmpires: EmpireId[], force: boolean, msUntilNextTick?: number): void {
    const { options } = this;
    if (conn.empireId === null || socket.readyState !== socket.OPEN) return;
    const sent = this.sentTo(socket);
    if (this.behind(socket)) {
      if (force) sent.missed = type === 'TICK_UPDATE' ? type : (sent.missed ?? type);
      this.schedule();
      return;
    }
    // Sicht nur einmal in Text wandeln: für den Vergleich und zum Senden
    const view = JSON.stringify(options.view(conn.empireId));
    const print = fingerprint(view + JSON.stringify(adminEmpires));
    if (!force && print === sent.view) return;
    const rest = type === 'TICK_UPDATE' ? { type, msUntilNextTick: msUntilNextTick ?? options.msUntilNextTick(), adminEmpires } : { type, adminEmpires };
    sendText(socket, `${JSON.stringify(rest).slice(0, -1)},"view":${view}}`, options.security.maxBufferedBytes, options.log);
    sent.view = print;
    sent.missed = null;
  }

  private sendAdmins(force: boolean): void {
    let text: string | undefined;
    this.each((socket, conn) => {
      if (this.options.isAdmin(conn)) this.sendAdminText(socket, (text ??= JSON.stringify(this.options.adminMessage())), force);
    });
  }

  private sendAdminText(socket: WebSocket, text: string, force: boolean): void {
    if (this.behind(socket)) return this.schedule();
    const print = fingerprint(text);
    const sent = this.sentTo(socket);
    if (!force && print === sent.admin) return;
    sendText(socket, text, this.options.security.maxBufferedBytes, this.options.log);
    sent.admin = print;
  }

  private behind(socket: WebSocket): boolean {
    return socket.bufferedAmount > this.options.security.stateSkipBytes;
  }

  private sentTo(socket: WebSocket): Sent {
    let sent = this.sent.get(socket);
    if (!sent) this.sent.set(socket, (sent = { view: null, admin: null, missed: null }));
    return sent;
  }

  /** Alle offenen, beigetretenen Verbindungen; ein Fehler bei einem Empfänger hält die übrigen nicht auf (Phase 166). */
  private each(work: (socket: WebSocket, conn: Connection) => void): void {
    for (const [socket, conn] of this.options.clients) {
      if (conn.empireId !== null && socket.readyState === socket.OPEN) this.guarded(conn, () => work(socket, conn));
    }
  }

  private guarded(conn: Connection, work: () => void): void {
    try {
      work();
    } catch (error) {
      this.options.log(`FEHLER beim Senden an ${conn.empireId}: ${String(error)}`);
    }
  }

  private schedule(): void {
    if (this.timer || this.closed) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      try {
        this.flush();
      } catch (error) {
        this.options.log(`FEHLER beim Verteilen: ${String(error)}`);
      }
    }, this.options.security.stateBroadcastMs);
  }

  private cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
