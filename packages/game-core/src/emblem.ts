/**
 * Imperiums-Wappen (Phase 67): Prüfung und deterministische Zufallswappen.
 * Das Wappen besteht nur aus Indizes; wie sie aussehen, entscheidet das Web.
 */
import { EMBLEM_COLOR_COUNT, EMBLEM_LOW_CONTRAST_PAIRS, EMBLEM_PATTERN_COUNT, EMBLEM_SHAPE_COUNT, EMBLEM_SYMBOL_COUNT } from './constants';
import { createRng, nextInt, type RngState } from './rng';
import type { Emblem } from './types';

function inRange(value: unknown, count: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count;
}

/**
 * Gültiges Wappen: alle Indizes im Bereich, das Symbol hat eine andere Farbe als das Feld,
 * und bei einem Muster (pattern > 0) hat auch das Muster eine andere Farbe als das Feld.
 */
export function isValidEmblem(value: unknown): value is Emblem {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Partial<Record<keyof Emblem, unknown>>;
  if (!inRange(e.shape, EMBLEM_SHAPE_COUNT) || !inRange(e.pattern, EMBLEM_PATTERN_COUNT) || !inRange(e.symbol, EMBLEM_SYMBOL_COUNT)) {
    return false;
  }
  if (!Array.isArray(e.colors) || e.colors.length !== 3 || !e.colors.every((c) => inRange(c, EMBLEM_COLOR_COUNT))) return false;
  const [field, pattern, symbol] = e.colors as number[];
  if (symbol === field) return false;
  return e.pattern === 0 || pattern !== field;
}

/** Zwei Wappenfarben sind nicht unterscheidbar: gleich oder ein kontrastarmes Paar (0.99.0). */
export function emblemColorsClash(a: number, b: number): boolean {
  return a === b || EMBLEM_LOW_CONTRAST_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/**
 * Wählbares Wappen (0.99.0): gültig und Symbol bzw. Muster heben sich deutlich vom Feld ab. Gilt für neu gewählte und
 * gewürfelte Wappen (Start, Beitritt); gespeicherte Wappen prüft weiter isValidEmblem, damit sie erhalten bleiben.
 */
export function isSelectableEmblem(value: unknown): value is Emblem {
  if (!isValidEmblem(value)) return false;
  const [field, pattern, symbol] = value.colors;
  if (emblemColorsClash(field, symbol)) return false;
  return value.pattern === 0 || !emblemColorsClash(field, pattern);
}

/** Strukturprüfung für das Protokoll: baut ein sauberes Objekt (Bereiche prüft isValidEmblem). */
export function parseEmblem(value: unknown): Emblem | null {
  if (typeof value !== 'object' || value === null) return null;
  const e = value as Record<string, unknown>;
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!num(e.shape) || !num(e.pattern) || !num(e.symbol)) return null;
  if (!Array.isArray(e.colors) || e.colors.length !== 3 || !e.colors.every(num)) return null;
  const [a, b, c] = e.colors as number[];
  return { shape: e.shape, pattern: e.pattern, symbol: e.symbol, colors: [a!, b!, c!] };
}

/** Würfelt ein wählbares Wappen (isSelectableEmblem) aus dem übergebenen PRNG-Zustand. */
export function rollEmblem(rng: RngState): [Emblem, RngState] {
  let r = rng;
  const draw = (count: number): number => {
    const [value, next] = nextInt(r, 0, count - 1);
    r = next;
    return value;
  };
  const shape = draw(EMBLEM_SHAPE_COUNT);
  const pattern = draw(EMBLEM_PATTERN_COUNT);
  const symbol = draw(EMBLEM_SYMBOL_COUNT);
  const field = draw(EMBLEM_COLOR_COUNT);
  // Muster- und Symbolfarbe nur aus den Farben, die sich deutlich vom Feld abheben (0.99.0)
  const contrasting = Array.from({ length: EMBLEM_COLOR_COUNT }, (_, c) => c).filter((c) => !emblemColorsClash(field, c));
  const other = (): number => contrasting[draw(contrasting.length)]!;
  const patternColor = other();
  const symbolColor = other();
  return [{ shape, pattern, symbol, colors: [field, patternColor, symbolColor] }, r];
}

/** FNV-1a über die Zeichen eines Schlüssels (uint32). */
function hashKey(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Deterministisches Wappen zu einem Schlüssel (z. B. Seed und Imperiums-ID). Nutzt einen eigenen PRNG-Zustand,
 * damit der Zufall des Spielstands (state.rng) unberührt bleibt.
 */
export function emblemFromKey(key: string): Emblem {
  return rollEmblem(createRng(hashKey(key)))[0];
}
