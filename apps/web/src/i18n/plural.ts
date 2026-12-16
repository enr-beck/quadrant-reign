/**
 * Pluralformen für Sprachen mit mehr als zwei Formen (Polnisch, Russisch …), über `Intl.PluralRules`.
 * Deutsch und Englisch kommen mit `n === 1 ? … : …` aus; die Sprachdateien nutzen `pluralizer(locale)`:
 *
 *   const plural = pluralizer('pl');
 *   ships: (n: number) => `${n} ${plural(n, { one: 'statek', few: 'statki', many: 'statków', other: 'statku' })}`
 *
 * Fehlt die passende Form, wird `other` genommen.
 */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export function pluralizer(locale: string): (count: number, forms: PluralForms) => string {
  const rules = new Intl.PluralRules(locale);
  return (count, forms) => forms[rules.select(count)] ?? forms.other;
}
