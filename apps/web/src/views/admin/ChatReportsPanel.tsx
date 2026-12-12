import { parseChannel, type ChatReport } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import type { AdminApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';

/** Kanal einer Chatnachricht für die Spielleitung. */
function channelLabel(channel: string, t: { channelGeneral: string; channelDm: string }): string {
  const parsed = parseChannel(channel);
  if (!parsed || parsed.kind === 'general') return t.channelGeneral;
  return parsed.kind === 'room' ? `#${parsed.key}` : t.channelDm;
}

/** Eine Chat-Meldung: wer wen warum gemeldet hat, mit den Nachrichten, die der Melder sehen konnte. */
function ChatReportItem({ report: r, onDone }: { report: ChatReport; onDone: () => void }) {
  const { m, fmt, fmtTime, fmtDateTime } = useI18n();
  const t = m.adminChatReports;
  const open = r.handledAt === null;
  return (
    <li className={open ? 'unread' : undefined}>
      <div className="feedback-head">
        <span className={open ? 'badge' : 'tag'}>{open ? t.openTag : t.handled}</span>
        <strong>{t.heading(r.reporterName ?? t.deletedReporter, r.reportedName)}</strong>
        <span className="dim small">
          #{r.id} · {fmtDateTime(new Date(r.at).toISOString())}
        </span>
        {open && (
          <button type="button" className="chat-report-done" onClick={onDone}>
            {t.markDone}
          </button>
        )}
      </div>
      <p className="feedback-text">{r.reason}</p>
      {r.context.length === 0 ? (
        <p className="dim small">{t.noContext}</p>
      ) : (
        <details>
          <summary className="small">{t.context(fmt(r.context.length))}</summary>
          <ol className="chat-report-context">
            {r.context.map((msg) => (
              <li key={msg.id}>
                <span className="dim small">
                  {fmtTime(msg.sentAt)} · {channelLabel(msg.channel, t)}
                </span>{' '}
                <span className="chat-text">{msg.text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

/** Meldungen aus dem Chat, neueste zuerst; offene hervorgehoben. */
export function ChatReportsPanel({ admin }: { admin: AdminApi }) {
  const { m, fmt } = useI18n();
  const t = m.adminChatReports;
  const { entries, open, markDone } = admin.chatReports;
  return (
    <Panel title={t.title} wide aside={open > 0 ? <span className="badge">{t.open(fmt(open))}</span> : undefined}>
      {entries.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <ul className="admin-feedback">
          {entries.map((r) => (
            <ChatReportItem key={r.id} report={r} onDone={() => markDone(r.id)} />
          ))}
        </ul>
      )}
      {entries.length > 0 && <p className="dim small">{t.limitNote(fmt(entries.length))}</p>}
    </Panel>
  );
}
