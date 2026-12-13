/**
 * Hinweise zu neuen Ereignissen (0.57.1): vergleicht die Spielersicht mit dem zuletzt gesehenen Stand, fasst neue
 * Ereignisse und Direktnachrichten je Art zusammen, zeigt sie als Toast und spielt den passenden Ton.
 * Beim Laden einer Partie gelten Ereignisse als gesehen – Vergangenes zeigt die Rückkehr-Zusammenfassung. Vom Chat
 * meldet ein nachgeladener Verlauf nur Nachrichten nach der gespeicherten Marke (chatNotified.ts).
 */
import type { PlayerView } from '@quadrant-reign/game-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { awayGameKey } from './away';
import { chatBaselineAfterHistory, loadChatNotified, saveChatNotified } from './chatNotified';
import { collectNotifications, freshReactions, ownReactions, soundFor, type NotificationGroup, type NotificationSettings, type OwnReactions } from './notifications';
import { playTone } from './sound';
import { browserStorage, type GameApi } from './useGame';

export interface Toast extends NotificationGroup {
  id: number;
  /** Zeitpunkt des Erscheinens (ms), damit neue Hinweise die Uhr der älteren nicht neu starten */
  shownAt: number;
}

/** So lange bleibt ein Hinweis stehen (ms); Angriffe länger. */
const TOAST_MS = 8_000;
const ATTACK_TOAST_MS = 15_000;
/** Höchstens so viele Hinweise gleichzeitig, ältere fallen weg. */
const MAX_TOASTS = 4;

/**
 * `onBatch` bekommt jeden neuen Schwung (auch Arten nur mit System-Benachrichtigung), z. B. für Hinweise bei Fenster
 * im Hintergrund (useBackgroundAlerts).
 */
export function useNotifications(
  game: GameApi | null,
  settings: NotificationSettings,
  chatOpen: boolean,
  onBatch?: (groups: NotificationGroup[], view: PlayerView) => void,
) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef<{ key: string; eventId: number; chatId: number; historySeq: number } | null>(null);
  const nextId = useRef(1);
  /** bekannte Reaktionen anderer auf eigene Nachrichten (Phase 118) */
  const reactionsSeen = useRef<OwnReactions | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onBatchRef = useRef(onBatch);
  onBatchRef.current = onBatch;

  const view = game?.view ?? null;
  const messages = game?.online?.chat.messages;
  const historySeq = game?.online?.chat.historySeq ?? 0;
  const key = game && view ? awayGameKey(game.online, view.playerId) : null;

  useEffect(() => {
    if (!view || key === null) {
      seen.current = null;
      return;
    }
    const latestEvent = view.events.reduce((max, e) => Math.max(max, e.id), 0);
    const chat = messages ?? [];
    const latestChat = chat.reduce((max, msg) => Math.max(max, msg.id), 0);
    const last = seen.current;
    const sameGame = last !== null && last.key === key;
    const storage = browserStorage();
    // Ab welcher Nachricht es Hinweise gibt: Vor dem ersten Verlauf (bzw. im Einzelspiel) gibt es keinen Chat.
    // Ein nachgeladener Verlauf (Beitritt, Wiederverbinden; kommt oft erst nach der Sicht) meldet nur, was seit der
    // gespeicherten Marke dazukam, z. B. Direktnachrichten während der Abwesenheit – nicht den bekannten Verlauf.
    const chatFrom =
      historySeq === 0
        ? latestChat
        : sameGame && historySeq === last.historySeq
          ? last.chatId
          : chatBaselineAfterHistory(chat, storage ? loadChatNotified(storage, key) : null);
    // Reaktionen auf eigene Nachrichten: nur solange kein neuer Verlauf kam (der bringt bekannte Reaktionen mit)
    const reactionsBefore = sameGame && historySeq === last.historySeq ? reactionsSeen.current : null;
    reactionsSeen.current = ownReactions(chat, view.playerId);
    seen.current = { key, eventId: latestEvent, chatId: latestChat, historySeq };
    if (historySeq > 0 && storage) saveChatNotified(storage, key, latestChat);

    // Ereignisse beim Laden einer Partie zeigt die Rückkehr-Zusammenfassung
    const events = sameGame ? view.events.filter((e) => e.id > last.eventId) : [];
    // Im offenen Chat sieht man neue Nachrichten ohnehin
    const fresh = chatOpen ? [] : chat.filter((msg) => msg.id > chatFrom);
    const reactions = chatOpen || !reactionsBefore ? [] : freshReactions(reactionsBefore, chat, view.playerId);
    if (events.length === 0 && fresh.length === 0 && reactions.length === 0) return;
    const s = settingsRef.current;
    const groups = collectNotifications(events, fresh, view.playerId, s, reactions);
    if (groups.length > 0) onBatchRef.current?.(groups, view);
    const tone = soundFor(groups, s);
    if (tone) playTone(tone, s.volume);
    const shown = groups.filter((g) => s.kinds[g.kind].text).map((g) => ({ ...g, id: nextId.current++, shownAt: Date.now() }));
    if (shown.length > 0) setToasts((list) => [...list, ...shown].slice(-MAX_TOASTS));
  }, [view, messages, historySeq, key, chatOpen]);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  // Jeder Hinweis verschwindet nach seiner Zeit von selbst
  useEffect(() => {
    if (toasts.length === 0) return;
    const now = Date.now();
    const timers = toasts.map((t) =>
      window.setTimeout(() => dismiss(t.id), Math.max(0, (t.kind === 'attacked' ? ATTACK_TOAST_MS : TOAST_MS) - (now - t.shownAt))),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts, dismiss]);

  return { toasts, dismiss };
}
