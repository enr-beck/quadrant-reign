import { useState } from 'react';
import { InstallPanel } from '../components/InstallPanel';
import { Panel } from '../components/ui';
import {
  isNotifyToneChoice,
  NOTIFY_KINDS,
  NOTIFY_TONE_CHOICES,
  soundOf,
  type NotificationSettings,
  type NotifyChannel,
  type NotifyKind,
  type NotifyTone,
} from '../game/notifications';
import { playTone } from '../game/sound';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { notificationPermission, requestNotificationPermission, type PermissionState } from '../systemNotify';
import { DEFAULT_UI_SCALE, UI_SCALES } from '../settings';
import { useSettingsContext } from '../useSettings';

/** Einstellungen (0.57.1): Text- und Tonbenachrichtigungen je Ereignisart, Lautstärke und „alles stumm“; App installieren und Speicher (0.60.2). */
/** Spalten der Benachrichtigungen, zwischen denen der Umschalter auf dem Smartphone wechselt (0.90.1) */
const NOTIFY_COLUMNS = ['text', 'sound', 'system'] as const;
type NotifyColumn = (typeof NOTIFY_COLUMNS)[number];

export function SettingsView(_props: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmtPct } = useI18n();
  const t = m.notify;
  const { settings, setSettings } = useSettingsContext();
  const n = settings.notifications;
  const [shownColumn, setShownColumn] = useState<NotifyColumn>('text');
  const hiddenUnless = (col: NotifyColumn) => (col === shownColumn ? undefined : 'mobile-hidden');
  const update = (next: NotificationSettings) => setSettings({ ...settings, notifications: next });
  const setChannel = (kind: NotifyKind, change: Partial<NotifyChannel>) =>
    update({ ...n, kinds: { ...n.kinds, [kind]: { ...n.kinds[kind], ...change } } });

  return (
    <div className="grid">
      <Panel title={t.settingsTitle}>
        <p className="dim">{t.settingsIntro}</p>
        <div className="filters mobile-switch" role="group" aria-label={t.columnLabel}>
          {NOTIFY_COLUMNS.map((col) => (
            <button key={col} type="button" className={col === shownColumn ? 'active' : undefined} aria-pressed={col === shownColumn} onClick={() => setShownColumn(col)}>
              {col === 'text' ? t.textHeader : col === 'sound' ? t.soundHeader : t.systemHeader}
            </button>
          ))}
        </div>
        <table className="data notify-settings">
          <thead>
            <tr>
              <th>{t.kindHeader}</th>
              <th>{t.textHeader}</th>
              <th>{t.soundHeader}</th>
              <th>{t.systemHeader}</th>
            </tr>
          </thead>
          <tbody>
            {NOTIFY_KINDS.map((kind) => (
              <tr key={kind}>
                <td>
                  {t.kinds[kind]}
                  <span className="dim small"> – {t.kindHints[kind]}</span>
                </td>
                <td data-label={t.textHeader} className={hiddenUnless('text')}>
                  <Toggle on={n.kinds[kind].text} label={t.textFor(t.kinds[kind])} onChange={(text) => setChannel(kind, { text })} />
                </td>
                <td data-label={t.soundHeader} className={hiddenUnless('sound')}>
                  <div className="notify-sound">
                    <Toggle on={n.kinds[kind].sound} label={t.soundFor(t.kinds[kind])} onChange={(sound) => setChannel(kind, { sound })} />
                    <select
                      value={n.kinds[kind].tone}
                      aria-label={t.toneFor(t.kinds[kind])}
                      title={t.toneFor(t.kinds[kind])}
                      onChange={(e) => {
                        if (isNotifyToneChoice(e.target.value)) setChannel(kind, { tone: e.target.value });
                      }}
                    >
                      {NOTIFY_TONE_CHOICES.map((choice) => (
                        <option key={choice} value={choice}>
                          {t.tones[choice]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={t.previewFor(t.kinds[kind])}
                      title={t.previewFor(t.kinds[kind])}
                      disabled={n.muted || n.volume <= 0}
                      onClick={() => playTone(soundOf(n.kinds[kind].tone, PREVIEW_AUTO_TONE[kind]), n.volume)}
                    >
                      <span aria-hidden="true">▶</span> {t.preview}
                    </button>
                  </div>
                </td>
                <td data-label={t.systemHeader} className={hiddenUnless('system')}>
                  <Toggle on={n.kinds[kind].system} label={t.systemFor(t.kinds[kind])} onChange={(system) => setChannel(kind, { system })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="notify-volume">
          <button type="button" className={n.muted ? 'toggle active' : 'toggle'} aria-pressed={n.muted} onClick={() => update({ ...n, muted: !n.muted })}>
            <span aria-hidden="true">{n.muted ? '☑' : '☐'}</span> {t.muted}
          </button>
          <label className="volume">
            {t.volume}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(n.volume * 100)}
              disabled={n.muted}
              aria-valuetext={fmtPct(n.volume)}
              onChange={(e) => update({ ...n, volume: Number(e.target.value) / 100 })}
            />
            <span className="dim nowrap">{fmtPct(n.volume)}</span>
          </label>
          <button type="button" disabled={n.muted || n.volume <= 0} onClick={() => playTone('alert', n.volume)}>
            {t.testSound}
          </button>
        </div>
        <p className="dim small">{t.toneHint}</p>
        <p className="dim small">{t.browserHint}</p>
        <SystemPermission />
      </Panel>
      <DisplayPanel />
      <InstallPanel />
    </div>
  );
}

/** Darstellung (0.90.0): Darstellungsgröße (0.99.0); Zusatzgrafiken für Gebäude automatisch, an oder aus; Rassenmuster im Hintergrund an/aus (0.91.2). */
function DisplayPanel() {
  const { m, fmtPct } = useI18n();
  const t = m.settings;
  const { settings, setSettings } = useSettingsContext();
  const choices: { value: boolean | null; label: string }[] = [
    { value: null, label: t.illustrationsAuto },
    { value: true, label: t.illustrationsOn },
    { value: false, label: t.illustrationsOff },
  ];
  return (
    <Panel title={t.displayTitle}>
      <div className="inline" role="group" aria-label={t.uiScale} data-testid="ui-scale-setting">
        <span>{t.uiScale}</span>
        {UI_SCALES.map((scale) => {
          const active = settings.uiScale === scale;
          return (
            <button
              key={scale}
              type="button"
              className={active ? 'toggle active' : 'toggle'}
              aria-pressed={active}
              onClick={() => setSettings({ ...settings, uiScale: scale })}
            >
              {scale === DEFAULT_UI_SCALE ? t.uiScaleDefault(fmtPct(scale)) : fmtPct(scale)}
            </button>
          );
        })}
      </div>
      <p className="dim small">{t.uiScaleHint}</p>
      <div className="inline" role="group" aria-label={t.illustrations} data-testid="illustrations-setting">
        <span>{t.illustrations}</span>
        {choices.map((c) => {
          const active = settings.illustrations === c.value;
          return (
            <button
              key={c.label}
              type="button"
              className={active ? 'toggle active' : 'toggle'}
              aria-pressed={active}
              onClick={() => setSettings({ ...settings, illustrations: c.value })}
            >
              {c.label}
            </button>
          );
        })}
      </div>
      <p className="dim small">{t.illustrationsHint}</p>
      <div className="inline" role="group" aria-label={t.racePattern} data-testid="race-pattern-setting">
        <span>{t.racePattern}</span>
        {[true, false].map((on) => (
          <button
            key={String(on)}
            type="button"
            className={settings.racePattern === on ? 'toggle active' : 'toggle'}
            aria-pressed={settings.racePattern === on}
            onClick={() => setSettings({ ...settings, racePattern: on })}
          >
            {on ? t.illustrationsOn : t.illustrationsOff}
          </button>
        ))}
      </div>
      <p className="dim small">{t.racePatternHint}</p>
      <div className="inline" role="group" aria-label={t.shareSpy} data-testid="share-spy-setting">
        <span>{t.shareSpy}</span>
        {[true, false].map((on) => (
          <button
            key={String(on)}
            type="button"
            className={settings.shareSpyReports === on ? 'toggle active' : 'toggle'}
            aria-pressed={settings.shareSpyReports === on}
            onClick={() => setSettings({ ...settings, shareSpyReports: on })}
          >
            {on ? t.illustrationsOn : t.illustrationsOff}
          </button>
        ))}
      </div>
      <p className="dim small">{t.shareSpyHint}</p>
    </Panel>
  );
}

/** Klang, den „Automatisch“ beim Probehören je Art spielt: der typische Fall der Art. */
const PREVIEW_AUTO_TONE: Record<NotifyKind, NotifyTone> = {
  attacked: 'alert',
  combat: 'good',
  espionage: 'good',
  construction: 'info',
  missions: 'good',
  market: 'info',
  messages: 'info',
  reactions: 'info',
};

/** Schalter als Knopf (wie „Rest als Angebot“ am Markt): groß genug zum Antippen, im Stil des Themes. */
function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  const { m } = useI18n();
  return (
    <button type="button" className={on ? 'toggle active' : 'toggle'} aria-pressed={on} aria-label={label} title={label} onClick={() => onChange(!on)}>
      <span aria-hidden="true">{on ? '☑' : '☐'}</span> {on ? m.notify.on : m.notify.off}
    </button>
  );
}

/** Erlaubnis für System-Benachrichtigungen (0.60.3): Stand und Knopf zum Anfragen. */
function SystemPermission() {
  const { m } = useI18n();
  const t = m.notify;
  const [permission, setPermission] = useState<PermissionState>(notificationPermission);
  const status: Record<PermissionState, string> = {
    default: t.permissionDefault,
    granted: t.permissionGranted,
    denied: t.permissionDenied,
    unsupported: t.permissionUnsupported,
  };
  return (
    <div className="notify-permission" data-permission={permission}>
      <p>{t.systemIntro}</p>
      <p className={permission === 'granted' ? 'good' : 'dim'}>{status[permission]}</p>
      {permission === 'default' && (
        <p>
          <button type="button" className="primary" onClick={() => void requestNotificationPermission().then(setPermission)}>
            {t.permissionAllow}
          </button>
        </p>
      )}
    </div>
  );
}
