import { useEffect, useState } from 'react';

/** Adresse der Spielanleitung: eigene Seite über dem Spiel, das im Hintergrund weiterläuft. */
export const GAMEPLAY_HASH = '#gameplay';

const currentHash = () => (typeof location === 'undefined' ? '' : location.hash);

/** true, solange die Adresse auf die Spielanleitung zeigt (Link, Zurück-Taste des Browsers). */
export function useGameplayRoute(): boolean {
  const [hash, setHash] = useState(currentHash);
  useEffect(() => {
    const onChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const open = hash === GAMEPLAY_HASH;
  // Seitenwechsel: oben beginnen
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [open]);
  return open;
}
