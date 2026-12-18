---
name: new-phase
description: Start a new Quadrant Reign phase - pick the next contiguous phase number, create planning/phase-<NNN>-<kurzname>.md from the standard template and add a row to the phase table in planning/plan.md. Use before implementing a larger change or anything touching the server, or when the user says "neue Phase", "Phase anlegen", "Phase planen".
argument-hint: "<kurzname> [Titel]"
---

# Neue Phase anlegen

Argumente: `$ARGUMENTS` (Kurzname in Englisch, kebab-case, z. B. `spy-buildings`; optional deutscher Titel).

## Nummer bestimmen
- Höchste Nummer aus `ls planning/phase-*.md | tail -1`; neue Nummer = höchste + 1 (dafür `plan.md` nicht lesen). **Keine Lücken, keine Nummern für bloße Ideen** – Ideen ohne konkreten Beginn gehören unnummeriert in `planning/backlog.md`.
- Dateiname mit dreistelliger Nummer (führende Nullen): `planning/phase-NNN-<kurzname>.md`, z. B. `phase-101-<kurzname>.md`. Der Branch heißt weiterhin `feature/claude-phase-<nr>-<kurzname>` (Nummer ohne führende Nullen).

## Version vorab prüfen
Ist die aktuelle Version aus `package.json` noch nicht getaggt (`git fetch --tags --quiet; git tag -l "v<version>"` leer), bekommt die neue Phase **keine eigene Version**: Sie wird in die offene Version eingearbeitet (Details in `/release`). Das in der Vorlage bei „Version“ und im Arbeitspaket so eintragen und dem User kurz sagen.

## Inhalt klären
Bevor du die Datei schreibst, kläre mit dem User Ziel, Scope und offene Entscheidungen (bei Unklarheit nachfragen statt raten). Lies dazu nur die betroffenen Backlog-Punkte in `planning/backlog.md` (Themenabschnitte A–E: `grep -n`, dann `sed -n a,bp`). Code nur per `grep -n` nach Namen suchen, keine ganzen Dateien lesen – gründliches Code-Lesen gehört in die Umsetzung, nicht ins Anlegen der Phase.

## Vorlage (auf Deutsch; diese Vorlage genügt, keine alte Phasendatei als Muster lesen)

```markdown
# Phase NN: <Titel>

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (<Herkunft, z. B. Spieler-Feedback #7 / Backlog O>)

## Ausgangslage
<Was ist heute so, warum reicht das nicht?>

## Ziel & Scope
- <Was gehört dazu>
- **Nicht** im Scope: <bewusst ausgelassen>

## Entscheidungen
- **<Thema>:** <Entscheidung und Begründung>
- **Version:** <nächste Minor-Version 0.NN.0 (lückenlos nach der aktuellen, nicht die Phasennummer), weil Server/Protokoll/Spielstand betroffen – oder: in offene Version 0.XX.0 eingearbeitet, weil noch nicht veröffentlicht>; Protokollversion <bleibt/steigt>

## Arbeitspakete
- [ ] game-core: <Regel/Aktion> (+ `validateAction`, Werte in `constants/<teil>.ts`)
- [ ] Unit-Tests: <Fälle>
- [ ] Server/Protokoll: <falls nötig>
- [ ] Web: <Ansicht>, Texte in `i18n/de/…`/`en/…`
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs` bei Rassen/Schiffen)
- [ ] Browser-Test Desktop und Smartphone (`e2e/mobile/<bereich>.spec.ts`), Screenshots prüfen
- [ ] Version 0.NN.0 bzw. offene Version 0.XX.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- YYYY-MM-DD: Phase angelegt.

## Offene Punkte
- <…>
```

## plan.md
In `planning/plan.md` (Abschnitt 4) eine Zeile am Ende der Phasen-Tabelle ergänzen. Abschnitt per `grep -n '^## ' planning/plan.md` finden und nur ihn mit `sed -n a,bp` lesen:

```markdown
| NN | <Kurztitel, höchstens ~60 Zeichen> 🚧 | [phase-NNN-<kurzname>.md](phase-NNN-<kurzname>.md) |
```
Details gehören in die Phasen-Datei, nicht in die Tabelle. Hat die Tabelle danach mehr als etwa 15 Phasenzeilen, die ältesten abgeschlossenen Zeilen in den „Phasenindex“ oben in `planning/phases-done.md` verschieben und die Sammelzeile `| 1–NN |` in `plan.md` samt Überschrift/Anker dort anpassen.
Wird ein Backlog-Punkt damit umgesetzt, ihn aus `planning/backlog.md` entfernen und mit „→ Phase NN“ unter „Erledigte und verworfene Backlog-Einträge“ in `planning/phases-done.md` anhängen (Stelle per `grep -n` finden, nicht die ganze Datei lesen). Das Backlog enthält nur offene Punkte.

## Während und nach der Umsetzung
- Arbeitspakete abhaken, Statuslog mit Datum und Test-Ergebnis (`/verify`).
- Abschluss: Stand `✅ umgesetzt <Datum> (Version 0.NN.0)`, in `plan.md` `🚧` → `✅ (0.NN.0)` (bei offener Version deren Nummer).
