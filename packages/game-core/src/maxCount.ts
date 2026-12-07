/**
 * Höchstmögliche Anzahl für Aufträge mit Stückzahl (Bauen, Schiffe, Quadranten, Abreißen).
 * Rechnet keine eigene Formel, sondern sucht über die Validierung – so stimmt das Ergebnis
 * immer mit den Regeln überein, egal ob auf dem vollen Stand oder der Spielersicht geprüft wird.
 */
import type { PlayerAction, ValidationResult } from './types';

/** Aktionen mit einer Stückzahl. */
export type CountedAction = Extract<PlayerAction, { count: number }>;

/**
 * Größte Anzahl, für die `validate` die Aktion erlaubt; 0, wenn nicht einmal `min` geht.
 * Voraussetzung: Ist eine Anzahl ab `min` erlaubt, ist auch jede kleinere ab `min` erlaubt (Kosten und
 * Platzbedarf steigen mit der Anzahl). `min` für Aktionen mit Mindestmenge (Markt). Die `count` der
 * übergebenen Aktion wird ignoriert.
 */
export function getMaxCount<A extends CountedAction>(validate: (action: A) => ValidationResult, action: A, min = 1): number {
  const allowed = (count: number) => validate({ ...action, count }).ok;
  if (!allowed(min)) return 0;
  // Verdoppeln, bis die Anzahl nicht mehr geht (höchstens bis zur größten sicheren Ganzzahl) …
  let lo = min;
  let hi = min * 2;
  while (allowed(hi)) {
    lo = hi;
    if (hi > Number.MAX_SAFE_INTEGER / 2) return lo;
    hi *= 2;
  }
  // … dann binär zwischen erlaubt (lo) und nicht erlaubt (hi) suchen.
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (allowed(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
