import { useEffect, useState } from 'react';
import { createI18n, LANGUAGES, loadedMessages, loadMessages, type I18n, type Language } from './i18n';

/** Gewünschte Sprache, falls geladen, sonst die erste geladene (Ersatz, wenn das Laden scheiterte). */
function shownLanguage(wanted: Language): Language {
  if (loadedMessages(wanted)) return wanted;
  return LANGUAGES.find((lang) => loadedMessages(lang)) ?? wanted;
}

/**
 * Texte und Formate der gewählten Sprache. Beim Wechsel wird die neue Sprache nachgeladen; bis sie da ist,
 * bleibt die bisherige sichtbar. Scheitert das Laden, bleibt es bei der bisherigen Sprache (erneuter Versuch
 * beim nächsten Wechsel). Mindestens eine Sprache muss vor dem ersten Rendern geladen sein (main.tsx).
 */
export function useLanguageI18n(language: Language): I18n {
  const [shown, setShown] = useState<Language>(() => shownLanguage(language));
  useEffect(() => {
    if (loadedMessages(language)) {
      setShown(language);
      return;
    }
    let active = true;
    loadMessages(language).then(
      () => {
        if (active) setShown(language);
      },
      (error: unknown) => console.error(`Sprache ${language} konnte nicht geladen werden`, error),
    );
    return () => {
      active = false;
    };
  }, [language]);
  return createI18n(shown);
}
