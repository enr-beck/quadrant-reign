import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../i18n/i18n';
import type { Settings } from '../settings';
import { THEME_IDS, THEMES, type ThemeId } from '../theme/themes';

type IllustrationsChoice = 'auto' | 'on' | 'off';

const toChoice = (v: boolean | null): IllustrationsChoice => (v === null ? 'auto' : v ? 'on' : 'off');
const fromChoice = (c: IllustrationsChoice): boolean | null => (c === 'auto' ? null : c === 'on');

/** Auswahl von Sprache, Theme und Zusatzgrafiken (0.90.0, auch schon auf der Startseite); Änderungen wirken sofort. */
export function SettingsMenu({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const { m } = useI18n();
  return (
    <div className="settings-menu">
      <label>
        <span className="sr-only">{m.settings.language}</span>
        <select
          aria-label={m.settings.language}
          value={settings.language}
          onChange={(e) => onChange({ ...settings, language: e.target.value as Language })}
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l} lang={l}>
              {LANGUAGE_NAMES[l]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">{m.settings.theme}</span>
        <select
          aria-label={m.settings.theme}
          value={settings.theme}
          onChange={(e) => onChange({ ...settings, theme: e.target.value as ThemeId })}
        >
          {(['dark', 'light'] as const).map((scheme) => (
            <optgroup key={scheme} label={m.settings.themeGroups[scheme]}>
              {THEME_IDS.filter((t) => THEMES[t].scheme === scheme).map((t) => (
                <option key={t} value={t}>
                  {m.settings.themes[t]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">{m.settings.illustrations}</span>
        <select
          aria-label={m.settings.illustrations}
          value={toChoice(settings.illustrations)}
          onChange={(e) => onChange({ ...settings, illustrations: fromChoice(e.target.value as IllustrationsChoice) })}
        >
          <option value="auto">{m.settings.illustrationsChoice(m.settings.illustrationsAuto)}</option>
          <option value="on">{m.settings.illustrationsChoice(m.settings.illustrationsOn)}</option>
          <option value="off">{m.settings.illustrationsChoice(m.settings.illustrationsOff)}</option>
        </select>
      </label>
    </div>
  );
}
