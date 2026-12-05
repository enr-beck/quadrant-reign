import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_CHAT_MESSAGE_LENGTH, type ChatMessage } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { visibleChat } from '../game/chat';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Globaler Chat der Online-Partie. Nachrichten erscheinen nur als Text, nie als HTML. */
export function Chat({ game }: { game: GameApi; navigate: Navigate }) {
  const { m, fmt, fmtTime, fmtDateTime } = useI18n();
  const t = m.chat;
  const online = game.online;
  const [draft, setDraft] = useState('');
  const logRef = useRef<HTMLOListElement>(null);

  const chat = online?.chat;
  const messages = chat?.messages ?? [];
  const lastId = messages.length > 0 ? messages[messages.length - 1]!.id : 0;

  // Wer den Chat sieht, hat alles gelesen
  const markSeen = chat?.markSeen;
  useEffect(() => {
    markSeen?.();
  }, [lastId, markSeen]);

  // Neue Nachrichten: ans Ende scrollen
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lastId]);

  if (!online || !chat) return <></>;
  const { visible, hidden } = visibleChat(messages, chat.prefs);
  const length = [...draft].length;
  const tooLong = length > MAX_CHAT_MESSAGE_LENGTH;
  const canSend = online.connected && draft.trim().length > 0 && !tooLong;
  const self = game.view.playerId;
  const blocked = Object.entries(chat.prefs.blocked);

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (canSend && chat.send(draft)) setDraft('');
  };

  const raceOf = (msg: ChatMessage) => game.view.empires[msg.empireId]?.race;

  return (
    <div className="grid chat">
      <Panel title={m.app.tabs.chat} wide>
        <p className="dim">{t.intro}</p>
        {visible.length === 0 ? (
          <p className="dim chat-empty">{t.empty}</p>
        ) : (
          <ol className="chat-log" ref={logRef} role="log" aria-label={t.logLabel} aria-live="polite">
            {visible.map((msg) => {
              const race = raceOf(msg);
              const own = msg.empireId === self;
              return (
                <li key={msg.id} className={own ? 'chat-msg own' : 'chat-msg'}>
                  <span className="chat-meta">
                    <time className="dim" dateTime={new Date(msg.sentAt).toISOString()} title={fmtDateTime(new Date(msg.sentAt).toISOString())}>
                      {fmtTime(msg.sentAt)}
                    </time>{' '}
                    <strong className={race ? `race-${race}` : undefined}>{msg.name}</strong>
                    {own && <span className="dim"> ({t.you})</span>}
                  </span>
                  <span className="chat-text">{msg.text}</span>
                  {!own && (
                    <button type="button" className="chat-block" title={t.blockTitle(msg.name)} onClick={() => chat.block(msg.empireId, msg.name)}>
                      {t.block}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {hidden > 0 && <p className="dim">{t.hidden(fmt(hidden))}</p>}
        {!online.connected && (
          <p className="notice" role="status">
            {t.offline}
          </p>
        )}
        <form className="chat-form" onSubmit={submit}>
          <input
            type="text"
            aria-label={t.messageLabel}
            placeholder={t.placeholder}
            value={draft}
            maxLength={MAX_CHAT_MESSAGE_LENGTH * 2}
            onChange={(ev) => setDraft(ev.target.value)}
          />
          <span className={tooLong ? 'chat-counter bad' : 'chat-counter dim'} aria-live="polite">
            {t.counter(fmt(length), fmt(MAX_CHAT_MESSAGE_LENGTH))}
          </span>
          <button type="submit" className="primary" disabled={!canSend}>
            {t.send}
          </button>
        </form>
      </Panel>
      {blocked.length > 0 && (
        <Panel title={t.blockedTitle}>
          <p className="dim">{t.blockedIntro}</p>
          <ul className="chat-blocked">
            {blocked.map(([id, name]) => (
              <li key={id}>
                <span>{name}</span>
                <button type="button" onClick={() => chat.unblock(id)}>
                  {t.unblock}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
