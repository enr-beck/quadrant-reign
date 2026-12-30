---
name: release
description: Bump the Quadrant Reign version (next minor 0.<n+1>.0 or patch 0.<n>.<m+1>, numbered without gaps) and update every place that must match - all package.json files, package-lock.json, CHANGELOG.md, apps/web/src/news.ts and newsEntries in i18n/de|en/newsEntries.ts, refresh the screenshots shown in the guide and help (npm run screenshots, check what changed) - then verify with news.test.ts. Use when a phase or a fix is finished and needs a version, or when the user says "release", "Version erhöhen", "Changelog", "Neuigkeiten".
argument-hint: "[minor|patch] [Kurzbeschreibung]"
---

# Release: Version, Changelog und Neuigkeiten

Argumente: `$ARGUMENTS` (z. B. `patch` oder `minor 45`). Fehlt die Art, entscheide nach CLAUDE.md:
- **Minor `0.<n+1>.0`**: größere Änderung oder alles, was den Server betrifft (`apps/server`, Protokoll in `game-core/src/protocol.ts`, Spielstand-Format). `<n>` ist die Minor-Nummer der aktuellen Version, **nicht** die Phasennummer: Versionen sind lückenlos (User, 2026-12-11; bis 0.71.1 waren beide gleich).
- **Patch `0.<n>.<m+1>`**: kleine reine Client-Änderung oder kleiner Bugfix.

Prüfe bei Unsicherheit mit `git diff --stat` bzw. `git log`, was seit der letzten Version geändert wurde.

## Zuerst: Ist die aktuelle Version schon veröffentlicht?

Eine neue Version (Minor **und** Patch) gibt es nur, wenn die aktuelle Version aus `package.json` bereits veröffentlicht ist, also ihr Tag existiert:

```bash
git fetch --tags --quiet; v=$(node -p "require('./package.json').version"); git tag -l "v$v"
```

- **Tag vorhanden** → neue Version wie unten (Schritte 1–8).
- **Kein Tag** → es gibt eine **offene Version**. Keine neue Nummer, stattdessen die Änderungen in die offene Version einarbeiten:
  - `package.json`-Dateien und `package-lock.json` bleiben unverändert.
  - Den vorhandenen Abschnitt der offenen Version in `CHANGELOG.md` ergänzen (passende `### Added/Changed/Fixed`-Listen erweitern, nicht doppelt anlegen).
  - Den vorhandenen Eintrag in `newsEntries` (`i18n/de/newsEntries.ts`/`i18n/en/newsEntries.ts`) ergänzen; den Titel bei Bedarf so anpassen, dass er alle Inhalte abdeckt. Reihenfolge `added` → `changed` → `fixed` beibehalten.
  - `published` in `news.ts` auf die aktuelle Zeit setzen und das Datum im CHANGELOG-Abschnitt passend nachziehen.
  - Bei einer neuen Phase: In deren Phasen-Datei und in der Tabelle in `plan.md` die offene Version eintragen (z. B. „Version 0.72.0“).
  - Danach Schritte 6–8 (Schritt 6, die Screenshots, gehört immer dazu).

## Schritte

1. **Aktuelle Version** aus `package.json` lesen, neue Version bestimmen (nur wenn ihr Tag existiert, siehe oben).
2. **Version in allen vier `package.json`** setzen: `package.json`, `packages/game-core/package.json`, `apps/web/package.json`, `apps/server/package.json`. Danach im Wurzelverzeichnis `npm install` (nie `npm install -w ...`), damit `package-lock.json` folgt.
3. **`CHANGELOG.md`** (Englisch, Keep a Changelog): neuen Abschnitt `## [x.y.z] - YYYY-MM-DD` ganz oben über dem bisherigen neuesten einfügen (Datei ist groß: nur die ersten ~15 Zeilen mit `limit` lesen, dann per Edit einfügen), mit `### Added` / `### Changed` / `### Fixed` nach Bedarf. Ausführlich und technisch (Aktionen, Validierungsgründe, Protokollversion, neue Felder), Stil wie die vorhandenen Einträge. Das Datum muss zum Datum von `published` in `news.ts` passen (Zeitzone beachten).
4. **`apps/web/src/news.ts`**: `{ version: 'x.y.z', published: '<ISO-Zeit mit +01:00>' }` als erstes Element von `NEWS`. `published` muss später als der bisher neueste Eintrag sein. Aktuelle Zeit z. B. per `date -Iseconds` (Git Bash).
5. **`newsEntries` in `apps/web/src/i18n/de/newsEntries.ts` und `en/newsEntries.ts`**: neuen Eintrag ganz oben (nur die ersten ~15 Zeilen lesen):
   ```ts
   'x.y.z': {
     title: 'Kurzer Titel',
     items: [
       added('…'),
       changed('…'),
       fixed('…'),
     ],
   },
   ```
   - Reihenfolge immer `added` → `changed` → `fixed`; dieselben Arten in derselben Reihenfolge in beiden Sprachen.
   - Text für **Spieler**: kurz, ohne Code-Begriffe, Du-Form im Deutschen; Text nicht mit „Neu:“/„Fixed:“ o. ä. beginnen.
6. **Screenshots von Anleitung und Hilfe – bei jedem Release Pflicht** (User, 2026-12-13): bei jeder neuen Version, beim Einarbeiten in eine offene Version und noch einmal vor jedem Tag. Die Bilder in `docs/screenshots/de|en` (WebP, nie PNG) zeigen die Anleitung „So wird gespielt“, die Hilfe (Link zur Anleitung, Bild `11-help`) und das README.
   1. `npm run screenshots` im Wurzelverzeichnis ausführen (Playwright, Desktop + Pixel 7, Deutsch und Englisch, ~20 s). Läuft `npm run dev`, vorher beenden. Schlägt das Skript fehl, `apps/web/screenshots/*.ts` anpassen (z. B. geänderte Beschriftungen, neue Ladezustände).
   2. Geänderte Bilder ermitteln: `git status --short docs/screenshots docs/website`. Die WebP-Kodierung ist deterministisch, und `Math.random` ist in der Seite fest vorgegeben (Fixture `test` in `screenshots/load.ts`, sonst würfelt der Startbildschirm jedes Mal ein anderes Wappen): Unveränderte Ansichten ergeben exakt dieselbe Datei, jeder Eintrag in der Liste ist also eine echte Änderung der Darstellung. Neue Screenshot-Dateien importieren `test` deshalb aus `./load`, nicht aus `@playwright/test`.
   3. **Plausibilität prüfen**, bevor committet wird – Größen alt/neu vergleichen:
      ```bash
      for f in $(git diff --name-only -- docs/screenshots); do echo "$f $(git cat-file -s HEAD:$f) -> $(stat -c %s $f)"; done
      ```
      Schrumpft ein Bild stark (unter etwa die Hälfte), ist es fast immer leer oder unvollständig fotografiert (Beispiel 0.90.1: nachgeladene Ansichten waren beim Foto noch nicht gerendert; `openTab` in `screenshots/load.ts` wartet seitdem auf `main .view[data-view=…]`). Diese Bilder und eine kleine Auswahl der übrigen geänderten ansehen (je Sprache höchstens zwei); bewusst kleinere Bilder (weniger Inhalt in der Ansicht) im Abschluss kurz begründen.
   4. Nichts geändert → im Abschluss „Screenshots aktuell“ melden. Sonst die geänderten Bilder (und ggf. Skriptanpassungen) mit `git add docs/screenshots docs/website apps/web/screenshots` stagen und mit committen: bei einer neuen Version im Release-Commit, sonst als eigener Commit `Refresh documentation screenshots (<version>)`.
6a. **Hilfe und Spielanleitung auf Aktualität prüfen – wenn fällig** (User, 2026-12-15): `grep -n "^Fällig" planning/docs-review.md`. Erreicht die neue Version die fällige Version (oder hat die Version Bedienung/Ansichten/Regeln deutlich umgebaut), vor dem Release die Checkliste in `planning/docs-review.md` abarbeiten und dort eintragen; `apps/web/test/docs-review.test.ts` schlägt sonst fehl. Nicht fällig → im Abschluss „Hilfe-Prüfung fällig mit <Version>“ melden.
7. **Planung**: Bei Minor-Version Statuslog/Stand in `planning/phase-<nr>-*.md` (dreistellige Nummer, z. B. `phase-101-*.md`) und die Zeile in der Phasen-Tabelle von `planning/plan.md` aktualisieren (Version, abgeschlossen).
8. **Prüfen**: `npx vitest run apps/web/test/news.test.ts` (aus dem Wurzelverzeichnis bzw. `-w apps/web`), danach `npm run typecheck`. Bei Fehlern korrigieren, bis alles grün ist.

## Nicht tun
- **Keine Tags** setzen oder pushen (`v0.x.y` löst Deployment der Weboberfläche (bei Minor-Tags auch des Spielservers) auf Hetzner und ein GitHub-Release mit dem CHANGELOG-Abschnitt aus) – nur wenn der User es ausdrücklich verlangt, und erst, wenn der E2E-Lauf auf GitHub für den Commit (bzw. den letzten E2E-relevanten Commit davor) grün ist und alle drei Projekte enthielt, also kein Teillauf mit `[e2e: …]` in der Commit-Message war (`gh run list --workflow=e2e.yml --limit 3`; sonst `gh workflow run e2e.yml`). Vorher Screenshots und Titel der Neuigkeit prüfen (Abschnitt „Vor dem Tag“).
- Nicht committen, außer der User verlangt es.

## Vor dem Tag: Screenshots und Titel der Neuigkeit prüfen
Zuerst Schritt 6 (Screenshots) auf dem zu taggenden Stand ausführen. Geänderte Bilder committen und pushen. Screenshots lösen keinen E2E-Lauf aus: Getaggt werden darf, sobald der letzte Code-Commit davor einen vollen grünen E2E-Lauf hat (`e2e-gate.yml` prüft das, Commits danach dürfen nur Dateien außerhalb der `paths` von `e2e.yml` ändern).

In eine offene Version kommen oft noch viele Änderungen nach dem ersten Eintrag; der Titel beschreibt dann nur noch den Anfang. Deshalb vor jedem Tag (bzw. wenn der User „Release“/Veröffentlichen verlangt):
1. Den Titel der Version in `i18n/de/newsEntries.ts` und `en/newsEntries.ts` mit allen `items` des Eintrags und `git log --oneline v<letzter Tag>..HEAD` vergleichen.
2. Deckt er die Inhalte nicht mehr ab, die Spieler am deutlichsten bemerken, dem User 2–3 kurze Titelvorschläge (de/en) mit Empfehlung nennen und erst nach seiner Wahl in beiden Sprachen ändern; passt er noch, das kurz bestätigen.
3. Danach `news.test.ts` laufen lassen und die Änderung committen, bevor getaggt wird.

## Nach dem Tag (nur wenn der User das Veröffentlichen verlangt hat)
1. **Workflows abwarten**: Release, Deploy web, Pages (nur Umzugsseite) und bei Minor-Tags Deploy server (`gh run list --limit 5`, dann `gh run watch <id> --exit-status`); danach `curl -s https://quadrant-reign.softcapgames.com/version.json` → neue Version, bei Minor-Tags zusätzlich `curl -s https://quadrant-reign.softcapgames.com/health` → neue Version (das ist Prisma; Vega und Altair bekommen Minor-Tags seit Phase 157 nicht automatisch). `/version.json` ist die Übersicht; jede Welt hat ihre eigene unter `/w/<id>/version.json` (Phase 165): Prisma muss nach jedem Tag die neue zeigen, Vega und Altair behalten ihre bis `/promote`.
1a. **Produktivwelten Vega/Altair – immer fragen** (User, 2026-12-21): `node deploy/promote-check.mjs` ausführen (nach dem edge-Deploy bei Minor-Tags, bei Patch-Tags sofort) und nach `verdict:` handeln:
   - Protokolländerung (Minor-Tag), nur solange eine stable-Welt noch keine eigene Oberfläche hat (`verdict: protocol-differs`): Der Tag-Lauf von `deploy-server.yml` hat einen Job `stable-follow`, der auf die Freigabe des Users wartet (Umgebung `game-server-stable`). Nicht fragen, sondern dem User den Link des Laufs nennen („Review deployments“; ohne Freigabe kommen die Spieler von Vega/Altair nicht hinein); nie selbst freigeben. Nach der Freigabe den Lauf bis zum Ende verfolgen und Schritt 4 von `promote` ausführen.
   - `up-to-date`: Die Welten laufen schon darauf – nur melden.
   - `promote`/`protocol-differs`: per `AskUserQuestion` fragen, z. B. „v0.112.0 auch auf Vega und Altair deployen?“ mit kurzem Befund (laufende Version, Protokoll, Zahl geänderter game-core-/Server-Dateien) und den Optionen „Jetzt deployen“, „Später (/promote)“, „Nein, auf dieser Version bleiben“. Bei `protocol-differs` „Jetzt“ als empfohlen markieren.
   - Bei „Jetzt“ die Schritte 3 und 4 des Skills `promote` ausführen (Lauf starten, verfolgen, kontrollieren); bei „Später“ im Abschluss auf `/promote` hinweisen.
2. **Offene Punkte aller enthaltenen Phasen prüfen**: Die Version kann mehrere Phasen enthalten (Phasen-Tabelle in `planning/plan.md`, Spalte „Version“). Für jede Phase den Abschnitt lesen: `sed -n '/^## Offene Punkte/,/^## /p' planning/phase-<nnn>-*.md`. Schritte, die „nach dem Deployment“ fällig sind (z. B. Befehle auf dem Live-Server wie `quadrant-reign-season drop-reports`), ausführen (Skill `server-ops`; Dienst nur stoppen, wenn der Punkt es verlangt, danach `/health` prüfen) und in der Phasen-Datei als erledigt mit Ergebnis vermerken. Später fällige Punkte (z. B. „in 48 Stunden prüfen“) dem User mit Datum nennen.
3. **Planung**: Statuslog-Zeile mit Commit, Tag, Workflow-Ergebnis, `/health` und der Entscheidung zu Vega/Altair (freigegeben / später / nein) in die Phasen-Datei, committen und pushen (`Planning: phase <nr> released as v<version>`). Commit-Messages auf Englisch, Format wie `Phase 44: <summary> (0.44.0)` bzw. `<summary> (0.44.1)`, direkt auf `master`.

## Abschluss
Kurz melden: alte → neue Version (bzw. „in offene Version x.y.z eingearbeitet“), Titel der Neuigkeit (de), Testergebnis und Screenshots (welche geändert bzw. „aktuell“).
