---
name: release
description: Bump the Quadrant Reign version (next minor 0.<n+1>.0 or patch 0.<n>.<m+1>, numbered without gaps) and update every place that must match - all package.json files, package-lock.json, CHANGELOG.md, apps/web/src/news.ts and newsEntries in i18n/de|en/newsEntries.ts - then verify with news.test.ts. Use when a phase or a fix is finished and needs a version, or when the user says "release", "Version erhöhen", "Changelog", "Neuigkeiten".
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
  - Danach Schritte 6–8.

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
6. **Screenshots der Anleitung**: Haben sich seit dem letzten Lauf Ansichten sichtbar geändert (Navigation, Panels, Texte), `npm run screenshots` ausführen (schreibt `docs/screenshots/de|en` als WebP, nie PNG; die Anleitung „So wird gespielt“ zeigt sie). Schlägt das Skript fehl, `apps/web/screenshots/*.ts` anpassen. Eine Auswahl der Bilder ansehen und mit committen.
7. **Planung**: Bei Minor-Version Statuslog/Stand in `planning/phase-<nr>-*.md` (dreistellige Nummer, z. B. `phase-101-*.md`) und die Zeile in der Phasen-Tabelle von `planning/plan.md` aktualisieren (Version, abgeschlossen).
8. **Prüfen**: `npx vitest run apps/web/test/news.test.ts` (aus dem Wurzelverzeichnis bzw. `-w apps/web`), danach `npm run typecheck`. Bei Fehlern korrigieren, bis alles grün ist.

## Nicht tun
- **Keine Tags** setzen oder pushen (`v0.x.y` löst Deployment auf GitHub Pages bzw. Hetzner und ein GitHub-Release mit dem CHANGELOG-Abschnitt aus) – nur wenn der User es ausdrücklich verlangt, und erst, wenn der E2E-Lauf auf GitHub für den Commit grün ist und alle drei Projekte enthielt, also kein Teillauf mit `[e2e: …]` in der Commit-Message war (`gh run list --workflow=e2e.yml --limit 3`; sonst `gh workflow run e2e.yml`). Vorher den Titel der Neuigkeit prüfen (Abschnitt „Vor dem Tag“).
- Nicht committen, außer der User verlangt es.

## Vor dem Tag: Titel der Neuigkeit prüfen
In eine offene Version kommen oft noch viele Änderungen nach dem ersten Eintrag; der Titel beschreibt dann nur noch den Anfang. Deshalb vor jedem Tag (bzw. wenn der User „Release“/Veröffentlichen verlangt):
1. Den Titel der Version in `i18n/de/newsEntries.ts` und `en/newsEntries.ts` mit allen `items` des Eintrags und `git log --oneline v<letzter Tag>..HEAD` vergleichen.
2. Deckt er die Inhalte nicht mehr ab, die Spieler am deutlichsten bemerken, dem User 2–3 kurze Titelvorschläge (de/en) mit Empfehlung nennen und erst nach seiner Wahl in beiden Sprachen ändern; passt er noch, das kurz bestätigen.
3. Danach `news.test.ts` laufen lassen und die Änderung committen, bevor getaggt wird.

## Nach dem Tag (nur wenn der User das Veröffentlichen verlangt hat)
1. **Workflows abwarten**: Release, Pages und bei Minor-Tags Deploy server (`gh run list --limit 5`, dann `gh run watch <id> --exit-status`); bei Minor-Tags `curl -s https://5-222-85-223.sslip.io/health` → neue Version.
2. **Offene Punkte aller enthaltenen Phasen prüfen**: Die Version kann mehrere Phasen enthalten (Phasen-Tabelle in `planning/plan.md`, Spalte „Version“). Für jede Phase den Abschnitt lesen: `sed -n '/^## Offene Punkte/,/^## /p' planning/phase-<nnn>-*.md`. Schritte, die „nach dem Deployment“ fällig sind (z. B. Befehle auf dem Live-Server wie `quadrant-reign-season drop-reports`), ausführen (Skill `server-ops`; Dienst nur stoppen, wenn der Punkt es verlangt, danach `/health` prüfen) und in der Phasen-Datei als erledigt mit Ergebnis vermerken. Später fällige Punkte (z. B. „in 48 Stunden prüfen“) dem User mit Datum nennen.
3. **Planung**: Statuslog-Zeile mit Commit, Tag, Workflow-Ergebnis und `/health` in die Phasen-Datei, committen und pushen (`Planning: phase <nr> released as v<version>`). Commit-Messages auf Englisch, Format wie `Phase 44: <summary> (0.44.0)` bzw. `<summary> (0.44.1)`, direkt auf `master`.

## Abschluss
Kurz melden: alte → neue Version (bzw. „in offene Version x.y.z eingearbeitet“), Titel der Neuigkeit (de), Testergebnis.
