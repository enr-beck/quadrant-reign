/**
 * Notizen der Kommandozentrale: seit Phase 121 am Imperium gespeichert (Aktion SET_NOTES). In 0.93.0 lagen sie nur
 * im Browser; diese Datei liest den alten Eintrag einmalig aus, damit er ins Imperium übernommen werden kann.
 */
import type { StorageLike } from './persistence';

/** Schlüssel der Notizen aus 0.93.0 (nur noch zum Übernehmen) */
export const OVERVIEW_NOTES_KEY = 'quadrant-reign.overview-notes';

/** Pause nach der letzten Eingabe, bevor die Notizen gespeichert werden (schont die Nachrichtenlimits des Servers). */
export const NOTES_SAVE_DELAY_MS = 1000;

/** Notizen aus 0.93.0 im Browser ('' ohne Eintrag oder bei gesperrtem Speicher). */
export function loadLegacyNotes(storage: StorageLike | null): string {
  try {
    return storage?.getItem(OVERVIEW_NOTES_KEY) ?? '';
  } catch {
    return '';
  }
}

export function clearLegacyNotes(storage: StorageLike | null): void {
  try {
    storage?.removeItem(OVERVIEW_NOTES_KEY);
  } catch {
    // Speicher gesperrt: dann bleibt der alte Eintrag, er wird nur übernommen, solange das Imperium keine Notizen hat
  }
}
