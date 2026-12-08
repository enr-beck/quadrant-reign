---
name: new-phase
description: Start a new Quadrant Reign phase - pick the next contiguous phase number, create planning/phase-<NN>-<kurzname>.md from the standard template and add the linked section to planning/plan.md. Use before implementing a larger change or anything touching the server, or when the user says "neue Phase", "Phase anlegen", "Phase planen".
argument-hint: "<kurzname> [Titel]"
---

# Neue Phase anlegen

Argumente: `$ARGUMENTS` (Kurzname in Englisch, kebab-case, z. B. `spy-buildings`; optional deutscher Titel).

## Nummer bestimmen
- Höchste vorhandene Nummer aus `ls planning/phase-*.md` und den Überschriften `### Phase <n>:` in `planning/plan.md`; neue Nummer = höchste + 1. **Keine Lücken, keine Nummern für bloße Ideen** – Ideen ohne konkreten Beginn gehören unnummeriert in den Ideen-Backlog in `plan.md`.
- Dateiname mit zweistelliger Nummer: `planning/phase-NN-<kurzname>.md`.

## Inhalt klären
Bevor du die Datei schreibst, kläre mit dem User Ziel, Scope und offene Entscheidungen (bei Unklarheit nachfragen statt raten). Lies dazu die betroffenen Backlog-Punkte in `plan.md` (Abschnitte A–Z, „Spieler-Feedback“) und den relevanten Code.

## Vorlage (auf Deutsch, Stil wie `phase-44-repelled-spy-details.md`)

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
- **Version:** <Minor 0.NN.0, weil Server/Protokoll/Spielstand betroffen – oder Begründung>; Protokollversion <bleibt/steigt>

## Arbeitspakete
- [ ] game-core: <Regel/Aktion> (+ `validateAction`, Werte in `constants.ts`)
- [ ] Unit-Tests: <Fälle>
- [ ] Server/Protokoll: <falls nötig>
- [ ] Web: <Ansicht>, Texte in `de.ts`/`en.ts`
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs` bei Rassen/Schiffen)
- [ ] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [ ] Version 0.NN.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- YYYY-MM-DD: Phase angelegt.

## Offene Punkte
- <…>
```

## plan.md
Vor dem Abschnitt „Premium-Account …“ bzw. hinter der letzten Phase einfügen:

```markdown
### Phase NN: <Titel>
> Detailplan & Stand: [phase-NN-<kurzname>.md](phase-NN-<kurzname>.md). <Herkunft>
```
Wird ein Backlog-Punkt damit umgesetzt, dort vermerken „→ Phase NN“.

## Während und nach der Umsetzung
- Arbeitspakete abhaken, Statuslog mit Datum und Typecheck-/Testergebnis ergänzen (siehe `/verify`).
- Bei Abschluss: Stand auf `✅ umgesetzt <Datum> (Version 0.NN.0)`, in `plan.md` Überschrift mit `✅ (abgeschlossen <Datum>)`.
