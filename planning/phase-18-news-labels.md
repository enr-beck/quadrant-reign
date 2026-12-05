# Phase 18: Art der Änderung in den Neuigkeiten

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.18.0)

## Ziel & Scope
Jeder Punkt im Reiter „Neuigkeiten“ zeigt, ob etwas neu ist, geändert oder behoben wurde. Jede Version zeigt Datum und Uhrzeit ihrer Veröffentlichung. Mit dieser Version erscheint auch der Nachtrag zu Phase 17 (Rassen und Schiffe in Hilfe und Spielanleitung).

## Entscheidungen
- **Drei Arten:** Neu, Geändert, Behoben (EN: Added, Changed, Fixed), wie die Abschnitte im CHANGELOG. „Aktualisiert“ ist dasselbe wie „Geändert“ (Wunsch des Users).
- **Ältere Einträge** (0.1.0–0.17.0) werden nachträglich eingeordnet (Wunsch des Users). Grundlage sind die CHANGELOG-Abschnitte. Bisher gab es nichts „Behoben“.
- **Darstellung:** farbiges Etikett vor jedem Punkt (Farben über die vorhandenen Theme-Variablen `--good`, `--accent`, `--warn`), Reihenfolge je Version: Neu, Geändert, Behoben. Texte wiederholen die Art nicht („Neu: …“ entfällt).
- **Uhrzeit** (Wunsch des Users, während der Umsetzung): Zeitpunkt des Commits, mit dem die Version fertig wurde. Kleinere Folge-Commits zählen zur vorigen Version (z. B. 0.6.0 = iPhone-Commit 16:52). Angezeigt in der Zeitzone des Spielers.
- **Version:** 0.18.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 19 und 20.

## Arbeitspakete
- [x] AP1 – `newsItems.ts` (`NEWS_KINDS`, `added`/`changed`/`fixed`), Einträge beider Sprachen umgestellt und eingeordnet
- [x] AP2 – Ansicht: Etiketten, `<time>` mit Datum und Uhrzeit, Styles
- [x] AP3 – `NEWS` mit `published` statt `date`; `fmtDateTime` im I18n
- [x] AP4 – Tests: `news.test.ts` (Arten, Reihenfolge, gleiche Arten DE/EN, Zeitformat, CHANGELOG-Datum), Render- und Browser-Test
- [x] AP5 – Version 0.18.0, CHANGELOG, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP5 – Arten, Uhrzeit, Version 0.18.0 | ✅ | core 284, server 47, web 126; E2E 52 bestanden, 20 übersprungen (andere Engine); Build ✅ |

## Implementierungsnotizen
- Einordnung der älteren Punkte: Geändert sind 0.5.0 (neuer Name), 0.6.0 (Galaxie-Reihenfolge, Smartphone, Online-Schutz), 0.7.0 (alle), 0.8.0 (Forschung in Ebenen, Rassenfarben) und 0.10.0 (KI handelt). Alles andere ist Neu.
- Umformuliert, damit der Text das Etikett nicht wiederholt: „Neuer Reiter „Markt“…“ → „Reiter „Markt“…“ (ebenso Hilfe und Rangliste), „Neu: Tarnfelder…“ → „Neue Forschungen: Tarnfelder…“, 0.17.0 „Neu: eine Spielanleitung…“ → „Eine Spielanleitung…“.
- Zeitpunkte aus `git log --format=%cI`. Den Zeitpunkt einer neuen Version beim Commit eintragen (der Test prüft Format und Reihenfolge, nicht git).
- `fmtDateTime(iso, timeZone?)`: numerisches Datum mit vierstelligem Jahr und Uhrzeit (`5.12.2026, 21:21` bzw. `12/5/2026, 9:21 PM`); `timeZone` nur für Tests, sonst die Zeitzone des Browsers.

## Offene Punkte
- Bei künftigen Versionen den Commit-Zeitpunkt in `news.ts` beim Commit eintragen.
