import type { FormEvent } from 'react';
import { MAX_REPORT_REASON_LENGTH, type EmpireId } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import { CHAT_COMMANDS } from '../../game/chatCommands';
import { useI18n } from '../../i18n/I18nContext';
import type { Target } from './ChatLog';

/** Formular zum Melden eines Spielers bei der Spielleitung. */
export function ChatReportPanel({
  target,
  reason,
  setReason,
  connected,
  onSend,
  onCancel,
}: {
  target: Target;
  reason: string;
  setReason: (reason: string) => void;
  connected: boolean;
  onSend: () => void;
  onCancel: () => void;
}) {
  const t = useI18n().m.chat;
  const send = (ev: FormEvent) => {
    ev.preventDefault();
    if (reason.trim() === '') return;
    onSend();
  };
  return (
    <Panel title={t.reportTitle(target.name)}>
      <form className="chat-report" onSubmit={send}>
        <p className="dim">{t.reportIntro}</p>
        <label>
          {t.reportReason}
          <textarea value={reason} maxLength={MAX_REPORT_REASON_LENGTH} rows={3} onChange={(ev) => setReason(ev.target.value)} />
        </label>
        <div className="chat-report-actions">
          <button type="submit" className="primary" disabled={!connected || reason.trim() === ''}>
            {t.reportSend}
          </button>
          <button type="button" onClick={onCancel}>
            {t.cancel}
          </button>
        </div>
      </form>
    </Panel>
  );
}

/** Übersicht der Slash-Befehle. */
export function ChatHelpPanel({ onClose }: { onClose: () => void }) {
  const t = useI18n().m.chat;
  return (
    <Panel title={t.helpTitle} aside={<button type="button" onClick={onClose}>{t.closeMenu}</button>}>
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
      <p className="dim small">{t.helpReactions}</p>
    </Panel>
  );
}

/** Blockierte Spieler mit der Möglichkeit, sie wieder freizugeben. */
export function ChatBlockedPanel({
  blocked,
  names,
  connected,
  onUnblock,
}: {
  blocked: readonly { empireId: EmpireId; name: string }[];
  names: (id: EmpireId) => string | undefined;
  connected: boolean;
  onUnblock: (target: Target) => void;
}) {
  const t = useI18n().m.chat;
  return (
    <Panel title={t.blockedTitle}>
      <p className="dim">{t.blockedIntro}</p>
      <ul className="chat-blocked">
        {blocked.map((b) => (
          <li key={b.empireId}>
            <span>{names(b.empireId) ?? b.name}</span>
            <button type="button" disabled={!connected} onClick={() => onUnblock({ id: b.empireId, name: names(b.empireId) ?? b.name })}>
              {t.unblock}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
