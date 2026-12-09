import { describe, expect, it } from 'vitest';
import { tipPosition } from '../src/components/ui';

const viewport = { width: 400, height: 800 };
const size = { width: 200, height: 100 };

describe('Tooltip an Werten: Lage', () => {
  it('unter dem Wert, rechtsbündig', () => {
    expect(tipPosition({ left: 300, right: 350, top: 100, bottom: 120 }, size, viewport)).toEqual({ left: 150, top: 124 });
  });

  it('nie über den linken oder rechten Rand', () => {
    expect(tipPosition({ left: 10, right: 60, top: 100, bottom: 120 }, size, viewport).left).toBe(8);
    expect(tipPosition({ left: 380, right: 420, top: 100, bottom: 120 }, size, viewport).left).toBe(192);
  });

  it('unten kein Platz: über dem Wert; oben auch nicht: trotzdem unten', () => {
    expect(tipPosition({ left: 300, right: 350, top: 700, bottom: 720 }, size, viewport).top).toBe(596);
    expect(tipPosition({ left: 300, right: 350, top: 50, bottom: 70 }, { width: 200, height: 760 }, viewport).top).toBe(74);
  });
});
