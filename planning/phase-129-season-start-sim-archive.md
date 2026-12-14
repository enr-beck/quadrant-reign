# Phase 129: Startdatum der Season und Archiv der Simulationsläufe

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.98.0) (Backlog D „Falsches Startdatum“, Backlog B „Archiv der Simulationsläufe“, Season-Analyse 2026-12-14)

## Ausgangslage
- **Falsches Startdatum:** In `game.json` der laufenden Season (`7f35e551…`) steht `startedAt` 2026-12-03. Die Season begann aber am 2026-12-11 gegen 19:21 UTC, mit dem Ende von Season 1 und den ersten Einträgen im Angriffsprotokoll. Vermutete Ursache: `startedAt` fehlte, und der Konstruktor von `GameRoom` (`room.ts`) schätzt den Start als jetzt − Tick × Tickdauer. Bei wechselnden Tickzeiten (10 s bis 3600 s) liegt das weit daneben.
- **Simulationsläufe gehen verloren:** `simulate` gibt nur Texttabellen auf der Konsole aus. Die Ergebnisse stehen verstreut in den Statuslogs der Phasen. Alte Versionen neu durchzurechnen (`git checkout v0.xx.0`, 1500 Ticks mit `--special`) dauert lange.

## Ziel & Scope
1. **Startdatum:** Jede neue Partie setzt `startedAt`. Zu prüfen sind Erststart, Season-CLI, Admin-Knopf `restart` und der automatische Start aus Phase 125. Bei Altständen ohne `startedAt` wird der Start aus dem ersten Eintrag im Angriffsprotokoll bzw. dem Ende der vorigen Season abgeleitet und nicht mehr geschätzt. Den Wert der laufenden Season einmalig korrigieren: Server gestoppt, vorher Backup, Skill `server-ops`.
2. **Simulationsarchiv:**
   - `npm run simulate -- --save` schreibt `simulations/v<version>/<datum>_<commit>_<parameter>.json` plus die Textausgabe als `.txt`.
   - Das JSON enthält `meta` (Version, Commit, `dirty`, Datum, alle CLI-Parameter, Seeds, Laufzeit, Node-Version) und `results`. Die Ergebnisse sind dieselben Zahlen wie in den Tabellen: Punkte, Flotte, Siege, Raub, Diagnose und Spezialschiffe je Rasse bzw. Profil.
   - `npm run simulate:compare <a> <b>` zeigt Δ und Δ % und warnt bei abweichenden Parametern.
   - Für 0.97.1 kommt ein Referenzlauf mit festen Standardparametern dazu (z. B. `--ticks 1500 --seeds 3 --special 1`).
   - Der Skill `balance-change` nimmt den Vorher-Lauf künftig aus dem Archiv.
- **Nicht** im Scope: das Balancing aus der Season-Analyse (Kollektiv/Umbriten/Nyxari, Credits-Senke, Punktgewichtung). Es bleibt im Backlog B und nutzt danach das Archiv.

## Entscheidungen
- **Was ins Git kommt** (User, 2026-12-14):
  - **Saubere Läufe** (committeter Code) liegen unter `simulations/v<version>/…` und werden **eingecheckt**. Sie sind klein (wenige KB je Lauf), in jeder Sitzung und auf jedem Rechner verfügbar, aus Statuslogs und CHANGELOG verlinkbar und anhand von Commit und Parametern exakt nachrechenbar.
  - **Läufe mit uncommitteten Änderungen** liegen unter `simulations/wip/…`. Dieser Ordner ist **gitignored**, solche Läufe bleiben also nur lokal: Sie sind nicht nachrechenbar und sollen das Archiv nicht füllen. `compare` funktioniert auch mit diesen Dateien.
  - Läufe auf committetem, aber noch nicht gepushtem Code gelten als sauber; sie kommen mit dem nächsten Push nach GitHub.
- **Zahlen und Text getrennt:** `formatSimulation`, `formatSpecial` und `formatAlliances` rechnen heute die Kennzahlen direkt beim Erzeugen der Textzeilen aus. Neu entsteht zuerst eine reine Datenstruktur `SimulationSummary` (`summarizeSimulation(runs, neutral, peaceful, options)`), und die Formatter erzeugen daraus nur noch den Text. So kommen JSON und Text aus derselben Quelle. Vor dem Umbau hält ein Test die Textausgabe eines kleinen deterministischen Laufs fest (mit `--special` und `--alliances`); sie muss danach Zeichen für Zeichen gleich bleiben.
- **Keine Rohdaten:** Die `RunResult` mit dem kompletten End-Spielstand werden nicht gespeichert, nur die Zusammenfassung.
- **Dateiname:** `<datum>_<commit>_t<ticks>-s<seeds>-ai<n>-p<n>[-special][-alliances][-theft<n>][-diag<n>]`. Schalter erscheinen nur, wenn sie gesetzt sind. Bei gleichem Namen wird die Datei überschrieben (deterministisch, also gleiches Ergebnis).
- **`meta`:** Version aus `package.json`, `git describe --tags`, Commit, `dirty`, Datum, alle Optionen, Laufzeit und Node-Version. Git wird per `execFileSync` abgefragt; die Abfrage wird wie in `seasonCli` als Abhängigkeit übergeben, damit die Tests ohne Git laufen.
- **`simulate:compare <a> <b>`:** `<a>` und `<b>` dürfen eine Datei, ein Versionsordner (dann gilt dessen Referenzlauf) oder `latest` sein. Die Zusammenfassungen werden flach durchlaufen (Pfade wie `races.Kollektiv.ai.points`) und mit a, b, Δ und Δ % ausgegeben. Standardmäßig erscheinen nur Abweichungen ab `--min 5` (in Prozent), mit `--all` alle. Weichen Ticks, Seeds oder Spielerzahlen ab, steht oben eine deutliche Warnung.
- **Referenzlauf:** `npm run simulate:reference` mit festen Parametern (`--ticks 1500 --seeds 3 --special 1 --save`). Ältere Versionen werden nur bei Bedarf in einem Worktree nachgerechnet; das gehört nicht zum Scope.
- **Version:** 0.98.0, die nächste Minor-Version nach dem Tag v0.97.1, weil der Server (`apps/server`) betroffen ist. Die Protokollversion und das Spielstandformat bleiben voraussichtlich gleich: `startedAt` ist schon ein optionales Feld des Server-Stands.

## Arbeitspakete
- [x] Server: `startedAt` bei jeder neuen Partie setzen. Ist schon so (`create`/`restart`, getestet in `room.test.ts`); die Ableitung für Altstände entfällt, siehe Statuslog.
- [x] Live: `startedAt` der laufenden Season korrigieren (2026-12-14, siehe Statuslog)
- [x] Textausgabe eines kleinen Laufs vor dem Umbau festgehalten. Nur als einmaliger Vergleich, nicht als dauerhafter Test, weil jede Balancing-Änderung ihn brechen würde (siehe Statuslog).
- [x] `summarizeSimulation` + Formatter auf die Zusammenfassung umstellen (inkl. Spezialschiffe und Allianzen)
- [x] `--save` (Pfad, Dateiname, `meta`, `wip/` bei uncommitteten Änderungen), `simulations/wip/` in `.gitignore`
- [x] `simulate:compare` und `simulate:reference` (Skripte in `apps/server/package.json` und im Hauptordner)
- [x] Tests: Zusammenfassung eines Mini-Laufs, Dateiname/Parameter-Teil, `meta` mit vorgegebenen Git-Werten, `compare` mit Schwelle und Warnung (`apps/server/test/simulate.test.ts`, ggf. eigene Datei `simulateArchive.test.ts`)
- [x] Referenzlauf 0.97.1 archivieren (32 s, siehe Statuslog)
- [x] Skill `balance-change`: Vorher-Lauf aus dem Archiv
- [x] Version 0.98.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt. Das Balancing aus der Season-Analyse wurde auf Wunsch des Users herausgenommen und bleibt im Backlog.
- 2026-12-14: Umsetzung des Simulationsarchivs festgelegt (siehe Entscheidungen): saubere Läufe werden eingecheckt, `simulations/wip/` bleibt lokal.
- 2026-12-14: **Ursache des Startdatums gefunden (live, nur gelesen):**
  - Season 2 wurde am 2026-12-11 um 19:37:38.567 UTC korrekt neu angelegt; das Journal meldet „Neue Partie angelegt (Seed 298132187, 50 KI-Imperien …)“.
  - Damals lief eine Version vor Phase 88 (Season 1 wurde mit 0.72.0 archiviert), die `startedAt` noch nicht speicherte.
  - Beim Laden am 2026-12-12 um 03:19:53.384 UTC (Tick 1190), vermutlich dem ersten Start mit 0.84.0, hat `GameRoom` den Start geschätzt: 03:19:53.384 − 1190 × 600 s = 2026-12-03 20:59:53.384. Das passt auf die Millisekunde. Die Rechnung nahm `TICK_SECONDS` = 600 aus der Umgebung, die Ticks liefen bis dahin aber deutlich schneller. Seitdem steht der Wert unverändert in allen Backups.
  - **Der heutige Code ist korrekt:** `create` setzt jetzt (Tick 0), `restart` setzt `at`, `snapshot()` schreibt `startedAt` immer, und `room.test.ts` prüft das. Die Schätzung greift nur noch bei Spielständen vor 0.84.0, und auf dem Server gibt es keine mehr.
  - Eine Ableitung aus dem Angriffsprotokoll ist deshalb unnötig. Es bleibt die einmalige Korrektur des Live-Werts auf 2026-12-11T19:37:38.567Z.
- 2026-12-14 21:44 UTC: **Live korrigiert** (mit Freigabe des Users):
  - Ablauf: Server gestoppt, Backup `2026-12-14T21-44-35Z-tick1820`. In `game.json` wurde nur `startedAt` ersetzt; die Datei wurde gegengeprüft (abgesehen von `startedAt` inhaltlich identisch), dann der Server gestartet.
  - Ergebnis: `/health` meldet ok (0.97.0, Tick 1820). Nach dem Neustart steht in `game.json` `startedAt` 2026-12-11T19:37:38.567Z.
- 2026-12-14: **Simulationsarchiv umgesetzt.**
  - `simulateReport.ts`: `summarizeSimulation` rechnet `SimulationSummary` (reine Zahlen, `null` statt NaN, JSON-verlustfrei), `formatSummary` erzeugt daraus den Text. Spezialschiffe nutzen `mergeSpecial`/`formatSpecialMerged`, Allianzen `summarizeAlliances`/`formatAllianceSummary`. Der alte Formatter in `simulateCli.ts` ist entfernt.
  - Textausgabe vorher/nachher Zeichen für Zeichen gleich (`--ticks 200 --seeds 2 --ai 10 --players 1 --bucket 50 --theft 50 --diagnose 50 --special 1 --alliances 1`, `cmp` ohne Unterschied).
  - `simulateArchive.ts`: `--save` und `--reference` (über `splitFlags`), `saveSimulation`, `readGit` (dirty = Änderungen unter `packages/game-core`/`apps/server`), `compare` mit `resolveRun` (Datei, `v<version>` = Referenzlauf, `latest`, `wip`) und `compareRuns` (`--min`, `--all`, Warnung bei anderen Parametern). Skripte `simulate:reference`/`simulate:compare` im Hauptordner und in `apps/server`; `simulations/wip/` in `.gitignore`.
  - Tests: `apps/server/test/simulateArchive.test.ts` (6 Tests). Typecheck grün, Unit-Tests 128 Dateien / 1669 Tests grün.
  - Abweichung vom Plan: Der „Text-Test vor dem Umbau“ ist kein dauerhafter Test, weil er bei jeder Balancing-Änderung brechen würde. Dauerhaft prüft der Test, dass `formatSummary` aus dem gespeicherten JSON denselben Text erzeugt.
- 2026-12-14: **Referenzlauf 0.97.1** mit `npm run simulate:reference` auf `deb1e10` (game-core unverändert seit v0.97.1, also gleich 0.97.1): `simulations/v0.97.1/2026-12-14_deb1e10_t1500-s3-ai20-p2-special.json` (37 KB) + `.txt` (8 KB), Laufzeit 32 s.
- 2026-12-14: Release vorbereitet: Version 0.98.0 (Phasen 129–133), CHANGELOG und Neuigkeiten, Screenshots unverändert; news.test.ts grün.

## Offene Punkte
