# Phase 14: Verlaufsdiagramme für das eigene Imperium

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Die Kommandozentrale zeigt, wie sich das eigene Imperium über die letzten Ticks entwickelt hat: Punkte, Platz in der Rangliste, Quadranten, Credits und Titanium.

Nicht in dieser Phase: Verläufe fremder Imperien, Vergleich mehrerer Imperien in einem Diagramm, längere Archive (das wäre eine Premium-Funktion aus Phase 17).

## Entscheidungen
- **Verlauf im Kern:**
  - `Empire.history` enthält für die letzten `EMPIRE_HISTORY_TICKS` Ticks (100) je einen Messpunkt `EmpireSample`, ältester zuerst. Der letzte gehört zum aktuellen Tick.
  - Ein Messpunkt enthält: Ranglistenpunkte (gerundet wie in der Rangliste), Platz, Quadranten, Credits, Titanium.
  - Gemessen wird am Ende jedes Ticks, nach Flotten und Aufträgen (`recordEmpireHistory`). Den Platz berechnet `getRanking` über alle Imperien.
  - Neue Partien und Späteinsteiger beginnen mit einem Messpunkt für ihren Starttick.
  - Der Verlauf liegt im Kern und nicht im Browser, damit er im Online-Spiel auch nach dem Neuladen und auf mehreren Geräten vollständig ist.
- **Spielsicht:** Der Verlauf gehört zum eigenen Imperium (`self`) und ist damit privat. Fremde Imperien bleiben auf die öffentlichen Daten beschränkt.
- **Spielstände:** `STATE_VERSION` 7. `migrateState` legt für jedes Imperium einen Verlauf mit dem aktuellen Stand als einzigem Messpunkt an.
- **Web:**
  - Das Liniendiagramm des Kursgraphen wird zur allgemeinen Komponente `LineChart`. `PriceChart` nutzt sie mit Grundkurs-Linie weiter.
  - Die Achsenteilung ist eine reine Funktion (`chartScale.ts`) mit Unit-Tests, damit sie für kleine Kurse und große Credit-Beträge passt.
  - Bei Mengen umfasst die Achse mindestens 10 % des größten Werts. Sonst sähe ein Sprung von 575 auf 580 Punkte aus wie eine Verdopplung.
  - Das Panel „Verlauf“ in der Kommandozentrale hat eine Auswahl der Kennzahl (Umschaltknöpfe). Beim Platz zeigt die Achse Platz 1 oben.
  - Wie beim Kursgraphen: Fadenkreuz mit Tooltip, zugängliche Zusammenfassung, Tabellenansicht.
- **Version:** 0.14.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 15 und 16 (inzwischen 16 und 17, siehe [plan.md](plan.md)).

## Arbeitspakete
- [x] AP1 – Kern: `EmpireSample`, `Empire.history`, Messung am Tickende, Start und Späteinsteiger, Migration 6 → 7, Tests
- [x] AP2 – Web: `chartScale` mit Tests, `LineChart`, `PriceChart` darauf umgestellt
- [x] AP3 – Web: Panel „Verlauf“ in der Kommandozentrale (DE/EN), Render- und Browser-Test, Smartphone
- [x] AP4 – Version 0.14.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP4 | ✅ 0 Fehler | ✅ core 270, server 47, web 107; Build ✅; E2E 34 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Implementierungsnotizen
- **Doku-Screenshots** (auf Wunsch des Users im Anschluss an die Phase):
  - `npm run screenshots` (eigene Playwright-Konfiguration `apps/web/playwright.screenshots.config.ts`, nicht Teil von `npm run e2e`) erzeugt 13 Bilder in `docs/screenshots/`.
  - Die Partie entsteht im Spielkern (`apps/web/screenshots/demoGame.ts`): 90 Ticks steuert die KI das eigene Imperium, mit Handel für einen bewegten Kurs; danach 10 Ticks als Mensch mit Angriff, Bauaufträgen und Forschung. Sie wird als Spielstand in `localStorage` geladen. Oberfläche englisch wie README.
  - Ganze Seiten: Fenster auf Seitenhöhe statt `fullPage`, damit der feste Hintergrund die ganze Seite deckt.
  - `docs/gameplay.md` erklärt das Spiel Ansicht für Ansicht; die README zeigt drei Bilder.
- `apps/web/e2e/settings.spec.ts` klickt die Reiter jetzt über die Navigation, weil „Quadranten“ auch eine Kennzahl im Verlauf ist.
- Credits und Titanium werden im Messpunkt abgerundet gespeichert, damit der Spielstand klein bleibt.

## Offene Punkte
- Ganzseitige Screenshots zeigen den Seitenhintergrund nur in Fensterhöhe, weil er `fixed` ist. Im Browser deckt er die ganze Seite.
- Kein Vergleich mit anderen Imperien im Diagramm: deren Verlauf ist nicht Teil der Spielersicht.
