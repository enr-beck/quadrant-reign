/**
 * Erinnert bei Pull Requests an die Texte für softcapgames.com (`website-texts.yml`, Phase 174):
 *   PR_BODY="…" npm run --silent website-texts -w apps/server -- [<base> <head>]
 * Kommt im CHANGELOG ein Eintrag unter „### Added“ dazu, muss sich auch die Datei mit den Texten ändern, oder die
 * Beschreibung des Pull Requests nennt in einer eigenen Zeile den Grund, warum sie noch stimmen. Ob das inhaltlich
 * zutrifft, kann der Test nicht beurteilen. Code 0: in Ordnung, 1: Texte vergessen.
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changelogSections } from './changelogCli';

export const WEBSITE_TEXTS_PATH = 'apps/web/build/website-texts.ts';
/** Zeile zum Kopieren; der Platzhalter allein zählt nicht als Grund. */
export const NOT_AFFECTED_LINE = 'Website texts: not affected, because <reason>';

const MAX_GIT_OUTPUT = 64 * 1024 * 1024;
/** Ein echter Grund hat mehrere Wörter; „n/a“, „TODO“ oder der stehen gebliebene Platzhalter nicht. */
const MIN_REASON_WORDS = 2;
const MIN_REASON_LETTERS = 10;

/** Einträge der ersten Ebene unter „### Added“ je Version, mehrere solche Blöcke einer Version zusammen. */
function addedEntries(changelog: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const { version, body } of changelogSections(changelog)) {
    const entries = result.get(version) ?? [];
    let added = false;
    for (const line of body.split('\n')) {
      if (/^#{1,3} /.test(line)) added = /^### Added\s*$/i.test(line);
      else if (added && /^[-*] /.test(line)) entries.push(line.slice(2).trim());
    }
    result.set(version, entries);
  }
  return result;
}

export interface NewEntries {
  version: string;
  /** Um so viele Einträge ist die Version gewachsen. */
  count: number;
  /** Einträge, die es so vorher nicht gab; mehr als `count`, wenn andere zugleich umformuliert wurden. */
  entries: string[];
}

/** Versionen mit mehr Einträgen unter „Added“ als vorher. Nur die Zahl zählt, damit bessere Formulierungen nicht stören. */
export function newAddedEntries(base: string, head: string): NewEntries[] {
  const before = addedEntries(base);
  const result: NewEntries[] = [];
  for (const [version, entries] of addedEntries(head)) {
    const old = before.get(version) ?? [];
    const count = entries.length - old.length;
    if (count <= 0) continue;
    const unknown = entries.filter((entry) => !old.includes(entry));
    result.push({ version, count, entries: unknown.length > 0 ? unknown : entries });
  }
  return result;
}

/** Grund aus der Zeile „Website texts: not affected, because …“; null, wenn sie fehlt oder keinen echten Grund nennt. */
export function notAffectedReason(description: string): string | null {
  // Kommentare sind auf GitHub unsichtbar, eine Zeile darin sieht niemand
  const visible = description.replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  for (const line of visible.split(/\r?\n/)) {
    const reason = /^\s*Website texts: not affected, because\s+(.+)$/i.exec(line)?.[1]?.trim();
    if (!reason) continue;
    const words = reason.match(/\p{L}{2,}/gu) ?? [];
    if (words.length >= MIN_REASON_WORDS && words.join('').length >= MIN_REASON_LETTERS) return reason;
  }
  return null;
}

export interface CheckInput {
  baseChangelog: string;
  headChangelog: string;
  changedFiles: readonly string[];
  description: string;
}

export function checkWebsiteTexts({ baseChangelog, headChangelog, changedFiles, description }: CheckInput): { ok: boolean; message: string } {
  const added = newAddedEntries(baseChangelog, headChangelog);
  if (added.length === 0) return { ok: true, message: 'No new entry under "Added" in CHANGELOG.md.' };
  if (changedFiles.includes(WEBSITE_TEXTS_PATH)) return { ok: true, message: `New entry under "Added", and ${WEBSITE_TEXTS_PATH} has changed too.` };
  const reason = notAffectedReason(description);
  if (reason !== null) return { ok: true, message: `New entry under "Added", website texts not affected, because ${reason}` };
  return {
    ok: false,
    message: [
      'CHANGELOG.md has new entries under "Added", but the texts for the website are unchanged.',
      '',
      ...added.flatMap(({ version, count, entries }) => [`[${version}] ${count} new:`, ...entries.map((entry) => `  - ${entry}`)]),
      '',
      `Read ${WEBSITE_TEXTS_PATH} first. If a text is missing or no longer true, change it in this pull request.`,
      'If all of them still hold, add this line to the description of the pull request, with a real reason:',
      '',
      NOT_AFFECTED_LINE,
    ].join('\n'),
  };
}

/** Meldung als Anmerkung für GitHub Actions; Zeilenumbrüche müssen dafür maskiert sein. */
export function errorAnnotation(message: string): string {
  return `::error title=Website texts::${message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`;
}

export function runWebsiteTextsCommand(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  out: (text: string) => void,
  cwd = process.cwd(),
): number {
  const [base = 'HEAD^1', head = 'HEAD'] = args;
  const git = (...command: string[]) => execFileSync('git', command, { cwd, encoding: 'utf8', maxBuffer: MAX_GIT_OUTPUT });
  const { ok, message } = checkWebsiteTexts({
    baseChangelog: git('show', `${base}:CHANGELOG.md`),
    headChangelog: git('show', `${head}:CHANGELOG.md`),
    changedFiles: git('diff', '--name-only', base, head).split('\n'),
    description: env.PR_BODY ?? '',
  });
  out(!ok && env.GITHUB_ACTIONS === 'true' ? errorAnnotation(message) : message);
  return ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = runWebsiteTextsCommand(process.argv.slice(2), process.env, (text) => console.log(text));
}
