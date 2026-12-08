# Phase 44: Abgewehrte Spionage im Detail

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.44.0, getaggt und veröffentlicht 2026-12-08) (Spieler-Feedback #6, Wunsch eines Mitspielers vom 2026-12-08)

## Ausgangslage
Bei abgewehrter Spionage erfuhr das Opfer nur Mission und Absender („Aufklärung von X abgewehrt“).
Der Angreifer sah in seinem Bericht geschickte und verlorene Spione, das Opfer nicht.

## Ziel & Scope
- Bei **abgewehrter** Mission sieht das Opfer, wie viele Spione geschickt und getötet wurden, als Summe und je Schiffstyp.
- **Erfolgreiche** Missionen bleiben wie bisher: Raub und Sabotage anonym und ohne Zahlen, Aufklärung unbemerkt.

## Entscheidungen (mit dem User besprochen 2026-12-08)
- **Beide Zahlen statt nur der Getöteten:** Verluste bei Misserfolg sind ein fester Anteil der Geschickten (Grundwert 30 %,
  Rassenboni beider Seiten). Da der Absender bei Misserfolg bekannt ist, ließe sich die Zahl der Geschickten aus den
  Getöteten zurückrechnen; sie zu verbergen wäre kein echter Schutz.
- **Daten:** `SPY_INCIDENT` bekommt bei Misserfolg `spiesSent`, `spiesLost`, `sent`, `lost` (optional; ältere Meldungen haben sie nicht).
  Zusätzliche optionale Felder in einem Ereignis → keine neue Protokollversion; Server-Änderung trotzdem eine Phase (0.44.0).
- **Anzeige:** Ereignistext „Aufklärung von X abgewehrt: 20 Spione, 6 getötet“; abgewehrte Meldungen mit Zahlen sind
  aufklappbar (Feindliche Spione, Geschickt und Getötet je Typ).

## Arbeitspakete
- [x] game-core: `resolveSpyMission` schreibt die Zahlen in die Meldung an das Opfer, Typ `SPY_INCIDENT` erweitert
- [x] Unit-Tests: Misserfolg mit Zahlen (einfach, gemischt, Aufklärung), Erfolg ohne Zahlen
- [x] Web: Ereignistext, Details im Bericht, `hasReportDetails`; Unit-Test für Texte (DE/EN, ältere Meldung)
- [x] Hilfe und `docs/gameplay*.md`; Browser-Test Desktop und Smartphone mit Spielstand `repelledSpySession`
- [x] Version 0.44.0, CHANGELOG, Neuigkeiten
- [x] Ideen des Mitspielers als Backlog-Punkte (plan.md, Abschnitt O): Gebäude/Forschung für Spionage, abgestufte Berichte

## Statuslog
- 2026-12-08: Umsetzung. Typecheck ok; Unit-Tests game-core 492, server 172, web 236 grün; Web-Build ok;
  E2E 153 bestanden (88 übersprungen, Breiten je Engine); Screenshots `55-spionage-abgewehrt.png` und
  `mobile-*-44-spionage-abgewehrt.png` geprüft.
