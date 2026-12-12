import type { FeedbackEntry } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import type { AdminApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';

/** Ein Feedback-Eintrag mit Art, Absender, Zeit, Text und Kontext. */
function FeedbackItem({ entry: e }: { entry: FeedbackEntry }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminFeedback;
  const c = e.context;
  const race = c.race && Object.prototype.hasOwnProperty.call(m.races, c.race) ? m.races[c.race].name : (c.race ?? '');
  const tab = c.view && Object.prototype.hasOwnProperty.call(m.app.tabs, c.view) ? m.app.tabs[c.view as keyof typeof m.app.tabs] : (c.view ?? '');
  const from = e.username ?? (e.empireName ? e.empireName : t.anonymous);
  return (
    <li className={e.read ? undefined : 'unread'}>
      <div className="feedback-head">
        <span className="tag">{m.feedback.kinds[e.kind]}</span>
        {!e.read && <span className="badge">{t.newTag}</span>}
        <strong>
          {t.from}: {from}
          {e.username && e.empireName ? ` (${e.empireName})` : ''}
        </strong>
        <span className="dim small">
          #{e.id} · {fmtDateTime(new Date(e.at).toISOString())}
        </span>
      </div>
      <p className="feedback-text">{e.text}</p>
      <p className="dim small">
        {t.context(c.version, m.feedback.modes[c.mode], c.tick !== null ? t.tick(fmt(c.tick)) : '', race, tab, m.feedback.screens[c.screen])}
      </p>
    </li>
  );
}

/** Feedback der Spieler, neueste zuerst; Ungelesenes hervorgehoben. */
export function FeedbackPanel({ admin }: { admin: AdminApi }) {
  const { m, fmt } = useI18n();
  const t = m.adminFeedback;
  const { entries, unread, markRead } = admin.feedback;
  const newest = entries[0];
  return (
    <Panel
      title={t.title}
      wide
      aside={
        <span className="admin-feedback-aside">
          {unread > 0 && <span className="badge">{t.unread(fmt(unread))}</span>}
          <button disabled={unread === 0 || !newest} onClick={() => newest && markRead(newest.id)}>
            {t.markRead}
          </button>
        </span>
      }
    >
      {entries.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        <ul className="admin-feedback">
          {entries.map((e) => (
            <FeedbackItem key={e.id} entry={e} />
          ))}
        </ul>
      )}
      {entries.length > 0 && <p className="dim small">{t.limitNote(fmt(entries.length))}</p>}
    </Panel>
  );
}
