import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** "0.10.0" → [0, 10, 0] */
const parts = (v: string) => v.split('.').map(Number);
const atLeast = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return true;
};

describe('Prüfung von Hilfe und Spielanleitung', () => {
  it('ist nicht überfällig (planning/docs-review.md)', () => {
    const log = readFileSync(new URL('../../../planning/docs-review.md', import.meta.url), 'utf8');
    const due = /^Fällig spätestens mit Version: (\d+\.\d+\.\d+)\s*$/m.exec(log)?.[1];
    expect(due, 'Zeile „Fällig spätestens mit Version: x.y.z“ fehlt in planning/docs-review.md').toBeDefined();
    const pkg = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string };
    expect(
      atLeast(pkg.version, due!),
      `Version ${pkg.version} erreicht ${due}: Hilfe und Spielanleitung nach der Checkliste in planning/docs-review.md prüfen und die fällige Version weitersetzen.`,
    ).toBe(false);
  });
});
