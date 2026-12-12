# Phase 45: Schiffe entlassen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.45.0, noch nicht getaggt) (Spieler-Feedback live #8, Backlog N)

## Ausgangslage
Gebäude lassen sich abreißen, Schiffe aber nicht abbauen. Wer seine Flotte umstellen will (z. B. alte Typen gegen
stärkere tauschen), bleibt auf belegter Schiffskapazität sitzen.

## Ziel & Scope
- Kampf- und Spionageschiffe, die fertig im Heimatsektor stehen, können in der Werft entlassen werden.
- **Nicht** im Scope: Schiffe in Flotten oder im Bau (Bauaufträge lassen sich weiter nicht abbrechen), Teilerstattung, KI-Nutzung.

## Entscheidungen
- **Ohne Erstattung**, wie beim Abreißen von Einrichtungen (Empfehlung im Thread, vom User mit der Auswahl der Aufgabe übernommen).
  Damit gibt es keinen Missbrauch über Bauen und Entlassen und keine neuen Balancing-Werte in `constants.ts`.
- **Aktion** `DISMISS_SHIPS { empireId, shipType, count }`, ein Typ je Aktion wie `BUILD_SHIPS`. Validierung:
  `UNKNOWN_SHIP_TYPE`, `INVALID_COUNT`, `NOT_ENOUGH_SHIPS` (nur `empire.ships`, also der Heimatsektor). Ereignis `SHIPS_DISMISSED`.
  Fällt ein Typ auf 0, verschwindet sein Eintrag aus `ships` (wie bei fehlenden Einträgen = 0).
- **Bedienung:** Knopf „Entlassen“ (Stil `danger`) in jeder Zeile der Werft; die Anzahl kommt aus dem vorhandenen Anzahlfeld.
  Ein Klick öffnet eine Rückfrage in derselben Zeile („3× Signalwacht endgültig entlassen?“, „Ja, entlassen“ / „Abbrechen“),
  wie beim Beenden des Anfängerschutzes, weil der Schritt endgültig ist.
- **Version:** Minor 0.45.0, weil das Protokoll eine neue Aktion und ein neues Ereignis bekommt; Protokollversion 18 → 19.
  Spielstandformat unverändert.

## Arbeitspakete
- [x] game-core: Aktion, `validateAction`, `applyAction`, Ereignis, `parseAction`, Protokollversion 19
- [x] Unit-Tests: Entlassen ohne Erstattung, letzter Typ entfernt, Kapazität frei, Flotten zählen nicht, Ablehnungsgründe;
      Protokoll-Roundtrip; Immutability-Skript
- [x] Web: Knopf und Rückfrage in der Werft, Ereignistext, Hinweis unter den Kampfschiffen, Hilfe „Schiffe & Werft“ (DE/EN)
- [x] Browser-Test Desktop (`game.spec.ts`) und Smartphone (`mobile.spec.ts`, Fixture `fleetSession`), Screenshots geprüft
- [x] Version 0.45.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-08: Umsetzung im Hintergrund auf eigenem Branch. Typecheck ok; Unit-Tests game-core 497, server 172, web 239 grün;
  Web-Build ok; E2E Chromium (Desktop + Smartphone 412/360 px) 118 bestanden, 50 übersprungen (Breiten je Engine).
  WebKit (iPhone) war in der Cloud-Umgebung nicht installiert und läuft erst in der CI. Screenshots
  `60-schiffe-entlassen.png` und `mobile-mobile-*-47-schiffe-entlassen.png` geprüft.

## Offene Punkte
- Keine. Falls gewünscht später: Teilerstattung (Balancing-Entscheidung) oder Entlassen direkt aus dem Kampfrechner.
