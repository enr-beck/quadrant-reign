import { useId, useState, type ReactNode } from 'react';
import { isPushKind } from '@quadrant-reign/game-core';
import { FindsPanel } from '../components/FindsPanel';
import { InstallPanel } from '../components/InstallPanel';
import { LanguageSelect, ThemeSelect } from '../components/SettingsMenu';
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
import { usePushSyncStatus } from '../game/pushSync';
import { playTone } from '../game/sound';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { KEY_TABS, keyOfTab, type Navigate } from '../tabs';
import { CONTRAST_LEVELS } from '../theme/themes';
import { pushSupport } from '../push';
import { notificationPermission, requestNotificationPermission, type PermissionState } from '../systemNotify';
import {
  CHAT_SCALES,
  DEFAULT_CHAT_SCALE,
  DEFAULT_SETTINGS_SECTION,
  DEFAULT_UI_SCALE,
  RACE_STYLES,
  SETTINGS_SECTIONS,
  settingsSection,
  UI_SCALES,
  type Settings,
  type SettingsSection,
} from '../settings';
import { useSettingsContext } from '../useSettings';

/** Spalten der Benachrichtigungen, zwischen denen der Umschalter auf dem Smartphone wechselt (0.90.1) */
const NOTIFY_COLUMNS = ['text', 'sound', 'system', 'push'] as const;
type NotifyColumn = (typeof NOTIFY_COLUMNS)[number];

/**
 * Einstellungen, seit Phase 163 in Unterseiten (`#settings/<bereich>`): Darstellung (ohne Unterziel), Benachrichtigungen
 * je Ereignisart (0.57.1), Spiel und App (installieren und Speicher, 0.60.2).
 */
export function SettingsView({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m } = useI18n();
  const section = settingsSection(sub);
  const titles: Record<SettingsSection, string> = {
    display: m.settings.displayTitle,
    notifications: m.notify.settingsTitle,
    game: m.settings.gameTitle,
    app: m.install.title,
  };
  return (
    <>
      <nav className="sub-tabs" aria-label={m.settings.sectionsLabel}>
        {SETTINGS_SECTIONS.map((id) => (
          <button
            key={id}
            type="button"
            className={id === section ? 'active' : undefined}
            aria-current={id === section ? 'page' : undefined}
            onClick={() => navigate('settings', id === DEFAULT_SETTINGS_SECTION ? undefined : id)}
          >
            {titles[id]}
          </button>
        ))}
      </nav>
      <div className="grid">
        {section === 'display' && <DisplayPanel />}
        {section === 'notifications' && <NotificationsPanel game={game} />}
        {section === 'game' && (
          <>
            <GamePanel />
            <ChatPanel />
            <FindsPanel />
          </>
        )}
        {section === 'app' && <InstallPanel />}
      </div>
    </>
  );
}

/** Benachrichtigungen (0.57.1): Text, Ton, System und Push je Ereignisart, Lautstärke und „alles stumm“, Erlaubnis und Push auf diesem Gerät. */
function NotificationsPanel({ game }: { game: GameApi }) {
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
    <Panel title={t.settingsTitle}>
      <p className="dim">{t.settingsIntro}</p>
      <div className="filters mobile-switch" role="group" aria-label={t.columnLabel}>
        {NOTIFY_COLUMNS.map((col) => (
          <button key={col} type="button" className={col === shownColumn ? 'active' : undefined} aria-pressed={col === shownColumn} onClick={() => setShownColumn(col)}>
            {col === 'text' ? t.textHeader : col === 'sound' ? t.soundHeader : col === 'system' ? t.systemHeader : t.pushHeader}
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
            <th>{t.pushHeader}</th>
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
              <td data-label={t.pushHeader} className={hiddenUnless('push')}>
                {isPushKind(kind) ? (
                  <Toggle on={n.kinds[kind].push} label={t.pushFor(t.kinds[kind])} onChange={(push) => setChannel(kind, { push })} />
                ) : (
                  <span className="dim" title={t.pushNotForKind}>
                    –
                  </span>
                )}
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
      <PushSetting game={game} settings={n} update={update} />
    </Panel>
  );
}

/** Eine Einstellung als Zeile (Phase 163): Titel und Erklärung links, Bedienelement rechts, auf schmalen Bildschirmen darunter. */
function SettingRow({ title, hint, testId, children }: { title: string; hint: string; testId: string; children: ReactNode }) {
  const hintId = useId();
  return (
    <div className="setting-row" role="group" aria-label={title} aria-describedby={hintId} data-testid={testId}>
      <div className="setting-text">
        <strong>{title}</strong>
        <p className="dim small" id={hintId}>
          {hint}
        </p>
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}

/** Auswahl einer Stufe als Knopfreihe; `value` ist die aktive Stufe. */
function Choices<T extends string | number | boolean | null>({ value, options, onChange }: { value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return options.map((o) => (
    <button key={String(o.value)} type="button" className={o.value === value ? 'toggle active' : 'toggle'} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
      {o.label}
    </button>
  ));
}

/** Beschriftung der Schalter „An“ und „Aus“ */
function useOnOff(): readonly { value: boolean; label: string }[] {
  const { m } = useI18n();
  return [
    { value: true, label: m.settings.illustrationsOn },
    { value: false, label: m.settings.illustrationsOff },
  ];
}

/** Darstellung (0.90.0): Sprache und Theme (Phase 163, auch im Menü), Darstellungsgröße (0.99.0), Zusatzgrafiken, Rassenmuster (0.91.2), Rassen-Stil (Phase 161), saisonale Effekte (Phase 162), Kontrast (Phase 164). */
function DisplayPanel() {
  const { m, fmtPct } = useI18n();
  const t = m.settings;
  const { settings, setSettings } = useSettingsContext();
  const onOff = useOnOff();
  const set = (change: Partial<Settings>) => setSettings({ ...settings, ...change });
  return (
    <Panel title={t.displayTitle}>
      <p className="dim">{t.intro}</p>
      <SettingRow title={t.language} hint={t.languageHint} testId="language-setting">
        <LanguageSelect settings={settings} onChange={setSettings} />
      </SettingRow>
      <SettingRow title={t.theme} hint={t.themeHint} testId="theme-setting">
        <ThemeSelect settings={settings} onChange={setSettings} />
      </SettingRow>
      <SettingRow title={t.contrast} hint={t.contrastHint} testId="contrast-setting">
        <Choices value={settings.contrast} options={CONTRAST_LEVELS.map((level) => ({ value: level, label: t.contrastLevels[level] }))} onChange={(contrast) => set({ contrast })} />
      </SettingRow>
      <SettingRow title={t.uiScale} hint={t.uiScaleHint} testId="ui-scale-setting">
        <Choices
          value={settings.uiScale}
          options={UI_SCALES.map((scale) => ({ value: scale, label: scale === DEFAULT_UI_SCALE ? t.uiScaleDefault(fmtPct(scale)) : fmtPct(scale) }))}
          onChange={(uiScale) => set({ uiScale })}
        />
      </SettingRow>
      <SettingRow title={t.illustrations} hint={t.illustrationsHint} testId="illustrations-setting">
        <Choices value={settings.illustrations} options={[{ value: null, label: t.illustrationsAuto }, ...onOff]} onChange={(illustrations) => set({ illustrations })} />
      </SettingRow>
      <SettingRow title={t.racePattern} hint={t.racePatternHint} testId="race-pattern-setting">
        <Choices value={settings.racePattern} options={onOff} onChange={(racePattern) => set({ racePattern })} />
      </SettingRow>
      <SettingRow title={t.raceStyle} hint={t.raceStyleHint} testId="race-style-setting">
        <Choices value={settings.raceStyle} options={RACE_STYLES.map((style) => ({ value: style, label: t.raceStyles[style] }))} onChange={(raceStyle) => set({ raceStyle })} />
      </SettingRow>
      <SettingRow title={t.seasonalEffects} hint={t.seasonalEffectsHint} testId="seasonal-effects-setting">
        <Choices value={settings.seasonalEffects} options={onOff} onChange={(seasonalEffects) => set({ seasonalEffects })} />
      </SettingRow>
    </Panel>
  );
}

/** Spiel (Phase 163): Zifferntasten für die Reiter (Phase 164), „Mit Allianz teilen“ beim Start einer Spionage (Phase 124). */
function GamePanel() {
  const { m } = useI18n();
  const t = m.settings;
  const { settings, setSettings } = useSettingsContext();
  const onOff = useOnOff();
  // geschütztes Leerzeichen: Ziffer und Reiter bleiben in einer Zeile
  const keys = KEY_TABS.map((id) => `${keyOfTab(id)}${String.fromCharCode(160)}${m.app.tabs[id]}`).join(' · ');
  return (
    <Panel title={t.gameTitle}>
      <p className="dim">{t.intro}</p>
      <SettingRow title={t.tabKeys} hint={t.tabKeysHint(keys)} testId="tab-keys-setting">
        <Choices value={settings.tabKeys} options={onOff} onChange={(tabKeys) => setSettings({ ...settings, tabKeys })} />
      </SettingRow>
      <SettingRow title={t.shareSpy} hint={t.shareSpyHint} testId="share-spy-setting">
        <Choices value={settings.shareSpyReports} options={onOff} onChange={(shareSpyReports) => setSettings({ ...settings, shareSpyReports })} />
      </SettingRow>
    </Panel>
  );
}

/** Chat (Phase 164): Kürzel, Uhrzeit und Schriftgröße der Nachrichten */
function ChatPanel() {
  const { m, fmtPct } = useI18n();
  const t = m.settings;
  const { settings, setSettings } = useSettingsContext();
  const onOff = useOnOff();
  const set = (change: Partial<Settings>) => setSettings({ ...settings, ...change });
  return (
    <Panel title={m.app.tabs.chat}>
      <SettingRow title={t.chatAllianceTags} hint={t.chatAllianceTagsHint} testId="chat-tags-setting">
        <Choices value={settings.chatAllianceTags} options={onOff} onChange={(chatAllianceTags) => set({ chatAllianceTags })} />
      </SettingRow>
      <SettingRow title={t.chatTimes} hint={t.chatTimesHint} testId="chat-times-setting">
        <Choices value={settings.chatTimes} options={onOff} onChange={(chatTimes) => set({ chatTimes })} />
      </SettingRow>
      <SettingRow title={t.chatScale} hint={t.chatScaleHint} testId="chat-scale-setting">
        <Choices
          value={settings.chatScale}
          options={CHAT_SCALES.map((scale) => ({ value: scale, label: scale === DEFAULT_CHAT_SCALE ? t.uiScaleDefault(fmtPct(scale)) : fmtPct(scale) }))}
          onChange={(chatScale) => set({ chatScale })}
        />
      </SettingRow>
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

/**
 * Web-Push auf diesem Gerät (Phase 158): an- und ausschalten und der Stand. Push gibt es nur online mit Konto, mit
 * Service Worker (installierbare App) und mit Erlaubnis des Browsers; auf iPhone und iPad nur in der installierten App.
 */
function PushSetting({ game, settings, update }: { game: GameApi; settings: NotificationSettings; update: (next: NotificationSettings) => void }) {
  const { m } = useI18n();
  const t = m.notify;
  const sync = usePushSyncStatus();
  const [permission, setPermission] = useState<PermissionState>(notificationPermission);
  const online = game.online;
  const support = pushSupport();
  const lastError = online?.push?.lastResult?.result.ok === false ? online.push.lastResult.result.code : null;

  let note: string | null = null;
  if (!online) note = t.pushOnlineOnly;
  else if (!online.account) note = t.pushAccountOnly;
  else if (!online.push) note = t.pushUnavailable;
  else if (support === 'ios-install') note = t.pushIosInstall;
  else if (support === 'unsupported') note = t.pushUnsupported;
  else if (permission === 'denied') note = t.permissionDenied;
  const available = note === null;

  const enable = async () => {
    const granted = permission === 'granted' ? permission : await requestNotificationPermission();
    setPermission(granted);
    if (granted === 'granted') update({ ...settings, push: true });
  };

  const status = !settings.push ? t.pushOff : sync === 'active' ? t.pushActive : sync === 'error' ? t.pushError : t.pushPending;
  return (
    <div className="notify-push" data-testid="push-setting" data-push={available ? (settings.push ? sync : 'off') : 'unavailable'}>
      <h3>{t.pushTitle}</h3>
      <p>{t.pushIntro}</p>
      {note !== null ? (
        <p className="dim">{note}</p>
      ) : (
        <>
          <p className={settings.push && sync === 'active' ? 'good' : sync === 'error' && settings.push ? 'bad' : 'dim'}>
            {status}
            {settings.push && sync === 'error' && lastError ? ` (${m.online[lastError]})` : ''}
          </p>
          <p>
            {settings.push ? (
              <button type="button" onClick={() => update({ ...settings, push: false })}>
                {t.pushDisable}
              </button>
            ) : (
              <button type="button" className="primary" onClick={() => void enable()}>
                {t.pushEnable}
              </button>
            )}
          </p>
        </>
      )}
    </div>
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
