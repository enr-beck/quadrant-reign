/** Zeilenklasse der Ranglisten: eigenes Imperium deutlich, Mitglieder der eigenen Allianz dezenter hervorgehoben. */
export function rankingRowClass(isOwn: boolean, isAlly: boolean): string | undefined {
  if (isOwn) return 'highlight';
  return isAlly ? 'ally' : undefined;
}
