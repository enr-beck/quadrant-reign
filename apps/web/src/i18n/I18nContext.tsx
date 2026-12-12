import { createContext, useContext } from 'react';
import { createI18n, type I18n } from './i18n';

/** Im Spiel setzt App immer einen Wert; ohne Provider (Tests) gilt Deutsch, dessen Texte dann geladen sein müssen. */
export const I18nContext = createContext<I18n | null>(null);

/** Texte und Zahlenformat der aktuell gewählten Sprache. */
export function useI18n(): I18n {
  return useContext(I18nContext) ?? createI18n('de');
}
