import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CHAT_GENERAL,
  dmChannel,
  dmPartner,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_REPORT_REASON_LENGTH,
  normalizeRoomName,
  type ChatMessage,
  type EmpireId,
} from '@quadrant-reign/game-core';
import { AdminTag } from '../components/AdminTag';
import { Emblem } from '../components/Emblem';
import { Panel } from '../components/ui';
import { chatDayBreaks, chatTabs, messagesIn, type ChatDayBreak, type ChatTab } from '../game/chat';
import { CHAT_COMMANDS, parseChatInput, type ChatPlayer } from '../game/chatCommands';
import { EMOJI_PICKER, emoticonFor, replaceEmoticons } from '../game/emoticons';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Was eine offene Anfrage an den Server war – für die Rückmeldung, wenn CHAT_RESULT kommt. */
type Pending =
  | { kind: 'create' | 'join' | 'leave'; label: string }
  | { kind: 'block' | 'unblock' | 'report'; label: string };

type Status = { ok: boolean; text: string } | null;

/** Wem gerade das Namensmenü bzw. das Meldeformular gilt. */
interface Target {
  id: EmpireId;
  name: string;
}

/**
 * Chat der Online-Partie: Reiter für den allgemeinen Chat, eigene Räume und Direktgespräche; Slash-Befehle im Eingabefeld.
 * Nachrichten erscheinen nur als Text, nie als HTML. Wer was sieht, bestimmt der Server.
 * `sub` ist ein Kanal aus der Adresse (`#chat/<kanal>`, z. B. vom Hinweis auf eine Direktnachricht): Er ist ausgewählt.
 */
export function Chat({ game, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmt, fmtTime, fmtDateTime, fmtDate } = useI18n();
  const t = m.chat;
  const online = game.online;
  const chat = online?.chat;
  const self = game.view.playerId;

  /**
   * Ein Direktgespräch aus der Adresse bekommt seinen Reiter (auch bevor der Verlauf da ist), aber nur mit einem
   * menschlichen Imperium dieser Partie – sonst ließe sich per Link ein Reiter mit frei gewähltem Namen vortäuschen.
   */
  const dmFromAddress = (channel: string): boolean => {
    const partner = dmPartner(channel, self);
    const empire = partner === null ? undefined : game.view.empires[partner];
    return empire !== undefined && !empire.isAI;
  };
  const [selected, setSelected] = useState<string>(sub ?? CHAT_GENERAL);
  const [openDms, setOpenDms] = useState<string[]>(() => (sub !== undefined && dmFromAddress(sub) ? [sub] : []));

  // Neues Ziel in der Adresse, während der Chat offen ist (z. B. Klick auf eine System-Benachrichtigung)
  const lastSub = useRef(sub);
  useEffect(() => {
    if (sub === lastSub.current) return;
    lastSub.current = sub;
    if (sub === undefined) return;
    setSelected(sub);
    if (dmFromAddress(sub)) setOpenDms((list) => (list.includes(sub) ? list : [...list, sub]));
    // nur auf ein neues Ziel in der Adresse reagieren
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub]);
  const [draft, setDraft] = useState('');
  const [menu, setMenu] = useState<(Target & { messageId: number }) | null>(null);
  const [reportFor, setReportFor] = useState<Target | null>(null);
  const [reason, setReason] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const pending = useRef(new Map<number, Pending>());
  /** Zuletzt gesendete Nachricht – kommt zurück ins Eingabefeld, wenn der Server sie ablehnt. */
  const lastSent = useRef<{ channel: string; text: string } | null>(null);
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
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const messages = chat?.messages ?? [];
  const names = (id: EmpireId) => game.view.empires[id]?.name;
  const ownAlliance = game.view.alliances.find((a) => a.members.includes(self));
  const tabs = chatTabs(messages, chat?.rooms ?? [], self, names, openDms, ownAlliance);
  const tab: ChatTab = tabs.find((x) => x.channel === selected) ?? tabs[0]!;
  const channel = tab.channel;
  const shown = messagesIn(messages, channel);
  /** Trennlinien mit Datum vor der ersten Nachricht und bei jedem Tageswechsel (Zeitzone des Spielers). */
  const dayBreaks = chatDayBreaks(shown, Date.now());
  const dayLabel = (b: ChatDayBreak) => (b.kind === 'today' ? t.today : b.kind === 'yesterday' ? t.yesterday : fmtDate(b.day));
  const lastId = shown.length > 0 ? shown[shown.length - 1]!.id : 0;

  const players = useMemo<ChatPlayer[]>(
    () => Object.values(game.view.empires).map((e) => ({ id: e.id, name: e.name, isAI: e.isAI })),
    [game.view.empires],
  );

  // Wer einen Kanal sieht, hat ihn gelesen
  const markSeen = chat?.markSeen;
  useEffect(() => {
    markSeen?.(channel);
  }, [channel, lastId, markSeen]);

  // Neue Nachrichten oder anderer Kanal: ans Ende scrollen
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [channel, lastId]);

  // Antwort des Servers auf einen eigenen Befehl
  const lastResult = chat?.lastResult ?? null;
  useEffect(() => {
    if (!lastResult) return;
    const request = pending.current.get(lastResult.requestId);
    if (!request) return;
    pending.current.delete(lastResult.requestId);
    const { result } = lastResult;
    if (!result.ok) {
      setStatus({ ok: false, text: m.online[result.code] });
      return;
    }
    setStatus({ ok: true, text: t.done[request.kind](request.label) });
    if ((request.kind === 'create' || request.kind === 'join') && result.channel) setSelected(result.channel);
  }, [lastResult, m, t]);

  // Vom Server abgelehnte Nachricht: Grund am Eingabefeld, Text zurück ins (noch leere) Feld
  const sendError = chat?.sendError ?? null;
  useEffect(() => {
    if (!sendError) return;
    setStatus({ ok: false, text: m.online[sendError.code] });
    const sent = lastSent.current;
    lastSent.current = null;
    if (sent && sent.channel === channel) setDraft((current) => (current === '' ? sent.text : current));
    // nur auf eine neue Ablehnung reagieren, nicht auf einen Kanalwechsel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendError, m]);

  // Beim Öffnen des Chats und beim Kanalwechsel direkt schreiben können; nur mit Maus/Touchpad, damit auf
  // Touch-Geräten nicht ungefragt die Bildschirmtastatur aufspringt
  const ready = Boolean(online && chat);
  useEffect(() => {
    if (ready && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus({ preventScroll: true });
  }, [ready, channel]);

  if (!online || !chat) return <></>;

  const length = [...draft].length;
  const isCommand = draft.trimStart().startsWith('/') && !draft.trimStart().startsWith('//');
  const tooLong = !isCommand && length > MAX_CHAT_MESSAGE_LENGTH;
  const canSubmit = online.connected && draft.trim().length > 0 && !tooLong;

  /** Anfrage abschicken und für die Rückmeldung merken. */
  const request = (id: number | null, what: Pending) => {
    if (id !== null) pending.current.set(id, what);
  };

  const openDm = (target: Target) => {
    const dm = dmChannel(self, target.id);
    setOpenDms((list) => (list.includes(dm) ? list : [...list, dm]));
    setSelected(dm);
    setMenu(null);
    inputRef.current?.focus();
  };

  const startReport = (target: Target) => {
    setReportFor(target);
    setReason('');
    setMenu(null);
  };

  const block = (target: Target, value: boolean) => {
    request(chat.block(target.id, value), { kind: value ? 'block' : 'unblock', label: target.name });
    setMenu(null);
  };

  const roomLabel = (raw: string) => normalizeRoomName(raw)?.name ?? raw.replace(/^#/, '');

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!canSubmit) return;
    const parsed = parseChatInput(draft, players, self);
    setStatus(null);
    switch (parsed.kind) {
      case 'send':
        if (chat.send(channel, parsed.text)) {
          lastSent.current = { channel, text: draft };
          setDraft('');
        }
        return;
      case 'help':
        setShowHelp(true);
        break;
      case 'create':
      case 'join':
        request(chat.room(parsed.kind, parsed.room), { kind: parsed.kind, label: roomLabel(parsed.room) });
        break;
      case 'leave': {
        const room = parsed.room ?? (tab.kind === 'room' ? tab.name : null);
        if (room === null) {
          setStatus({ ok: false, text: t.commandErrors.leaveNoRoom });
          return;
        }
        request(chat.room('leave', room), { kind: 'leave', label: roomLabel(room) });
        break;
      }
      case 'msg':
        openDm(parsed.target);
        if (parsed.text !== '' && chat.send(dmChannel(self, parsed.target.id), parsed.text)) {
          lastSent.current = { channel: dmChannel(self, parsed.target.id), text: parsed.text };
        }
        break;
      case 'block':
      case 'unblock':
        block(parsed.target, parsed.kind === 'block');
        break;
      case 'report':
        if (parsed.reason === '') startReport(parsed.target);
        else request(chat.report(parsed.target.id, parsed.reason), { kind: 'report', label: parsed.target.name });
        break;
      case 'error': {
        const e = t.commandErrors;
        const text =
          parsed.error === 'unknown'
            ? e.unknown(parsed.command)
            : parsed.error === 'usage'
              ? e.usage(t.helpCommands[parsed.command].usage)
              : parsed.error === 'notFound' || parsed.error === 'ambiguous'
                ? e[parsed.error](parsed.name)
                : e[parsed.error];
        setStatus({ ok: false, text });
        return;
      }
    }
    setDraft('');
  };

  const sendReport = (ev: FormEvent) => {
    ev.preventDefault();
    if (!reportFor || reason.trim() === '') return;
    request(chat.report(reportFor.id, reason), { kind: 'report', label: reportFor.name });
    setReportFor(null);
  };

  const raceOf = (msg: ChatMessage) => game.view.empires[msg.empireId]?.race;
  const tabLabel = (x: ChatTab) =>
    x.kind === 'general' ? t.general : x.kind === 'room' ? t.roomTab(x.name) : x.kind === 'alliance' ? t.allianceTab(x.tag) : t.dmTab(x.name);
  const placeholder =
    tab.kind === 'general'
      ? t.placeholderGeneral
      : tab.kind === 'room'
        ? t.placeholderRoom(tab.name)
        : tab.kind === 'alliance'
          ? t.placeholderAlliance(tab.tag)
          : t.placeholderDm(tab.name);
  const empty = tab.kind === 'general' ? t.empty : tab.kind === 'room' ? t.emptyRoom : tab.kind === 'alliance' ? t.emptyAlliance : t.emptyDm(tab.name);

  return (
    <div className="grid chat">
      <Panel title={m.app.tabs.chat} wide>
        <p className="dim">{t.intro}</p>
        <div className="chat-tabs" role="tablist" aria-label={t.channelsLabel}>
          {tabs.map((x) => {
            const unread = x.channel === channel ? 0 : (chat.unread[x.channel] ?? 0);
            return (
              <button
                key={x.channel}
                type="button"
                role="tab"
                aria-selected={x.channel === channel}
                className={x.channel === channel ? 'active' : undefined}
                title={unread > 0 ? t.unreadIn(fmt(unread)) : undefined}
                onClick={() => {
                  setSelected(x.channel);
                  setMenu(null);
                }}
              >
                {tabLabel(x)}
                {unread > 0 && (
                  <span className="badge" aria-hidden="true">
                    {fmt(unread)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {tab.kind === 'room' && (
          <div className="chat-channel-info">
            <span className="dim small">{t.roomInfo(tab.name, fmt(tab.members))}</span>
            <button type="button" onClick={() => request(chat.room('leave', tab.name), { kind: 'leave', label: tab.name })} disabled={!online.connected}>
              {t.leaveRoom}
            </button>
          </div>
        )}
        {tab.kind === 'dm' && <p className="dim small">{t.dmInfo(tab.name)}</p>}
        {tab.kind === 'alliance' && <p className="dim small">{t.allianceInfo(tab.name, fmt(tab.members))}</p>}
        {shown.length === 0 ? (
          <p className="dim chat-empty">{empty}</p>
        ) : (
          <ol className="chat-log" ref={logRef} role="log" aria-label={t.logLabel} aria-live="polite">
            {shown.map((msg, index) => {
              const dayBreak = dayBreaks[index];
              const race = raceOf(msg);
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
                        <button type="button" onClick={() => openDm(target)}>
                          {t.directMessage}
                        </button>
                      )}
                      <button type="button" onClick={() => block(target, true)} disabled={!online.connected}>
                        {t.block}
                      </button>
                      <button type="button" onClick={() => startReport(target)}>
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
        )}
        {!online.connected && (
          <p className="notice" role="status">
            {t.offline}
          </p>
        )}
        {status && (
          <p className={status.ok ? 'good' : 'notice'} role={status.ok ? 'status' : 'alert'}>
            {status.text}
          </p>
        )}
        <form className="chat-form" onSubmit={submit}>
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
      </Panel>
      {reportFor && (
        <Panel title={t.reportTitle(reportFor.name)}>
          <form className="chat-report" onSubmit={sendReport}>
            <p className="dim">{t.reportIntro}</p>
            <label>
              {t.reportReason}
              <textarea value={reason} maxLength={MAX_REPORT_REASON_LENGTH} rows={3} onChange={(ev) => setReason(ev.target.value)} />
            </label>
            <div className="chat-report-actions">
              <button type="submit" className="primary" disabled={!online.connected || reason.trim() === ''}>
                {t.reportSend}
              </button>
              <button type="button" onClick={() => setReportFor(null)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </Panel>
      )}
      {showHelp && (
        <Panel title={t.helpTitle} aside={<button type="button" onClick={() => setShowHelp(false)}>{t.closeMenu}</button>}>
          <dl className="chat-help">
            {CHAT_COMMANDS.map((c) => (
              <div key={c}>
                <dt>
                  <code>{t.helpCommands[c].usage}</code>
                </dt>
                <dd>{t.helpCommands[c].text}</dd>
              </div>
            ))}
          </dl>
          <p className="dim small">{t.helpNames}</p>
          <p className="dim small">{t.helpSlash}</p>
          <p className="dim small">{t.helpEmoji}</p>
        </Panel>
      )}
      {chat.blocked.length > 0 && (
        <Panel title={t.blockedTitle}>
          <p className="dim">{t.blockedIntro}</p>
          <ul className="chat-blocked">
            {chat.blocked.map((b) => (
              <li key={b.empireId}>
                <span>{names(b.empireId) ?? b.name}</span>
                <button type="button" disabled={!online.connected} onClick={() => block({ id: b.empireId, name: names(b.empireId) ?? b.name }, false)}>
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
