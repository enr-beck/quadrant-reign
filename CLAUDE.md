# CLAUDE.md

## Projektübersicht
**Quadrant Reign** – tick-basiertes Weltraum-Strategie-Browsergame in TypeScript (inspiriert von klassischen Browsergames der frühen 2000er wie *Star Attack*, jedoch mit eigenen Namen, Texten und Assets). Der Name des Vorbilds wird im Spiel, in Paketnamen und Texten nicht verwendet.
Vision, Architektur, Spielmechaniken und den Phasen-Index findest du in `planning/plan.md`; Detailpläne und Stand der einzelnen Phasen in `planning/phase-<nr>-<kurzname>.md`. Ausgelagert (nur bei Bedarf lesen): Kurzfassungen abgeschlossener Phasen in `planning/phases-done.md`, Ideen-Backlog in `planning/backlog.md`, Premium-Plan in `planning/premium.md`, regelmäßige Prüfung von Hilfe und Spielanleitung (Checkliste, fällige Version) in `planning/docs-review.md`.

## Architektur & Strikte Grenzen
- **`packages/game-core` (Reine Simulation):**
  - Enthält den gesamten deterministischen Spielkern: `GameState`, `PlayerAction`, `validateAction()`, `applyAction()`, `advanceTick()`, Kampf-, Spionage- und KI-Logik.
  - **STRIKTES VERBOT:** Keine Imports aus React, DOM-APIs (`window`, `document`, `localStorage`), Node-APIs oder Netzwerkbibliotheken.
  - **Determinismus:** Verwende im Kern niemals `Math.random()`. Alle Zufallswerte müssen über den Seeded-PRNG aus `GameState` laufen, damit Simulationen reproduzierbar und testbar bleiben.
  - **Immutability:** `applyAction()` und `advanceTick()` mutieren den eingehenden `GameState` nicht direkt, sondern geben einen neuen serialisierbaren State zurück.
- **`apps/web` (React + Vite Frontend):**
  - Darf aus `packages/game-core` importieren, enthält aber selbst **keine** Spielregeln, Formeln oder Balancing-Werte.
  - Persistenz (`localStorage`), Tick-Timer und UI-State gehören ausschließlich in `apps/web`.
  - **Texte nur über die Sprachdateien:** Jeder sichtbare Text steht in den Sprachdateien unter `apps/web/src/i18n/<sprache>/` (auch Namen von Rassen, Einrichtungen, Schiffen, Forschungen). Sprachen seit Phase 141: `de`, `en`, `fr`, `es`, `pl`, `pt` (Brasilien), `tr`, `ru` (`LANGUAGES` in `i18n/i18n.ts`); neue oder geänderte Texte in **allen** Sprachen eintragen (der Typecheck meldet fehlende Schlüssel), Pluralformen für Polnisch und Russisch mit `pluralizer` aus `i18n/plural.ts`. Die Dateien sind nach Bereichen getrennt (`game, app, start, help, views, chat, admin, reports, news, legal`.ts) und werden in `<sprache>.ts` zusammengesetzt; `de.ts` legt den Typ `Messages` fest. Neuigkeiten-Einträge (`newsEntries.ts`), Spielanleitung (`docs/gameplay*.md`) und deren Screenshots gibt es nur auf Deutsch und Englisch; die übrigen Sprachen zeigen die englischen (`contentLanguage`). Jede Sprache ist ein eigenes Bündel, das erst bei Bedarf geladen wird (`loadMessages` in `i18n/i18n.ts`); die Einträge der Neuigkeiten (`newsEntries.ts`) laden erst mit ihrem Reiter. Werte aus den Sprachdateien deshalb in `src/` nie statisch importieren (nur `import type`), sondern über `useI18n()`. `game-core` enthält keine Anzeigetexte, nur IDs und Zahlen.
  - **Farben nur über Theme-Variablen:** keine festen Farbwerte in `styles.css` außerhalb von `:root`; neue Farben in `apps/web/src/theme/themes.ts` für alle Themes ergänzen.
- **`apps/server` (Multiplayer, Node.js + `ws`, gestartet mit `tsx`):**
  - Nutzt exakt dieselben Funktionen (`validateAction`, `applyAction`, `advanceTick`) aus `packages/game-core`; Nachrichtenprotokoll liegt in `game-core/src/protocol.ts`.
  - Schickt Clients nur die gefilterte Spielersicht (`getPlayerView`), nie den vollen `GameState`.
  - Start: `npm run server` (Konfiguration über Umgebungsvariablen, siehe `apps/server/src/config.ts`).
  - Schutzmaßnahmen (Origin-Prüfung, Verbindungs-/Nachrichten-/Beitrittslimits, Heartbeat) liegen in `apps/server/src/security.ts`; diese Betriebsgrenzen sind Serverkonfiguration, nicht Balancing in `constants.ts`. Tokens werden nur als Hash gespeichert.

## Code-Konventionen
- **TypeScript:** `strict: true`, kein `any` ohne explizite Begründung.
- **Zentrales Balancing:** Alle Kosten, Bauzeiten, Produktionsraten, Rassenboni und Formelfaktoren gehören in die Teildateien unter `packages/game-core/src/constants/` (`general`, `races`, `buildings` inkl. Quadranten/Kapazität, `ships` inkl. Spezialschiffe, `research`, `combat-spy` inkl. Schutzregeln, `missions`, `market`, `rules` mit Späteinsteiger/Größenkorridor/Punkten, `ai`, `ai-profiles`, `limits` mit Admin/Namen/Allianzen/Wappen, `overview` mit Panels und Einstellungen der Kommandozentrale, `ids`); `constants.ts` sammelt sie nur per `export *` – keine Magic Numbers in Reducer-, Tick- oder UI-Dateien. Nach Änderungen an Rassen oder Schiffen `npm run docs` ausführen (Tabellen in `docs/gameplay*.md`, ein Unit-Test prüft das).
- **Validierung:** Jede Spieleraktion muss zuerst `validateAction(state, action)` durchlaufen (liefert `{ ok: true } | { ok: false, reason: string }`), bevor `applyAction()` den State ändert.

## Entwicklungsumgebung (Learnings)
Bekannte Probleme der Umgebung (Windows ohne Python, Shell-Maskierung, Escapes, `npm install -w`, veralteter Git-Status …) stehen in **`planning/learnings.md`**. Diese Datei zu Beginn einer Sitzung lesen und die dort beschriebenen Probleme **von vornherein umgehen**, statt sie erneut auszulösen. Tritt ein neues Problem auf, es mit Ursache und Umgehung dort ergänzen.

## Token sparen (große Dateien gezielt lesen)
Jede gelesene Zeile bleibt für den Rest der Sitzung im Kontext und wird bei jeder weiteren Nachricht erneut verarbeitet. Deshalb:
- **Nie komplett lesen**, sondern erst `grep -n`, dann `Read` mit `offset`/`limit`:
  - `CHANGELOG.md` (über 100 KB): zum Ergänzen nur die ersten ~15 Zeilen lesen (`limit: 15`) und oben einfügen.
  - Sprachdateien `apps/web/src/i18n/de/<bereich>.ts` / `en/<bereich>.ts`: Abschnitt per `grep -rn "^export const <abschnitt>" apps/web/src/i18n/de` finden, nur die Bereichsdatei bzw. den Ausschnitt lesen (`newsEntries.ts` ist am größten: nur die ersten Einträge oben).
  - Balancing: nur die passende Teildatei unter `packages/game-core/src/constants/` lesen (Konstante per `grep -rn "NAME" packages/game-core/src/constants` finden), nie alle.
  - `types.ts`, `protocol.ts`, `apps/server/src/server.ts`: nur die betroffene Stelle.
  - Tests sind nach Themen aufgeteilt (Phase 101): Einzelspiel-Browsertests in `apps/web/e2e/game/<ansicht>.spec.ts` (start, buildings, research, missions, shipyard, app, market, stats, espionage, combat; Helfer in `game/helpers.ts`), Online-Browsertests in `apps/web/e2e/online/<thema>.spec.ts` (join, season, chat, trade-alliance, accounts; Helfer in `online-helpers.ts`), Smartphone-Tests in `apps/web/e2e/mobile/<bereich>.spec.ts` (start-nav, build, galaxy, reports, online, admin; Tests stehen in `forEachWidth((width) => { … })`, Helfer wie `expectMobileLayout` in `mobile/helpers.ts`), Spielserver-Tests in `apps/server/test/server/<thema>.test.ts` (connection, chat, accounts, feedback-reports, admin, seasons; Testclient und `start()` in `server/helpers.ts`). Nur die passende Datei öffnen; neue Tests in die thematisch passende Datei, keine neue Sammeldatei.
  - `planning/backlog.md` und `planning/phases-done.md`: nur den gesuchten Abschnitt (`grep -n`), nicht die ganze Datei.
  - Alte Phasen-Dateien nur öffnen, wenn die aktuelle Aufgabe genau diese Phase betrifft.
- **Nicht lesen/durchsuchen:** `package-lock.json`, `node_modules/`, `dist/`, `docs/screenshots/`, `e2e-results/`, `playwright-report/`, Build-Ausgaben.
- **Befehlsausgaben kürzen:** Tests, Typecheck, Build und Playwright immer mit `2>&1 | tail -40` (bei Fehlern gezielt mehr); keine kompletten Logs. Unit-Tests während der Arbeit nur im betroffenen Workspace (`npm test -w packages/game-core` bzw. `npx vitest run <datei>`), den vollen Lauf am Ende.
- **Suchen statt erkunden:** Für bekannte Strukturen direkt die Datei aus dieser CLAUDE.md bzw. `grep -rn` nehmen statt Verzeichnisse breit zu listen; keine Subagents für einfache Suchen.
- **Skills vorschlagen:** Fällt dir auf, dass ein Ablauf wiederholt Schritt für Schritt erarbeitet wird (dieselben Dateien suchen, dieselben Befehlsfolgen, dieselben Checklisten), schlage dem User vor, dafür einen Skill unter `.claude/skills/` anzulegen oder einen bestehenden zu erweitern, und nenne kurz die erwartete Token-Ersparnis. Nur vorschlagen, nicht ungefragt anlegen.
- **Übergabe zwischen Sitzungen:** Der Stand gehört in die Phasen-Datei (Statuslog, offene Punkte), damit eine neue Sitzung dort weitermacht, statt den alten Chat zu brauchen.

## Verifikation & Arbeitsweise
1. **Phasen einhalten:** Arbeite phasenweise gemäß `planning/plan.md`.
   - **Eigene Plan-Datei pro Phase:** Vor Beginn einer Phase `planning/phase-<nr>-<kurzname>.md` anlegen mit dreistelliger Nummer (z. B. `phase-001-game-core.md`, `phase-024-accounts.md`, `phase-101-…`; umgestellt mit Phase 100, damit die Dateien richtig sortieren) und in `planning/plan.md` bei der Phase verlinken. Sie enthält Scope, Entscheidungen und Arbeitspakete und wird während der Umsetzung fortlaufend gepflegt: Stand, Statuslog mit Typecheck-/Testergebnis, Implementierungsnotizen, offene Punkte.
2. **Pflicht-Checks nach jeder Änderung:**
   - Typecheck ausführen (`npm run typecheck` bzw. `tsc --noEmit`)
   - Unit-Tests ausführen (`npm test` / `vitest run`)
   - Bei Änderungen an `apps/web` zusätzlich: `npm run build -w apps/web` und **gezielt die betroffenen Browser-Tests** (Playwright, im Ordner `apps/web`: `npx playwright test <spec-datei> -g "<Testname>" --project=…`). Bei Änderungen an Layout oder Darstellung `chromium`, `mobile` und `iphone`, sonst nur `chromium`. Die komplette Suite (`npm run e2e`) läuft bei jedem Push auf `master` auf GitHub (`.github/workflows/e2e.yml`); ein Marker in der Commit-Message wie `[e2e: chromium]` oder `[e2e: mobile, iphone]` beschränkt den Lauf auf diese Projekte (nur nutzen, wenn die Änderung die übrigen sicher nicht berührt); lokal nur, wenn der User es verlangt oder eine Änderung viele Ansichten betrifft (z. B. Navigation, globale Styles). Läuft parallel `npm run dev`, startet der Testserver nicht – vorher beenden.
   - Zusätzlich läuft bei jedem Push auf `master` `.github/workflows/ci.yml` (Typecheck, Unit-Tests, Web-Build, Architektur-Regeln per `grep`: kein `Math.random`/DOM/React/Node in `game-core`, keine festen Farben außerhalb von `:root`, Plan-Dateien `planning/phase-NNN-*.md` dreistellig). Neue grep-bare Architekturregeln dort ergänzen.
   - **Vor jedem Tag** prüfen, dass der E2E-Lauf auf `master` für den getaggten Commit grün ist (oder für einen früheren Commit, wenn die Commits danach nur Dateien außerhalb der `paths` von `e2e.yml` ändern, z. B. Planung, Doku-Screenshots) und **alle drei Projekte** enthielt (`gh run list --workflow=e2e.yml --limit 3`, Jobs mit `gh run view <id>`); läuft er noch, abwarten oder den User fragen. War es ein Teillauf (`[e2e: …]`), vorher einen vollständigen Lauf starten: `gh workflow run e2e.yml`. `pages.yml`, `deploy-web.yml` und `deploy-server.yml` erzwingen das zusätzlich über `.github/workflows/e2e-gate.yml` (akzeptiert einen vollen grünen Lauf des getaggten Commits oder eines früheren mit gleichen E2E-relevanten Dateien, wartet bis 30 min auf einen laufenden E2E, bricht sonst ab).
   - **Dependabot** (`.github/dependabot.yml`) öffnet wöchentlich PRs für npm, monatlich für Actions; `ci.yml` prüft sie. Nach dem Mergen `git pull` vor der nächsten Arbeit.
3. **Neue Regel = Neuer Test:** Jede neue Spielmechanik in `packages/game-core` (Ressourcen, Boni, Bauschleifen, Kampf, Spionage, Schutzregeln) benötigt passende Vitest-Unit-Tests.
   - **Neue UI = Browser-Test:** Neue Ansichten oder Bedienabläufe in `apps/web` bekommen einen Playwright-Test in `apps/web/e2e/`. Bei neuen oder umgebauten Ansichten zusätzlich Screenshots nach `apps/web/e2e-screenshots/` schreiben (gitignored) und sie auf Darstellungsfehler prüfen.
   - **Smartphone mitprüfen:** Neue oder umgebaute Ansichten auch in der passenden Datei unter `apps/web/e2e/mobile/` aufnehmen (innerhalb von `forEachWidth`, Projekte `mobile` = Chromium/Pixel 7 mit 412 und 360 px und `iphone` = WebKit/iPhone 13 mit 390 und 375 px: kein seitliches Scrollen, kein überlappender Inhalt, Bedienelemente ≥ 40 px, Eingabefelder ≥ 16 px Schrift, selbst gestaltete Auswahlfelder). Zellen in `table.data` bekommen `data-label` mit der Spaltenüberschrift, damit die Kartenansicht auf schmalen Bildschirmen beschriftet ist.
4. **Kleine Schritte:** Halte Änderungen fokussiert, erkläre kurz den Plan vor größeren Umbauten und halte `planning/plan.md` sowie die Phasen-Datei bei abgeschlossenen Meilensteinen aktuell.
   - **Version & Changelog:** Größere Änderungen und alles, was den Server betrifft (`apps/server`, Protokoll, Spielstand), sind eine Phase und bekommen die nächste Minor-Version `0.<n+1>.0`. Kleine Änderungen, die nur den Client betreffen, und kleine Bugfixes bekommen die nächste Patch-Version `0.<n>.<m+1>` (z. B. `0.72.1`), auch ohne eigene Phase. **Versionen sind lückenlos** (User, 2026-12-11): Die Nummer folgt der letzten Version, nicht der Phasennummer (bis 0.71.1 waren beide gleich; 0.72.0 enthält die Phasen 72–79). **Neue Version nur, wenn die aktuelle bereits veröffentlicht ist** (Tag `v<version>` existiert); sonst werden Änderungen und neue Phasen in die offene Version eingearbeitet (CHANGELOG- und Neuigkeiten-Eintrag ergänzen, Nummer bleibt). Zu jeder Version gehören:
     - die Versionsnummer in allen `package.json`-Dateien (danach `npm install`, damit `package-lock.json` folgt)
     - ein Eintrag in `CHANGELOG.md`
     - eine Kurzfassung für Spieler im Reiter „Neuigkeiten“ (`apps/web/src/news.ts` sowie `newsEntries` in `i18n/de/newsEntries.ts`/`i18n/en/newsEntries.ts`)

     `news.test.ts` prüft, dass alle Stellen übereinstimmen.
   - **Veröffentlichen:** Jeder Versions-Tag `v0.<n>.<m>` (muss zur Version in `package.json` passen) veröffentlicht die Weboberfläche auf dem Hetzner-Server (`.github/workflows/deploy-web.yml`, https://quadrant-reign.5-222-85-223.sslip.io); GitHub Pages (`pages.yml`) trägt seit Phase 138 nur noch die Umzugsseite dorthin. Minor-Tags (`v0.<n>.0`) deployen zusätzlich den Spielserver auf Hetzner (`.github/workflows/deploy-server.yml`, Skripte in `deploy/`). Jeder Versions-Tag erzeugt außerdem ein GitHub-Release (`.github/workflows/release.yml`); sein Text ist der CHANGELOG-Abschnitt der Version plus die Abschnitte älterer Versionen ohne eigenen Tag (`npm run --silent changelog -w apps/server -- <version> --tagged "<tags>"`). Normale Pushes auf `master` veröffentlichen nicht. Tags nur setzen und pushen, wenn der User es verlangt.
   - **Sprache der Projektdokumente:** `README.md`, `CHANGELOG.md` und Commit-Messages sind auf Englisch. Die Planungsdateien unter `planning/` bleiben auf Deutsch.

## Pull Requests
- **Label ist Pflicht:** Jeder Pull Request bekommt beim Erstellen mindestens ein passendes Label über `gh pr create --label ...`.
- **Auswahl nach Art der Änderung**, bei gemischten Änderungen mehrere Labels:
  - `bug`: Fehlerbehebung
  - `enhancement`: neue Funktion oder Verbesserung
  - `documentation`: nur Doku-Änderungen
  - `refactor`: Umbau ohne Verhaltensänderung
  - `dependencies`: Updates von Abhängigkeiten
  - `test`: ausschließlich oder hauptsächlich Tests (neue Abdeckung, Reparatur, Umbau); nicht, wenn Tests nur eine Funktion oder einen Bugfix begleiten
  - `chore`: Wartung, Build, CI, Konfiguration
- **Nur vorhandene Labels verwenden:** vorher mit `gh label list` prüfen. Fehlt ein passendes Label, beim User nachfragen, statt eins zu erfinden.
- **Labels lassen sich nicht setzen** (z. B. fehlende Rechte): den Pull Request trotzdem erstellen und es dem User sagen.
