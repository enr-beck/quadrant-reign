import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import licenses from 'virtual:licenses';
import { bundledPackage, collectLicenses } from '../build/licenses';

describe('Lizenzhinweise der Bibliotheken (Phase 171)', () => {
  let root = '';
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = '';
  });

  /** Paket in einem Wegwerf-Ordner; `license` = Inhalt der Lizenzdatei */
  function addPackage(dir: string, name: string, dependencies: string[], license?: string) {
    mkdirSync(dir, { recursive: true });
    const deps = Object.fromEntries(dependencies.map((d) => [d, '*']));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version: '1.0.0', license: 'MIT', dependencies: deps }));
    if (license) writeFileSync(join(dir, 'LICENSE'), license);
  }

  it('enthält Copyright-Vermerk und Lizenztext von React samt dessen Abhängigkeiten', () => {
    const names = licenses.flatMap((g) => g.packages.map((p) => p.name));
    expect(names.sort()).toEqual(['react', 'react-dom', 'scheduler']);
    for (const { license, text } of licenses) {
      expect(license).toBe('MIT');
      expect(text).toMatch(/Copyright \(c\) .*Meta Platforms/);
      expect(text).toContain('Permission is hereby granted');
    }
  });

  it('folgt Abhängigkeiten, überspringt eigene Pakete und fasst gleiche Texte zusammen', () => {
    root = mkdtempSync(join(tmpdir(), 'licenses-'));
    addPackage(root, 'app', ['@quadrant-reign/game-core', 'a']);
    addPackage(join(root, 'node_modules/a'), 'a', ['b', 'c'], 'Text 1');
    addPackage(join(root, 'node_modules/b'), 'b', ['a'], 'Text 1');
    addPackage(join(root, 'node_modules/a/node_modules/c'), 'c', [], 'Text 2');
    expect(collectLicenses(root).map((g) => [g.text, g.packages.map((p) => p.name)])).toEqual([
      ['Text 1', ['a', 'b']],
      ['Text 2', ['c']],
    ]);
  });

  it('scheitert bei einem Paket ohne Lizenzdatei', () => {
    root = mkdtempSync(join(tmpdir(), 'licenses-'));
    addPackage(root, 'app', ['a']);
    addPackage(join(root, 'node_modules/a'), 'a', []);
    expect(() => collectLicenses(root)).toThrow('Paket a');
  });

  it('erkennt den Paketnamen gebündelter Dateien', () => {
    expect(bundledPackage('/x/node_modules/react-dom/cjs/a.js')).toBe('react-dom');
    expect(bundledPackage('C:\\x\\node_modules\\@s\\p\\a.js')).toBe('@s/p');
    expect(bundledPackage('/x/node_modules/a/node_modules/b/i.js')).toBe('b');
    expect(bundledPackage('/x/src/App.tsx')).toBeNull();
  });
});
