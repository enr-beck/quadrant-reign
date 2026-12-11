/**
 * Gibt den Abschnitt einer Version aus CHANGELOG.md aus (ohne die Überschrift), z. B. als Text eines GitHub-Releases:
 *   npm run --silent changelog -w apps/server -- 0.72.0 [--base https://github.com/<owner>/<repo>/blob/v0.72.0/]
 *                                                        [--tagged "v0.70.0 v0.71.0 v0.71.1"]
 * Mit --base werden relative Links (z. B. `docs/gameplay.md`) absolut, damit sie im Release funktionieren.
 * Mit --tagged (vorhandene Tags) kommen ältere Versionen ohne eigenen Tag mit in den Text, bis zur vorigen getaggten
 * Version; jeder Abschnitt steht dann unter seiner Überschrift.
 * Fehlt der Abschnitt, endet der Aufruf mit Code 1 (release.yml bricht dann ab).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Standardpfad: CHANGELOG.md im Wurzelverzeichnis des Repos. */
export const CHANGELOG_PATH = fileURLToPath(new URL('../../../CHANGELOG.md', import.meta.url));

/**
 * Text des Abschnitts `## [<version>] …` bis zum nächsten `## [`, ohne Überschrift und ohne Leerzeilen am Rand;
 * null, wenn es keinen Abschnitt für die Version gibt (auch nicht als Präfix einer längeren Version).
 */
export function changelogSection(changelog: string, version: string): string | null {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `## [${version}]` || line.startsWith(`## [${version}] `));
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## ['));
  const body = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
  return body.length > 0 ? body : null;
}

interface ChangelogSection {
  version: string;
  /** Überschrift ohne „## “, z. B. „[0.72.0] - 2026-12-11“ */
  heading: string;
  body: string;
}

/** Alle Abschnitte `## [<version>] …` in der Reihenfolge der Datei (neueste zuerst). */
export function changelogSections(changelog: string): ChangelogSection[] {
  const sections: ChangelogSection[] = [];
  let current: { version: string; heading: string; lines: string[] } | null = null;
  const flush = () => {
    if (current) sections.push({ version: current.version, heading: current.heading, body: current.lines.join('\n').trim() });
  };
  for (const line of changelog.split(/\r?\n/)) {
    const match = /^## \[([^\]]+)\]/.exec(line);
    if (match) {
      flush();
      current = { version: match[1]!, heading: line.slice(3), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  flush();
  return sections;
}

/**
 * Text eines Releases: der Abschnitt der Version plus alle älteren Abschnitte, deren Version keinen Tag hat, bis
 * zur nächsten getaggten. Ein Abschnitt allein ohne Überschrift, mehrere je unter ihrer Überschrift (`## …`).
 * null, wenn es den Abschnitt der Version nicht gibt.
 */
export function releaseNotes(changelog: string, version: string, tagged: ReadonlySet<string>): string | null {
  const sections = changelogSections(changelog);
  const start = sections.findIndex((s) => s.version === version);
  if (start < 0 || !sections[start]!.body) return null;
  const included = [sections[start]!];
  for (const section of sections.slice(start + 1)) {
    if (tagged.has(section.version)) break;
    included.push(section);
  }
  if (included.length === 1) return included[0]!.body;
  return included.map((s) => `## ${s.heading}\n\n${s.body}`).join('\n\n');
}

/** Macht relative Markdown-Links absolut (Basis mit abschließendem /); externe Links und Anker bleiben. */
export function absolutizeLinks(markdown: string, base: string): string {
  return markdown.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_match, target: string) => `](${base}${target.replace(/^\.?\//, '')})`);
}

const USAGE = 'Aufruf: npm run --silent changelog -w apps/server -- <version> [--base <url>/] [--tagged "<tag> <tag> …"]';

export function runChangelogCommand(args: readonly string[], out: (text: string) => void, err: (line: string) => void, path = CHANGELOG_PATH): number {
  const version = args[0]?.replace(/^v/, '');
  const options = new Map<string, string>();
  for (let i = 1; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if ((key !== '--base' && key !== '--tagged') || value === undefined || options.has(key)) {
      err(USAGE);
      return 2;
    }
    options.set(key, value);
  }
  if (!version || options.get('--base') === '') {
    err(USAGE);
    return 2;
  }
  const base = options.get('--base');
  const changelog = readFileSync(path, 'utf8');
  const taggedList = options.get('--tagged');
  const raw =
    taggedList === undefined
      ? changelogSection(changelog, version)
      : releaseNotes(changelog, version, new Set(taggedList.split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/^v/, ''))));
  const section = raw !== null && base ? absolutizeLinks(raw, base.endsWith('/') ? base : `${base}/`) : raw;
  if (section === null) {
    err(`Kein Abschnitt für ${version} in ${path}`);
    return 1;
  }
  out(section);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = runChangelogCommand(process.argv.slice(2), (t) => console.log(t), (l) => console.error(l));
}
