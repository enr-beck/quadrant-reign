import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../i18n/i18n';
import type { Settings } from '../settings';
import { THEME_IDS, type ThemeId } from '../theme/themes';

/** Auswahl von Sprache und Theme; Änderungen wirken sofort. */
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
          {THEME_IDS.map((t) => (
            <option key={t} value={t}>
              {m.settings.themes[t]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
