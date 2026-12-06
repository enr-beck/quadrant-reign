/**
 * Kontoverwaltung für den Betreiber auf der Kommandozeile (ohne laufenden Server nötig; SQLite erlaubt
 * den Zugriff auch, während der Server läuft).
 *   npm run accounts -- reset-password <Benutzername>
 * Die Datenbank kommt aus ACCOUNTS_FILE (Standard data/accounts.db), wie beim Server.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AccountStore, AuthService } from './accounts';
import { readConfig } from './config';

const USAGE = 'Aufruf: npm run accounts -- reset-password <Benutzername>';

/** Führt einen Befehl aus; gibt den Exit-Code zurück. Ausgaben über `out`/`err`, damit es testbar ist. */
export async function runAccountsCommand(
  args: readonly string[],
  auth: AuthService,
  out: (line: string) => void,
  err: (line: string) => void,
): Promise<number> {
  const [command, username, ...rest] = args;
  if (command === 'reset-password' && username !== undefined && rest.length === 0) {
    const reset = await auth.resetPassword(username);
    if (!reset) {
      err(`Kein Konto mit dem Benutzernamen „${username}“.`);
      return 1;
    }
    out(`Neues Passwort für ${reset.username}: ${reset.password}`);
    out('Alle Sitzungen des Kontos sind beendet. Das Passwort sicher weitergeben; es lässt sich im Spiel unter „Konto“ ändern.');
    return 0;
  }
  err(USAGE);
  return 2;
}

async function main(): Promise<void> {
  const config = readConfig(process.env);
  const file = resolve(config.accountsFile);
  const store = AccountStore.open(file);
  try {
    const auth = new AuthService(store, { sessionTtlMs: config.sessionDays * 24 * 60 * 60 * 1000 });
    process.exitCode = await runAccountsCommand(process.argv.slice(2), auth, console.log, console.error);
  } finally {
    store.close();
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
