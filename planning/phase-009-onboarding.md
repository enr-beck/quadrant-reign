# Phase 9: Einstieg – Aufträge, Tutorial, Hilfe, Späteinsteiger

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe C aus dem Ideen-Backlog: Hilfebereich mit Suche, Tutorial, Aufträge und Boni für Späteinsteiger.

Entscheidungen des Users:
- Das Tutorial läuft **über Aufträge**: eine **feste Kette** mit Belohnungen.
- Die Hilfe bekommt einen **eigenen Reiter** mit Suche.
- Späteinsteiger bekommen **Startkapital, das mit dem Durchschnitt der Partie wächst**, und zusätzlich einen **längeren Anfängerschutz**. Den Schutz hat der User während der Phase nachgefordert.

## Entscheidungen
- **Aufträge** (`MISSIONS` in `constants.ts`, Logik in `missions.ts`):
  - 13 Aufträge in fester Reihenfolge. Die ersten `TUTORIAL_MISSION_COUNT` = 8 sind das Tutorial: Häfen → Minen → Quadranten → Kampfschiffe → erste Forschung → Spionageschiffe → Spionage → Angriff. Danach folgen Ausbauziele: 100 und 200 Quadranten, Forschung der Ebenen 2 und 3, Späher-Stationen.
  - Zielarten: Einrichtungen, Quadranten, Schiffe je Art (Heimat + Flotten), Summe der Forschungsstufen, Forschung einer Ebene, Spionagemissionen, Angriffe. Die letzten beiden zählen neue Zähler in `Empire.stats`, die bei `SPY` und `LAUNCH_ATTACK` steigen.
  - `Empire.missionIndex` zeigt auf den aktuellen Auftrag.
  - Am Ende jedes Ticks schreibt `completeMissions` erfüllte Aufträge gut, auch mehrere hintereinander. Dazu gibt es das Ereignis `MISSION_COMPLETED` mit der Belohnung. Ein offener Auftrag hält die Kette an.
  - **Nur für Spieler, nicht für die KI.** Mit Belohnungen verschob sich das KI-Balancing aus Phase 7: In der 300-Tick-Simulation griff die KI gar nicht mehr an.
- **Späteinsteiger** (`getLateJoinBonus`, angewendet in `addEmpire`):
  - Zusätzliche Quadranten bis `LATE_JOIN_QUADRANT_SHARE` (50 %) des Durchschnitts aller Imperien, nie weniger als die Startwerte.
  - Je zusätzlichem Quadranten 2.500 Credits und 300 Titanium zum Bebauen.
  - Anfängerschutz zusätzlich 25 % der vergangenen Ticks, höchstens 96 Ticks.
  - Bei Spielstart greift der Ausgleich nicht.
- **Spielstände:** `STATE_VERSION` ist jetzt 4. `migrateState` ergänzt `missionIndex` und `stats` (auch direkt aus Version 2). Bereits erfüllte Aufträge werden in den folgenden Ticks nacheinander gutgeschrieben.
- **Web:**
  - Die Kommandozentrale zeigt oben den aktuellen Auftrag mit Titel, Erklärung, Fortschrittsbalken und Belohnung. „Hingehen“ wechselt in die passende Ansicht (`questTab`).
  - Dafür bekommen alle Ansichten eine `navigate`-Funktion; die Reiter-IDs stehen in `src/tabs.ts`.
  - Das bisherige Panel „Laufende Aufträge“ (Bauschleife) heißt jetzt „In Arbeit“, damit „Aufträge“ eindeutig die Kette meint.
- **Hilfe** (Reiter „Hilfe“, `views/Help.tsx`):
  - 10 Themen: Grundlagen, Quadranten, Einrichtungen, Schiffe, Forschung, Spionage, Kampf, Schutzregeln, Aufträge, Online & Späteinsteiger.
  - Die Texte stehen in den Sprachdateien. Alle Zahlen kommen über `HelpValues` aus den Konstanten, damit die Hilfe beim Balancing nicht veraltet.
  - Die Suche filtert Themen nach Titel und Text, ohne Groß-/Kleinschreibung zu beachten, und markiert Treffer mit `<mark>`.

## Arbeitspakete
- [x] AP1 – Späteinsteiger-Ausgleich (`getLateJoinBonus`, `addEmpire`) mit Tests
- [x] AP2 – Aufträge im Kern: Typen, Kette, Fortschritt, Gutschrift im Tick, Zähler, Migration 3 → 4, Tests (`missions.test.ts`)
- [x] AP3 – Auftragsfeld in der Kommandozentrale, Ereignistext, Navigation
- [x] AP4 – Hilfe-Reiter mit Suche
- [x] AP5 – Tests:
  - Render-Test für die Hilfe in beiden Sprachen
  - Texte für alle Aufträge vorhanden
  - Browser-Tests für den Tutorial-Auftrag (erfüllen, Belohnung, nächster Auftrag) und die Hilfe (Suche, Markierung, keine Treffer)
  - Der Reiter „Hilfe“ ist in der Smartphone-Prüfung enthalten

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP5 | ✅ 0 Fehler | ✅ core 238, server 47, web 79; Build ✅; E2E 30 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Kein eigenes Overlay-Tutorial; die Hinweise stehen im Auftragsfeld.
- Wiederkehrende oder zufällige Aufträge: bewusst nicht in dieser Phase (Entscheidung: feste Kette).
- Belohnungen und Ziele sind erste Werte und sollten nach Spieltests justiert werden.
