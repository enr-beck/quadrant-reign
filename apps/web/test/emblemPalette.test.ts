import { describe, expect, it } from 'vitest';
import { EMBLEM_COLOR_COUNT, EMBLEM_LOW_CONTRAST_PAIRS } from '@quadrant-reign/game-core';
import { EMBLEM_PALETTE, EMBLEM_SWATCH_ORDER } from '../src/components/Emblem';

/**
 * Abgleich der Wappen-Palette mit den kontrastarmen Farbpaaren im Kern (0.99.0): Ein Paar ist kontrastarm, wenn
 * Farbton und Helligkeit beide ähnlich sind, also OKLab-Abstand unter MAX_DISTANCE und Helligkeitskontrast
 * (WCAG) unter MAX_RATIO. Ändert sich eine Farbe der Palette, muss EMBLEM_LOW_CONTRAST_PAIRS nachgezogen werden.
 */
const MAX_DISTANCE = 0.23;
const MAX_RATIO = 2;

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex: string) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];

function oklab(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function ratio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b2] = rgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('Wappen-Palette', () => {
  it('hat so viele Farben wie der Kern', () => {
    expect(EMBLEM_PALETTE).toHaveLength(EMBLEM_COLOR_COUNT);
  });

  it('die Reihenfolge der Farbfelder enthält jede Farbe genau einmal (0.99.0)', () => {
    expect([...EMBLEM_SWATCH_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: EMBLEM_COLOR_COUNT }, (_, i) => i));
  });

  it('die kontrastarmen Paare im Kern passen zur Palette (0.99.0)', () => {
    const expected: string[] = [];
    for (let a = 0; a < EMBLEM_PALETTE.length; a++) {
      for (let b = a + 1; b < EMBLEM_PALETTE.length; b++) {
        const [x, y] = [oklab(EMBLEM_PALETTE[a]!), oklab(EMBLEM_PALETTE[b]!)];
        const distance = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
        if (distance < MAX_DISTANCE && ratio(EMBLEM_PALETTE[a]!, EMBLEM_PALETTE[b]!) < MAX_RATIO) expected.push(`${a}-${b}`);
      }
    }
    const actual = EMBLEM_LOW_CONTRAST_PAIRS.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`).sort();
    expect(actual).toEqual(expected.sort());
  });
});
