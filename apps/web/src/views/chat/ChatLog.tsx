import { Fragment, type RefObject } from 'react';
import type { ChatMessage, EmpireId } from '@quadrant-reign/game-core';
import { AdminTag } from '../../components/AdminTag';
import { Emblem } from '../../components/Emblem';
import type { ChatDayBreak } from '../../game/chat';
import { replaceEmoticons } from '../../game/emoticons';
import type { GameApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';

/** Wem gerade das Namensmenü bzw. das Meldeformular gilt. */
export interface Target {
  id: EmpireId;
  name: string;
}

/** Offenes Namensmenü: an der Nachricht, deren Name angeklickt wurde. */
export type ChatMenu = (Target & { messageId: number }) | null;

/** Nachrichten eines Kanals mit Datumstrennern; ein Klick auf einen fremden Namen öffnet das Namensmenü. */
export function ChatLog({
  game,
  shown,
  dayBreaks,
  logRef,
  menu,
  setMenu,
  connected,
  onDm,
  onBlock,
  onReport,
}: {
  game: GameApi;
  shown: readonly ChatMessage[];
  dayBreaks: readonly (ChatDayBreak | null | undefined)[];
  logRef: RefObject<HTMLOListElement | null>;
  menu: ChatMenu;
  setMenu: (menu: ChatMenu) => void;
  connected: boolean;
  onDm: (target: Target) => void;
  onBlock: (target: Target) => void;
  onReport: (target: Target) => void;
}) {
  const { m, fmtTime, fmtDateTime, fmtDate } = useI18n();
  const t = m.chat;
  const self = game.view.playerId;
  const dayLabel = (b: ChatDayBreak) => (b.kind === 'today' ? t.today : b.kind === 'yesterday' ? t.yesterday : fmtDate(b.day));
  return (
    <ol className="chat-log" ref={logRef} role="log" aria-label={t.logLabel} aria-live="polite">
      {shown.map((msg, index) => {
        const dayBreak = dayBreaks[index];
        const race = game.view.empires[msg.empireId]?.race;
        const emblem = game.view.empires[msg.empireId]?.emblem;
        const own = msg.empireId === self;
        const target = { id: msg.empireId, name: msg.name };
        const menuOpen = menu?.messageId === msg.id;
        return (
          <Fragment key={msg.id}>
          {dayBreak && (
            <li className="chat-day" role="separator" aria-label={dayLabel(dayBreak)}>
              <span>{dayLabel(dayBreak)}</span>
            </li>
          )}
          <li className={own ? 'chat-msg own' : 'chat-msg'}>
            <span className="chat-meta">
              <time className="dim" dateTime={new Date(msg.sentAt).toISOString()} title={fmtDateTime(new Date(msg.sentAt).toISOString())}>
                {fmtTime(msg.sentAt)}
              </time>{' '}
              {emblem && <Emblem emblem={emblem} size={20} />}{' '}
              {own ? (
                <>
                  <strong className={race ? `race-name race-${race}` : undefined}>{msg.name}</strong>
                  <span className="dim"> ({t.you})</span>
                </>
              ) : (
                <button
                  type="button"
                  className={race ? `chat-name race-${race}` : 'chat-name'}
                  aria-expanded={menuOpen}
                  title={t.nameMenu(msg.name)}
                  onClick={() => setMenu(menuOpen ? null : { ...target, messageId: msg.id })}
                >
                  {msg.name}
                </button>
              )}
              <AdminTag game={game} empireId={msg.empireId} />
            </span>
            <span className="chat-text">{replaceEmoticons(msg.text)}</span>
            {menuOpen && (
              <div className="chat-menu" role="group" aria-label={t.nameMenu(msg.name)}>
                {!game.view.empires[msg.empireId]?.isAI && (
                  <button type="button" onClick={() => onDm(target)}>
                    {t.directMessage}
                  </button>
                )}
                <button type="button" onClick={() => onBlock(target)} disabled={!connected}>
                  {t.block}
                </button>
                <button type="button" onClick={() => onReport(target)}>
                  {t.report}
                </button>
                <button type="button" className="dim" onClick={() => setMenu(null)}>
                  {t.closeMenu}
                </button>
              </div>
            )}
          </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
