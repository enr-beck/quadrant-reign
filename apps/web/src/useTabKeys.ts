import { useEffect } from 'react';
import { tabForKey, type Navigate } from './tabs';

/** Hier gehören Ziffern dem Feld, nicht der Navigation */
export const TYPING = 'input, textarea, select, [contenteditable]';

/** Zifferntasten öffnen die Reiter (Phase 164); nicht beim Tippen in Felder und nicht, solange ein Dialog offen ist. */
export function useTabKeys(enabled: boolean, navigate: Navigate): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.target instanceof Element && event.target.closest(TYPING)) return;
      if (document.querySelector('dialog[open]')) return;
      const tab = tabForKey(event);
      if (!tab) return;
      event.preventDefault();
      navigate(tab);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled, navigate]);
}
