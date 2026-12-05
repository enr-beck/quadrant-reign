/**
 * Chat im Browser ohne React und ohne Netzwerk: Blockierliste und zuletzt gelesene Nachricht je Server,
 * Sichtbarkeit und Zähler. Blockieren wirkt nur in diesem Browser (der Server kennt es nicht).
 */
import type { ChatMessage, EmpireId } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';

export const CHAT_KEY = 'quadrant-reign.chat';

/** Höchstens so viele Nachrichten hält der Client (der Server schickt ohnehin nur seinen Verlauf). */
export const CHAT_CLIENT_LIMIT = 200;

/** Einstellungen des Chats für einen Server. */
export interface ChatPrefs {
  /** blockierte Imperien mit dem zuletzt bekannten Namen */
  blocked: Record<EmpireId, string>;
  /** höchste gelesene Nachrichten-ID */
  seenId: number;
}

export const EMPTY_CHAT_PREFS: ChatPrefs = { blocked: {}, seenId: 0 };

type Stored = Record<string, ChatPrefs>;

function readAll(storage: StorageLike): Stored {
  try {
    const raw = storage.getItem(CHAT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Stored) : {};
  } catch {
    return {};
  }
}

/** Einstellungen für einen Server; Ungültiges fällt auf leer zurück. */
export function loadChatPrefs(storage: StorageLike, serverUrl: string): ChatPrefs {
  const all = readAll(storage);
  const entry = Object.prototype.hasOwnProperty.call(all, serverUrl) ? all[serverUrl] : undefined;
  if (!entry || typeof entry !== 'object') return EMPTY_CHAT_PREFS;
  const blocked: Record<EmpireId, string> = {};
  if (typeof entry.blocked === 'object' && entry.blocked !== null) {
    for (const [id, name] of Object.entries(entry.blocked)) {
      if (typeof name === 'string') Object.defineProperty(blocked, id, { value: name, enumerable: true, writable: true, configurable: true });
    }
  }
  const seenId = typeof entry.seenId === 'number' && Number.isFinite(entry.seenId) ? entry.seenId : 0;
  return { blocked, seenId };
}

export function saveChatPrefs(storage: StorageLike, serverUrl: string, prefs: ChatPrefs): void {
  try {
    const all = readAll(storage);
    // defineProperty: auch eine Adresse wie "__proto__" bleibt ein gewöhnlicher Schlüssel
    Object.defineProperty(all, serverUrl, { value: prefs, enumerable: true, writable: true, configurable: true });
    storage.setItem(CHAT_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: gilt dann nur bis zum Neuladen
  }
}

/** Übernimmt den Verlauf des Servers (ersetzt) oder hängt eine Nachricht an (ohne Doppelte). */
export function mergeChat(current: readonly ChatMessage[], incoming: readonly ChatMessage[], replace: boolean): ChatMessage[] {
  const base = replace ? [] : current;
  const known = new Set(base.map((m) => m.id));
  const merged = [...base, ...incoming.filter((m) => !known.has(m.id))].sort((a, b) => a.id - b.id);
  return merged.slice(-CHAT_CLIENT_LIMIT);
}

export function isBlocked(prefs: ChatPrefs, empireId: EmpireId): boolean {
  return Object.prototype.hasOwnProperty.call(prefs.blocked, empireId);
}

/** Sichtbare Nachrichten und wie viele wegen Blockierens ausgeblendet sind. */
export function visibleChat(messages: readonly ChatMessage[], prefs: ChatPrefs): { visible: ChatMessage[]; hidden: number } {
  const visible = messages.filter((m) => !isBlocked(prefs, m.empireId));
  return { visible, hidden: messages.length - visible.length };
}

/** Ungelesene Nachrichten anderer, nicht blockierter Imperien. */
export function unreadChat(messages: readonly ChatMessage[], prefs: ChatPrefs, selfId: EmpireId): number {
  // Neue Partie auf dem Server: Nummern beginnen wieder bei 1, die alte Lesemarke gilt nicht mehr
  const top = messages.reduce((max, m) => Math.max(max, m.id), 0);
  const seen = prefs.seenId > top ? 0 : prefs.seenId;
  return messages.filter((m) => m.id > seen && m.empireId !== selfId && !isBlocked(prefs, m.empireId)).length;
}

export function blockEmpire(prefs: ChatPrefs, empireId: EmpireId, name: string): ChatPrefs {
  return { ...prefs, blocked: { ...prefs.blocked, [empireId]: name } };
}

export function unblockEmpire(prefs: ChatPrefs, empireId: EmpireId): ChatPrefs {
  const blocked = { ...prefs.blocked };
  delete blocked[empireId];
  return { ...prefs, blocked };
}

export function markChatSeen(prefs: ChatPrefs, messages: readonly ChatMessage[]): ChatPrefs {
  if (messages.length === 0) return prefs;
  const top = messages.reduce((max, m) => Math.max(max, m.id), 0);
  return top === prefs.seenId ? prefs : { ...prefs, seenId: top };
}
