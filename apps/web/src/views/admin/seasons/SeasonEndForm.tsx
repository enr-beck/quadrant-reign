import { useId, useState } from 'react';
import { isOpeningUnannounced, OPENING_TO_BE_ANNOUNCED, type SeasonSchedule } from '@quadrant-reign/game-core';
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
    setNotice(answer.result.ok ? { ok: true, text: t.newStarted } : { ok: false, text: t.newErrors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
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

/**
 * Ende der Season ankündigen, verschieben oder aufheben (Phase 90). Prüfung und Grenzen macht der Server. Seit Phase 125
 * optional mit dem Start der nächsten Season (leer = sofort beim Ende); nach dem Ende zeigt es die Pause bis dahin.
 */
export function SeasonEndForm({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const i18n = useI18n();
  const { m, fmtDateTime } = i18n;
  const t = m.adminSeasons;
  const [value, setValue] = useState(() => (season.endsAt !== null ? toLocalInput(season.endsAt) : ''));
  const [nextValue, setNextValue] = useState(() => (season.nextStartsAt !== undefined ? toLocalInput(season.nextStartsAt) : ''));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const request = useRequest(admin.seasons.scheduleEnd, admin.lastResult, (answer) =>
    setNotice(answer.result.ok ? { ok: true, text: t.endSaved } : { ok: false, text: t.endErrors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
  );
  const date = (at: number) => fmtDateTime(new Date(at).toISOString());
  const inputId = useId();
  const nextId = useId();
  const nextHintId = useId();

  if (season.endedAt !== null) {
    return (
      <p className="notice" data-testid="season-paused-admin">
        {season.nextStartsAt !== undefined ? t.pausedUntil(date(season.endedAt), date(season.nextStartsAt)) : t.endReached(date(season.endedAt))}
      </p>
    );
  }
  const parsed = value ? new Date(value).getTime() : Number.NaN;
  // leer = sofort beim Ende; ein unvollständiger Wert sperrt das Absenden
  const parsedNext = nextValue ? new Date(nextValue).getTime() : null;
  const nextValid = parsedNext === null || Number.isFinite(parsedNext);
  const submit = (endsAt: number | null, nextStartsAt: number | null) => {
    setNotice(null);
    request.run(endsAt, nextStartsAt);
  };
  return (
    <form
      className="season-end-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (Number.isFinite(parsed) && nextValid) submit(parsed, parsedNext);
      }}
    >
      <p className="dim">{t.endIntro}</p>
      <div className="field">
        <label htmlFor={inputId}>{t.endLabel}</label>
        <input id={inputId} type="datetime-local" value={value} onChange={(ev) => setValue(ev.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={nextId}>{t.nextLabel}</label>
        <input id={nextId} type="datetime-local" value={nextValue} aria-describedby={nextHintId} onChange={(ev) => setNextValue(ev.target.value)} />
        <small id={nextHintId} className="field-hint dim">
          {t.nextHint}
        </small>
      </div>
      <div className="admin-actions">
        <button className="primary" type="submit" disabled={request.pending || !Number.isFinite(parsed) || !nextValid}>
          {season.endsAt === null ? t.endSet : t.endChange}
        </button>
        {season.endsAt !== null && (
          <button
            type="button"
            disabled={request.pending}
            onClick={() => {
              setNextValue('');
              submit(null, null);
            }}
          >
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

/**
 * Eröffnung der Welt planen, verschieben oder aufheben (Phase 153). Bis dahin keine Ticks und neue Imperien nur für Admins;
 * zur Eröffnung startet der Server eine frische Season. Prüfung und Grenzen macht der Server.
 * „Termin folgt“ (Phase 175) hält die Welt ohne Datum geschlossen, bis ein Termin geplant oder die Eröffnung aufgehoben wird.
 */
export function WorldOpeningForm({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const i18n = useI18n();
  const t = i18n.m.adminSeasons;
  const unannounced = isOpeningUnannounced(season.opensAt);
  const [value, setValue] = useState(() => (season.opensAt !== undefined && !unannounced ? toLocalInput(season.opensAt) : ''));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const request = useRequest(admin.seasons.setOpening, admin.lastResult, (answer) =>
    setNotice(answer.result.ok ? { ok: true, text: t.openingSaved } : { ok: false, text: t.openingErrors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
  );
  const inputId = useId();
  const parsed = value ? new Date(value).getTime() : Number.NaN;
  const submit = (opensAt: number | null) => {
    setNotice(null);
    request.run(opensAt);
  };
  return (
    <form
      className="season-end-form"
      aria-label={t.openingTitle}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (Number.isFinite(parsed)) submit(parsed);
      }}
    >
      <p className="dim">{t.openingIntro}</p>
      <div className="field">
        <label htmlFor={inputId}>{t.openingLabel}</label>
        <input id={inputId} type="datetime-local" value={value} onChange={(ev) => setValue(ev.target.value)} />
      </div>
      <div className="admin-actions">
        <button className="primary" type="submit" disabled={request.pending || !Number.isFinite(parsed)}>
          {season.opensAt === undefined || unannounced ? t.openingSet : t.openingChange}
        </button>
        {!unannounced && (
          <button
            type="button"
            disabled={request.pending}
            onClick={() => {
              setValue('');
              submit(OPENING_TO_BE_ANNOUNCED);
            }}
          >
            {t.openingUnannounced}
          </button>
        )}
        {season.opensAt !== undefined && (
          <button
            type="button"
            disabled={request.pending}
            onClick={() => {
              setValue('');
              submit(null);
            }}
          >
            {t.openingClear}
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
