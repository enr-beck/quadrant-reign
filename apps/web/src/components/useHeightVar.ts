import { useLayoutEffect, type RefObject } from 'react';

/**
 * Schreibt die Höhe eines Elements als CSS-Variable an das Wurzelelement (z. B. `--app-head-height: 96px`)
 * und hält sie bei Größenänderungen aktuell. Beim Entfernen des Elements wird die Variable gelöscht.
 * `active` meldet, ob das Element gerade gerendert wird (es wird dann neu gemessen).
 * Damit können fixierte Leisten (sticky) aufeinander Rücksicht nehmen und Sprungziele unter ihnen bleiben sichtbar.
 */
export function useHeightVar(ref: RefObject<HTMLElement | null>, name: string, active = true): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty(name, `${el.offsetHeight}px`);
    set();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty(name);
    };
  }, [ref, name, active]);
}
