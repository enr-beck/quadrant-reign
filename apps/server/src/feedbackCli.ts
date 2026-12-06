/**
 * Feedback der Spieler auf der Kommandozeile lesen (auch während der Server läuft).
 *   npm run feedback                 ungelesenes Feedback, neueste zuerst
 *   npm run feedback -- all [Anzahl] alles (Standard: die neuesten 50)
 *   npm run feedback -- read <ID|all>  bis einschließlich dieser ID (bzw. alles) als gelesen markieren
 * Die Datenbank kommt aus FEEDBACK_FILE (Standard data/feedback.db), wie beim Server.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FeedbackEntry } from '@quadrant-reign/game-core';
import { readConfig } from './config';
import { FeedbackStore } from './feedback';

const USAGE = 'Aufruf: npm run feedback [-- all [Anzahl] | -- read <ID|all>]';
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100_000;

/** Ein Eintrag als Textblock. */
export function formatFeedback(e: FeedbackEntry): string {
  const from = e.username ? `Konto ${e.username}` : e.empireId ? `Imperium ${e.empireId}` : 'ohne Konto';
  const empire = e.empireName ? ` (${e.empireName})` : '';
  const c = e.context;
  const context = [`v${c.version}`, c.mode, c.language, c.tick !== null ? `Tick ${c.tick}` : null, c.race, c.view, c.screen]
    .filter((x) => x !== null)
    .join(', ');
  const head = `#${e.id} ${new Date(e.at).toISOString()} [${e.kind}]${e.read ? '' : ' NEU'} – ${from}${empire} – ${context}`;
  return `${head}\n${e.text
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n')}`;
}

/** Führt einen Befehl aus; gibt den Exit-Code zurück. Ausgaben über `out`/`err`, damit es testbar ist. */
export function runFeedbackCommand(args: readonly string[], store: FeedbackStore, now: number, out: (line: string) => void, err: (line: string) => void): number {
  const [command, arg, ...rest] = args;
  if (rest.length > 0) {
    err(USAGE);
    return 2;
  }
  if (command === undefined || command === 'all') {
    const limit = arg === undefined ? DEFAULT_LIMIT : Number(arg);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT || (command === undefined && arg !== undefined)) {
      err(USAGE);
      return 2;
    }
    const entries = store.list(limit, command === undefined);
    if (entries.length === 0) out(command === undefined ? 'Kein ungelesenes Feedback.' : 'Noch kein Feedback.');
    for (const entry of entries) out(`${formatFeedback(entry)}\n`);
    if (command === undefined && entries.length > 0) out(`${entries.length} ungelesen. Als gelesen markieren: npm run feedback -- read ${entries[0]!.id}`);
    return 0;
  }
  if (command === 'read' && arg !== undefined) {
    const upTo = arg === 'all' ? Number.MAX_SAFE_INTEGER : Number(arg);
    if (!Number.isInteger(upTo) || upTo < 1) {
      err(USAGE);
      return 2;
    }
    out(`${store.markRead(upTo, now)} Einträge als gelesen markiert.`);
    return 0;
  }
  err(USAGE);
  return 2;
}

function main(): void {
  const config = readConfig(process.env);
  const store = FeedbackStore.open(resolve(config.feedbackFile));
  try {
    process.exitCode = runFeedbackCommand(process.argv.slice(2), store, Date.now(), console.log, console.error);
  } finally {
    store.close();
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error: unknown) {
    console.error(error);
    process.exit(1);
  }
}
