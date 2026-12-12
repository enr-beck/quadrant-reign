/**
 * Sprachen, Zahlenformat je Sprache und Erkennung der Browsersprache.
 *
 * Die Texte jeder Sprache sind ein eigenes Bündel und werden erst bei Bedarf geladen (`loadMessages`):
 * beim Start nur die gewählte Sprache, eine andere erst beim Sprachwechsel.
 */
import type { Messages } from './de';
import type { NewsEntries } from './de/newsEntries';

export type Language = 'de' | 'en';
export const LANGUAGES: readonly Language[] = ['de', 'en'];

/** Sprachnamen immer in der jeweiligen Sprache selbst */
export const LANGUAGE_NAMES: Record<Language, string> = { de: 'Deutsch', en: 'English' };

/** Je Sprache einmal nachgeladener Inhalt (eigenes Bündel) mit Zwischenspeicher. */
interface LazyByLanguage<T> {
  /** Inhalt, falls schon geladen */
  get: (lang: Language) => T | undefined;
  /** Hinterlegt bereits vorhandenen Inhalt (Tests importieren die Dateien direkt) */
  set: (lang: Language, value: T) => void;
  /** Lädt einmalig; schlägt das Laden fehl, wird es beim nächsten Aufruf erneut versucht */
  load: (lang: Language) => Promise<T>;
}

function lazyByLanguage<T>(loaders: Record<Language, () => Promise<T>>): LazyByLanguage<T> {
  const loaded: Partial<Record<Language, T>> = {};
  const pending = new Map<Language, Promise<T>>();
  return {
    get: (lang) => loaded[lang],
    set: (lang, value) => {
      loaded[lang] = value;
    },
    load: (lang) => {
      const done = loaded[lang];
      if (done !== undefined) return Promise.resolve(done);
      let running = pending.get(lang);
      if (!running) {
        running = loaders[lang]().then(
          (value) => {
            loaded[lang] = value;
            pending.delete(lang);
            return value;
          },
          (error: unknown) => {
            pending.delete(lang);
            throw error;
          },
        );
        pending.set(lang, running);
      }
      return running;
    },
  };
}

const MESSAGES = lazyByLanguage<Messages>({
  de: () => import('./de').then((mod) => mod.de),
  en: () => import('./en').then((mod) => mod.en),
});

/** Einträge des Reiters „Neuigkeiten“: der größte Teil der Texte, daher erst beim Öffnen des Reiters geladen. */
const NEWS_ENTRIES = lazyByLanguage<NewsEntries>({
  de: () => import('./de/newsEntries').then((mod) => mod.newsEntries),
  en: () => import('./en/newsEntries').then((mod) => mod.newsEntries),
});

/** Texte einer Sprache, falls schon geladen. */
export const loadedMessages = MESSAGES.get;
/** Hinterlegt bereits vorhandene Texte (Tests importieren die Sprachdateien direkt). */
export const registerMessages = MESSAGES.set;
/** Lädt die Texte einer Sprache (einmalig, bei Fehlern beim nächsten Aufruf erneut). */
export const loadMessages = MESSAGES.load;

export const loadedNewsEntries = NEWS_ENTRIES.get;
export const registerNewsEntries = NEWS_ENTRIES.set;
export const loadNewsEntries = NEWS_ENTRIES.load;

/**
 * Lädt die gewünschte Sprache; gelingt das nicht (z. B. Netzfehler), ersatzweise die übrigen in fester Reihenfolge.
 * Liefert die tatsächlich geladene Sprache; scheitern alle, wirft es den ersten Fehler.
 */
export async function loadMessagesWithFallback(lang: Language): Promise<Language> {
  let firstError: unknown;
  for (const candidate of [lang, ...LANGUAGES.filter((l) => l !== lang)]) {
    try {
      await loadMessages(candidate);
      return candidate;
    } catch (error) {
      firstError ??= error;
    }
  }
  throw firstError;
}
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

/** Texte und Formate einer Sprache; ihre Texte müssen geladen sein (`loadMessages`). */
export function createI18n(lang: Language): I18n {
  const cached = cache.get(lang);
  if (cached) return cached;
  const messages = MESSAGES.get(lang);
  if (!messages) throw new Error(`createI18n: Texte für "${lang}" sind nicht geladen`);
  const intFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 0 });
  const dateFormat = new Intl.DateTimeFormat(LOCALES[lang], { timeZone: 'UTC' });
  const decimalFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 2 });
  const priceFormat = new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pctFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 1 });
  const pctExactFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 2 });
  const pctSuffix = lang === 'de' ? `${NBSP}%` : '%';
  const fmtPct = (share: number) => `${pctFormat.format(share * 100)}${pctSuffix}`;
  const shortFormat = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 1 });
  const suffixes = messages.common.numberSuffixes;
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
    m: messages,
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
