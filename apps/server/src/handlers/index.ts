/**
 * Verteiltabelle der Client-Nachrichten (Phase 87): je Nachrichtentyp ein Handler samt Voraussetzung.
 * Der Typ `HandlerTable<ClientMessageType>` erzwingt, dass jeder Typ des Protokolls genau einen Eintrag hat.
 */
import type { WebSocket } from 'ws';
import type { ClientMessage } from '@quadrant-reign/game-core';
import { accountHandlers } from './account';
import { adminHandlers } from './admin';
import { chatHandlers } from './chat';
import type { ClientMessageType, Connection, Handler, HandlerTable, JoinedConnection, ServerContext } from './context';
import { feedbackHandlers } from './feedback';
import { gameHandlers } from './game';
import { pushHandlers } from './push';
import { reportHandlers } from './reports';
import { seasonHandlers } from './seasons';
import { settingsHandlers } from './settings';

export const HANDLERS: HandlerTable<ClientMessageType> = {
  ...accountHandlers,
  ...gameHandlers,
  ...chatHandlers,
  ...feedbackHandlers,
  ...adminHandlers,
  ...seasonHandlers,
  ...settingsHandlers,
  ...reportHandlers,
  ...pushHandlers,
};

/** Typ einer ungültigen Nachricht fürs Protokoll, nur wenn es ihn gibt: fremder Text darf nicht ins Protokoll. */
export function knownMessageType(parsed: unknown): ClientMessageType | null {
  const type = typeof parsed === 'object' && parsed !== null ? (parsed as { type?: unknown }).type : undefined;
  return typeof type === 'string' && Object.hasOwn(HANDLERS, type) ? (type as ClientMessageType) : null;
}

/** Prüft die Voraussetzung des Handlers (beigetreten, Admin) an einer Stelle und ruft ihn auf. */
export function dispatch(ctx: ServerContext, socket: WebSocket, conn: Connection, msg: ClientMessage): void {
  // TypeScript kann Tabelleneintrag und Nachricht nicht über den Typ verknüpfen; HANDLERS ist vollständig typisiert.
  const handler = HANDLERS[msg.type] as Handler<ClientMessageType>;
  if (handler.needs === undefined) {
    void handler.handle(ctx, socket, conn, msg);
    return;
  }
  if (conn.empireId === null) return ctx.sendError(socket, 'NOT_JOINED');
  if (handler.needs === 'admin' && !ctx.isAdmin(conn)) {
    ctx.log(`Admin-Anfrage abgelehnt (kein Admin): ${msg.type} von ${conn.empireId} (${conn.ip})`);
    return ctx.sendError(socket, 'NOT_ADMIN');
  }
  void handler.handle(ctx, socket, conn as JoinedConnection, msg);
}
