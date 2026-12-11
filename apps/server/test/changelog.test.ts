import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { absolutizeLinks, CHANGELOG_PATH, changelogSection, releaseNotes, runChangelogCommand } from '../src/changelogCli';

const SAMPLE = [
  '# Changelog',
  '',
  'Intro.',
  '',
  '## [0.10.0] - 2026-12-11',
  '',
  '### Added',
  '- Ten.',
  '',
  '## [0.1.0] - 2026-12-01',
  '',
  '### Fixed',
  '- One.',
  '',
].join('\n');

describe('CHANGELOG-Abschnitt für GitHub-Releases', () => {
  it('schneidet den Abschnitt bis zum nächsten aus, ohne Überschrift', () => {
    expect(changelogSection(SAMPLE, '0.10.0')).toBe('### Added\n- Ten.');
    expect(changelogSection(SAMPLE, '0.1.0')).toBe('### Fixed\n- One.');
  });

  it('verwechselt keine Versionen mit gleichem Anfang und meldet fehlende', () => {
    expect(changelogSection(SAMPLE, '0.1')).toBeNull();
    expect(changelogSection(SAMPLE, '0.2.0')).toBeNull();
  });

  it('versteht Windows-Zeilenenden', () => {
    expect(changelogSection(SAMPLE.replace(/\n/g, '\r\n'), '0.1.0')).toBe('### Fixed\n- One.');
  });

  it('die aktuelle Version aus package.json hat einen Abschnitt im echten CHANGELOG', () => {
    const version = (JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string }).version;
    const out: string[] = [];
    expect(runChangelogCommand([`v${version}`], (t) => out.push(t), () => {}, CHANGELOG_PATH)).toBe(0);
    expect(out[0]).toMatch(/^\S/);
    expect(out[0]).not.toContain(`## [${version}]`);
  });

  it('macht relative Links absolut, externe und Anker bleiben', () => {
    const base = 'https://github.com/o/r/blob/v1.0.0/';
    expect(absolutizeLinks('see [guide](docs/gameplay.md), [a](./x.md), [w](https://e.org), [h](#top)', base)).toBe(
      'see [guide](https://github.com/o/r/blob/v1.0.0/docs/gameplay.md), [a](https://github.com/o/r/blob/v1.0.0/x.md), [w](https://e.org), [h](#top)',
    );
  });

  it('--base schreibt im echten CHANGELOG alle relativen Links um', () => {
    const changelog = readFileSync(CHANGELOG_PATH, 'utf8');
    const versions = [...changelog.matchAll(/^## \[([^\]]+)\]/gm)].map((m) => m[1]!);
    expect(versions.length).toBeGreaterThan(50);
    for (const version of versions) {
      const out: string[] = [];
      expect(runChangelogCommand([version, '--base', 'https://example.org/blob/v1/'], (t) => out.push(t), () => {})).toBe(0);
      expect(out[0]).not.toMatch(/\]\((?!https?:|#|mailto:)/);
    }
    expect(runChangelogCommand(['0.72.0', '--base'], () => {}, () => {})).toBe(2);
  });

  it('nimmt ältere Versionen ohne Tag bis zur vorigen getaggten mit', () => {
    const three = SAMPLE.replace('## [0.1.0] - 2026-12-01', '## [0.2.0] - 2026-12-05\n\n- Two.\n\n## [0.1.0] - 2026-12-01');
    // 0.2.0 ohne Tag, 0.1.0 getaggt: Release 0.10.0 enthält 0.10.0 und 0.2.0
    expect(releaseNotes(three, '0.10.0', new Set(['0.1.0']))).toBe('## [0.10.0] - 2026-12-11\n\n### Added\n- Ten.\n\n## [0.2.0] - 2026-12-05\n\n- Two.');
    // alle älteren getaggt: nur der eigene Abschnitt, ohne Überschrift
    expect(releaseNotes(three, '0.10.0', new Set(['0.2.0', '0.1.0']))).toBe('### Added\n- Ten.');
    // erste getaggte Version nimmt alle älteren ohne Tag mit
    expect(releaseNotes(three, '0.2.0', new Set(['0.2.0']))).toBe('## [0.2.0] - 2026-12-05\n\n- Two.\n\n## [0.1.0] - 2026-12-01\n\n### Fixed\n- One.');
    expect(releaseNotes(three, '0.3.0', new Set())).toBeNull();
    const out: string[] = [];
    expect(runChangelogCommand(['v0.72.0', '--tagged', 'v0.71.1 v0.71.0'], (t) => out.push(t), () => {})).toBe(0);
    expect(out[0]).not.toContain('## [0.71.1]');
  });

  it('Aufruf ohne Version oder mit unbekannter Version schlägt fehl', () => {
    const err: string[] = [];
    expect(runChangelogCommand([], () => {}, (l) => err.push(l))).toBe(2);
    expect(runChangelogCommand(['9.9.9'], () => {}, (l) => err.push(l))).toBe(1);
    expect(err).toHaveLength(2);
  });
});
