/**
 * Kontolöschung in allen Welten (Phase 167). Jede Welt ist ein eigener Prozess mit eigenen Daten, die Konten teilen sich
 * alle. Deshalb gleicht jede Welt beim Start und danach alle ACCOUNT_SYNC_MS mit der Kontendatenbank ab: Gelöschte Konten
 * verlieren auch hier ihr Imperium und den Bezug zu ihren Daten, und Verbindungen enden, deren Sitzung es nicht mehr gibt.
 */
import type { WebSocket } from 'ws';
import { CLOSE_CODE_ACCOUNT_DELETED, type EmpireId } from '@quadrant-reign/game-core';
import type { DeletedAccount } from './accounts';
import type { ServerContext } from './handlers/context';
import { hashToken } from './security';
import { anonymizeArchivedAccount } from './seasonAdmin';

export const ACCOUNT_SYNC_MS = 10_000;

/**
 * Entfernt alles in dieser Welt, was auf das Konto verweist; mehrfach aufrufen schadet nicht. Der Chat früherer Seasons
 * kommt vor den Ranglisten, denn nur diese sagen, welches Imperium dem Konto gehörte. Ohne `createdAt` (vor Phase 167
 * gelöscht) zählt nur die Nummer. Gibt das freigegebene Imperium zurück.
 */
export function removeAccountData(ctx: Pick<ServerContext, 'room' | 'push' | 'achievements' | 'feedback' | 'seasons'>, id: number, createdAt: number | null): EmpireId | null {
  const { room } = ctx;
  const [released] = room.releaseDeletedAccounts((accountId, at) => accountId === id && (createdAt === null || at === undefined || at === createdAt));
  ctx.push?.removeAccount(id);
  ctx.achievements?.removeAccount(id);
  ctx.feedback?.anonymizeAccount(id);
  if (ctx.seasons) {
    for (const { matchId, empireId } of ctx.seasons.store.accountEmpires(id)) {
      // Das aktuelle Imperium ist oben freigegeben; ein Zwischenstand dieser Season im Archiv nennt es ebenfalls
      if (matchId !== room.matchId) room.chat.removeEmpireOf(matchId, empireId);
    }
    anonymizeArchivedAccount(ctx.seasons, id);
  }
  return released?.empireId ?? null;
}

/** Nach dem Freigeben: speichern, neue Sichten, und der Chat des Imperiums verschwindet bei allen. */
export function announceReleased(ctx: ServerContext): void {
  ctx.changed();
  ctx.state.changed();
  for (const [socket, conn] of ctx.clients) {
    if (conn.empireId !== null) ctx.sendChatState(socket, conn.empireId, true);
  }
}

/** Abmelden und trennen; danach zählt die Verbindung zu keinem Konto und Imperium mehr. */
export function dropConnection(ctx: Pick<ServerContext, 'clients'>, socket: WebSocket, code: number, reason: string): void {
  const conn = ctx.clients.get(socket);
  if (conn) {
    conn.account = null;
    conn.session = null;
    conn.empireId = null;
  }
  socket.close(code, reason);
}

export class AccountSync {
  /** bis hier ist die Liste gelöschter Konten in diesem Prozess abgearbeitet; nach einem Neustart wieder von vorn */
  private done = 0;

  constructor(private readonly ctx: ServerContext) {}

  run(): void {
    this.removeDeleted();
    this.closeEnded();
  }

  private removeDeleted(): void {
    const { ctx } = this;
    let released = false;
    // Wirft ein Eintrag, bleibt er stehen und kommt beim nächsten Mal wieder dran
    try {
      for (const entry of ctx.auth.deletedAccounts(this.done)) {
        const empireId = this.removeOne(entry);
        if (empireId !== null) {
          released = true;
          ctx.log(`Konto #${entry.id} wurde gelöscht: Imperium ${empireId} an die KI`);
        }
        this.done = entry.seq;
      }
    } finally {
      if (released) announceReleased(ctx);
    }
  }

  private removeOne(entry: DeletedAccount): EmpireId | null {
    return this.ctx.auth.account(entry.id) === null ? removeAccountData(this.ctx, entry.id, entry.createdAt) : null;
  }

  private closeEnded(): void {
    const { ctx } = this;
    for (const [socket, conn] of ctx.clients) {
      if (conn.account === null || conn.session === null || ctx.auth.sessionValid(hashToken(conn.session), ctx.now())) continue;
      const exists = ctx.auth.account(conn.account.id)?.createdAt === conn.account.createdAt;
      if (exists) dropConnection(ctx, socket, 1000, 'session ended');
      else dropConnection(ctx, socket, CLOSE_CODE_ACCOUNT_DELETED, 'account deleted');
    }
  }
}
