import { useCallback, useEffect, useRef, useState } from 'react';
import { TAB_IDS, type TabId } from './tabs';

/** Adresse der Spielanleitung: eigene Seite über dem Spiel, das im Hintergrund weiterläuft. */
export const GAMEPLAY_HASH = '#gameplay';

/** Rechtliche Seiten (Phase 138): wie die Anleitung eigene Seiten über dem Spiel, vom Start und aus dem Spiel erreichbar. */
export const LEGAL_PAGES = ['privacy', 'imprint', 'licenses'] as const;
export type LegalPageId = (typeof LEGAL_PAGES)[number];
export const legalHash = (page: LegalPageId) => `#${page}`;

/**
 * Was die Adresse zeigt:
 *  - `#gameplay` die Spielanleitung,
 *  - `#privacy` / `#imprint` / `#licenses` Datenschutzerklärung, Impressum bzw. Lizenzen,
 *  - `#<reiter>` einen Reiter, optional mit Unterziel (`#help/combat`),
 *  - sonst nichts Bestimmtes (leerer oder unbekannter Hash → Kommandozentrale).
 */
export type Route = { kind: 'gameplay' } | { kind: 'legal'; page: LegalPageId } | { kind: 'tab'; tab: TabId; sub?: string } | { kind: 'none' };

const isTab = (id: string): id is TabId => (TAB_IDS as readonly string[]).includes(id);

function decode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/** Zerlegt einen Hash (mit oder ohne „#“). Rein, ohne Zugriff auf den Browser. */
export function parseRoute(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw === GAMEPLAY_HASH.slice(1)) return { kind: 'gameplay' };
  if ((LEGAL_PAGES as readonly string[]).includes(raw)) return { kind: 'legal', page: raw as LegalPageId };
  // Frühere Sprungmarken der Hilfe: #help-<thema>
  const legacy = /^help-(.+)$/.exec(raw);
  const [head = '', ...rest] = legacy ? ['help', legacy[1]!] : raw.split('/');
  if (!isTab(head)) return { kind: 'none' };
  const sub = rest.length > 0 ? decode(rest.join('/')) : null;
  return sub ? { kind: 'tab', tab: head, sub } : { kind: 'tab', tab: head };
}

/** Hash eines Reiters, optional mit Unterziel: `#market`, `#help/combat`, `#admin/empire-01/fleet` (Segmente einzeln kodiert). */
export function routeHash(tab: TabId, sub?: string): string {
  return sub ? `#${tab}/${sub.split('/').map(encodeURIComponent).join('/')}` : `#${tab}`;
}

const currentHash = () => (typeof location === 'undefined' ? '' : location.hash);

export interface RouteApi {
  route: Route;
  /** Aktueller Hash (für den Rückweg aus der Anleitung) */
  hash: string;
  /** Öffnet eine Adresse mit neuem Verlaufseintrag (Zurück-Taste führt zurück). */
  go: (hash: string) => void;
  /** Entfernt den Hash ohne neuen Verlaufseintrag (neues Spiel, Zur Weltauswahl). */
  clear: () => void;
}

/** Folgt dem Hash der Adresse: Links, Zurück-Taste, Neuladen. */
export function useRoute(): RouteApi {
  const [hash, setHash] = useState(currentHash);
  useEffect(() => {
    const onChange = () => setHash(currentHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const go = useCallback((next: string) => {
    if (currentHash() === next) return;
    // Legt einen Verlaufseintrag an; die Ansicht wechselt sofort, nicht erst mit dem hashchange-Ereignis
    location.hash = next;
    setHash(currentHash());
  }, []);

  const clear = useCallback(() => {
    if (currentHash() === '') return;
    history.replaceState(history.state, '', location.pathname + location.search);
    setHash('');
  }, []);

  const route = parseRoute(hash);
  // Wechsel zwischen Anleitung bzw. rechtlicher Seite und Spiel: oben beginnen (nicht beim Laden, sonst ginge der Sprung zu
  // #help/<thema> verloren)
  const gameplay = route.kind === 'gameplay' || route.kind === 'legal';
  const shownGameplay = useRef(gameplay);
  useEffect(() => {
    if (shownGameplay.current === gameplay) return;
    shownGameplay.current = gameplay;
    window.scrollTo(0, 0);
  }, [gameplay]);

  return { route, hash, go, clear };
}
