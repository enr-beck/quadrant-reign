import { InstallPanel } from '../components/InstallPanel';
import { Panel } from '../components/ui';
import { NOTIFY_KINDS, type NotificationSettings, type NotifyChannel, type NotifyKind } from '../game/notifications';
import { playTone } from '../game/sound';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { useSettingsContext } from '../useSettings';

/** Einstellungen (0.57.1): Text- und Tonbenachrichtigungen je Ereignisart, Lautstärke und „alles stumm“; App installieren und Speicher (0.60.2). */
export function SettingsView(_props: { game: GameApi; navigate: Navigate; sub?: string }) {
  const { m, fmtPct } = useI18n();
  const t = m.notify;
  const { settings, setSettings } = useSettingsContext();
  const n = settings.notifications;
  const update = (next: NotificationSettings) => setSettings({ ...settings, notifications: next });
  const setChannel = (kind: NotifyKind, change: Partial<NotifyChannel>) =>
    update({ ...n, kinds: { ...n.kinds, [kind]: { ...n.kinds[kind], ...change } } });

  return (
    <div className="grid">
      <Panel title={t.settingsTitle}>
        <p className="dim">{t.settingsIntro}</p>
        <table className="data notify-settings">
          <thead>
            <tr>
              <th>{t.kindHeader}</th>
              <th>{t.textHeader}</th>
              <th>{t.soundHeader}</th>
            </tr>
          </thead>
          <tbody>
            {NOTIFY_KINDS.map((kind) => (
              <tr key={kind}>
                <td>
                  {t.kinds[kind]}
                  <span className="dim small"> – {t.kindHints[kind]}</span>
                </td>
                <td data-label={t.textHeader}>
                  <Toggle on={n.kinds[kind].text} label={t.textFor(t.kinds[kind])} onChange={(text) => setChannel(kind, { text })} />
                </td>
                <td data-label={t.soundHeader}>
                  <Toggle on={n.kinds[kind].sound} label={t.soundFor(t.kinds[kind])} onChange={(sound) => setChannel(kind, { sound })} />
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
        <p className="dim small">{t.browserHint}</p>
      </Panel>
      <InstallPanel />
    </div>
  );
}

/** Schalter als Knopf (wie „Rest als Angebot“ am Markt): groß genug zum Antippen, im Stil des Themes. */
function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  const { m } = useI18n();
  return (
    <button type="button" className={on ? 'toggle active' : 'toggle'} aria-pressed={on} aria-label={label} title={label} onClick={() => onChange(!on)}>
      <span aria-hidden="true">{on ? '☑' : '☐'}</span> {on ? m.notify.on : m.notify.off}
    </button>
  );
}
