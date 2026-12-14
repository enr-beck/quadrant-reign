# Phase 75: Schiffswerte ×10, Kampf-Rassenboni in den Schiffen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, Version 0.72.0 (ursprünglich 0.75.0, nie veröffentlicht) (Backlog B „Rassenboni für Angriff/Verteidigung in die Schiffswerte verlegen“, live #7, #21, #22; letzte Regeländerung vor dem Season-Start)

## Ausgangslage
- Jede Rasse hat eigene Schiffe, dazu wirken Rassenboni auf Angriff/Verteidigung bzw. Spionage: Angriff Drakoniden +35 %, Korund +50 %, Pyrarchen +20 %; Verteidigung Terraner +15 %, Drakoniden +10 %; Spionageabwehr Umbriten +50 % (Spionageangriff: keine Rasse). Die Stärke einer Rasse steckt also doppelt in Schiffswerten und Bonus (Spieler-Feedback live #7, #21, #22).
- Die Schiffswerte sind klein (0–12). Den Bonus einfach in die heutigen Werte einzurechnen, hieße grob zu runden: Geleitfregatte der Terraner 3 × 1,15 = 3,45 → 3 (−13 %) oder 4 (+16 %).
- **Idee des Users (2026-12-11):** alle Werte mit 10 multiplizieren, damit der Bonus fein eingerechnet werden kann (34,5 → 35, ±1,4 %).

## Ziel & Scope
- **Alle Schiffswerte ×10:** Angriff, Verteidigung, Spionageangriff, Spionageabwehr aller Schiffe.
- **Rassenboni einrechnen:** Wert = alter Wert × 10 × (1 + Rassenbonus), bei x,5 aufgerundet; die Werte stehen danach als feste Zahlen in `SHIPS` (`constants.ts`).
- **Rassenmodifikatoren `attack`, `defense`, `spyAttack`, `spyDefense` entfallen** (Typ `RaceModifiers`, `NO_MODIFIERS`, Bonusanteil „Rasse“ in `getAttackBonusParts`/`getDefenseBonusParts` und in `espionage.ts`, Anzeige in Rassenwahl/Werft/Hilfe).
- **Alles in Kampf- bzw. Spionagekraft gemessene mitskalieren (×10)**, damit das Balancing gleich bleibt:
  - `fleetPowerPerQuadrant` aller KI-Profile (6–18 → 60–180)
  - Forschung Planetare Bollwerke: `effectPerLevel` 0,1 → 1 (Verteidigung je Quadrant und Stufe)
  - Aufträge: `defendEmpire` Verteidigung 500 → 5.000, `spyDefense` Spionageabwehr 250 → 2.500
  - `SCORE_PER_SHIP_POINT` 0,25 → 0,025 (Ranglistenpunkte aus Schiffswerten, siehe offene Frage)
  - `QUADRANT_BASE_DEFENSE` und `SPY_BASE_DEFENSE_PER_QUADRANT` sind 0 (nichts zu tun, Kommentar anpassen)
  - bei der Umsetzung per `grep` nach weiteren absoluten Kraftwerten suchen (KI-Schwellen, Tests, Hilfe-Zahlen); Verhältnisse (Kräftestufen, Verlustraten, Mindestverteidigung aus Phase 65, Aufklärungsstufen) bleiben unverändert
- **Nicht** im Scope: Änderung der Stärke einzelner Schiffe oder Rassen über die Rundung hinaus, übrige Rassenboni (Verluste, Kosten, Flugzeit …), Forschungsboni in Prozent.

## Entscheidungen
- **Faktor 10 (User, 2026-12-11):** feine Abstufung ohne unhandlich große Zahlen. Exakt wäre erst ×100.
- **Spionagewerte ebenfalls ×10 mit eingerechneten Spionage-Rassenboni (User, 2026-12-11):** eine einheitliche Regel für alle vier Werte.
- **Rundung bei x,5 nach oben (User, 2026-12-11).** Betrifft nur die Geleitfregatte der Terraner (34,5 → 35); alle übrigen Werte gehen glatt auf. Gleitkomma-Reste (114,999… → 115) beim Berechnen beachten.
- **Ranglistenpunkte:** Schiffspunkte = (Angriff + Verteidigung + Spionageangriff + Spionageabwehr) × `SCORE_PER_SHIP_POINT`. Mit eingerechneten Boni bekommen die Schiffe von Drakoniden, Korund, Pyrarchen, Terranern und Umbriten mehr Punkte als heute (z. B. Lindwurm-Schlachtschiff 18 → 22,3 Punkteeinheiten, +24 %). Das betrifft Rangliste, Größenkorridor und Größenschutz. Entscheidung (User, 2026-12-11): **so lassen**, ein stärkeres Schiff bringt mehr Punkte; keine eigene Punktebasis je Schiff.
  Messung 2026-12-11 (Simulation, 20 KI, 3 Seeds, Messskript nicht im Repo): Anteil der Schiffspunkte an den Gesamtpunkten und Änderung der Gesamtpunkte durch die eingerechneten Boni:

  | Rasse | Schiffsanteil Tick 600 | Änderung Tick 600 | Schiffsanteil Tick 2.000 | Änderung Tick 2.000 |
  |---|---|---|---|---|
  | Terraner | 29 % | +2,2 % | 46 % | +3,4 % |
  | Drakoniden | 20 % | +4,5 % | 14 % | +3,2 % |
  | Korund | 30 % | +6,3 % | 14 % | +2,8 % |
  | Pyrarchen | 23 % | +2,1 % | 21 % | +1,7 % |
  | Umbriten | 14 % | ±0 | 11 % | ±0 (kaum Spionageabwehr-Schiffe) |
  | übrige | 10–42 % | ±0 | 10–42 % | ±0 |

  Wirkung gering (+2 bis +6 %, später unter +3,5 %).
- **Kein Hinweis in der Rassenbeschreibung (User, 2026-12-11):** Die Stärke sieht man an den Schiffswerten.
- **Keine Spielstand-Migration:** Die Änderung kommt vor dem Reset; ein laufender Stand würde mit den neuen Werten weiterlaufen (Schiffe sind Anzahlen, keine Werte).
- **Version:** Minor 0.75.0 (Spielregeln, Server). Protokollversion: bei der Umsetzung geprüft → **33 → 34**, weil die Kampfberichte in der PlayerView das Feld `parts.race` verlieren und ein alter Client Schiffswerte in der alten Skala zeigen würde; alte Clients laden so neu.

## Neue Schiffswerte der betroffenen Rassen
Angriff / Verteidigung / Spionageangriff / Spionageabwehr; alle anderen Rassen (Nyxari, Kollektiv, Lumen, Sylphen, Chitari) einfach ×10.

| Rasse | Schiff | alt | neu |
|---|---|---|---|
| Terraner (Vert. +15 %) | Patrouillenjäger | 2/2/0/0 | 20/23/0/0 |
| | Geleitfregatte | 0/3/0/0 | 0/35 (34,5)/0/0 |
| | Linienkreuzer | 5/6/0/0 | 50/69/0/0 |
| | Schlachtkreuzer | 10/10/0/0 | 100/115/0/0 |
| | Nachtfalke | 0/0/2/1 | 0/0/20/10 |
| | Signalwacht | 0/0/1/2 | 0/0/10/20 |
| Drakoniden (Angr. +35 %, Vert. +10 %) | Klauenjäger | 4/0/0/0 | 54/0/0/0 |
| | Schuppenfregatte | 0/3/0/0 | 0/33/0/0 |
| | Flammenkreuzer | 6/4/0/0 | 81/44/0/0 |
| | Lindwurm-Schlachtschiff | 10/8/0/0 | 135/88/0/0 |
| | Nebelpirscher | 0/0/2/0 | 0/0/20/0 |
| | Hortwache | 0/0/1/2 | 0/0/10/20 |
| Korund (Angr. +50 %) | Bohrkutter | 2/2/0/0 | 30/20/0/0 |
| | Bollwerk-Fregatte | 0/4/0/0 | 0/40/0/0 |
| | Kristallkreuzer | 4/6/0/0 | 60/60/0/0 |
| | Bergfestung | 8/10/0/0 | 120/100/0/0 |
| | Bebensonde | 0/0/1/3 | 0/0/10/30 |
| Pyrarchen (Angr. +20 %) | Hitzeschild | 0/2/0/0 | 0/20/0/0 |
| | Funkenjäger | 4/0/0/0 | 48/0/0/0 |
| | Glutbrecher | 3/7/0/0 | 36/70/0/0 |
| | Feuerkoloss | 12/6/0/0 | 144/60/0/0 |
| | Rauchzunge | 0/0/2/0 | 0/0/20/0 |
| | Aschewacht | 0/0/0/3 | 0/0/0/30 |
| Umbriten (Spionageabwehr +50 %) | Dämmerklinge | 3/1/0/0 | 30/10/0/0 |
| | Zwielichtschirm | 0/3/0/0 | 0/30/0/0 |
| | Nachtreißer | 7/3/0/0 | 70/30/0/0 |
| | Finsterthron | 10/8/0/0 | 100/80/0/0 |
| | Lauscher | 0/0/2/0 | 0/0/20/0 |
| | Trugbild | 0/0/0/3 | 0/0/0/45 |

(Namen aus `de.ts`; maßgeblich sind die IDs in `SHIPS`.)

## Arbeitspakete
- [x] Messgrundlage: `npm run simulate` bei 600/2.000 Ticks vorher festhalten (Quadranten, Punkte, Angriffe, Erfolgsquote je Rasse)
- [x] game-core: neue Werte in `SHIPS`, Rassenmodifikatoren `attack`/`defense`/`spyAttack`/`spyDefense` entfernen, Bonusanteil „Rasse“ aus Kampf und Spionage entfernen
- [x] game-core: Kraftwerte ×10 (`fleetPowerPerQuadrant`, Planetare Bollwerke, Auftragsziele, `SCORE_PER_SHIP_POINT`, Kommentare)
- [x] Unit-Tests anpassen (Kampfkraft, Spionage, Aufträge, Punkte, KI) und neue: keine Kampf-/Spionage-Rassenmodifikatoren mehr, Schiffswerte = alt × 10 × (1 + alter Bonus) gerundet (Tabelle als Test-Fixture), Punkte je Imperium bei Rassen ohne Bonus unverändert
- [x] Web: Rassenwahl (Bonuszeilen), Werft-Aufschlüsselung (`getShipStatsBreakdown`), Berichte/Kampfrechner (Aufschlüsselung), Hilfe (Kampf, Spionage, Rassenboni), Texte in `de.ts`/`en.ts`
- [x] `npm run docs` (Schiffstabellen in `docs/gameplay*.md`), Fließtext zu Rassenboni anpassen
- [x] Simulation nachher: Ergebnis darf nur im Rauschen abweichen
- [x] Browser-Tests (Werft, Rassenwahl, Kampf, Kampfrechner, Spionage), Desktop und Smartphone, Screenshots prüfen
- [x] Version 0.75.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-11: Phase angelegt (Planung, noch keine Umsetzung).
- 2026-12-11: Ranglistenpunkte gemessen und entschieden (so lassen), kein Hinweis in der Rassenbeschreibung.
- 2026-12-11: Umgesetzt (0.75.0). Typecheck ✅, Unit-Tests ✅ (game-core 703, server 205, web 302), Web-Build ✅, Playwright gezielt: chromium 10 Tests ✅ (Aufträge, Werft-Werte, Hilfe-Suche, Spionage, Kampfbericht, Hangars), mobile + iphone 36 ✅; Screenshots Werft/Tooltip geprüft.

## Implementierungsnotizen
- Werte per Skript gesetzt (ganzzahlig: Wert × 10 × (100 + Bonus %) / 100, `Math.round`); Fixture-Test `packages/game-core/test/shipValuesPhase75.test.ts` prüft alle 58 Schiffe gegen die Werte bis 0.74, dass keine Rasse mehr `attack`/`defense`/`spyAttack`/`spyDefense` als Modifikator hat und dass Schiffspunkte der Rassen ohne früheren Bonus gleich bleiben. (2026-12-14 entfernt: einmalige Umrechnung erledigt, die Fixture bremste jedes Balancing; die Modifikator-Regel steht jetzt in `races.test.ts`.)
- Entfernt: Bonusanteil `race` in `PowerBonusParts`, `SpyBonusParts`, `StatBreakdown` und `PowerBreakdown.parts`; `getRaceShipStats` gibt die Schiffswerte unverändert zurück. Web: Werft-Tooltip, Kampfbericht (`powerParts` ohne Rasse), Hilfe-Formeln, Hilfetexte zu Rassenboni, Tooltip-Formel; `modifiers.attack/defense/spyAttack/spyDefense` aus `de.ts`/`en.ts` entfernt.
- Kraftwerte ×10: `fleetPowerPerQuadrant` (8 Stellen inkl. Basisprofil), Planetare Bollwerke 0,1 → 1, Aufträge 5.000 / 2.500, `SCORE_PER_SHIP_POINT` 0,025. Sonst keine absoluten Kraftwerte im Regelcode gefunden (Spione je Quadrant sind Anzahlen).
- E2E: Fixture `hangarSession` greift mit 60 statt 200 Lindwürmern an; die Lindwürmer zählen jetzt +24 % Punkte, der Größenschutz senkte die Verluste sonst unter die 12 Schiffe, die die Hangars retten.
- Simulation (20 KI, 3 Seeds): Tick 600 KI-Quadranten 594 → 591, Angriffe 1.852 → 1.960 (69 % → 69 %); Tick 2.000 KI-Quadranten 5.057 → 5.182 (+2,5 %), Angriffe 7.876 → 8.098 (77 % → 78 %). Ausschläge je Rasse bis ±25 % auch bei Rassen ohne jede Änderung (Sylphen, Nyxari, Kollektiv) in beide Richtungen → Rauschen durch geänderte Zufallsverläufe.
- 2026-12-11: Unveröffentlichte Versionen 0.72.0–0.76.0 in 0.77.0 zusammengefasst (CHANGELOG, Neuigkeiten); diese Phase erscheint als Teil von 0.77.0.

## Offene Punkte
- keine (Entscheidungen vor der Umsetzung getroffen)
