/**
 * WebSocket-Transport: verbindet Clients mit dem GameRoom, taktet die Ticks und verteilt Sichten.
 */
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CLOSE_CODE_REPLACED,
  parseClientMessage,
  PROTOCOL_VERSION,
  type ClientMessage,
  type EmpireId,
  type ProtocolErrorCode,
  type ServerMessage,
} from '@quadrant-reign/game-core';
import type { GameRoom } from './room';

/** Größte erlaubte Nachricht eines Clients (Aktionen sind klein) */
export const MAX_MESSAGE_BYTES = 16 * 1024;

export interface GameServerOptions {
  /** 0 = freien Port wählen */
  port: number;
  tickIntervalMs: number;
  room: GameRoom;
  /** Wird nach jeder Änderung am Spielstand aufgerufen (Speichern) */
  onChange?: (room: GameRoom) => void;
  now?: () => number;
  log?: (message: string) => void;
}

export interface GameServer {
  port: number;
  /** Nächster geplanter Tick (ms seit Epoche) */
  nextTickAt: () => number;
  /** Führt sofort einen Tick aus und plant den nächsten neu (für Tests) */
  tickNow: () => void;
  close: () => Promise<void>;
}

export function startGameServer(options: GameServerOptions): Promise<GameServer> {
  const { room, tickIntervalMs } = options;
  const now = options.now ?? Date.now;
  const log = options.log ?? (() => {});
  const onChange = options.onChange ?? (() => {});

  /** Verbundene Sockets → Imperium (null = noch nicht beigetreten) */
  const clients = new Map<WebSocket, EmpireId | null>();
  let nextTickAt = now() + tickIntervalMs;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const wss = new WebSocketServer({ port: options.port, maxPayload: MAX_MESSAGE_BYTES });

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  function sendError(socket: WebSocket, code: ProtocolErrorCode): void {
    send(socket, { type: 'ERROR', code });
  }

  /** Schickt jedem beigetretenen Client seine eigene Sicht. */
  function broadcast(make: (empireId: EmpireId) => ServerMessage, except?: WebSocket): void {
    for (const [socket, empireId] of clients) {
      if (empireId !== null && socket !== except) send(socket, make(empireId));
    }
  }

  function runTick(): void {
    try {
      room.tick();
      onChange(room);
    } catch (error) {
      log(`Fehler im Tick: ${String(error)}`);
    }
    nextTickAt = now() + tickIntervalMs;
    broadcast((id) => ({ type: 'TICK_UPDATE', view: room.view(id), msUntilNextTick: tickIntervalMs }));
  }

  function schedule(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(
      () => {
        runTick();
        schedule();
      },
      Math.max(0, nextTickAt - now()),
    );
  }

  function handleJoin(socket: WebSocket, msg: Extract<ClientMessage, { type: 'JOIN' }>): void {
    if (clients.get(socket) != null) return sendError(socket, 'ALREADY_JOINED');
    if (msg.protocol !== PROTOCOL_VERSION) return sendError(socket, 'PROTOCOL_MISMATCH');
    const result = room.join(msg.name, msg.race, msg.token);
    if (!result.ok) return sendError(socket, result.code);

    // Dieselbe Person an anderer Stelle (z. B. zweiter Tab) wird abgemeldet.
    for (const [other, id] of clients) {
      if (other !== socket && id === result.empireId) {
        clients.set(other, null);
        other.close(CLOSE_CODE_REPLACED, 'replaced');
      }
    }
    clients.set(socket, result.empireId);
    send(socket, {
      type: 'WELCOME',
      playerId: result.empireId,
      token: result.token,
      view: room.view(result.empireId),
      tickIntervalMs,
      msUntilNextTick: Math.max(0, nextTickAt - now()),
    });
    if (!result.rejoined) {
      log(`Beitritt: ${result.empireId}`);
      onChange(room);
      // Das neue Imperium erscheint bei allen anderen in der Galaxie.
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id) }), socket);
    }
  }

  function handleAction(socket: WebSocket, msg: Extract<ClientMessage, { type: 'ACTION' }>): void {
    const empireId = clients.get(socket);
    if (empireId == null) return sendError(socket, 'NOT_JOINED');
    let result;
    try {
      result = room.act(empireId, msg.action);
    } catch (error) {
      log(`Fehler bei Aktion ${msg.action.type}: ${String(error)}`);
      result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
    }
    send(socket, { type: 'ACTION_RESULT', requestId: msg.requestId, result });
    if (result.ok) {
      onChange(room);
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id) }));
    }
  }

  wss.on('connection', (socket) => {
    clients.set(socket, null);
    socket.on('message', (data, isBinary) => {
      if (isBinary) return sendError(socket, 'INVALID_MESSAGE');
      let parsed: unknown;
      try {
        parsed = JSON.parse(data.toString());
      } catch {
        return sendError(socket, 'INVALID_MESSAGE');
      }
      const msg = parseClientMessage(parsed);
      if (!msg) return sendError(socket, 'INVALID_MESSAGE');
      if (msg.type === 'JOIN') handleJoin(socket, msg);
      else handleAction(socket, msg);
    });
    socket.on('close', () => clients.delete(socket));
    socket.on('error', (error) => log(`Socket-Fehler: ${String(error)}`));
  });

  return new Promise((resolve, reject) => {
    wss.once('error', reject);
    wss.once('listening', () => {
      wss.off('error', reject);
      wss.on('error', (error) => log(`Serverfehler: ${String(error)}`));
      const address = wss.address();
      const port = typeof address === 'object' && address ? address.port : options.port;
      nextTickAt = now() + tickIntervalMs;
      schedule();
      resolve({
        port,
        nextTickAt: () => nextTickAt,
        tickNow: () => {
          runTick();
          schedule();
        },
        close: () =>
          new Promise<void>((done) => {
            if (timer) clearTimeout(timer);
            timer = null;
            for (const socket of clients.keys()) socket.terminate();
            wss.close(() => done());
          }),
      });
    });
  });
}
