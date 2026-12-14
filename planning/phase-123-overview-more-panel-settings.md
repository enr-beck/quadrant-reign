# Phase 123: Kommandozentrale – Einstellungen der übrigen Panels

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.95.0; Backlog C „Kommandozentrale: Einstellungen der übrigen Panels, Vorlagen, Smartphone-Layout“, offener Punkt aus Phase 122)

## Ausgangslage
Seit Phase 122 (0.94.0) liegen Layout und Einstellungen am Imperium (`SET_OVERVIEW_LAYOUT`); einstellbar sind nur „Letzte Ereignisse“, „In Arbeit“ und „Leerlauf“. Der User hat am 2026-12-14 für alle übrigen Panels alle Vorschläge angehakt.

## Ziel & Scope
Einstellungen (Zahnrad) für die übrigen acht Panels, alles als Schalter, Auswahl oder Menge im gemeinsamen Format:
- **Imperium:** Abschnitte (Ressourcen, Gebiet, Einrichtungen), Produktion je Tick anzeigen, Anteile der Einrichtungen anzeigen, Wappen anzeigen.
- **Flottenbewegungen:** Filter nach Auftrag (Angriffe, Spione), Rückflüge anzeigen, Heimatflotte anzeigen, Sortierung (Start oder Ankunft), Schiffsarten der Heimatflotte.
- **Verlauf:** gewählte Kennzahl gemerkt, Zeitraum (50/200 Ticks, alles), Trend je Tick.
- **Schutz & Bedrohung:** Abschnitte (Lage, Racherechte, feindliche Aktionen), bemerkte Spionage mitzählen, Anzahl feindlicher Aktionen (3/5/10), nur bei Gefahr zeigen.
- **Ressourcen-Prognose:** Warteschlangen, Rohstoffe, ganze Warteschlange statt nur des nächsten Auftrags, nur Aufträge mit fehlenden Rohstoffen.
- **Rangliste:** Nachbarn (±2/±5), Wertung (Punkte oder Quadranten), nur angreifbare Imperien, Imperien oder Allianzen.
- **Markt:** Waren (Titanium, Nexium), eigene Angebote mit Ablauf, Zeitraum der Kursänderung (letzter Tick, 24, 168 Ticks, ganzer Verlauf).
- **Aufträge / Notizen:** nur der nächste Auftrag (ohne Blättern), Belohnung anzeigen; Höhe des Notizfelds (klein/mittel/groß).
- **Nicht** im Scope (User, 2026-12-14): zwei Kennzahlen im Verlauf, Preis-Alarm im Markt, Notizen als Checkliste, Layout-Vorlagen, eigenes Smartphone-Layout → Backlog.

## Entscheidungen
- **Flotten:** feindliche Flotten sind bewusst nicht in der Spielersicht; statt „eigene/feindliche“ Filter nach Auftrag (User, 2026-12-14).
- **Aufwendige Wünsche später** (User, 2026-12-14): zweite Linie im Diagramm, Zahleneinstellung für den Preis-Alarm, Checklisten-Ansicht.
- **Kennzahl des Verlaufs:** der Umschalter im Panel speichert die Wahl als Einstellung `metric` (kein eigenes Feld im Popover).
- **Rechenlogik in game-core:** Ranglisten-Ausschnitt (Wertung, Nachbarn, angreifbar, Allianzen), Prognose (Filter, ganze Warteschlange), Bedrohung (Anzahl, Spionage), Markt-Änderung je Zeitraum, Flottenfilter, Trend.
- **Version:** nächste Minor-Version 0.95.0 (0.94.0 ist getaggt; der Server prüft die neuen Einstellungen in `validateAction`). Protokollversion bleibt 48 (Nachrichten unverändert); Layout-Format bleibt Version 3 (nur neue Schlüssel in `options`, alte Clients verwerfen sie beim Lesen).

## Arbeitspakete
- [x] game-core: Optionen in `constants/overview.ts`, Auswertungen in `overviewPanels.ts`/`overviewLayout.ts`
- [x] Unit-Tests
- [x] Web: Panels lesen ihre Einstellungen, Texte de/en
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Version 0.95.0, CHANGELOG, Neuigkeiten, Anleitung-Screenshots
- [x] Commit, Push, CI/E2E grün, Tag v0.95.0 (User, 2026-12-14: „release es, wenn alle Tests grün sind“)

## Statuslog
- 2026-12-14: Phase angelegt; Umfang und Flotten-Filter mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck ✅, Unit-Tests ✅ 1573 (neu: `overviewPanels.test.ts` „Einstellungen der Panels“ 7, `overviewLayout.test.ts` Größe aller Einstellungen 1), Build ✅. E2E lokal: chromium `e2e/game` + übrige Wurzel-Specs 139 ✅, `mobile/start-nav.spec.ts` mobile + iphone 78 ✅. Screenshots geprüft (Desktop alle Einstellungen, iPhone 375 px Imperium); Anleitungsbilder 02/03/12 neu (Zahnräder an allen Panels).

- 2026-12-14: Veröffentlicht als v0.95.0 (Tag auf f40723f; CI und E2E vorher grün mit allen drei Projekten). Release, Pages und Deploy server ✅; /health: Version 0.95.0, Protokoll 48. Keine Schritte nach dem Deployment nötig.
## Implementierungsnotizen
- Alle zwölf Panels sind jetzt einstellbar; `isConfigurablePanel` bleibt für künftige Panels ohne Einstellungen.
- Auswertungen in game-core nehmen die Einstellungen als optionales zweites Argument (Standard = bisheriges Verhalten): `getThreatOverview`, `getQueueForecast`, `getRankingExcerpt`, `getMarketTicker`; neu `isThreatened`, `getAllianceRankingExcerpt`, `filterFleets`, `getHistoryWindow`, `getHistoryTrend`.
- Rangliste nach Quadranten: Plätze nach Quadranten (Gleichstand teilt sich den Platz); „nur angreifbare“ behält die Plätze der ganzen Rangliste.
- Der Kennzahl-Umschalter im Verlauf speichert über `setOverviewPanelOption` (Einzelspiel sofort, online verzögert wie alle Layout-Änderungen).
- Ein vollständig eingestelltes Layout ist etwa halb so lang wie `OVERVIEW_LAYOUT_MAX_LENGTH` (Test).

## Offene Punkte
- Zwei Kennzahlen im Verlauf, Preis-Alarm, Notiz-Checklisten, Layout-Vorlagen, Smartphone-Layout (Backlog).
