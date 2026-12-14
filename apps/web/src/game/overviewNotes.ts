/**
 * Notizen in der Kommandozentrale (Phase 120): Freitext, nur im Browser gespeichert (gilt über Partien hinweg,
 * wie die Anordnung der Panels). Keine Spielregel – die Länge begrenzt nur den Speicherplatz im Browser.
 */
import { useState } from 'react';
import type { StorageLike } from './persistence';
import { browserStorage } from './useGame';

export const OVERVIEW_NOTES_KEY = 'quadrant-reign.overview-notes';

/** Höchstlänge der Notizen in Zeichen */
export const NOTES_MAX_LENGTH = 2000;

export function loadOverviewNotes(storage: StorageLike | null): string {
  try {
    return (storage?.getItem(OVERVIEW_NOTES_KEY) ?? '').slice(0, NOTES_MAX_LENGTH);
  } catch {
    return '';
  }
}

export function saveOverviewNotes(storage: StorageLike | null, text: string): void {
  try {
    const value = text.slice(0, NOTES_MAX_LENGTH);
    if (value === '') storage?.removeItem(OVERVIEW_NOTES_KEY);
    else storage?.setItem(OVERVIEW_NOTES_KEY, value);
  } catch {
    // Speicher gesperrt: die Notiz gilt dann nur bis zum Neuladen
  }
}

/** Notizen mit Setter, der sofort speichert. */
export function useOverviewNotes(): [string, (next: string) => void] {
  const [notes, setNotes] = useState(() => loadOverviewNotes(browserStorage()));
  const update = (next: string) => {
    const value = next.slice(0, NOTES_MAX_LENGTH);
    saveOverviewNotes(browserStorage(), value);
    setNotes(value);
  };
  return [notes, update];
}
