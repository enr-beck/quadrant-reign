import { useState, type FormEvent, type RefObject } from 'react';
import { MAX_CHAT_MESSAGE_LENGTH } from '@quadrant-reign/game-core';
import { EMOJI_PICKER, emoticonFor } from '../../game/emoticons';
import { useI18n } from '../../i18n/I18nContext';

/** Eingabefeld mit Zeichenzähler und Emoji-Auswahl; Text und Abschicken verwaltet der Chat. */
export function ChatForm({
  inputRef,
  draft,
  setDraft,
  placeholder,
  canSubmit,
  tooLong,
  length,
  onSubmit,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  draft: string;
  setDraft: (draft: string) => void;
  placeholder: string;
  canSubmit: boolean;
  tooLong: boolean;
  length: number;
  onSubmit: (ev: FormEvent) => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.chat;
  const [emojiOpen, setEmojiOpen] = useState(false);

  /** Fügt ein Emoji an der Schreibmarke ein und setzt sie dahinter. */
  const insertEmoji = (emoji: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    setDraft(draft.slice(0, start) + emoji + draft.slice(end));
    requestAnimationFrame(() => {
      if (!input) return;
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  return (
    <form className="chat-form" onSubmit={onSubmit}>
      <input
        ref={inputRef}
        type="text"
        aria-label={t.messageLabel}
        placeholder={placeholder}
        value={draft}
        maxLength={MAX_CHAT_MESSAGE_LENGTH * 2}
        onChange={(ev) => setDraft(ev.target.value)}
      />
      <button
        type="button"
        className="chat-emoji-toggle"
        aria-label={t.emojiButton}
        title={t.emojiButton}
        aria-expanded={emojiOpen}
        onClick={() => setEmojiOpen(!emojiOpen)}
      >
        🙂
      </button>
      <span className={tooLong ? 'chat-counter bad' : 'chat-counter dim'} aria-live="polite">
        {t.counter(fmt(length), fmt(MAX_CHAT_MESSAGE_LENGTH))}
      </span>
      <button type="submit" className="primary" disabled={!canSubmit}>
        {t.send}
      </button>
      {emojiOpen && (
        <div className="chat-emojis" role="group" aria-label={t.emojiPicker}>
          {EMOJI_PICKER.map((emoji) => {
            const code = emoticonFor(emoji);
            return (
              <button key={emoji} type="button" title={code} onClick={() => insertEmoji(emoji)}>
                {emoji}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}
