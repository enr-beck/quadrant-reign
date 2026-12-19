/**
 * Chat im Browser ohne React und ohne Netzwerk: Verlauf je Kanal zusammenführen, Reiter, Lesemarken und Zähler.
 * Was jemand sehen darf (Räume, Direktnachrichten, Blockierungen), entscheidet der Server; hier wird nur angezeigt.
 */
import { allianceChannel, allianceReportsChannel, CHAT_GENERAL, CHAT_SYSTEM_EMPIRE, dmPartner, parseChannel, parseSystemNotice, roomChannel, type Alliance, type ChatMessage, type ChatReaction, type ChatRoomInfo, type EmpireId } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';

export const CHAT_KEY = 'quadrant-reign.chat';

/** Höchstens so viele Nachrichten je Kanal hält der Client (der Server schickt ohnehin nur seinen Verlauf). */
export const CHAT_CLIENT_LIMIT = 200;

/** Mit nachgeladenen älteren Nachrichten (Phase 108) hält der Client je Kanal höchstens so viele. */
export const CHAT_CLIENT_MAX = 1000;

/** Einstellungen des Chats für einen Server: höchste gelesene Nachrichten-ID je Kanal. */
export interface ChatPrefs {
  seen: Record<string, number>;
}

export const EMPTY_CHAT_PREFS: ChatPrefs = { seen: {} };

type Stored = Record<string, unknown>;

const own = (o: object, key: string): boolean => Object.prototype.hasOwnProperty.call(o, key);

/** Setzt einen Schlüssel auch dann als gewöhnliche Eigenschaft, wenn er "__proto__" heißt. */
function put<T>(o: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(o, key, { value, enumerable: true, writable: true, configurable: true });
}

function readAll(storage: StorageLike): Stored {
  try {
    const raw = storage.getItem(CHAT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Stored) : {};
  } catch {
    return {};
  }
}

/** Einstellungen für einen Server; Ungültiges fällt auf leer zurück. Die frühere lokale Blockierliste wird ignoriert. */
export function loadChatPrefs(storage: StorageLike, serverUrl: string): ChatPrefs {
  const all = readAll(storage);
  const entry = own(all, serverUrl) ? all[serverUrl] : undefined;
  if (!entry || typeof entry !== 'object') return EMPTY_CHAT_PREFS;
  const seen: Record<string, number> = {};
  const raw = (entry as { seen?: unknown; seenId?: unknown }).seen;
  if (typeof raw === 'object' && raw !== null) {
    for (const [channel, id] of Object.entries(raw)) {
      if (typeof id === 'number' && Number.isFinite(id)) put(seen, channel, id);
    }
  }
  // bis Version 0.35: eine Lesemarke für den einzigen, allgemeinen Chat
  const old = (entry as { seenId?: unknown }).seenId;
  if (!own(seen, CHAT_GENERAL) && typeof old === 'number' && Number.isFinite(old)) put(seen, CHAT_GENERAL, old);
  return { seen };
}

export function saveChatPrefs(storage: StorageLike, serverUrl: string, prefs: ChatPrefs): void {
  try {
    const all = readAll(storage);
    put<unknown>(all, serverUrl, prefs);
    storage.setItem(CHAT_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: gilt dann nur bis zum Neuladen
  }
}

/** Wie neue Nachrichten den bisherigen Verlauf ändern. */
export type ChatMergeScope = { kind: 'all' } | { kind: 'channel'; channel: string } | { kind: 'append' } | { kind: 'older' };

/**
 * Übernimmt Nachrichten des Servers: ganzer Verlauf (ersetzt alles), Verlauf eines Kanals (ersetzt nur diesen),
 * eine neue Nachricht oder nachgeladene ältere Nachrichten (jeweils ohne Doppelte). Je Kanal bleiben die letzten
 * CHAT_CLIENT_LIMIT; was der Spieler selbst nachgeladen hat, verdrängt eine neue Nachricht nicht (bis CHAT_CLIENT_MAX).
 */
export function mergeChat(current: readonly ChatMessage[], incoming: readonly ChatMessage[], scope: ChatMergeScope): ChatMessage[] {
  const base = scope.kind === 'all' ? [] : scope.kind === 'channel' ? current.filter((m) => m.channel !== scope.channel) : current;
  const known = new Set(base.map((m) => m.id));
  const merged = [...base, ...incoming.filter((m) => !known.has(m.id))].sort((a, b) => a.id - b.id);
  const countIn = (list: readonly ChatMessage[]) => {
    const counts = new Map<string, number>();
    for (const m of list) counts.set(m.channel, (counts.get(m.channel) ?? 0) + 1);
    return counts;
  };
  const before = countIn(base);
  // Mehr als CHAT_CLIENT_LIMIT hat ein Kanal nur durch Nachladen: dann wächst er bis CHAT_CLIENT_MAX weiter
  const limitOf = (channel: string) => (scope.kind === 'older' || (before.get(channel) ?? 0) > CHAT_CLIENT_LIMIT ? CHAT_CLIENT_MAX : CHAT_CLIENT_LIMIT);
  if ([...countIn(merged)].every(([channel, n]) => n <= limitOf(channel))) return merged;
  // von hinten zählen: die neuesten bleiben
  const kept: ChatMessage[] = [];
  const counts = new Map<string, number>();
  for (let i = merged.length - 1; i >= 0; i--) {
    const m = merged[i]!;
    const n = (counts.get(m.channel) ?? 0) + 1;
    counts.set(m.channel, n);
    if (n <= limitOf(m.channel)) kept.push(m);
  }
  return kept.reverse();
}

/** Neue Reaktionen einer Nachricht (Phase 118); unbekannte Nachrichten ändern nichts, leere Liste entfernt das Feld. */
export function applyReactions(messages: ChatMessage[], messageId: number, reactions: ChatReaction[]): ChatMessage[] {
  const index = messages.findIndex((m) => m.id === messageId);
  if (index < 0) return messages;
  const { reactions: _old, ...rest } = messages[index]!;
  const next = [...messages];
  next[index] = reactions.length > 0 ? { ...rest, reactions } : rest;
  return next;
}

/** Nach dem Verlassen eines Raums: dessen Nachrichten verschwinden. */
export function keepJoinedRooms(messages: ChatMessage[], rooms: readonly ChatRoomInfo[]): ChatMessage[] {
  const joined = new Set(rooms.map((r) => roomChannel(r.key)));
  const kept = messages.filter((m) => parseChannel(m.channel)?.kind !== 'room' || joined.has(m.channel));
  return kept.length === messages.length ? messages : kept;
}

/** Nachrichten früherer Allianzen blendet der Client aus (Phase 91); der Server schickt sie ohnehin nicht mehr. */
export function keepOwnAlliance(messages: ChatMessage[], allianceId: number | undefined): ChatMessage[] {
  const kept = messages.filter((m) => {
    const channel = parseChannel(m.channel);
    return (channel?.kind !== 'alliance' && channel?.kind !== 'allianceReports') || channel.allianceId === allianceId;
  });
  return kept.length === messages.length ? messages : kept;
}

export function messagesIn(messages: readonly ChatMessage[], channel: string): ChatMessage[] {
  return messages.filter((m) => m.channel === channel);
}

/** Systemnachricht über einen Bericht, den der Spieler selbst geteilt hat (Phase 148): nichts Neues für ihn. */
function isOwnShare(m: ChatMessage, selfId: EmpireId): boolean {
  if (m.empireId !== CHAT_SYSTEM_EMPIRE) return false;
  const notice = parseSystemNotice(m.text);
  return notice?.kind === 'allyReport' && notice.sharedBy === selfId;
}

/** Ungelesene Nachrichten anderer je Kanal. */
export function unreadByChannel(messages: readonly ChatMessage[], prefs: ChatPrefs, selfId: EmpireId): Record<string, number> {
  const top = new Map<string, number>();
  for (const m of messages) top.set(m.channel, Math.max(top.get(m.channel) ?? 0, m.id));
  const unread: Record<string, number> = {};
  for (const m of messages) {
    if (m.empireId === selfId || isOwnShare(m, selfId)) continue;
    const marker = own(prefs.seen, m.channel) ? prefs.seen[m.channel]! : 0;
    // Neue Partie auf dem Server: Nummern beginnen wieder bei 1, die alte Lesemarke gilt nicht mehr
    const seen = marker > top.get(m.channel)! ? 0 : marker;
    if (m.id > seen) put(unread, m.channel, (own(unread, m.channel) ? unread[m.channel]! : 0) + 1);
  }
  return unread;
}

export function totalUnread(unread: Record<string, number>): number {
  return Object.values(unread).reduce((sum, n) => sum + n, 0);
}

/** Alle Nachrichten eines Kanals als gelesen merken. */
export function markChannelSeen(prefs: ChatPrefs, channel: string, messages: readonly ChatMessage[]): ChatPrefs {
  const top = messages.reduce((max, m) => (m.channel === channel ? Math.max(max, m.id) : max), 0);
  if (top === 0 || (own(prefs.seen, channel) && prefs.seen[channel] === top)) return prefs;
  const seen = { ...prefs.seen };
  put(seen, channel, top);
  return { seen };
}

/** Ein Reiter im Chat. */
export type ChatTab =
  | { channel: string; kind: 'general' }
  | { channel: string; kind: 'room'; name: string; members: number }
  | { channel: string; kind: 'alliance'; name: string; tag: string; members: number }
  /** Berichte-Kanal der Allianz (Phase 148): nur Systemnachrichten */
  | { channel: string; kind: 'allianceReports'; name: string; tag: string }
  | { channel: string; kind: 'dm'; partnerId: EmpireId; name: string };

/**
 * Reiter: allgemein, die eigene Allianz (Chat und Berichte), eigene Räume (nach Namen), dann Direktgespräche (aus dem Verlauf und gerade geöffnete),
 * jeweils unter dem aktuellen Namen des Gesprächspartners.
 */
export function chatTabs(
  messages: readonly ChatMessage[],
  rooms: readonly ChatRoomInfo[],
  selfId: EmpireId,
  names: (id: EmpireId) => string | undefined,
  openDms: readonly string[] = [],
  alliance?: Alliance,
): ChatTab[] {
  const tabs: ChatTab[] = [{ channel: CHAT_GENERAL, kind: 'general' }];
  if (alliance) {
    tabs.push({ channel: allianceChannel(alliance.id), kind: 'alliance', name: alliance.name, tag: alliance.tag, members: alliance.members.length });
    tabs.push({ channel: allianceReportsChannel(alliance.id), kind: 'allianceReports', name: alliance.name, tag: alliance.tag });
  }
  for (const room of [...rooms].sort((a, b) => a.name.localeCompare(b.name))) {
    tabs.push({ channel: roomChannel(room.key), kind: 'room', name: room.name, members: room.members });
  }
  const lastName = new Map<EmpireId, string>();
  const dms: string[] = [];
  for (const m of messages) {
    const partner = dmPartner(m.channel, selfId);
    if (partner === null) continue;
    if (!dms.includes(m.channel)) dms.push(m.channel);
    if (m.empireId === partner) lastName.set(partner, m.name);
  }
  for (const channel of openDms) if (!dms.includes(channel) && dmPartner(channel, selfId) !== null) dms.push(channel);
  for (const channel of dms) {
    const partnerId = dmPartner(channel, selfId)!;
    tabs.push({ channel, kind: 'dm', partnerId, name: names(partnerId) ?? lastName.get(partnerId) ?? partnerId });
  }
  return tabs;
}

/** Kalendertag eines Zeitpunkts (ms seit Epoche) in der Zeitzone des Spielers als "JJJJ-MM-TT". `timeZone` nur für Tests. */
export function localDayKey(ms: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Tag vor einem Kalendertag "JJJJ-MM-TT" (unabhängig von Zeitzonen und Sommerzeit). */
function previousDayKey(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Trennlinie vor einer Nachricht: neuer Kalendertag (`day` als "JJJJ-MM-TT"), heute, gestern oder ein anderes Datum. */
export interface ChatDayBreak {
  day: string;
  kind: 'today' | 'yesterday' | 'date';
}

/**
 * Trennlinien zwischen Nachrichten an verschiedenen Tagen: je Nachricht die Trennlinie davor oder `null`.
 * Die erste Nachricht der Liste bekommt immer eine. Tage gelten in der Zeitzone des Spielers.
 */
export function chatDayBreaks(messages: readonly { sentAt: number }[], now: number, timeZone?: string): (ChatDayBreak | null)[] {
  const today = localDayKey(now, timeZone);
  const yesterday = previousDayKey(today);
  let last: string | null = null;
  return messages.map((msg) => {
    const day = localDayKey(msg.sentAt, timeZone);
    if (day === last) return null;
    last = day;
    return { day, kind: day === today ? 'today' : day === yesterday ? 'yesterday' : 'date' };
  });
}
