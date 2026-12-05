import { describe, expect, it } from 'vitest';
import { createRng, nextFloat, nextInt, type RngState } from '../src/rng';

function sequence(seed: number, n: number): number[] {
  let rng: RngState = createRng(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [v, next] = nextFloat(rng);
    out.push(v);
    rng = next;
  }
  return out;
}

describe('rng', () => {
  it('liefert für denselben Seed dieselbe Folge', () => {
    expect(sequence(42, 50)).toEqual(sequence(42, 50));
  });

  it('liefert für verschiedene Seeds verschiedene Folgen', () => {
    expect(sequence(1, 10)).not.toEqual(sequence(2, 10));
  });

  it('liefert Werte in [0, 1)', () => {
    for (const v of sequence(123, 1000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('normalisiert Seeds auf uint32', () => {
    expect(createRng(-1)).toBe(4294967295);
    expect(createRng(2 ** 32 + 5)).toBe(5);
  });

  it('ist rein: gleicher Eingabezustand ergibt gleiches Ergebnis', () => {
    const rng = createRng(7);
    expect(nextFloat(rng)).toEqual(nextFloat(rng));
  });

  it('nextInt bleibt in den Grenzen und trifft beide Enden', () => {
    let rng = createRng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const [v, next] = nextInt(rng, 1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
      rng = next;
    }
    expect(seen).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });

  it('nextInt wirft bei ungültigem Bereich', () => {
    expect(() => nextInt(createRng(1), 5, 1)).toThrow(RangeError);
  });
});
