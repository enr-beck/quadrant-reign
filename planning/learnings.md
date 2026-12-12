# Learnings: bekannte Probleme der Entwicklungsumgebung

> Aus `CLAUDE.md` ausgelagert (2026-12-09). Vor Shell- und Textoperationen hier nachsehen und die bekannten Probleme **von vornherein umgehen**, statt erst nach dem Fehlschlag. Neue Probleme mit Ursache und Umgehung hier ergänzen.

## Rechner & Shell
- **Kein Python** auf dem Entwicklungsrechner (Windows; `python` öffnet nur den Microsoft-Store-Hinweis). Für Hilfsskripte Node verwenden (`node -e` bzw. `.mjs`-Datei), für Textänderungen die Edit-Werkzeuge oder `sed`.
- Shell: Git Bash und PowerShell 5.1; Python-, Unix-only- oder PowerShell-7-Syntax nicht voraussetzen.
- `npm install -w <workspace>` stürzt ab: Abhängigkeit direkt in die `package.json` des Workspaces eintragen und ein normales `npm install` im Wurzelverzeichnis ausführen.

## Text in Dateien schreiben
- **Code mit Backslashes oder Backticks** (Regex wie `\d`, `\s`, Template-Literale) nicht über `node -e "…"` oder `sed` einfügen: Shell, JS-String und Regex maskieren mehrfach, Backslashes gehen dabei still verloren (`\d+` wird zu `d+`). Dafür das Edit-Werkzeug nutzen oder ein Skript per Heredoc mit `<<'EOF'` in eine Datei schreiben; danach die betroffene Zeile per `grep` gegenprüfen.
- **Unicode-Escapes wie ` ` kommen nicht als Escape an:** Edit-Werkzeug, `sed` und selbst Heredoc-Skripte schreiben stattdessen das echte Zeichen (z. B. ein unsichtbares geschütztes Leerzeichen). Unsichtbare bzw. Sonderzeichen deshalb im Code als `String.fromCharCode(160)` o. Ä. in einer benannten Konstante schreiben. Prüfen mit `od -c` (NBSP = `302 240`).
- **`String.prototype.replace` in Node-Hilfsskripten:** Ein Ersatztext als String wertet `$&`, `` $` ``, `$'` und `$$` aus. Enthält er Template-Literale wie `` `…${x}$` `` (z. B. Playwright-Regex in E2E-Tests), fügt `` $` `` den ganzen Dateianfang ein (Datei zerstört, Phase 65). Immer `s.replace(a, () => b)` verwenden.
- **Zeilennummern für `sed -i '<n>s/…/'`** vorher mit `sed -n '<n>p'` bestätigen; nach Einfügungen weiter oben verschieben sich die Nummern (sonst greift die Ersetzung still ins Leere). Lieber eindeutige Textstellen ersetzen (Edit-Werkzeug oder `.mjs`-Skript mit Trefferzählung).

## Git & Sitzungsbeginn
- **Der Git-Status im Sitzungskontext ist ein Schnappschuss** und kann veraltet sein (z. B. eine Phase scheint uncommittet, ist aber längst gepusht). Vor Aussagen über offene Änderungen `git status -sb` und `git log --oneline -3 origin/master` frisch abfragen.

- **`gh run list --commit` braucht den vollen Hash** (2026-12-11): Mit dem kurzen Hash (`1be4f42`) kommt eine leere Liste ohne Fehler zurück; eine Warteschleife ruft dann `gh run view` ohne ID auf und bekommt nur die Hilfeseite. Immer `--commit "$(git rev-parse <kurz>)"` verwenden und vor dem Warten prüfen, dass die Run-ID nicht leer ist.
- **Parallele Sitzungen teilen das Arbeitsverzeichnis** (2026-12-11): nie `git add -A`, nur die eigenen Dateien namentlich stagen (fremde Änderungen landeten sonst in a74b833).
- **Namentlich stagen reicht nicht, wenn beide Sitzungen dieselbe Datei ändern** (2026-12-12): Eine parallele Sitzung schrieb zwischen Prüfung und Commit eine Zeile in `game.spec.ts`; sie landete in d46d08b (Korrektur 4dd41e7). Direkt vor `git commit` `git diff --cached --stat` mit der eigenen Erwartung vergleichen und bei Abweichung `git diff --cached -- <datei>` ansehen. Fremde Hunks nur im Index zurücknehmen (`git hash-object -w` einer bereinigten Kopie + `git update-index --cacheinfo`), damit die Arbeitskopie der anderen Sitzung unverändert bleibt.

## Live-Server
- **Neue Befehle in `deploy/setup-server.sh` kommen nicht per Deployment auf den Server:** Das Skript läuft nur einmal von Hand als root; `deploy.sh` läuft als `deploy` und kann nichts nach `/usr/local/bin` schreiben. So fehlte `quadrant-reign-season` (seit Phase 69 im Skript) bis 2026-12-11 auf dem Server. Umgehung: nach einer Änderung am Skript den betroffenen Abschnitt als root auf dem Server einspielen (oder das ganze Skript erneut ausführen); bis dahin geht `sudo -u quadrant sh -c 'set -a; . /etc/quadrant-reign/env; set +a; cd /opt/quadrant-reign/current/apps/server && node --import tsx src/seasonCli.ts …'`. `deploy.sh` warnt seit 2026-12-11 im Actions-Log, wenn ein solcher Befehl fehlt.

## Hilfsskripte
- **`npx tsx -e "…"` mit mehrzeiligem Code hing in Git Bash** (2026-12-11, lief bis zum 10-min-Timeout, ohne Ausgabe). Für kurze Proben in game-core stattdessen einen temporären Vitest (`test/zz-probe.test.ts`) anlegen und danach löschen; `console.log` wird von Vitest hier nicht angezeigt, daher die Ausgabe per `writeFileSync` in eine Datei im Scratchpad schreiben.

## Tests
- **Admin-Testserver (Port 8789) wird geteilt** (2026-12-12, Phase 95): die Smartphone-Tests (seit Phase 101 `e2e/mobile/admin.spec.ts`) laufen parallel, `/test/tick` schaltet dort alle Imperien weiter. E2E-Tests auf diesem Server dürfen sich nicht auf Zwischenzustände wie „im Anflug“ verlassen, sondern lösen nötige Ticks selbst aus und prüfen das Endergebnis.
- **Geschütztes Leerzeichen in Prozentwerten (seit 0.72.0):** `fmtPct` schreibt im Deutschen `25 %` mit NBSP. Playwright normalisiert Leerraum bei Text-Vergleichen, aber nicht bei `toHaveAttribute` (z. B. `title`, `aria-label`) und nicht immer bei Regex: in E2E-Regex `\s%` statt ` %` schreiben. In Unit-Tests die Konstante `NBSP = String.fromCharCode(160)` verwenden.
- **Cloud-Sitzung: `npm install` schreibt `package-lock.json` um** (2026-12-12): Das npm der Cloud-Sitzung ergänzt `"peer": true` und entfernt `libc`-Angaben (andere npm-Version als auf dem Entwicklungsrechner). Für eine reine Versionsänderung die Lock-Datei verwerfen und nur die Workspace-Versionen per `sed -i 's/"version": "<alt>"/"version": "<neu>"/' package-lock.json` anpassen (5 Treffer).
- **Cloud-Sitzung (claude.ai):** Die vorinstallierten Playwright-Browser passen nicht zur Projektversion (`chromium_headless_shell-1255` fehlt), WebKit (`iphone`) gibt es nicht. Umgehung: temporäre, nicht eingecheckte Config, die `playwright.config.ts` importiert und je Projekt `launchOptions.executablePath: '/opt/pw-browsers/chromium'` setzt; `iphone` läuft dann nur auf GitHub.
