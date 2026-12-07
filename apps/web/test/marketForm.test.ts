import { describe, expect, it } from 'vitest';
import { centsText, parseCents } from '../src/game/marketForm';

describe('Preisfeld am Markt', () => {
  it('liest Komma und Punkt, rundet auf Hundertstel', () => {
    expect(parseCents('4,25')).toBe(425);
    expect(parseCents('4.25')).toBe(425);
    expect(parseCents(' 4 ')).toBe(400);
    expect(parseCents('4,255')).toBe(426);
  });

  it('leere oder ungültige Eingabe ergibt NaN', () => {
    expect(parseCents('')).toBeNaN();
    expect(parseCents('abc')).toBeNaN();
    expect(parseCents('4,2,5')).toBeNaN();
  });

  it('Hundertstel als Feldtext', () => {
    expect(centsText(425, false)).toBe('4.25');
    expect(centsText(400, true)).toBe('4,00');
    expect(parseCents(centsText(1_234, true))).toBe(1_234);
  });
});
