import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkWebsiteTexts,
  errorAnnotation,
  newAddedEntries,
  NOT_AFFECTED_LINE,
  notAffectedReason,
  runWebsiteTextsCommand,
  WEBSITE_TEXTS_PATH,
} from '../src/websiteTextsCli';

const BASE = [
  '# Changelog',
  '',
  '## [0.2.0] - 2026-12-11',
  '',
  '### Added',
  '- Old feature.',
  '  - Detail of the old feature.',
  '',
  '### Fixed',
  '- Old bug.',
  '',
  '## [0.1.0] - 2026-12-01',
  '',
  '### Added',
  '- First feature.',
  '',
].join('\n');
const WITH_FEATURE = BASE.replace('- Old feature.', '- New feature.\n- Old feature.');
const REASON = 'Website texts: not affected, because the feature is only for admins';

const check = (headChangelog: string, changedFiles: string[] = [], description = '') =>
  checkWebsiteTexts({ baseChangelog: BASE, headChangelog, changedFiles: ['CHANGELOG.md', ...changedFiles], description });

describe('Erinnerung an die Texte für die Website', () => {
  it('ist grün ohne neuen Eintrag unter „Added“', () => {
    expect(check(BASE).ok).toBe(true);
    expect(check(BASE.replace('- Old bug.', '- Old bug.\n- Another bug.')).ok).toBe(true);
    expect(check(BASE.replace('  - Detail', '  - Another detail.\n  - Detail')).ok).toBe(true);
    expect(check(`${BASE}\n## [0.0.1] - 2026-11-01\n\n### Fixed\n- Bug.\n`).ok).toBe(true);
  });

  it('ist grün, wenn alte Einträge nur umformuliert oder entfernt sind', () => {
    expect(check(BASE.replace('- Old feature.', '- Old feature, explained better.')).ok).toBe(true);
    expect(check(BASE.replace('- First feature.', '')).ok).toBe(true);
  });

  it('ist grün, wenn sich auch die Datei mit den Texten geändert hat', () => {
    expect(check(WITH_FEATURE, [WEBSITE_TEXTS_PATH]).ok).toBe(true);
  });

  it('ist grün mit einem echten Grund in der Beschreibung', () => {
    expect(check(WITH_FEATURE, [], `Summary\r\n\r\n${REASON}\r\n\r\nMore`).ok).toBe(true);
  });

  it('ist sonst rot und nennt Eintrag, Datei und die Zeile zum Kopieren', () => {
    const { ok, message } = check(WITH_FEATURE, ['apps/web/build/website.ts']);
    expect(ok).toBe(false);
    expect(message).toContain('[0.2.0] 1 new:\n  - New feature.');
    expect(message).not.toContain('Old feature');
    expect(message).toContain(WEBSITE_TEXTS_PATH);
    expect(message.split('\n')).toContain(NOT_AFFECTED_LINE);
  });

  it('vergleicht je Version: ein entfernter alter Eintrag verdeckt keinen neuen', () => {
    const head = WITH_FEATURE.replace('- First feature.', '');
    expect(newAddedEntries(BASE, head)).toEqual([{ version: '0.2.0', count: 1, entries: ['New feature.'] }]);
    const newVersion = BASE.replace('## [0.2.0]', '## [0.3.0] - 2026-12-20\r\n\r\n### Added\r\n- Third.\r\n\r\n## [0.2.0]');
    expect(newAddedEntries(BASE, newVersion)).toEqual([{ version: '0.3.0', count: 1, entries: ['Third.'] }]);
  });

  it('lässt nur eine eigene, sichtbare Zeile mit echtem Grund gelten', () => {
    expect(notAffectedReason(REASON)).toBe('the feature is only for admins');
    const start = 'Website texts: not affected, because';
    for (const text of ['', start, `${start} `, `${start}\nthe feature is only for admins`, NOT_AFFECTED_LINE, `${start} <Grund>`, `${start} n/a`, `${start} ...`, `${start} TODO`])
      expect(notAffectedReason(text), text).toBeNull();
    expect(notAffectedReason(`I wrote: ${REASON}`)).toBeNull();
    expect(notAffectedReason(`<!-- hint\n${REASON}\n-->`)).toBeNull();
    // Der Platzhalter weiter oben verdeckt eine ausgefüllte Zeile nicht
    expect(notAffectedReason(`${NOT_AFFECTED_LINE}\n${REASON}`)).toBe('the feature is only for admins');
  });

  it('maskiert die Anmerkung für GitHub, damit sie eine Zeile bleibt', () => {
    expect(errorAnnotation('50 %\n::warning::x')).toBe('::error title=Website texts::50 %25%0A::warning::x');
  });

  it('die Datei mit den Texten liegt noch dort', () => {
    expect(existsSync(fileURLToPath(new URL(`../../../${WEBSITE_TEXTS_PATH}`, import.meta.url)))).toBe(true);
  });
});

describe('Aufruf auf einem Merge-Commit', () => {
  let repo = '';
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, stdio: 'pipe' });
  const commit = (files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, file)), { recursive: true });
      writeFileSync(join(repo, file), text);
    }
    git('add', '.');
    git('commit', '-q', '-m', 'test');
  };
  /** Zweig mit den Dateien, in den Hauptzweig gemergt, der inzwischen selbst die Texte geändert hat. */
  const merge = (files: Record<string, string>) => {
    repo = mkdtempSync(join(tmpdir(), 'website-texts-'));
    git('init', '-q', '-b', 'main');
    commit({ 'CHANGELOG.md': BASE, [WEBSITE_TEXTS_PATH]: 'old' });
    git('checkout', '-q', '-b', 'topic');
    commit(files);
    git('checkout', '-q', 'main');
    commit({ 'other.txt': 'main moved on' });
    git('merge', '-q', '--no-ff', '-m', 'merge', 'topic');
  };
  const run = (env: Record<string, string> = {}) => {
    const out: string[] = [];
    return { code: runWebsiteTextsCommand([], env, (text) => out.push(text), repo), out: out.join('\n') };
  };

  it('vergleicht den Merge mit dem Ziel-Branch und liest die Beschreibung aus PR_BODY', () => {
    merge({ 'CHANGELOG.md': WITH_FEATURE });
    expect(run()).toMatchObject({ code: 1, out: expect.stringContaining('New feature.') });
    expect(run({ GITHUB_ACTIONS: 'true' }).out).toMatch(/^::error [^\n]*$/);
    expect(run({ PR_BODY: REASON }).code).toBe(0);
  });

  it('erkennt die geänderte Datei mit den Texten', () => {
    merge({ 'CHANGELOG.md': WITH_FEATURE, [WEBSITE_TEXTS_PATH]: 'new' });
    expect(run().code).toBe(0);
  });
});
