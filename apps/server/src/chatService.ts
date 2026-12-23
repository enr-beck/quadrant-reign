/**
 * Chat einer Partie (Phase 36): wer was sehen und schicken darf, Räume, Direktnachrichten, Blockieren und Melden.
 * Speichert über den ChatStore; die Namen kommen aus dem Spielstand (über `empire`).
 *
 * Sichtbarkeit: allgemeiner Chat für alle, Räume nur für Mitglieder, Direktnachrichten nur für die beiden Beteiligten –
 * jeweils ohne Nachrichten von Imperien, die der Betrachter blockiert hat.
 */
import {
  allianceChannel,
  allianceReportsChannel,
  CHAT_GENERAL,
  CHAT_OLDER_PAGE_SIZE,
  CHAT_REACTIONS,
  CHAT_REACTIONS_PER_MESSAGE,
  CHAT_SYSTEM_EMPIRE,
  dmChannel,
  formatSystemNotice,
  normalizeChatText,
  normalizeReportReason,
  normalizeRoomName,
  parseChannel,
  roomChannel,
  type AccountExport,
  type ChatBlockedEmpire,
  type ChatMessage,
  type ChatReaction,
  type ChatReactionId,
  type ChatReport,
  type ChatRoomInfo,
  type ChatRoomOp,
  type ChatSystemNotice,
  type EmpireId,
  type ProtocolErrorCode,
} from '@quadrant-reign/game-core';
import { DEFAULT_CHAT_HISTORY, type ChatStore } from './chat';

/** Standardgrenzen (Serverkonfiguration CHAT_ROOMS_PER_PLAYER, CHAT_REPORTS_PER_HOUR). */
export const DEFAULT_CHAT_ROOMS_PER_PLAYER = 10;
export const DEFAULT_CHAT_REPORTS_PER_HOUR = 5;
/** So viele Nachrichten des Gemeldeten gehen als Kontext mit einer Meldung. */
export const REPORT_CONTEXT_MESSAGES = 20;
/** So viele eigene Nachrichten im allgemeinen Chat zeigt die Admin-Ansicht eines Imperiums (Phase 49). */
export const ADMIN_CHAT_MESSAGES = 20;
/** So viele Meldungen bekommen Admins (neueste zuerst). */
export const ADMIN_REPORTS_LIMIT = 100;

const HOUR_MS = 60 * 60 * 1000;

export interface ChatLimits {
  /** Nachrichten je Kanal beim Beitritt */
  history: number;
  roomsPerPlayer: number;
  reportsPerHour: number;
}

/** Was der Chat über ein Imperium wissen muss. */
export interface ChatEmpire {
  name: string;
  isAI: boolean;
  /** Allianz laut Spielstand (Phase 91); bestimmt den Allianz-Kanal */
  allianceId?: number;
}

export type ChatSendResult = { ok: true; message: ChatMessage } | { ok: false; code: ProtocolErrorCode };
export type ChatReactResult = { ok: true; message: ChatMessage; changed: boolean } | { ok: false; code: ProtocolErrorCode };
export type ChatOpResult = { ok: true; channel?: string } | { ok: false; code: ProtocolErrorCode };

export class ChatService {
  private limits: ChatLimits;

  constructor(
    private readonly store: ChatStore,
    private readonly matchId: string,
    private readonly empire: (id: EmpireId) => ChatEmpire | null,
    limits: Partial<ChatLimits> = {},
  ) {
    this.limits = {
      history: limits.history ?? DEFAULT_CHAT_HISTORY,
      roomsPerPlayer: limits.roomsPerPlayer ?? DEFAULT_CHAT_ROOMS_PER_PLAYER,
      reportsPerHour: limits.reportsPerHour ?? DEFAULT_CHAT_REPORTS_PER_HOUR,
    };
  }

  /** Aktuelle Grenzen (Phase 125: übernimmt die neue Season). */
  currentLimits(): ChatLimits {
    return { ...this.limits };
  }

  /** Grenzen zur Laufzeit ändern (Admin-Einstellungen, Phase 100); fehlende Werte bleiben. */
  setLimits(limits: Partial<ChatLimits>): void {
    this.limits = { ...this.limits, ...limits };
  }

  /** Anderes, existierendes Imperium (Ziel von Direktnachricht, Blockieren, Melden). */
  private target(self: EmpireId, id: EmpireId): ChatEmpire | null {
    return id === self ? null : this.empire(id);
  }

  /** Nachricht in einen Kanal. Direktnachrichten nur an menschliche Spieler, die den Absender nicht blockiert haben. */
  send(sender: EmpireId, channel: string, text: string, now: number): ChatSendResult {
    const self = this.empire(sender);
    const clean = normalizeChatText(text);
    if (!self || clean === null) return { ok: false, code: 'INVALID_CHAT' };
    const parsed = parseChannel(channel);
    if (!parsed) return { ok: false, code: 'NOT_IN_CHANNEL' };
    // Berichte-Kanal (Phase 148): nur Systemnachrichten
    if (parsed.kind === 'allianceReports') return { ok: false, code: 'NOT_IN_CHANNEL' };
    if (parsed.kind === 'room' && !this.store.isMember(this.matchId, parsed.key, sender)) return { ok: false, code: 'NOT_IN_CHANNEL' };
    if (parsed.kind === 'alliance' && self.allianceId !== parsed.allianceId) return { ok: false, code: 'NOT_IN_CHANNEL' };
    if (parsed.kind === 'dm') {
      if (parsed.a !== sender && parsed.b !== sender) return { ok: false, code: 'NOT_IN_CHANNEL' };
      const partnerId = parsed.a === sender ? parsed.b : parsed.a;
      const partner = this.target(sender, partnerId);
      if (!partner || partner.isAI) return { ok: false, code: 'INVALID_TARGET' };
      if (this.store.isBlocked(this.matchId, sender, partnerId)) return { ok: false, code: 'TARGET_BLOCKED' };
      if (this.store.isBlocked(this.matchId, partnerId, sender)) return { ok: false, code: 'DM_REFUSED' };
    }
    return { ok: true, message: this.store.add(this.matchId, channel, sender, self.name, clean, now) };
  }

  /** Systemnachricht (Phase 124) in einen Kanal; der Client übersetzt den Hinweis. */
  system(channel: string, notice: ChatSystemNotice, now: number): ChatMessage {
    return this.store.add(this.matchId, channel, CHAT_SYSTEM_EMPIRE, '', formatSystemNotice(notice), now);
  }

  /**
   * Reaktion setzen oder entfernen (Phase 118). Nur auf Nachrichten, die das Imperium sieht; höchstens
   * CHAT_REACTIONS_PER_MESSAGE verschiedene Emojis je Nachricht. `changed` = false, wenn sich nichts geändert hat.
   */
  react(empireId: EmpireId, messageId: number, emoji: ChatReactionId, on: boolean, now: number): ChatReactResult {
    if (!this.empire(empireId)) return { ok: false, code: 'INVALID_TARGET' };
    const message = this.store.message(this.matchId, messageId);
    if (!message || !this.canSee(empireId, message)) return { ok: false, code: 'NOT_IN_CHANNEL' };
    if (!on) return { ok: true, message, changed: this.store.removeReaction(this.matchId, messageId, empireId, emoji) };
    if (this.store.reactions(this.matchId, [messageId]).some((r) => r.empireId === empireId && r.emoji === emoji)) return { ok: true, message, changed: false };
    if (this.store.reactionCount(this.matchId, messageId, empireId) >= CHAT_REACTIONS_PER_MESSAGE) return { ok: false, code: 'REACTION_LIMIT' };
    return { ok: true, message, changed: this.store.addReaction(this.matchId, messageId, empireId, emoji, now) };
  }

  /** Reaktionen der Nachrichten für `viewer`, ohne Imperien, die er blockiert hat (nur Emojis mit Reaktionen). */
  private reactionsFor(viewer: EmpireId, messageIds: readonly number[]): Map<number, ChatReaction[]> {
    const blocked = new Set(this.store.blockedBy(this.matchId, viewer));
    const byMessage = new Map<number, Map<ChatReactionId, ChatReaction['by']>>();
    for (const row of this.store.reactions(this.matchId, messageIds)) {
      if (blocked.has(row.empireId)) continue;
      let emojis = byMessage.get(row.messageId);
      if (!emojis) byMessage.set(row.messageId, (emojis = new Map()));
      let by = emojis.get(row.emoji);
      if (!by) emojis.set(row.emoji, (by = []));
      by.push({ empireId: row.empireId, name: this.empire(row.empireId)?.name ?? row.empireId });
    }
    const result = new Map<number, ChatReaction[]>();
    for (const [messageId, emojis] of byMessage) {
      result.set(
        messageId,
        CHAT_REACTIONS.filter((emoji) => emojis.has(emoji)).map((emoji) => ({ emoji, by: emojis.get(emoji)! })),
      );
    }
    return result;
  }

  /** Reaktionen einer Nachricht für `viewer` (Aktualisierung CHAT_REACTIONS). */
  reactionsOf(viewer: EmpireId, messageId: number): ChatReaction[] {
    return this.reactionsFor(viewer, [messageId]).get(messageId) ?? [];
  }

  /** Hängt die Reaktionen an die Nachrichten (nur dort, wo es welche gibt). */
  private withReactions(viewer: EmpireId, messages: ChatMessage[]): ChatMessage[] {
    const reactions = this.reactionsFor(viewer, messages.map((m) => m.id));
    return messages.map((m) => {
      const list = reactions.get(m.id);
      return list && list.length > 0 ? { ...m, reactions: list } : m;
    });
  }

  /** Sieht `viewer` diesen Kanal (allgemein, Raum als Mitglied, eigene Direktnachrichten)? */
  private seesChannel(viewer: EmpireId, channel: string): boolean {
    const parsed = parseChannel(channel);
    if (!parsed) return false;
    if (parsed.kind === 'general') return true;
    if (parsed.kind === 'room') return this.store.isMember(this.matchId, parsed.key, viewer);
    if (parsed.kind === 'alliance' || parsed.kind === 'allianceReports') return this.empire(viewer)?.allianceId === parsed.allianceId;
    return parsed.a === viewer || parsed.b === viewer;
  }

  /** Darf `viewer` diese Nachricht sehen? */
  canSee(viewer: EmpireId, message: ChatMessage): boolean {
    if (message.empireId !== viewer && this.store.isBlocked(this.matchId, viewer, message.empireId)) return false;
    return this.seesChannel(viewer, message.channel);
  }

  /** Allianz-Kanal von `viewer`, falls er in einer Allianz ist. */
  allianceChannelOf(viewer: EmpireId): string | null {
    const allianceId = this.empire(viewer)?.allianceId;
    return allianceId === undefined ? null : allianceChannel(allianceId);
  }

  /** Kanäle der eigenen Allianz (Chat und Berichte, Phase 148); ohne Allianz keine. */
  allianceChannelsOf(viewer: EmpireId): string[] {
    const allianceId = this.empire(viewer)?.allianceId;
    return allianceId === undefined ? [] : [allianceChannel(allianceId), allianceReportsChannel(allianceId)];
  }

  /** Alle Kanäle, die `viewer` sieht. */
  private channels(viewer: EmpireId): string[] {
    return [
      CHAT_GENERAL,
      ...this.allianceChannelsOf(viewer),
      ...this.store.roomsOf(this.matchId, viewer).map((r) => roomChannel(r.key)),
      ...this.store.dmChannels(this.matchId, viewer),
    ];
  }

  /** Die letzten Nachrichten eines Kanals für `viewer`, ohne Blockierte (leer, wenn er den Kanal nicht sieht). */
  channelHistory(viewer: EmpireId, channel: string): ChatMessage[] {
    if (!this.seesChannel(viewer, channel)) return [];
    const blocked = new Set(this.store.blockedBy(this.matchId, viewer));
    return this.withReactions(viewer, this.store.recent(this.matchId, channel, this.limits.history).filter((m) => !blocked.has(m.empireId)));
  }

  /**
   * Ältere Nachrichten eines Kanals vor `beforeId` für `viewer` (Phase 108), ohne Blockierte. `nextBeforeId` ist die
   * kleinste gelesene ID, auch wenn diese Nachricht blockiert ist, oder null, wenn davor nichts mehr kommt.
   */
  older(viewer: EmpireId, channel: string, beforeId: number): { messages: ChatMessage[]; nextBeforeId: number | null } {
    if (!this.seesChannel(viewer, channel)) return { messages: [], nextBeforeId: null };
    // eine Nachricht mehr lesen: Gibt es sie, kommt noch etwas
    const rows = this.store.before(this.matchId, channel, beforeId, CHAT_OLDER_PAGE_SIZE + 1);
    const page = rows.length > CHAT_OLDER_PAGE_SIZE ? rows.slice(1) : rows;
    const blocked = new Set(this.store.blockedBy(this.matchId, viewer));
    return {
      messages: this.withReactions(viewer, page.filter((m) => !blocked.has(m.empireId))),
      nextBeforeId: rows.length > CHAT_OLDER_PAGE_SIZE ? page[0]!.id : null,
    };
  }

  /** Verlauf beim Beitritt: die letzten Nachrichten jedes sichtbaren Kanals, nach ID. */
  history(viewer: EmpireId): ChatMessage[] {
    return this.channels(viewer)
      .flatMap((channel) => this.channelHistory(viewer, channel))
      .sort((a, b) => a.id - b.id);
  }

  state(viewer: EmpireId): { rooms: ChatRoomInfo[]; blocked: ChatBlockedEmpire[] } {
    return {
      rooms: this.store.roomsOf(this.matchId, viewer),
      blocked: this.store.blockedBy(this.matchId, viewer).map((empireId) => ({ empireId, name: this.empire(empireId)?.name ?? empireId })),
    };
  }

  /** Mitglieder eines Raums (für Aktualisierungen an die anderen Mitglieder). */
  roomMembers(key: string): EmpireId[] {
    return this.store.members(this.matchId, key);
  }

  /** Raum anlegen, betreten oder verlassen. Bei Erfolg der Kanal des Raums. */
  room(empireId: EmpireId, op: ChatRoomOp, rawName: string, now: number): ChatOpResult {
    const room = normalizeRoomName(rawName);
    if (!room || !this.empire(empireId)) return { ok: false, code: 'INVALID_ROOM' };
    const channel = roomChannel(room.key);
    if (op === 'leave') {
      return this.store.leaveRoom(this.matchId, room.key, empireId) ? { ok: true, channel } : { ok: false, code: 'NOT_IN_CHANNEL' };
    }
    const isMember = this.store.isMember(this.matchId, room.key, empireId);
    if (!isMember && this.store.roomsOf(this.matchId, empireId).length >= this.limits.roomsPerPlayer) return { ok: false, code: 'ROOM_LIMIT' };
    if (op === 'create') {
      return this.store.createRoom(this.matchId, room.key, room.name, empireId, now) ? { ok: true, channel } : { ok: false, code: 'ROOM_EXISTS' };
    }
    return this.store.joinRoom(this.matchId, room.key, empireId, now) === 'not_found' ? { ok: false, code: 'ROOM_NOT_FOUND' } : { ok: true, channel };
  }

  block(empireId: EmpireId, targetId: EmpireId, block: boolean, now: number): ChatOpResult {
    if (!this.empire(empireId) || !this.target(empireId, targetId)) return { ok: false, code: 'INVALID_TARGET' };
    if (block) this.store.block(this.matchId, empireId, targetId, now);
    else this.store.unblock(this.matchId, empireId, targetId);
    return { ok: true };
  }

  /** Meldung mit den letzten Nachrichten des Gemeldeten, die der Melder sehen konnte. */
  report(reporterId: EmpireId, targetId: EmpireId, rawReason: string, now: number): ChatOpResult & { id?: number } {
    const reporter = this.empire(reporterId);
    const target = reporter ? this.target(reporterId, targetId) : null;
    if (!reporter || !target) return { ok: false, code: 'INVALID_TARGET' };
    const reason = normalizeReportReason(rawReason);
    if (reason === null) return { ok: false, code: 'INVALID_REPORT' };
    if (this.store.reportsSince(this.matchId, reporterId, now - HOUR_MS) >= this.limits.reportsPerHour) return { ok: false, code: 'REPORT_RATE_LIMITED' };
    const channels = [
      CHAT_GENERAL,
      dmChannel(reporterId, targetId),
      ...(this.allianceChannelOf(reporterId) ? [this.allianceChannelOf(reporterId)!] : []),
      ...this.store.roomsOf(this.matchId, reporterId).map((r) => roomChannel(r.key)),
    ];
    const context = this.store.fromEmpireIn(this.matchId, targetId, channels, REPORT_CONTEXT_MESSAGES);
    const id = this.store.addReport(this.matchId, { at: now, reporterId, reporterName: reporter.name, reportedId: targetId, reportedName: target.name, reason, context });
    return { ok: true, id };
  }

  /** Die letzten eigenen Nachrichten eines Imperiums im allgemeinen Chat, älteste zuerst (Admin-Ansicht; Räume und Direktnachrichten bleiben privat). */
  recentGeneral(empireId: EmpireId, limit = ADMIN_CHAT_MESSAGES): ChatMessage[] {
    return this.store.fromEmpireIn(this.matchId, empireId, [CHAT_GENERAL], limit);
  }

  reports(): ChatReport[] {
    return this.store.reports(this.matchId, ADMIN_REPORTS_LIMIT);
  }

  openReports(): number {
    return this.store.openReports(this.matchId);
  }

  markHandled(id: number, now: number): boolean {
    return this.store.markHandled(this.matchId, id, now);
  }

  /** Konto gelöscht: Nachrichten, Räume und Blockierungen des Imperiums entfernen. */
  removeEmpire(empireId: EmpireId): void {
    this.store.removeEmpire(this.matchId, empireId);
  }

  /** Dasselbe in einer früheren Season (Phase 167). */
  removeEmpireOf(matchId: string, empireId: EmpireId): void {
    this.store.removeEmpire(matchId, empireId);
  }

  /** Chatdaten eines Imperiums für den Datenexport. */
  exportFor(empireId: EmpireId): Pick<AccountExport, 'chat' | 'chatRooms' | 'chatBlocked' | 'chatReports' | 'chatReactions'> {
    return {
      chat: this.store.fromEmpire(this.matchId, empireId),
      chatRooms: this.store.roomsOf(this.matchId, empireId).map((r) => r.name),
      chatBlocked: this.state(empireId).blocked,
      chatReports: this.store.reportsBy(this.matchId, empireId),
      chatReactions: this.store.reactionsBy(this.matchId, empireId),
    };
  }
}
