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

/** Ein Punkt der Checkliste in den Notizen (0.97.1): Zeile `- [ ] Text` bzw. `- [x] Text`. */
export interface NoteCheckItem {
  /** Zeilennummer im Notiztext (ab 0) */
  line: number;
  text: string;
  done: boolean;
}

const CHECK_LINE = /^(\s*[-*]\s+\[)([ xX])(\]\s?)(.*)$/;

/** Alle Checklisten-Zeilen der Notizen in ihrer Reihenfolge; Zeilen mit leerem Text zählen nicht. */
export function parseNoteChecklist(notes: string): NoteCheckItem[] {
  const items: NoteCheckItem[] = [];
  notes.split('\n').forEach((raw, line) => {
    const match = CHECK_LINE.exec(raw.replace(/\r$/, ''));
    if (!match || match[4]!.trim() === '') return;
    items.push({ line, text: match[4]!.trim(), done: match[2] !== ' ' });
  });
  return items;
}

/** Hakt die Checklisten-Zeile `line` an bzw. ab; andere Zeilen bleiben unverändert. */
export function toggleNoteChecklist(notes: string, line: number): string {
  const lines = notes.split('\n');
  const raw = lines[line];
  const match = raw === undefined ? null : CHECK_LINE.exec(raw);
  if (!match) return notes;
  lines[line] = raw!.replace(CHECK_LINE, (_all, open: string, mark: string, close: string, rest: string) => `${open}${mark === ' ' ? 'x' : ' '}${close}${rest}`);
  return lines.join('\n');
}
