# Phase 13: Imperien als Cushion-Treemap

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe H aus dem Ideen-Backlog: Die Größe der Imperien wird als Cushion-Treemap dargestellt.

## Entscheidungen
- **Ort:** über der Tabelle in der Rangliste.
  - Die Rangliste vergleicht schon alle Imperien nach Punkten, und ihre Tabelle dient als Tabellenansicht zur Treemap.
  - Die Galaxie bleibt eine Zielauswahl (erreichbar / nicht erreichbar).
- **Daten:** nur aus der Spielersicht.
  - Die Fläche entspricht den Ranglistenpunkten (`getRanking`), die Farbe der Rasse. Quadrantenzahlen fremder Imperien bleiben verborgen.
  - Imperien mit 0 Punkten bekommen keine Kachel.
- **Layout:** squarified, als reine Funktion in `apps/web/src/components/treemap.ts`.
  - Das ist Darstellung, keine Spielregel, deshalb nicht im Spielkern.
  - Die Kacheln stehen nach Punkten absteigend, links oben das größte Imperium.
- **Cushion-Schattierung:**
  - Jede Kachel ist in der Fraktionsfarbe gefüllt und trägt darüber einen radialen Verlauf: hell in der Mitte, dunkel zum Rand.
  - Die Farben des Verlaufs kommen aus den neuen Theme-Variablen `--cushion-light` und `--cushion-shadow`, die in allen Themes definiert sind.
  - Zwischen den Kacheln bleibt ein 2-px-Spalt in der Panelfarbe.
- **Lesbarkeit & Zugänglichkeit:**
  - **Beschriftung:** Große Kacheln tragen Name und Punkte. Das eigene Imperium hat einen kräftigen Rahmen und die Marke „Du“.
  - **Legende:** Sie zeigt die Rassen mit Farbfeld und Namen, damit die Rasse nicht nur über die Farbe erkennbar ist.
  - **Tooltip:** Zeigen oder Tippen öffnet einen Tooltip mit Platz, Name, Rasse und Punkten.
  - **Zusammenfassung:** Das SVG hat eine Zusammenfassung für Screenreader.
- **Version:** 0.13.0.

## Arbeitspakete
- [x] AP1 – Layout-Funktion mit Unit-Tests (Flächen proportional, keine Überlappung, Rand eingehalten)
- [x] AP2 – Komponente `EmpireTreemap` in der Rangliste, Texte DE/EN, Theme-Variablen
- [x] AP3 – Tests: Render, Browser (Tooltip, eigenes Imperium), Smartphone
- [x] AP4 – Version 0.13.0, Changelog, Neuigkeiten

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 261, server 47, web 98; Build ✅; E2E 33 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Kleine Kacheln bleiben ohne Beschriftung. Name und Punkte stehen dann im Tooltip und in der Tabelle; das eigene Imperium ist trotzdem am Rahmen erkennbar.
- Ein Klick auf eine Kachel führt noch nicht zu Spionage oder Angriff. Das wäre eine mögliche Erweiterung über die Galaxie.
- Zu Spielbeginn haben alle Imperien gleich viele Punkte, daher sind die Kacheln gleich groß. Unterschiede entstehen erst im Spielverlauf.
