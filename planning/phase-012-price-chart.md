# Phase 12: Kursgraph am Markt

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Rest aus Gruppe D des Ideen-Backlogs: Der Markt-Reiter zeigt den Kursverlauf als Graphen.

## Entscheidungen
- **Kurshistorie im Kern:**
  - `MarketState.history` enthält den Schlusskurs der letzten `MARKET_HISTORY_TICKS` Ticks (100), ältester zuerst.
  - Der letzte Wert gehört zum aktuellen Tick. Der Kurs nach eigenen Käufen in diesem Tick steht weiterhin nur in `price`.
  - `closeMarketTick` erholt den Kurs am Ende jedes Ticks und hängt den Schlusskurs an.
- **Spielsicht:** Die Historie ist öffentlich, weil alle Imperien denselben Kurs sehen. Sie gelangt mit dem Markt in die Spielersicht.
- **Spielstände:** `STATE_VERSION` 6. `migrateState` legt die Historie mit dem aktuellen Kurs als einzigem Wert an.
- **Web:**
  - Eigenes SVG-Liniendiagramm ohne Diagrammbibliothek.
  - Eine gestrichelte Linie zeigt den Grundkurs, die Achsen sind beschriftet (Ticks, Credits).
  - Farben kommen aus Theme-Variablen.
  - Eine zugängliche Beschreibung nennt Spanne, Tiefst- und Höchstkurs.
- **Version:** 0.12.0 in den `package.json`-Dateien, in `CHANGELOG.md` und unter „Neuigkeiten“.

## Arbeitspakete
- [x] AP1 – Kern: Historie, Erholung mit Schlusskurs, Migration 5 → 6, Tests
- [x] AP2 – Web: Kursgraph im Markt-Reiter (DE/EN), Render- und Browser-Test, Smartphone
- [x] AP3 – Version 0.12.0, Changelog, Neuigkeiten

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP3 | ✅ 0 Fehler | ✅ core 261, server 47, web 90; Build ✅; E2E 32 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Der Graph zeigt Schlusskurse. Eigene Käufe und Verkäufe im laufenden Tick erscheinen erst nach dem nächsten Tick; bis dahin steht der aktuelle Kurs über dem Graphen.
- Zwei Browser-Testläufe scheiterten unter Windows sporadisch beim Schreiben eines Screenshots (`UNKNOWN: unknown error, open …png`, Datei vermutlich gerade von einem anderen Programm geöffnet). Ein erneuter Lauf war jeweils grün; mit dem Code hat das nichts zu tun.
