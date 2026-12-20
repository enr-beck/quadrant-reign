# Phase 157: Produktivwelten nur nach Freigabe deployen

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Wunsch des Users, 2026-12-20)

## Ausgangslage
Seit Phase 153 laufen drei Welten auf dem Hetzner-Server: Prisma (Port 8787, bisheriger Dienst `quadrant-reign`), Vega und Altair (`quadrant-reign@<id>`, Eröffnung 2027-01-01). Alle Dienste starten aus demselben Symlink `/opt/quadrant-reign/current`; jeder Minor-Tag stellt per `deploy/deploy.sh` alle Welten gleichzeitig um und startet sie neu. Vega und Altair sind die Produktivwelten: Sie sollen nicht jede Version sofort bekommen.

## Ziel & Scope
- Jede Welt hat in `deploy/worlds.json` einen Kanal: `edge` (Prisma) bekommt jeden Minor-Tag automatisch, `stable` (Vega, Altair) nur nach manueller Freigabe.
- Eigener Release-Symlink je Welt, damit stable-Welten auf einem älteren Release bleiben können; Backup, Health-Prüfung und Rollback nur für die umgestellten Welten.
- Freigabe per `gh workflow run deploy-server.yml -f target=stable [-f tag=v…]` (ohne Tag: neuester Versions-Tag); `target=all` für alle Welten, ältere Tags zum Zurückgehen.
- Schutz vor einer Weboberfläche, die nicht zu einer stable-Welt passt (siehe Entscheidungen).
- **Nicht** im Scope: eigene Weboberfläche je Welt (Weg 2: `/w/<id>/` mit eigenem Build, Umbau von `deploy-web.sh`, Caddy und Weltauswahl). Erst nötig, wenn stable-Welten auch über Protokoll- oder Regeländerungen hinweg zurückbleiben sollen.

## Entscheidungen
- **Weg 1 (User, 2026-12-20):** gemeinsame Weboberfläche bleibt, nur die Spielserver werden je Welt getrennt deployt.
- **Kanal in `worlds.json`:** Feld `channel` (`edge` | `stable`, Vorgabe `edge`), geprüft von `parseWorlds` (Tippfehler fallen im Unit-Test auf); gelesen nur vom Deploy-Skript.
- **Symlinks:** `quadrant-reign` läuft weiter aus `/opt/quadrant-reign/current`, `quadrant-reign@<id>` aus `/opt/quadrant-reign/worlds/<id>/current`. `setup-server.sh` legt den Link beim ersten Lauf auf das gerade laufende Release; `deploy.sh` erkennt an der Unit-Datei, ob der Server schon umgestellt ist, und bewegt bis dahin alle Welten gemeinsam (mit Warnung).
- **Tag-Push = edge:** `v*.*.0` deployt nur edge-Welten. Patch-Tags deployen wie bisher keine Welt, ein manueller Lauf kann sie deployen (z. B. Bugfix für Vega/Altair).
- **Protokoll-Schutz:** Es gibt nur eine Weboberfläche (neuester Tag). Ändert ein edge-Deploy `PROTOCOL_VERSION`, würden stable-Welten auf dem alten Protokoll alle Spieler aussperren; sie werden deshalb automatisch mitgenommen (`::warning::`). Sonstige Unterschiede in `packages/game-core/src` (der Client rechnet Kosten und Regeln selbst, 128 Dateien in `apps/web` importieren `game-core`) erzeugen nur eine Warnung: Die stable-Welt nutzt dann andere Werte, als die Oberfläche anzeigt.
- **Deploy-Skript aus dem Workflow-Stand:** Ein manueller Lauf mit älterem Tag nimmt `deploy/deploy.sh` aus dem Stand des Workflows, nicht aus dem Tag (ältere Skripte kennen kein Ziel und würden alle Welten umstellen). Tags vor 0.111.0 haben in `worlds.json` keinen Kanal; `target=stable` bricht dann vor dem Umschalten ab („no installed world has channel stable“).
- **E2E-Gate:** bekommt den Commit des gewählten Tags (`workflow_call`-Input `sha`), gilt also auch für manuelle Läufe.
- **Umgebungen:** `game-server` (edge) und `game-server-stable` (stable, all); in `game-server-stable` lassen sich in den Repository-Einstellungen Freigaben („Required reviewers“) einrichten. Secrets liegen auf Repository-Ebene, gelten also für beide.
- **Aufräumen:** die 3 neuesten Releases plus jedes Release, auf das noch ein Welt-Link zeigt.
- **`WORLDS_FILE`** zeigt weiter auf `/opt/quadrant-reign/current/deploy/worlds.json` (edge): Alle Welten zeigen dieselbe Weltliste.
- **Version:** in die offene Version 0.111.0 eingearbeitet (noch nicht getaggt); Protokollversion bleibt.

## Arbeitspakete
- [x] `deploy/worlds.json`: `channel` (Vega, Altair stable; Prisma edge); `apps/server/src/worlds.ts` prüft das Feld, Unit-Tests in `test/worlds.test.ts`
- [x] `deploy/deploy.sh`: Ziel `edge|stable|all`, Link je Welt, Protokoll-Schutz, game-core-Warnung, Rollback je Link, Versionsübersicht aller Welten, Aufräumen mit genutzten Releases
- [x] `deploy/test-deploy.sh`: Trockenlauf mit Attrappen für sudo/systemctl/curl/npm (braucht echte Symlinks, unter Git Bash übersprungen), in `ci.yml` eingebunden (`deploy/**` in den `paths`)
- [x] `deploy/setup-server.sh`: Ordner `/opt/quadrant-reign/worlds/<id>`, erster Link auf das laufende Release, Unit-Vorlage `quadrant-reign@` aus dem Welt-Link, Backup-/Season-Befehl mit `--world` im Release der Welt
- [x] `.github/workflows/deploy-server.yml`: Job `resolve` (Tag, Commit, Ziel), Inputs `target`/`tag`, Gate mit Commit, Umgebung je Ziel, Skript aus dem Workflow-Stand
- [x] `.github/workflows/e2e-gate.yml`: `workflow_call`-Input `sha`
- [x] README (Deployment), Skill `server-ops`
- [x] CHANGELOG 0.111.0
- [x] CI auf GitHub: `test-deploy.sh` grün (Lauf 50693290630 für 00a4893, alle Prüfungen ok); erwartete Warnungen werden seitdem ohne `::warning::` ausgegeben, damit GitHub sie nicht als Annotation am CI-Lauf zeigt
- [ ] Nach dem Deploy von 0.111.0: `setup-server.sh` einmal als root auf dem Server (siehe Offene Punkte)
- [x] Entscheidung des Users (2026-12-21): Vorschläge 1 + 2. `deploy/promote-check.mjs` (Bericht: Versionen aller Welten über `/health`, Protokoll, geänderte game-core-/Server-Dateien, CHANGELOG dazwischen, `verdict:`), Skill `/promote` (`.claude/skills/promote/SKILL.md`), Release-Skill fragt nach jedem Tag (Schritt 1a in „Nach dem Tag“)

## Vorschläge: Wie wird beim Release entschieden, ob Vega/Altair die Version bekommen?
Grundlage ist bei allen der manuelle Lauf `gh workflow run deploy-server.yml -f target=stable [-f tag=…]`.
1. **Frage im Release-Skill:** Nach dem Tag-Push fragt `/release`: „Auch auf Vega/Altair?“ und zeigt dazu, ob sich `PROTOCOL_VERSION` oder `packages/game-core` seit der Version der Produktivwelten geändert hat (aus `/w/vega/health`). Bei Ja startet er nach grünem edge-Deploy den stable-Lauf. Vorteil: keine Version wird vergessen, die Entscheidung fällt mit Kontext.
2. **Eigener Skill `/promote` (bzw. „auf live deployen“):** jederzeit aufrufbar; liest die laufenden Versionen aller Welten über `/health`, ermittelt den neuesten Tag, zeigt die CHANGELOG-Abschnitte dazwischen und die Warnungen (Protokoll, game-core), fragt nach Bestätigung und startet den Lauf, danach Kontrolle über `/health`. Vorteil: Freigabe unabhängig vom Release, z. B. nach ein paar Tagen auf Prisma.
3. **Freigabe in GitHub (Environment-Regel):** `game-server-stable` mit „Required reviewers“; der Tag-Push startet zusätzlich einen stable-Job, der wartet, bis er in GitHub (oder per `gh`) genehmigt oder abgelehnt wird. Vorteil: Entscheidung auch vom Handy, ohne Claude. Nachteil: offene Läufe sammeln sich, wenn man nichts tut.
4. **Eigener Tag-Typ** `stable-v0.112.0`: Push dieses Tags deployt auf stable. Nachvollziehbar in der Git-Historie, aber mehr Tags.
Empfehlung: 1 + 2 (dieselbe Prüflogik, im Skill einmal beschrieben). **Umgesetzt (User, 2026-12-21).**

## Statuslog
- 2026-12-20: Phase angelegt; Umsetzung Weg 1. Typecheck grün, `npm test` 146 Dateien / 1956 Tests grün (inkl. `worlds.test.ts`, `news.test.ts`); `bash -n` für `deploy.sh`, `setup-server.sh`, `test-deploy.sh` ok; `test-deploy.sh` lokal übersprungen (keine Symlinks unter Git Bash).
- 2026-12-21: e38005b gepusht; CI für 00a4893 (enthält e38005b) grün, `test-deploy.sh` alle Prüfungen ok. `promote-check.mjs` gegen den Live-Server: alle Welten 0.110.0, Protokoll 56, `verdict: promote` (zu v0.110.2); mit `--tag v0.105.0` `verdict: rollback`. Skills `/promote` und Release-Frage angelegt.

## Offene Punkte
- **Server-Umstellung:** Nach dem nächsten Server-Deploy `deploy/setup-server.sh` als root erneut ausführen (siehe `planning/learnings.md`, „Neue Befehle in setup-server.sh“): Erst dann laufen Vega und Altair aus eigenen Links. Bis dahin warnt `deploy.sh` und bewegt alle Welten gemeinsam.
- Workflow-Syntax konnte lokal nicht geprüft werden (kein YAML-Parser); nach dem Push mit `gh workflow view deploy-server.yml` bzw. einem Lauf prüfen.
