import { Fragment, useState, type RefObject } from 'react';
import { CHAT_SYSTEM_EMPIRE, parseSystemNotice, type ChatMessage, type ChatReactionId, type EmpireId } from '@quadrant-reign/game-core';
import { AdminTag } from '../../components/AdminTag';
import { AllianceTag } from '../../components/AllianceTag';
import { Emblem } from '../../components/Emblem';
import type { ChatDayBreak } from '../../game/chat';
import { chatFun, chatFunText } from '../../game/chatFun';
import { replaceEmoticons } from '../../game/emoticons';
import type { GameApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';
import type { Navigate } from '../../tabs';
import { useSettingsContext } from '../../useSettings';
import { ChatFunScene } from './ChatFunScene';
import { ChatReactions } from './ChatReactions';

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
  navigate,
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
  navigate: Navigate;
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
  const { m, fmt, fmtTime, fmtDateTime, fmtDate } = useI18n();
  const t = m.chat;
  const { settings } = useSettingsContext();
  const self = game.view.playerId;
  // Reaktionen (Phase 118): offene Auswahl und per Langdruck gezeigte Reagierende, je eine Nachricht
  const [picker, setPicker] = useState<number | null>(null);
  const [who, setWho] = useState<{ messageId: number; emoji: ChatReactionId } | null>(null);
  /** Geteilter Bericht noch da? Je Ziel bleibt nur der neueste; der eigene steht in den eigenen Ereignissen. */
  const hasReport = (id: number) => [...(game.view.allianceReports ?? []), ...game.view.events].some((e) => e.id === id);
  const empireName = (id: EmpireId) => game.view.empires[id]?.name ?? id;
  const dayLabel = (b: ChatDayBreak) => (b.kind === 'today' ? t.today : b.kind === 'yesterday' ? t.yesterday : fmtDate(b.day));
  /** Uhrzeit der Nachricht, abschaltbar (Phase 164); die Trennlinien mit dem Tag bleiben */
  const time = (sentAt: number) => {
    if (!settings.chatTimes) return null;
    const iso = new Date(sentAt).toISOString();
    return (
      <>
        <time className="dim" dateTime={iso} title={fmtDateTime(iso)}>
          {fmtTime(sentAt)}
        </time>{' '}
      </>
    );
  };
  return (
    <ol className="chat-log" style={{ fontSize: `${settings.chatScale}em` }} ref={logRef} role="log" aria-label={t.logLabel} aria-live="polite">
      {shown.map((msg, index) => {
        const dayBreak = dayBreaks[index];
        const race = game.view.empires[msg.empireId]?.race;
        const emblem = game.view.empires[msg.empireId]?.emblem;
        const own = msg.empireId === self;
        const target = { id: msg.empireId, name: msg.name };
        const fun = chatFun(msg.text, game.view.empires);
        const menuOpen = menu?.messageId === msg.id;
        // Systemnachricht (Phase 124): übersetzter Hinweis statt Text, ohne Menü und Reaktionen
        if (msg.empireId === CHAT_SYSTEM_EMPIRE) {
          const notice = parseSystemNotice(msg.text);
          return (
            <Fragment key={msg.id}>
              {dayBreak && (
                <li className="chat-day" role="separator" aria-label={dayLabel(dayBreak)}>
                  <span>{dayLabel(dayBreak)}</span>
                </li>
              )}
              <li className="chat-msg chat-system" data-testid="chat-system">
                <span className="chat-meta">
                  {time(msg.sentAt)}
                  <strong>{t.system}</strong>
                </span>
                <span className="chat-text">
                  {notice?.kind === 'allyCombat'
                    ? t.systemAllyCombat(
                        game.view.empires[notice.targetId]?.name ?? notice.targetId,
                        notice.attackerId === null ? t.systemCloaked : (game.view.empires[notice.attackerId]?.name ?? notice.attackerId),
                        fmt(notice.tick),
                        notice.attackerWon,
                      )
                    : notice?.kind === 'allyThreat'
                      ? t.systemAllyThreat(
                          game.view.empires[notice.targetId]?.name ?? notice.targetId,
                          game.view.empires[notice.attackerId]?.name ?? notice.attackerId,
                          notice.spotterId === notice.targetId ? null : (game.view.empires[notice.spotterId]?.name ?? notice.spotterId),
                          fmt(notice.arrivalTick),
                          notice.mission ? m.missions[notice.mission] : null,
                        )
                      : notice?.kind === 'allyReport'
                        ? t.systemAllyReport(empireName(notice.sharedBy), empireName(notice.targetId), fmt(notice.tick))
                        : msg.text}
                  {notice?.kind === 'allyReport' && hasReport(notice.eventId) && (
                    <>
                      {' '}
                      <button type="button" className="link" onClick={() => navigate('reports', String(notice.eventId))}>
                        {t.systemOpenReport}
                      </button>
                    </>
                  )}
                </span>
              </li>
            </Fragment>
          );
        }
        return (
          <Fragment key={msg.id}>
          {dayBreak && (
            <li className="chat-day" role="separator" aria-label={dayLabel(dayBreak)}>
              <span>{dayLabel(dayBreak)}</span>
            </li>
          )}
          <li className={own ? 'chat-msg own' : 'chat-msg'}>
            <span className="chat-meta">
              {time(msg.sentAt)}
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
              {settings.chatAllianceTags && <AllianceTag view={game.view} empireId={msg.empireId} />}
              <AdminTag game={game} empireId={msg.empireId} />
            </span>
            {fun ? (
              <ChatFunScene fun={fun} text={chatFunText(m.eggs.chat, msg.text, game.view.empires)} sentAt={msg.sentAt} self={self} />
            ) : (
              <span className="chat-text">{replaceEmoticons(msg.text)}</span>
            )}
            {game.online?.chat && (
              <ChatReactions
                message={msg}
                self={self}
                connected={connected}
                pickerOpen={picker === msg.id}
                setPickerOpen={(open) => setPicker(open ? msg.id : null)}
                shownWho={who?.messageId === msg.id ? who.emoji : null}
                setShownWho={(emoji) => setWho(emoji === null ? null : { messageId: msg.id, emoji })}
                onReact={(emoji, on) => game.online?.chat?.react(msg.id, emoji, on)}
              />
            )}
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
