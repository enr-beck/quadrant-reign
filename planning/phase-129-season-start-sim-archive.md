# Phase 129: Startdatum der Season und Archiv der Simulationsläufe

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog D „Falsches Startdatum“, Backlog B „Archiv der Simulationsläufe“, Season-Analyse 2026-12-14)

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
- [ ] Server: `startedAt` bei jeder neuen Partie setzen, Ableitung für Altstände in `room.ts` (+ Tests in `apps/server/test/`)
- [ ] Live: `startedAt` der laufenden Season korrigieren (Backup, Server stoppen, Skill `server-ops`)
- [ ] Test, der die Textausgabe eines kleinen Laufs festhält (vor dem Umbau)
- [ ] `summarizeSimulation` + Formatter auf die Zusammenfassung umstellen (inkl. Spezialschiffe und Allianzen)
- [ ] `--save` (Pfad, Dateiname, `meta`, `wip/` bei uncommitteten Änderungen), `simulations/wip/` in `.gitignore`
- [ ] `simulate:compare` und `simulate:reference` (Skripte in `apps/server/package.json` und im Hauptordner)
- [ ] Tests: Zusammenfassung eines Mini-Laufs, Dateiname/Parameter-Teil, `meta` mit vorgegebenen Git-Werten, `compare` mit Schwelle und Warnung (`apps/server/test/simulate.test.ts`, ggf. eigene Datei `simulateArchive.test.ts`)
- [ ] Referenzlauf 0.97.1 archivieren (Laufzeit messen und hier notieren)
- [ ] Skill `balance-change`: Vorher-Lauf aus dem Archiv
- [ ] Version 0.98.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt. Das Balancing aus der Season-Analyse wurde auf Wunsch des Users herausgenommen und bleibt im Backlog.
- 2026-12-14: Umsetzung des Simulationsarchivs festgelegt (siehe Entscheidungen): saubere Läufe werden eingecheckt, `simulations/wip/` bleibt lokal.

## Offene Punkte
- Wie wurde Season 2 gestartet (Season-CLI vor Phase 125)? Das klärt, wo `startedAt` verloren ging.
