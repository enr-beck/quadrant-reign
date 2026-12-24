import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CHAT_GENERAL, dmChannel, dmPartner, MAX_CHAT_MESSAGE_LENGTH, normalizeRoomName, type EmpireId } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { CHAT_CLIENT_MAX, chatDayBreaks, chatTabs, messagesIn, type ChatTab } from '../game/chat';
import { draftStorage, loadChatDraft, saveChatDraft } from '../game/chatDraft';
import { parseChatInput, type ChatPlayer } from '../game/chatCommands';
import { discover } from '../game/easterEggs';
import { useFailedRequest } from '../game/failedRequest';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { ChatForm } from './chat/ChatForm';
import { ChatLog, type ChatMenu, type Target } from './chat/ChatLog';
import { ChatBlockedPanel, ChatHelpPanel, ChatReportPanel } from './chat/ChatPanels';
import { ChatTabs } from './chat/ChatTabs';

/** Was eine offene Anfrage an den Server war – für die Rückmeldung, wenn CHAT_RESULT kommt. */
type Pending =
  | { kind: 'create' | 'join' | 'leave'; label: string }
  | { kind: 'block' | 'unblock' | 'report'; label: string };

type Status = { ok: boolean; text: string } | null;

/**
 * Chat der Online-Partie: Reiter für den allgemeinen Chat, eigene Räume und Direktgespräche; Slash-Befehle im Eingabefeld.
 * Nachrichten erscheinen nur als Text, nie als HTML. Wer was sieht, bestimmt der Server.
 * `sub` ist ein Kanal aus der Adresse (`#chat/<kanal>`, z. B. vom Hinweis auf eine Direktnachricht): Er ist ausgewählt.
 */
export function Chat({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmt } = useI18n();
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
  // Phase 165: Entwurf aus diesem Fenster (nach einem Wechsel der Welt), samt seinem Kanal
  const [savedDraft] = useState(() => (online ? loadChatDraft(draftStorage(), online.serverUrl, self) : null));
  const firstChannel = sub ?? savedDraft?.channel;
  const [selected, setSelected] = useState<string>(firstChannel ?? CHAT_GENERAL);
  const [openDms, setOpenDms] = useState<string[]>(() => (firstChannel !== undefined && dmFromAddress(firstChannel) ? [firstChannel] : []));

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
  const [draft, setDraft] = useState(savedDraft?.text ?? '');
  const [menu, setMenu] = useState<ChatMenu>(null);
  const [reportFor, setReportFor] = useState<Target | null>(null);
  const [reason, setReason] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const pending = useRef(new Map<number, Pending>());
  /** Zuletzt gesendete Nachricht – kommt zurück ins Eingabefeld, wenn der Server sie ablehnt. */
  const lastSent = useRef<{ channel: string; text: string } | null>(null);
  const logRef = useRef<HTMLOListElement>(null);
  /** Laufende Anfrage nach älteren Nachrichten und die Scrollposition davor (Phase 108) */
  const [loadingOlder, setLoadingOlder] = useState<{ requestId: number; channel: string } | null>(null);
  const olderAnchor = useRef<{ channel: string; scrollTop: number; scrollHeight: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const messages = chat?.messages ?? [];
  const names = (id: EmpireId) => game.view.empires[id]?.name;
  const ownAlliance = game.view.alliances.find((a) => a.members.includes(self));
  const tabs = chatTabs(messages, chat?.rooms ?? [], self, names, openDms, ownAlliance);
  const tab: ChatTab = tabs.find((x) => x.channel === selected) ?? tabs[0]!;
  const channel = tab.channel;
  const serverUrl = online?.serverUrl ?? null;
  useEffect(() => {
    if (serverUrl !== null) saveChatDraft(draftStorage(), serverUrl, self, { channel, text: draft });
  }, [serverUrl, self, channel, draft]);
  const shown = messagesIn(messages, channel);
  /** Trennlinien mit Datum vor der ersten Nachricht und bei jedem Tageswechsel (Zeitzone des Spielers). */
  const dayBreaks = chatDayBreaks(shown, Date.now());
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

  // Ältere Nachrichten sind da: Leseposition halten (sie kommen oberhalb dazu) und das Laden beenden
  const olderLoaded = chat?.olderLoaded ?? null;
  useLayoutEffect(() => {
    if (!olderLoaded || olderLoaded.requestId !== loadingOlder?.requestId) return;
    const anchor = olderAnchor.current;
    const log = logRef.current;
    if (anchor && log && anchor.channel === channel) log.scrollTop = anchor.scrollTop + (log.scrollHeight - anchor.scrollHeight);
    olderAnchor.current = null;
    setLoadingOlder(null);
    // nur auf eine neue Antwort reagieren
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [olderLoaded]);

  useFailedRequest(({ requestId, code }) => {
    if (requestId === loadingOlder?.requestId) setLoadingOlder(null);
    if (pending.current.delete(requestId)) setStatus({ ok: false, text: m.online[code] });
  });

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

  /** Nächste Anfrage nach älteren Nachrichten: Wert des Servers oder die älteste angezeigte Nachricht; null am Anfang */
  const olderCursor = Object.prototype.hasOwnProperty.call(chat.older, channel) ? chat.older[channel]! : (shown[0]?.id ?? null);
  const atLimit = shown.length >= CHAT_CLIENT_MAX;
  const loadingHere = loadingOlder !== null && loadingOlder.channel === channel;
  const loadOlder = () => {
    if (olderCursor === null || loadingHere) return;
    const requestId = chat.loadOlder(channel, olderCursor);
    if (requestId === null) return;
    const log = logRef.current;
    olderAnchor.current = log ? { channel, scrollTop: log.scrollTop, scrollHeight: log.scrollHeight } : null;
    setLoadingOlder({ requestId, channel });
  };

  const roomLabel = (raw: string) => normalizeRoomName(raw)?.name ?? raw.replace(/^#/, '');

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!canSubmit) return;
    const parsed = parseChatInput(draft, players, self);
    setStatus(null);
    switch (parsed.kind) {
      case 'send':
      case 'fun':
        if (chat.send(channel, parsed.text)) {
          if (parsed.kind === 'fun') discover(parsed.fun);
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
            : parsed.error === 'snowballUsage'
              ? e.usage(m.eggs.chat.snowballUsage)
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

  const sendReport = () => {
    if (!reportFor || reason.trim() === '') return;
    request(chat.report(reportFor.id, reason), { kind: 'report', label: reportFor.name });
    setReportFor(null);
  };

  const placeholder =
    tab.kind === 'general'
      ? t.placeholderGeneral
      : tab.kind === 'room'
        ? t.placeholderRoom(tab.name)
        : tab.kind === 'alliance'
          ? t.placeholderAlliance(tab.tag)
          : tab.kind === 'dm'
            ? t.placeholderDm(tab.name)
            : '';
  const empty = tab.kind === 'general' ? t.empty : tab.kind === 'room' ? t.emptyRoom : tab.kind === 'alliance' ? t.emptyAlliance : tab.kind === 'allianceReports' ? t.emptyAllianceReports : t.emptyDm(tab.name);

  return (
    <div className="grid chat">
      <Panel title={m.app.tabs.chat} wide>
        <p className="dim">{t.intro}</p>
        <ChatTabs
          tabs={tabs}
          channel={channel}
          unread={chat.unread}
          onSelect={(c) => {
            setSelected(c);
            setMenu(null);
          }}
        />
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
        {tab.kind === 'allianceReports' && <p className="dim small">{t.allianceReportsInfo(tab.name)}</p>}
        {shown.length === 0 ? (
          <p className="dim chat-empty">{empty}</p>
        ) : (
          <>
          <div className="chat-older">
            {atLimit ? (
              <span className="dim small">{t.historyLimit(fmt(CHAT_CLIENT_MAX))}</span>
            ) : olderCursor === null ? (
              <span className="dim small">{t.historyStart}</span>
            ) : (
              <button type="button" onClick={loadOlder} disabled={!online.connected || loadingHere}>
                {loadingHere ? t.loadingOlder : t.loadOlder}
              </button>
            )}
          </div>
          <ChatLog
            game={game}
            navigate={navigate}
            shown={shown}
            dayBreaks={dayBreaks}
            logRef={logRef}
            menu={menu}
            setMenu={setMenu}
            connected={online.connected}
            onDm={openDm}
            onBlock={(target) => block(target, true)}
            onReport={startReport}
          />
          </>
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
        {/* In den Berichte-Kanal schreibt nur der Server (Phase 148) */}
        {tab.kind !== 'allianceReports' && (
          <ChatForm
            inputRef={inputRef}
            draft={draft}
            setDraft={setDraft}
            placeholder={placeholder}
            canSubmit={canSubmit}
            tooLong={tooLong}
            length={length}
            onSubmit={submit}
          />
        )}
      </Panel>
      {reportFor && (
        <ChatReportPanel target={reportFor} reason={reason} setReason={setReason} connected={online.connected} onSend={sendReport} onCancel={() => setReportFor(null)} />
      )}
      {showHelp && <ChatHelpPanel onClose={() => setShowHelp(false)} />}
      {chat.blocked.length > 0 && (
        <ChatBlockedPanel blocked={chat.blocked} names={names} connected={online.connected} onUnblock={(target) => block(target, false)} />
      )}
    </div>
  );
}
