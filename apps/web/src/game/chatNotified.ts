/**
 * Bis zu welcher Chatnachricht es schon Hinweise gab, je Partie (Schlüssel wie awayGameKey) im localStorage.
 * So meldet ein nach dem Beitritt nachgeladener Verlauf nur, was seit dem letzten Besuch dazukam – nicht den
 * ganzen bekannten Verlauf erneut.
 */
import type { ChatMessage } from '@quadrant-reign/game-core';
import type { StorageLike } from './persistence';

export const CHAT_NOTIFIED_KEY = 'quadrant-reign.chatNotified';

function loadAll(storage: StorageLike): Record<string, number> {
  try {
    const raw = storage.getItem(CHAT_NOTIFIED_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const all: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (Number.isInteger(value)) Object.defineProperty(all, key, { value, enumerable: true, writable: true, configurable: true });
    }
    return all;
  } catch {
    return {};
  }
}

export function loadChatNotified(storage: StorageLike, key: string): number | null {
  const all = loadAll(storage);
  return Object.prototype.hasOwnProperty.call(all, key) ? all[key]! : null;
}

export function saveChatNotified(storage: StorageLike, key: string, id: number): void {
  const all = loadAll(storage);
  if (Object.prototype.hasOwnProperty.call(all, key) && all[key] === id) return;
  Object.defineProperty(all, key, { value: id, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(CHAT_NOTIFIED_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: dann gilt die Marke nur bis zum Neuladen
  }
}

/**
 * Ab welcher Nachrichten-ID (ausschließlich) nach einem nachgeladenen Verlauf Hinweise kommen. Ohne gespeicherte
 * Marke (erster Besuch in diesem Browser) und bei einer Marke jenseits des Verlaufs (neue Partie auf dem Server,
 * Nummern beginnen wieder bei 1) gilt der ganze Verlauf als bekannt.
 */
export function chatBaselineAfterHistory(messages: readonly ChatMessage[], stored: number | null): number {
  const latest = messages.reduce((max, m) => Math.max(max, m.id), 0);
  return stored === null || stored > latest ? latest : stored;
}
