/**
 * Sprachen, Zahlenformat je Sprache und Erkennung der Browsersprache.
 */
import { de, type Messages } from './de';
import { en } from './en';

export type Language = 'de' | 'en';
export const LANGUAGES: readonly Language[] = ['de', 'en'];

/** Sprachnamen immer in der jeweiligen Sprache selbst */
export const LANGUAGE_NAMES: Record<Language, string> = { de: 'Deutsch', en: 'English' };

const MESSAGES: Record<Language, Messages> = { de, en };
const LOCALES: Record<Language, string> = { de: 'de-DE', en: 'en-US' };

export interface I18n {
  lang: Language;
  m: Messages;
  /** Ganzzahl im Format der Sprache (1.000 bzw. 1,000) */
  fmt: (value: number) => string;
  /**
   * Ganzzahl, ab `SHORT_NUMBER_FROM` abgekürzt mit k, M, B, T, Q und höchstens einer
   * Nachkommastelle: "123,5 k", "12,3 M"; darunter wie `fmt`.
   */
  fmtShort: (value: number) => string;
  /** ISO-Datum (JJJJ-MM-TT) im Format der Sprache: "5.12.2026" bzw. "12/5/2026" */
  fmtDate: (isoDate: string) => string;
  /**
   * ISO-Zeitpunkt mit Zeitzone als Datum und Uhrzeit in der Zeitzone des Spielers:
   * "5.12.2026, 21:21" bzw. "12/5/2026, 9:21 PM". `timeZone` nur für Tests.
   */
  fmtDateTime: (iso: string, timeZone?: string) => string;
  /** Uhrzeit eines Zeitpunkts (ms seit Epoche) in der Zeitzone des Spielers: "21:21" bzw. "9:21 PM" */
  fmtTime: (ms: number, timeZone?: string) => string;
  /** Zahl mit höchstens zwei Nachkommastellen: "8,4" bzw. "8.4" */
  fmtDecimal: (value: number) => string;
  /** Kurs mit zwei Nachkommastellen: "4,00" bzw. "4.00" */
  fmtPrice: (value: number) => string;
  /** Anteil (0.25) als Prozent: "25 %" bzw. "25%" */
  fmtPct: (share: number) => string;
  /** Anteil mit Vorzeichen: "+25 %", "−25 %", "±0 %" */
  fmtSignedPct: (share: number) => string;
  /** Anteil genauer, mit bis zu zwei Nachkommastellen: "12,34 %" bzw. "12.34%" (Tooltips) */
  fmtPctExact: (share: number) => string;
}

export function isLanguage(value: unknown): value is Language {
  return value === 'de' || value === 'en';
}

/** Ab diesem Betrag werden Zahlen in Anzeigen abgekürzt (Darstellung, kein Balancing) */
export const SHORT_NUMBER_FROM = 100_000;

/** Geschütztes Leerzeichen zwischen Zahl und Kürzel */
const NBSP = String.fromCharCode(160);

const cache = new Map<Language, I18n>();

export function createI18n(lang: Language): I18n {
  const cached = cache.get(lang);
  if (cached) return cached;
  const intFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 0 });
  const dateFormat = new Intl.DateTimeFormat(LOCALES[lang], { timeZone: 'UTC' });
  const decimalFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 2 });
  const priceFormat = new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pctFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 1 });
  const pctExactFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 2 });
  const pctSuffix = lang === 'de' ? `${NBSP}%` : '%';
  const fmtPct = (share: number) => `${pctFormat.format(share * 100)}${pctSuffix}`;
  const shortFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 1 });
  const suffixes = MESSAGES[lang].common.numberSuffixes;
  const fmtShort = (value: number) => {
    const abs = Math.abs(value);
    if (!Number.isFinite(value) || abs < SHORT_NUMBER_FROM) return intFormat.format(value);
    let step = Math.min(suffixes.length, Math.floor(Math.log10(abs) / 3));
    let scaled = Math.round((abs / 1000 ** step) * 10) / 10;
    // 999.960 → nicht "1.000 k", sondern "1 M"
    if (scaled >= 1000 && step < suffixes.length) {
      step += 1;
      scaled = Math.round((abs / 1000 ** step) * 10) / 10;
    }
    return `${value < 0 ? '-' : ''}${shortFormat.format(scaled)}${NBSP}${suffixes[step - 1] ?? ''}`;
  };
  const i18n: I18n = {
    lang,
    m: MESSAGES[lang],
    fmt: (value) => intFormat.format(value),
    fmtShort,
    fmtDateTime: (iso, timeZone) =>
      new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso)),
    fmtTime: (ms, timeZone) => new Intl.DateTimeFormat(LOCALES[lang], { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(ms)),
    fmtDate: (isoDate) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`)),
    fmtDecimal: (value) => decimalFormat.format(value),
    fmtPrice: (value) => priceFormat.format(value),
    fmtPct,
    fmtPctExact: (share) => `${pctExactFormat.format(share * 100)}${pctSuffix}`,
    fmtSignedPct: (share) => `${share > 0 ? '+' : share < 0 ? '−' : '±'}${fmtPct(Math.abs(share))}`,
  };
  cache.set(lang, i18n);
  return i18n;
}

/**
 * Erste unterstützte Sprache aus den bevorzugten Browsersprachen (z. B. "de-AT" → de);
 * ohne Treffer Englisch.
 */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'en';
}
