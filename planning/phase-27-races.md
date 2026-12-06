# Phase 27: Neue Rassen – Korund-Clans und Lumen-Orden

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-06 (Version 0.27.0)

## Ziel & Scope
Zwei neue spielbare Rassen, die Hebel nutzen, die bisher keine Rasse hat: Titanium, Einrichtungen und Forschung. Beide bekommen zum ersten Mal auch kleine **Nachteile**, damit sie sich klarer unterscheiden.

**In dieser Phase:**
- Rassen `korund` (Korund-Clans) und `lumen` (Lumen-Orden) mit Boni, Nachteilen, je vier Kampfschiffen und einem Spionageschiff, KI-Profil und KI-Namen.
- Neue Rassenmodifikatoren in game-core: Titanium-Produktion, Einrichtungskosten, Forschungskosten, Forschungsdauer.
- Texte DE/EN, Fraktionsfarben in allen Themes, Hilfe, Spielanleitung (Tabellen per `npm run docs`), README.

**Nicht in dieser Phase:** Händler und Nomaden (Ideen aus dem Gespräch vom 2026-12-06; berühren andere Spieler direkt und brauchen mehr Balancing), Nachteile für die vier bestehenden Rassen.

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Korund-Clans** (Bergleute und Festungsbauer): +30 % Titanium-Produktion, −20 % Einrichtungskosten (Credits und Titanium), +15 % Verteidigung; Nachteil −15 % Angriff.
- **Lumen-Orden** (Gelehrte): −25 % Forschungskosten, −20 % Forschungsdauer, +10 % Spionageabwehr; Nachteil −10 % Schiffskapazität.
- **Neue Modifikatoren** (`RaceModifiers`, Werte in `constants.ts`):
  - `titaniumProduction`: wie `creditsProduction`, additiv zum Forschungsbonus der Tiefenbohrer.
  - `buildingCost`: je Einrichtung auf Credits und Titanium, aufgerundet auf ganze Einheiten; die Gesamtkosten bleiben Stückpreis × Anzahl.
  - `researchCost`: Faktor auf die Kosten jeder Stufe.
  - `researchDuration`: Faktor auf die Dauer je Ebene, aufgerundet, mindestens 1 Tick (Ebene 1/2/3: 16/24/36 → 13/20/29 Ticks).
- `getBuildingCost` und `getResearchDuration` bekommen das Imperium als Parameter (bisher rassenunabhängig).
- **Schiffe** im Rahmen der bestehenden Werte (Summe Angriff + Verteidigung je Stufe etwa wie die Terraner):
  - Korund: verteidigungsstark und titaniumlastig (Bohrkutter, Bollwerk-Fregatte, Kristallkreuzer, Bergfeste; Spion: Bebensonde mit starker Spionageabwehr).
  - Lumen: ausgewogen, etwas schwächer als die Terraner, ausgeglichen durch die Forschung (Lichtsucher, Archivar-Fregatte, Refraktor-Kreuzer, Lichtdom; Spion: Schimmersonde).
- **Anzeige der Nachteile:** Die Rassenboni zeigen Nachteile als „schlechter“ markiert (bei Kosten, Verlusten und Dauer ist ein Minus gut).
- **Protokoll 8:** Spielersichten können die neuen Rassen und Schiffe enthalten, die alte Clients nicht kennen.
- Kein neuer Spielstand: `RaceId` wird nur erweitert, bestehende Imperien bleiben unverändert.
- **Online:** Mit `AI_PER_RACE=2` kommen beim nächsten Neustart je zwei KI-Imperien der neuen Rassen dazu.
- **Version:** 0.27.0. Premium wird Phase 28.

## Arbeitspakete
- [x] AP1 – game-core: Rassen, Modifikatoren, Formeln, Schiffe, KI-Profile und -Namen, Protokoll 8; Tests
- [x] AP2 – Web: Texte DE/EN (Rassen, Schiffe, Modifikatoren, Hilfe), Fraktionsfarben, Nachteile markieren, Rassenauswahl mit sechs Rassen; Render-Tests
- [x] AP3 – Spielanleitung (`npm run docs`), README; Browser-Tests (Desktop + Smartphone), Screenshots
- [x] AP4 – Version 0.27.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 game-core | ✅ | core 350 ✅ |
| 2026-12-06 | AP2–AP4 Web, Doku, Version 0.27.0 | ✅ | core 350, server 95, web 164 ✅; e2e 96 ✅ (48 übersprungen, andere Engine); Build ✅ |

## Implementierungsnotizen
- `getBuildingCost(empire, building, count)` und `getResearchDuration(empire, research)` nehmen jetzt das Imperium; Aufrufer in actions.ts, ai.ts, Quadrants.tsx, Research.tsx und room.test.ts angepasst.
- Forschungsansicht: Die Dauer je Ebene kommt über eine Beispielforschung der Ebene aus `getResearchDuration` (Lumen sieht 13/20/29 Ticks).
- Web `raceBonuses()` liefert je Modifikator `{ key, text, drawback }`. Welche Werte „weniger ist besser“ sind (Kosten, Verluste, Dauer), steht als reine Darstellungsregel in `text.ts`. Nachteile stehen zuletzt; `raceBonusLines()` hängt „(Nachteil)“ an (Hilfe, Spielanleitung), die Rassenwahl färbt sie zusätzlich mit `--bad`.
- Rassenwahl: höchstens drei Spalten (6 Rassen = 3 + 3 auf dem Desktop, eine Spalte auf dem Smartphone).
- Fraktionsfarben: Korund rubinrot, Lumen türkis, in allen vier Themes und in `:root`.
- Server-Tests zu `AI_PER_RACE` erwarten jetzt sechs Rassen (12 KI-Imperien bei 2 je Rasse).

## Offene Punkte
- Balancing nach den ersten Partien prüfen (vor allem Korund-Verteidigung mit Späher-Stationen und Lumen in der späten Partie).
