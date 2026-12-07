/**
 * Preisfeld des Markt-Formulars: Eingabe in Credits je Titanium (Komma oder Punkt), intern Hundertstel.
 * Reine Umrechnung der Eingabe, keine Spielregel; erlaubte Preise prüft game-core.
 */

/** Preistext → Hundertstel; NaN bei leerer oder ungültiger Eingabe. */
export function parseCents(text: string): number {
  const trimmed = text.trim();
  const value = Number(trimmed.replace(',', '.'));
  return trimmed !== '' && Number.isFinite(value) ? Math.round(value * 100) : Number.NaN;
}

/** Hundertstel → Text für das Preisfeld (zwei Nachkommastellen, mit Komma oder Punkt je nach Sprache). */
export function centsText(cents: number, decimalComma: boolean): string {
  const text = (cents / 100).toFixed(2);
  return decimalComma ? text.replace('.', ',') : text;
}
