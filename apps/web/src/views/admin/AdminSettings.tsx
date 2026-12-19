import { useEffect, useId, useState } from 'react';
import type { ServerSetting, ServerSettingChange, ServerSettingKey } from '@quadrant-reign/game-core';
import { ConfirmAction, Panel } from '../../components/ui';
import type { AdminApi } from '../../game/useGame';
import { codeText } from '../../game/text';
import { useRequest } from '../../game/useRequest';
import { useI18n } from '../../i18n/I18nContext';

/** Unterziel `#admin/server`, mit Benutzername (`#admin/server/<name>`) füllt es das Zurücksetzen des Passworts aus (0.107.0). */
export const SERVER_SUB = 'server';
export const passwordResetSub = (username: string) => `${SERVER_SUB}/${username}`;
export function parseServerSub(sub: string | undefined): { username?: string } | null {
  if (sub === SERVER_SUB) return {};
  return sub?.startsWith(`${SERVER_SUB}/`) ? { username: sub.slice(SERVER_SUB.length + 1) } : null;
}

/**
 * Server-Einstellungen (Phase 100): Werte, die der Server zur Laufzeit übernimmt, mit Standard aus der
 * Umgebungsvariable und dem Verlauf der Änderungen. Bereiche und Rechte prüft der Server.
 */
export function AdminSettings({ admin, username }: { admin: AdminApi; username?: string }) {
  const { m } = useI18n();
  const t = m.adminSettings;
  const { view, query } = admin.settings;
  useEffect(() => {
    query();
  }, [query]);

  return (
    <div className="grid">
      {/* Vom Imperium aus geöffnet: das ausgefüllte Formular zuerst */}
      {username !== undefined && <PasswordReset key={username} admin={admin} username={username} />}
      <Panel title={t.title} wide>
        <p className="dim">{t.intro}</p>
        {view ? (
          <div className="server-settings">
            {view.settings.map((s) => (
              <SettingRow key={s.key} admin={admin} setting={s} />
            ))}
          </div>
        ) : (
          <p className="dim">{t.loading}</p>
        )}
        <p className="dim">{t.restartNote}</p>
      </Panel>
      {view && (
        <Panel title={t.historyTitle} wide>
          <SettingsHistory entries={view.history} />
        </Panel>
      )}
      {username === undefined && <PasswordReset admin={admin} />}
    </div>
  );
}

/** Passwort eines Kontos zurücksetzen (Phase 112): Übergangspasswort nur für diesen Admin, Verbindungen des Kontos enden. */
function PasswordReset({ admin, username = '' }: { admin: AdminApi; username?: string }) {
  const { m } = useI18n();
  const t = m.adminSettings.passwordReset;
  const [name, setName] = useState(username);
  const [confirming, setConfirming] = useState(false);
  const [asked, setAsked] = useState('');
  const request = useRequest((username: string) => admin.accounts.resetPassword(username), admin.accounts.lastReset);
  const inputId = useId();
  const answer = request.current;
  const trimmed = name.trim();
  return (
    <Panel title={t.title} wide>
      <p className="dim">{t.intro}</p>
      <form
        className="inline"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (trimmed !== '') setConfirming(true);
        }}
      >
        <label htmlFor={inputId}>{t.username}</label>
        <input id={inputId} type="text" autoComplete="off" value={name} onChange={(ev) => setName(ev.target.value)} />
        <button type="submit" disabled={trimmed === '' || confirming || request.pending}>
          {t.submit}
        </button>
      </form>
      {confirming && (
        <ConfirmAction
          message={t.confirm(trimmed)}
          confirmLabel={t.confirmFinal}
          cancelLabel={t.cancel}
          onConfirm={() => {
            setAsked(trimmed);
            request.run(trimmed);
            setConfirming(false);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
      {answer && (
        <p role="status" data-testid="password-reset-result">
          {answer.username !== null && answer.password !== null ? (
            <>
              {t.done(answer.username)} <code className="secret">{answer.password}</code>
            </>
          ) : (
            t.notFound(asked)
          )}
        </p>
      )}
    </Panel>
  );
}

function SettingRow({ admin, setting }: { admin: AdminApi; setting: ServerSetting }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.adminSettings;
  const [value, setValue] = useState(String(setting.value));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  // Neuer Wert vom Server (auch von einem anderen Admin): Eingabe nachziehen
  useEffect(() => setValue(String(setting.value)), [setting.value]);
  const request = useRequest(
    (v: number | null) => admin.settings.set(setting.key, v),
    admin.lastResult,
    (answer) => setNotice(answer.result.ok ? { ok: true, text: t.saved } : { ok: false, text: t.errors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
  );
  const inputId = useId();
  const hintId = useId();
  const trimmed = value.trim();
  const parsed = /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
  const valid = Number.isInteger(parsed) && parsed >= setting.min && parsed <= setting.max;
  const hint = t.hints[setting.key];
  const submit = (v: number | null) => {
    setNotice(null);
    request.run(v);
  };

  return (
    <form
      className="server-setting"
      data-setting={setting.key}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (valid) submit(parsed);
      }}
    >
      <div className="field">
        <label htmlFor={inputId}>
          {t.labels[setting.key]}
          {setting.overridden && <span className="tag">{t.overridden}</span>}
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={setting.min}
          max={setting.max}
          step={1}
          value={value}
          aria-describedby={hintId}
          aria-invalid={!valid}
          onChange={(ev) => setValue(ev.target.value)}
        />
        <small id={hintId} className="dim">
          {t.defaultValue(fmt(setting.defaultValue))} · {t.range(fmt(setting.min), fmt(setting.max))}
          {hint && (
            <>
              <br />
              {hint}
            </>
          )}
        </small>
        {!valid && trimmed !== '' && <small className="notice">{t.invalid(fmt(setting.min), fmt(setting.max))}</small>}
      </div>
      <div className="admin-actions">
        <button className="primary" type="submit" disabled={request.pending || !valid || parsed === setting.value}>
          {t.save}
        </button>
        {setting.overridden && (
          <button type="button" disabled={request.pending} onClick={() => submit(null)}>
            {t.reset}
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

function SettingsHistory({ entries }: { entries: readonly ServerSettingChange[] }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminSettings;
  if (entries.length === 0) return <p className="dim">{t.historyEmpty}</p>;
  const label = (key: ServerSettingKey) => t.labels[key];
  return (
    <table className="data settings-history">
      <thead>
        <tr>
          <th>{t.historyTime}</th>
          <th>{t.historyAdmin}</th>
          <th>{t.historySetting}</th>
          <th>{t.historyChange}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e, i) => (
          <tr key={`${e.at}-${i}`}>
            <td data-label={t.historyTime}>{fmtDateTime(new Date(e.at).toISOString())}</td>
            <td data-label={t.historyAdmin}>{e.admin}</td>
            <td data-label={t.historySetting}>{label(e.key)}</td>
            <td data-label={t.historyChange}>
              {t.historyValue(fmt(e.before), fmt(e.after))}
              {e.reset && <span className="dim"> ({t.historyReset})</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
