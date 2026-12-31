import { useContext } from 'react';
import logoDark from '../assets/logo-dark.svg';
import logoLight from '../assets/logo-light.svg';
import { DEFAULT_THEME, THEMES } from '../theme/themes';
import { SettingsContext } from '../useSettings';

/**
 * Logo von Soft Cap Games am Ende der Startseite, passend zu hellem oder dunklem Theme (auch ohne SettingsContext, z. B.
 * in Render-Tests). Die Dateien sind unveränderte Kopien aus https://github.com/enr-beck/soft-cap-brand.
 */
export function StudioLogo() {
  const theme = useContext(SettingsContext)?.settings.theme ?? DEFAULT_THEME;
  return <img className="studio-logo" src={THEMES[theme].scheme === 'light' ? logoLight : logoDark} alt="Soft Cap Games" width={190} height={72} />;
}
