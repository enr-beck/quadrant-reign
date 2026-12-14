import { useId, useState } from 'react';
import type { SeasonSchedule } from '@quadrant-reign/game-core';
import type { AdminApi } from '../../../game/useGame';
import { codeText } from '../../../game/text';
import { useRequest } from '../../../game/useRequest';
import { useI18n } from '../../../i18n/I18nContext';

/** Zeitpunkt (ms) als Wert eines `datetime-local`-Felds in der Ortszeit des Browsers: "2027-03-01T18:00". */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/**
 * Neue Season starten (Phase 125) mit Rückfrage. Nach der Antwort trennt der Server alle Verbindungen; der Client
 * verbindet sich neu und landet auf dem Beitrittsbildschirm.
 */
export function NewSeasonForm({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const i18n = useI18n();
  const t = i18n.m.adminSeasons;
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const request = useRequest(admin.seasons.startNew, admin.lastResult, (answer) =>
    setNotice(answer.result.ok ? { ok: true, text: t.newStarted } : { ok: false, text: codeText(i18n, answer.result.reason) }),
  );
  return (
    <section className="new-season" aria-label={t.newTitle}>
      <h3>{t.newTitle}</h3>
      <p className="dim">{t.newIntro}</p>
      {season.endedAt === null && <p className="notice">{t.newRunning}</p>}
      <div className="admin-actions">
        {!confirm ? (
          <button type="button" className="danger" onClick={() => setConfirm(true)}>
            {t.newButton}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="danger"
              disabled={request.pending}
              onClick={() => {
                setNotice(null);
                request.run();
              }}
            >
              {t.newConfirm}
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              {t.newCancel}
            </button>
          </>
        )}
      </div>
      {notice && (
        <p className={notice.ok ? 'good' : 'notice'} role="status">
          {notice.text}
        </p>
      )}
    </section>
  );
}

/** Ende der Season ankündigen, verschieben oder aufheben (Phase 90). Prüfung und Grenzen macht der Server. */
export function SeasonEndForm({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const i18n = useI18n();
  const { m, fmtDateTime } = i18n;
  const t = m.adminSeasons;
  const [value, setValue] = useState(() => (season.endsAt !== null ? toLocalInput(season.endsAt) : ''));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const request = useRequest(admin.seasons.scheduleEnd, admin.lastResult, (answer) =>
    setNotice(answer.result.ok ? { ok: true, text: t.endSaved } : { ok: false, text: t.endErrors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
  );
  const date = (at: number) => fmtDateTime(new Date(at).toISOString());
  const inputId = useId();

  if (season.endedAt !== null) return <p className="notice">{t.endReached(date(season.endedAt))}</p>;
  const parsed = value ? new Date(value).getTime() : Number.NaN;
  const submit = (endsAt: number | null) => {
    setNotice(null);
    request.run(endsAt);
  };
  return (
    <form
      className="season-end-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (Number.isFinite(parsed)) submit(parsed);
      }}
    >
      <p className="dim">{t.endIntro}</p>
      <div className="field">
        <label htmlFor={inputId}>{t.endLabel}</label>
        <input id={inputId} type="datetime-local" value={value} onChange={(ev) => setValue(ev.target.value)} />
      </div>
      <div className="admin-actions">
        <button className="primary" type="submit" disabled={request.pending || !Number.isFinite(parsed)}>
          {season.endsAt === null ? t.endSet : t.endChange}
        </button>
        {season.endsAt !== null && (
          <button type="button" disabled={request.pending} onClick={() => submit(null)}>
            {t.endClear}
          </button>
        )}
      </div>
      {notice && (
        <p className={notice.ok ? 'good' : 'notice'} role="status">
          {notice.text}
        </p>
      )}
    </form>
  );
}
