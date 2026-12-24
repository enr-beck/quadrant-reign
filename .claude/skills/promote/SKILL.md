---
name: promote
description: Release a Quadrant Reign version to the live (stable) worlds Vega and Altair - show which version every world runs, what changed since (protocol, game-core, CHANGELOG), ask for confirmation, start deploy-server.yml with target stable, watch it and check /health. Also for going back to an older tag. Use when the user says "promote", "auf live deployen", "auf Vega/Altair", "Produktivwelten aktualisieren", or after a release when the user wants the version on the live worlds.
argument-hint: "[v0.<n>.<m>]  (ohne: neuester Versions-Tag)"
---

# Version auf die Produktivwelten bringen (Phase 157)

Argument: `$ARGUMENTS` = optional ein Versions-Tag; ohne Argument der neueste Tag. Hintergrund: Minor-Tags deployen nur die edge-Welt Prisma; Vega und Altair (`"channel": "stable"` in `deploy/worlds.json`) bekommen eine Version nur über diesen Ablauf (README, „Automatic deployment“).

## 1. Stand ermitteln
```bash
node deploy/promote-check.mjs [--tag <tag>]
```
Liest `/health` aller Welten und Git (holt Tags), ändert nichts. Die Ausgabe dem User kompakt zeigen (Tabelle der Welten, Unterschiede, CHANGELOG-Einträge; bei langen Listen nur die Versionen mit je 1–2 wichtigen Punkten). Nach der letzten Zeile `verdict:` richten:
- `up-to-date`: nichts zu tun, melden und aufhören.
- `promote`: normaler Fall, weiter mit 2.
- `protocol-differs`: Das Protokoll ändert sich **und** eine stable-Welt hat noch keine eigene Oberfläche (Spalte `web` passt nicht zu `version`, nur vor ihrem ersten Deploy mit Phase 165); meist sind ihre Spieler gerade ausgesperrt. Dringend empfehlen, nicht nur anbieten. Mit eigener Oberfläche ist ein anderes Protokoll kein Problem (`promote`).
- `rollback`: Der Tag ist älter als die laufende Version. Nur auf ausdrücklichen Wunsch; die Oberfläche der Welt geht mit zurück (vor 0.113.0 ohne eigene Weltauswahl unter `/`). Warnen, dass ein älterer Spielstand-Code mit dem neueren Spielstand nicht immer zurechtkommt (CHANGELOG der übersprungenen Versionen auf Spielstand-Änderungen prüfen).
- `unknown`: Welt nicht erreichbar oder Version ohne Tag; Ursache nennen (Skill `server-ops`), nicht deployen.

Jede Welt bekommt Server und Oberfläche derselben Version zusammen (Phase 165) und darf auf ihrer eigenen Version samt Protokoll bleiben. Will der User nur eine Welt umstellen: `target=<id>` statt `stable` (Schritt 3).

Zusätzlich prüfen und nennen:
- Läuft der Tag schon auf Prisma und wie lange (Zeile `edge … since`)? Weniger als etwa ein Tag Laufzeit auf Prisma: darauf hinweisen (Freigabe ist trotzdem Sache des Users).
- Patch-Tags laufen nie automatisch auf Prisma: Ein Patch mit Server-Änderung (`server: N file(s)`) war dort also noch nicht im Einsatz.
- Ein Deploy startet die Welten neu: Verbundene Spieler verlieren kurz die Verbindung (Client verbindet sich neu, Spielstand wird vorher gesichert).

## 2. Bestätigung
Immer per `AskUserQuestion` fragen, nie ohne ausdrückliches Ja deployen (betrifft die Live-Spieler). Frage eigenständig formulieren, z. B. „v0.112.0 jetzt auf Vega und Altair deployen (laufen auf 0.111.0, Protokoll gleich, 12 game-core-Dateien geändert)?“ mit den Optionen „Jetzt deployen“, „Später“, ggf. „Anderen Tag wählen“.

## 3. Deploy starten und verfolgen
```bash
gh workflow run deploy-server.yml -f target=stable -f ref=<tag>   # oder target=vega bzw. altair für eine einzelne Welt
sleep 5; gh run list --workflow=deploy-server.yml --event=workflow_dispatch --limit 1 --json databaseId,status,createdAt
gh run watch <id> --exit-status 2>&1 | tail -15
```
Die Run-ID muss nicht leer und der Lauf frisch sein (`createdAt` gerade eben).

**Freigabe in GitHub (seit 2026-12-21):** Die Umgebung `game-server-stable` verlangt eine Freigabe durch den User. Nach dem E2E-Gate wartet der Job `deploy` (`gh run view <id> --json jobs -q '.jobs[] | .name + " " + .status'` zeigt `waiting`). Dem User den Link des Laufs nennen (Actions → Lauf → „Review deployments“, auch in der GitHub-App) und auf die Freigabe warten (`gh run watch`). Wurde ein `stable-follow` eines Tag-Laufs abgelehnt, ist der kürzeste Weg für den User „Re-run jobs → Re-run failed jobs“ in diesem Lauf (gleicher Tag, wieder mit Freigabe); erprobt 2026-12-22. **Nie selbst freigeben** (kein `gh api …/pending_deployments`), auch nicht nach dem Ja in Schritt 2: Die Freigabe ist die Bestätigung des Users außerhalb von Claude.

Das E2E-Gate kann bis 30 min auf einen laufenden E2E warten; bricht es ab (kein voller grüner Lauf für den Commit des Tags), dem User den Hinweis aus dem Log nennen (`gh run view <id> --log-failed | tail -30`), nicht selbst `e2e.yml` starten, ohne zu fragen.

Scheitert der Deploy, hat `deploy.sh` die Welten schon auf ihr vorheriges Release zurückgestellt: Log zeigen (`gh run view <id> --log-failed | grep -E "::|healthy|Roll" | tail -20`) und mit `server-ops` weiter untersuchen.

## 4. Kontrolle
```bash
node deploy/promote-check.mjs --tag <tag> | head -6
```
Vega und Altair müssen die neue Version mit Status `ok` zeigen, in den Spalten `version` (Server) und `web` (Oberfläche unter `/w/<id>/`) (vor der Weltöffnung kann eine Welt bis Version 0.110.x `stalled` melden, ab 0.111.0 nicht mehr). Warnungen aus dem Deploy-Log (`gh run view <id> --log | grep "::warning::"`) dem User nennen, besonders „still runs every world from …“: Dann ist `setup-server.sh` auf dem Server noch nicht neu gelaufen, und alle Welten wurden gemeinsam umgestellt (Phase 157); „has no web folder“ heißt dasselbe für die Oberfläche (Phase 165).

## Abschluss
Kurz melden: Tag, Welten alt → neu, Ergebnis des Laufs (Link), Warnungen. Bei der zugehörigen Phase (Version in `planning/plan.md`) eine Statuslog-Zeile „auf Vega/Altair freigegeben“ mit Datum ergänzen, committen und pushen (`Planning: v<version> released to the live worlds`), nur die eigene Datei stagen.

## Nicht tun
- Nicht per SSH Symlinks umbiegen, wenn der Workflow geht (README, „Automatic deployment“; Notfall: Skill `server-ops`).
- Keine Tags setzen (das macht `/release` auf Wunsch).
- `target=all` nur, wenn der User ausdrücklich auch Prisma meint.
