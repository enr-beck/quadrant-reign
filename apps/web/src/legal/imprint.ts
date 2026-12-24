/**
 * Angaben zum Betreiber für Impressum und Datenschutzerklärung (Phase 138). Sie stehen nicht im öffentlichen Repository,
 * sondern als `imprint.json` auf dem Server (Caddy liefert `/etc/quadrant-reign/public/imprint.json` aus):
 *
 *   { "name": "Vorname Nachname", "address": ["Straße 1", "12345 Ort", "Deutschland"], "email": "kontakt@example.org" }
 */
import { useEffect, useState } from 'react';

export interface Imprint {
  name: string;
  address: string[];
  email: string;
}

export type ImprintState = { status: 'loading' } | { status: 'ok'; imprint: Imprint } | { status: 'missing' };

const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** Prüft den Inhalt der Datei; alles Unvollständige gilt als nicht hinterlegt. */
export function parseImprint(value: unknown): Imprint | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!text(v.name) || !text(v.email) || !Array.isArray(v.address) || v.address.length === 0 || !v.address.every(text)) return null;
  return { name: v.name.trim(), address: v.address.map((line: string) => line.trim()), email: v.email.trim() };
}

/** Lädt `/imprint.json`; die Datei liegt einmal auf dem Server, für alle Bereiche der Seite (Phase 165). */
export function useImprint(): ImprintState {
  const [state, setState] = useState<ImprintState>({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    fetch('/imprint.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((json: unknown) => {
        if (cancelled) return;
        const imprint = parseImprint(json);
        setState(imprint ? { status: 'ok', imprint } : { status: 'missing' });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
