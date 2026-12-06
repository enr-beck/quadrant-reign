/**
 * Chat einer Partie: die letzten Nachrichten, fortlaufend nummeriert. Kein Teil des Spielstands –
 * gespeichert wird der Verlauf trotzdem mit der Partie, damit er einen Neustart des Servers übersteht.
 */
import { MAX_CHAT_MESSAGE_LENGTH, type ChatMessage, type EmpireId } from '@quadrant-reign/game-core';

/** Standard für die Zahl gespeicherter Nachrichten (Serverkonfiguration CHAT_HISTORY). */
export const DEFAULT_CHAT_HISTORY = 100;

export class ChatLog {
  private readonly log: ChatMessage[];
  private nextId: number;

  constructor(
    private readonly max: number,
    messages: readonly ChatMessage[] = [],
  ) {
    this.log = max > 0 ? messages.slice(-max) : [];
    this.nextId = messages.reduce((top, m) => Math.max(top, m.id), 0) + 1;
  }

  /** Hängt eine (bereits bereinigte) Nachricht an; die älteste fällt weg, wenn der Verlauf voll ist. */
  add(empireId: EmpireId, name: string, text: string, sentAt: number): ChatMessage {
    const message: ChatMessage = { id: this.nextId++, empireId, name, text, sentAt };
    this.log.push(message);
    if (this.log.length > this.max) this.log.splice(0, this.log.length - this.max);
    return message;
  }

  messages(): ChatMessage[] {
    return this.log.map((m) => ({ ...m }));
  }

  /** Entfernt alle Nachrichten eines Imperiums (Konto gelöscht); die Nummerierung läuft weiter. */
  removeFrom(empireId: EmpireId): void {
    for (let i = this.log.length - 1; i >= 0; i--) if (this.log[i]!.empireId === empireId) this.log.splice(i, 1);
  }
}

/** Liest den Chat aus einer Speicherdatei; ungültige Einträge fallen weg (fehlend = leer). */
export function checkChat(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return [];
  const messages: ChatMessage[] = [];
  for (const raw of value as unknown[]) {
    if (typeof raw !== 'object' || raw === null) continue;
    const m = raw as Partial<Record<keyof ChatMessage, unknown>>;
    if (
      typeof m.id === 'number' &&
      Number.isSafeInteger(m.id) &&
      typeof m.empireId === 'string' &&
      typeof m.name === 'string' &&
      typeof m.text === 'string' &&
      m.text.length <= MAX_CHAT_MESSAGE_LENGTH * 2 &&
      typeof m.sentAt === 'number' &&
      Number.isFinite(m.sentAt)
    ) {
      messages.push({ id: m.id, empireId: m.empireId, name: m.name, text: m.text, sentAt: m.sentAt });
    }
  }
  return messages;
}
