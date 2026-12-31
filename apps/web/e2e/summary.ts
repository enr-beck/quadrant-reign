/** Zeigt die Ergebnisse der Browser-Tests auf der Seite des Laufs bei GitHub (Reporter, siehe playwright.config.ts) */
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
} from '@playwright/test/reporter';

const COLUMNS = ['passed', 'flaky', 'failed', 'skipped', 'not run'] as const;
/** GitHub verwirft eine Zusammenfassung über 1 MiB */
const MAX_DETAILS = 20;
const MAX_ERROR = 3000;

function outcome(test: TestCase): (typeof COLUMNS)[number] {
  const last = test.results.at(-1);
  if (!last || last.status === 'interrupted') return 'not run';
  const names = { expected: 'passed', unexpected: 'failed', flaky: 'flaky', skipped: 'skipped' };
  return names[test.outcome()] as (typeof COLUMNS)[number];
}

/** Titel und Fehler können alles enthalten und werden deshalb nur als Text gezeigt */
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function details(title: string, errors: TestError[]) {
  const text = errors
    .map((e) => [e.message ?? e.value ?? '', e.snippet ?? ''].filter(Boolean).join('\n\n'))
    .join('\n\n');
  const plain = stripVTControlCharacters(text).trim();
  const shown = plain.length > MAX_ERROR ? plain.slice(0, MAX_ERROR) + '\n…' : plain;
  return `<details><summary>${escape(title)}</summary>\n\n<pre>${escape(shown)}</pre>\n\n</details>`;
}

export default class Summary implements Reporter {
  private root = '';
  private suite?: Suite;
  private readonly errors: TestError[] = [];

  onBegin(config: FullConfig, suite: Suite) {
    this.root = path.dirname(config.configFile ?? '');
    this.suite = suite;
  }

  /** Fehler außerhalb eines Tests, z. B. wenn ein Testserver nicht startet */
  onError(error: TestError) {
    this.errors.push(error);
  }

  onEnd({ duration }: FullResult) {
    const file = process.env.GITHUB_STEP_SUMMARY;
    if (!file) return;
    const projects = (this.suite?.suites ?? []).map((project) => ({
      name: project.title,
      tests: project.allTests(),
    }));
    const lines = [
      '## Browser tests',
      '',
      `| Project | ${COLUMNS.join(' | ')} |`,
      `|---|${'---:|'.repeat(COLUMNS.length)}`,
      ...projects.map(({ name, tests }) => {
        const counts = COLUMNS.map((c) => tests.filter((t) => outcome(t) === c).length);
        return `| ${name} | ${counts.join(' | ')} |`;
      }),
      '',
      `Took ${Math.round(duration / 1000)} seconds.`,
    ];
    if (this.errors.length)
      lines.push('', '### Errors outside of the tests', '', details('Show', this.errors));
    for (const kind of ['failed', 'flaky'] as const) {
      const found = projects.flatMap(({ name, tests }) =>
        tests.filter((t) => outcome(t) === kind).map((test) => ({ name, test })),
      );
      if (!found.length) continue;
      lines.push('', `### ${kind === 'failed' ? 'Failed' : 'Flaky: passed only when repeated'}`);
      for (const { name, test } of found.slice(0, MAX_DETAILS)) {
        const place = path.relative(this.root, test.location.file).replaceAll('\\', '/');
        // Ohne den leeren Titel der Wurzel, das Projekt und die Datei
        const title = test.titlePath().slice(3).join(' › ');
        const errors = test.results.find((r) => r.errors.length)?.errors ?? [];
        lines.push('', details(`[${name}] ${title} (${place}:${test.location.line})`, errors));
      }
      if (found.length > MAX_DETAILS)
        lines.push('', `… and ${found.length - MAX_DETAILS} more, see the log.`);
    }
    appendFileSync(file, lines.join('\n') + '\n');
  }
}
