/**
 * Entwurf im Chat (Phase 165): übersteht den Wechsel in eine andere Welt und zurück, der die Seite neu lädt. Er liegt je
 * Server und Imperium in der sessionStorage, also nur in diesem Fenster und nur bis zum Schließen. Der Kanal gehört
 * dazu, damit der Text einer Direktnachricht nicht im allgemeinen Chat landet.
 */
export interface ChatDraft {
  channel: string;
  text: string;
}

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const keyFor = (serverUrl: string, empireId: string) => `quadrant-reign.chat-draft:${serverUrl}|${empireId}`;

export function draftStorage(): DraftStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadChatDraft(storage: DraftStorage | null, serverUrl: string, empireId: string): ChatDraft | null {
  try {
    const v: unknown = JSON.parse(storage?.getItem(keyFor(serverUrl, empireId)) ?? 'null');
    if (typeof v !== 'object' || v === null) return null;
    const { channel, text } = v as Partial<ChatDraft>;
    return typeof channel === 'string' && typeof text === 'string' && text !== '' ? { channel, text } : null;
  } catch {
    return null;
  }
}

export function saveChatDraft(storage: DraftStorage | null, serverUrl: string, empireId: string, draft: ChatDraft): void {
  try {
    if (draft.text === '') storage?.removeItem(keyFor(serverUrl, empireId));
    else storage?.setItem(keyFor(serverUrl, empireId), JSON.stringify(draft));
  } catch {
    // Speicher voll oder gesperrt: Der Entwurf gilt nur bis zum Neuladen
  }
}
