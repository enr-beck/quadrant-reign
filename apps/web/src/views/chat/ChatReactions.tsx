import { useEffect, useRef } from 'react';
import { CHAT_REACTIONS, CHAT_REACTIONS_PER_MESSAGE, type ChatMessage, type ChatReactionId, type EmpireId } from '@quadrant-reign/game-core';
import { REACTION_EMOJI } from '../../game/emoticons';
import { useI18n } from '../../i18n/I18nContext';

/** So lange muss ein Finger auf einer Reaktion liegen, bis die Liste der Reagierenden erscheint. */
const LONG_PRESS_MS = 500;

/**
 * Reaktionen unter einer Chatnachricht (Phase 118): Chips mit Emoji und Anzahl (eigene hervorgehoben, Tippen schaltet
 * sie um), Knopf mit Auswahl aus dem festen Satz. Wer reagiert hat, steht im Tooltip; langes Drücken zeigt es als Zeile.
 */
export function ChatReactions({
  message,
  self,
  connected,
  pickerOpen,
  setPickerOpen,
  shownWho,
  setShownWho,
  onReact,
}: {
  message: ChatMessage;
  self: EmpireId;
  connected: boolean;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  /** Reaktion, deren Reagierende gerade als Zeile stehen (Langdruck) */
  shownWho: ChatReactionId | null;
  setShownWho: (emoji: ChatReactionId | null) => void;
  onReact: (emoji: ChatReactionId, on: boolean) => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.chat;
  const reactions = message.reactions ?? [];
  const mine = new Set(reactions.filter((r) => r.by.some((b) => b.empireId === self)).map((r) => r.emoji));
  const full = mine.size >= CHAT_REACTIONS_PER_MESSAGE;
  const timer = useRef<number | null>(null);
  /** Der Langdruck hat ausgelöst: das folgende Klick-Ereignis schaltet nichts um. */
  const longPressed = useRef(false);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const who = (emoji: ChatReactionId) =>
    (reactions.find((r) => r.emoji === emoji)?.by ?? []).map((b) => (b.empireId === self ? t.you : b.name)).join(', ');
  const stopTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const startTimer = (emoji: ChatReactionId) => {
    stopTimer();
    longPressed.current = false;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      longPressed.current = true;
      setShownWho(shownWho === emoji ? null : emoji);
    }, LONG_PRESS_MS);
  };
  const toggle = (emoji: ChatReactionId) => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    onReact(emoji, !mine.has(emoji));
  };

  return (
    <div className={reactions.length > 0 || pickerOpen ? 'chat-reactions wide' : 'chat-reactions'}>
      {reactions.map((r) => {
        const names = who(r.emoji);
        const label = t.reactionChip(t.reactionNames[r.emoji], fmt(r.by.length), names);
        return (
          <button
            key={r.emoji}
            type="button"
            className={mine.has(r.emoji) ? 'chat-reaction own' : 'chat-reaction'}
            aria-pressed={mine.has(r.emoji)}
            aria-label={label}
            title={names}
            disabled={!connected || (!mine.has(r.emoji) && full)}
            onClick={() => toggle(r.emoji)}
            onPointerDown={() => startTimer(r.emoji)}
            onPointerUp={stopTimer}
            onPointerLeave={stopTimer}
            onPointerCancel={stopTimer}
            onContextMenu={(e) => e.preventDefault()}
          >
            <span aria-hidden="true">{REACTION_EMOJI[r.emoji]}</span> <span className="chat-reaction-count">{fmt(r.by.length)}</span>
          </button>
        );
      })}
      <button
        type="button"
        className="chat-react-toggle"
        aria-expanded={pickerOpen}
        aria-label={t.react}
        title={t.react}
        disabled={!connected}
        onClick={() => setPickerOpen(!pickerOpen)}
      >
        <span aria-hidden="true">😊</span>
      </button>
      {shownWho !== null && reactions.some((r) => r.emoji === shownWho) && (
        <p className="chat-reactors dim small">{t.reactionWho(REACTION_EMOJI[shownWho], who(shownWho))}</p>
      )}
      {pickerOpen && (
        <div className="chat-reaction-picker" role="group" aria-label={t.reactionPicker}>
          {CHAT_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-pressed={mine.has(emoji)}
              aria-label={t.reactionNames[emoji]}
              title={t.reactionNames[emoji]}
              disabled={!connected || (!mine.has(emoji) && full)}
              onClick={() => {
                onReact(emoji, !mine.has(emoji));
                setPickerOpen(false);
              }}
            >
              {REACTION_EMOJI[emoji]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
