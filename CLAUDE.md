# CLAUDE.md

## Projekt
**Quadrant Reign** – tick-basiertes Weltraum-Strategie-Browsergame in TypeScript, inspiriert von klassischen Browsergames der frühen 2000er wie *Star Attack*, aber mit eigenen Namen, Texten und Assets. Der Name des Vorbilds kommt im Spiel, in Paketnamen und Texten nicht vor, weil das Spiel rechtlich eigenständig bleiben soll.

Vision, Architektur, Mechaniken und Phasen-Index: `planning/plan.md`; Stand der einzelnen Phasen: `planning/phase-<nnn>-<kurzname>.md`. Nur bei Bedarf und dann per `grep -n` abschnittsweise: `planning/phases-done.md`, `planning/backlog.md`, `planning/premium.md`, `planning/docs-review.md` (fällige Prüfung von Hilfe und Spielanleitung).

## Fertig heißt
`bash scripts/check.sh` läuft durch (Architekturregeln, Typecheck, Unit-Tests, Web-Build – dieselben Checks wie `ci.yml`). Während der Arbeit nur den betroffenen Workspace testen (`npm test -w packages/game-core` bzw. `npx vitest run <datei>`), am Ende `scripts/check.sh`.
- Bei Änderungen an `apps/web` zusätzlich gezielt die betroffenen Playwright-Tests, im Ordner `apps/web`: `npx playwright test <spec-datei> -g "<Testname>" --project=chromium`; bei Layout oder Darstellung auch `--project=mobile --project=iphone`. Die volle Suite (`npm run e2e`) läuft bei jedem Push auf `master` auf GitHub (`e2e.yml`), lokal nur auf Wunsch oder wenn viele Ansichten betroffen sind (Navigation, globale Styles). Läuft `npm run dev`, startet der Playwright-Testserver nicht.
- Ein Marker in der Commit-Message wie `[e2e: chromium]` oder `[e2e: mobile, iphone]` beschränkt den E2E-Lauf auf diese Projekte – nur, wenn die Änderung die übrigen sicher nicht berührt.
- Neue Spielmechanik in `game-core` bekommt Vitest-Tests, neue Ansichten oder Bedienabläufe einen Playwright-Test (Desktop und in `apps/web/e2e/mobile/`), weil nur so ein Rückschritt auffällt. Neue Tests kommen in die thematisch passende vorhandene Datei, keine neue Sammeldatei. Bei neuen oder umgebauten Ansichten Screenshots nach `apps/web/e2e-screenshots/` schreiben und ansehen.
- Smartphone-Regeln für Ansichten: kein seitliches Scrollen, Bedienelemente ≥ 40 px, Eingabefelder ≥ 16 px Schrift (sonst zoomt iOS), Zellen in `table.data` mit `data-label` (beschriftet die Kartenansicht).
- Nach Änderungen an Rassen oder Schiffen `npm run docs`, weil die Tabellen in `docs/gameplay*.md` daraus erzeugt werden (ein Test prüft das).

## Architektur
- `packages/game-core` ist die reine, deterministische Simulation und läuft gleich im Browser und auf dem Server. Deshalb keine Imports aus React, DOM- oder Node-APIs oder Netzwerkbibliotheken, kein `Math.random()` (Zufall nur über den Seeded-PRNG im `GameState`, damit Simulationen reproduzierbar sind), und `applyAction()`/`advanceTick()` geben einen neuen State zurück, statt den alten zu verändern. Jede Spieleraktion läuft zuerst durch `validateAction()`.
- `game-core` enthält keine Anzeigetexte, nur IDs und Zahlen; `apps/web` enthält keine Spielregeln, Formeln oder Balancing-Werte – sonst laufen Client und Server auseinander.
- Balancing (Kosten, Zeiten, Raten, Boni, Formelfaktoren) steht nur in `packages/game-core/src/constants/`, damit es an einer Stelle angepasst werden kann; keine Magic Numbers in Reducern, Tick oder UI.
- Persistenz, Tick-Timer und UI-State gehören nach `apps/web`.
- Der Server (`apps/server`) nutzt dieselben `game-core`-Funktionen und schickt Clients nur `getPlayerView`, nie den vollen `GameState`, weil Spieler sonst fremde Daten sehen. Betriebsgrenzen (Origin, Limits, Heartbeat) sind Serverkonfiguration (`apps/server/src/config.ts`, `security.ts`), kein Balancing. Tokens nur als Hash speichern.
- Sichtbare Texte stehen nur in den Sprachdateien unter `apps/web/src/i18n/<sprache>/`, in **allen** Sprachen aus `LANGUAGES` (der Typecheck meldet fehlende Schlüssel); Plural für Polnisch und Russisch über `pluralizer`. Neuigkeiten, Spielanleitung (`docs/gameplay*.md`) und deren Screenshots gibt es nur auf Deutsch und Englisch. Sprachdateien in `src/` nur per `import type` einbinden und Werte über `useI18n()` holen, weil jede Sprache ein eigenes, nachgeladenes Bündel ist.
- Farben nur über Theme-Variablen; neue Farben in `apps/web/src/theme/themes.ts` für alle Themes, damit jedes Theme vollständig bleibt.
- `strict: true`; `any` nur mit Begründung im Kommentar.
- Neue grep-bare Architekturregeln in `scripts/check.sh` und `.github/workflows/ci.yml` ergänzen.

## Versionen und Veröffentlichung
- Größere Änderungen und alles, was den Server betrifft (`apps/server`, Protokoll, Spielstand), sind eine Phase und bekommen die nächste Minor-Version `0.<n+1>.0`; kleine reine Client-Änderungen und Bugfixes die nächste Patch-Version `0.<n>.<m+1>`.
- Versionen sind lückenlos (User, 2026-12-11): Die Nummer folgt der letzten Version, nicht der Phasennummer. Eine neue Version gibt es nur, wenn die aktuelle schon veröffentlicht ist (Tag `v<version>` existiert); sonst kommen Änderungen in die offene Version.
- Zu jeder Version gehören die Nummer in allen `package.json` (danach `npm install`), ein Eintrag in `CHANGELOG.md` und eine Spieler-Kurzfassung unter „Neuigkeiten“ (`apps/web/src/news.ts`, `newsEntries` in `i18n/de|en/newsEntries.ts`); `news.test.ts` prüft, dass sie übereinstimmen. Ablauf: Skill `release`.
- Ein Tag `v0.<n>.<m>` veröffentlicht live: die Weboberfläche auf Hetzner (`deploy-web.yml`) und ein GitHub-Release; Minor-Tags deployen zusätzlich den Spielserver auf die edge-Welt Prisma. Die stable-Welten Vega und Altair bekommen eine Version nur über den Skill `promote`; GitHub Pages trägt nur noch die Umzugsseite. Deshalb Tags nur setzen und pushen, wenn der User es verlangt.
- Vor jedem Tag muss der E2E-Lauf auf `master` für den getaggten Commit grün sein und alle drei Projekte enthalten (`gh run list --workflow=e2e.yml --limit 3`, `gh run view <id>`); nach einem Teillauf vorher `gh workflow run e2e.yml`. `e2e-gate.yml` erzwingt das zusätzlich für die Deploys.
- Dependabot öffnet PRs; nach dem Mergen `git pull` vor der nächsten Arbeit.

## Arbeitsweise
- Phasenweise nach `planning/plan.md`: Vor einer Phase `planning/phase-<nnn>-<kurzname>.md` (dreistellig) anlegen und in `plan.md` verlinken (Skill `new-phase`). Die Datei hält Scope, Entscheidungen, Arbeitspakete, Statuslog mit Check-Ergebnis und offene Punkte, weil die nächste Sitzung dort weitermacht statt im alten Chat.
- Vor größeren Umbauten kurz den Plan nennen.
- Bekannte Probleme der Umgebung (Windows ohne Python, Shell-Maskierung, `npm install -w` …) stehen in `planning/learnings.md`: zu Beginn einer Sitzung lesen und von vornherein umgehen; neue Probleme mit Ursache und Umgehung dort ergänzen.
- `README.md`, `CHANGELOG.md`, `REVIEW.md` und Commit-Messages auf Englisch, `planning/` auf Deutsch.
- Große Dateien nicht ganz lesen, weil sie den Kontext füllen: `CHANGELOG.md` (nur die ersten ~15 Zeilen zum Ergänzen), `newsEntries.ts`, `planning/backlog.md`, `planning/phases-done.md`. Nicht durchsuchen: `package-lock.json`, `node_modules/`, `dist/`, `docs/screenshots/`, Test- und Build-Ausgaben.
- Wiederholt sich ein Ablauf, einen Skill unter `.claude/skills/` vorschlagen (nicht ungefragt anlegen).

## Pull Requests
- Jeder PR bekommt beim Erstellen mindestens ein vorhandenes Label (`gh pr create --label …`, vorher `gh label list`), bei gemischten Änderungen mehrere: `bug` Fehlerbehebung, `enhancement` neue Funktion oder Verbesserung, `documentation` nur Doku, `refactor` Umbau ohne Verhaltensänderung, `dependencies` Abhängigkeiten, `test` ausschließlich oder hauptsächlich Tests (nicht, wenn sie nur eine Funktion oder einen Bugfix begleiten), `chore` Wartung, Build, CI, Konfiguration.
- Fehlt ein passendes Label, beim User nachfragen statt eins zu erfinden. Lässt sich keins setzen (z. B. fehlende Rechte), den PR trotzdem erstellen und es dem User sagen.
