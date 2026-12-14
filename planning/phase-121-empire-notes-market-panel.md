# Phase 121: Notizen am Imperium, Leerlauf sichtbar, Markt-Panel

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.94.0; User, 2026-12-14; Folge von [Phase 120](phase-120-overview-panels.md), Backlog „Kommandozentrale: weitere optionale Panels“ Nr. 5)

## Ausgangslage
In 0.93.0 lagen die Notizen der Kommandozentrale nur im Browser (`localStorage`): auf einem anderen Gerät oder nach dem Löschen der Browserdaten waren sie weg. Das Leerlauf-Panel war wie alle neuen Panels ausgeblendet, obwohl es gerade Einsteigern hilft. Ein Panel für den Markt fehlte.

## Ziel & Scope
- **Notizen am Imperium:** neue Aktion `SET_NOTES`, Feld `Empire.notes` (optional, fehlt solange leer), nur in der eigenen Spielersicht; Höchstlänge `EMPIRE_NOTES_MAX_LENGTH` (2.000) in `constants/limits.ts`, Ablehnung `NOTES_TOO_LONG`.
- **Leerlauf standardmäßig sichtbar**, über die volle Breite nach den Aufträgen; Warnungen im Raster nebeneinander.
- **Markt-Panel** (`market`, ausgeblendet): je Ware Kurs mit Trend über den Kursverlauf, bestes fremdes Kaufgesuch und Verkaufsangebot, eigene offene Angebote, Sprung zum Markt (`getMarketTicker` in `overviewPanels.ts`).
- **Nicht** im Scope: Handeln aus dem Panel heraus, Kursgraph im Panel.

## Entscheidungen
- **Speichern der Notizen:** Entwurf im Feld; `SET_NOTES` erst nach `NOTES_SAVE_DELAY_MS` (1 s) ohne Eingabe, beim Verlassen des Felds und beim Schließen des Panels, damit die Nachrichtenlimits des Servers nicht greifen. Ein gespeicherter Stand von außen (anderer Tab/Gerät) ersetzt den Entwurf nur, solange nicht getippt wird.
- **Übernahme aus 0.93.0:** Hat das Imperium noch keine Notizen, übernimmt das Panel den alten Browser-Eintrag einmalig und entfernt ihn.
- **Privatsphäre:** `getPlayerView` liefert fremde Imperien nur öffentlich, die Admin-Sicht wählt Felder einzeln aus; die Notizen erscheinen also nur beim Besitzer.
- **Spielstand:** optionales Feld, keine Migration, `GameState.version` bleibt 25.
- **Gespeicherte Anordnung:** jetzt `{ version: 2, panels }`. Ältere Listen (bis 0.93.0) zeigen Leerlauf einmalig wieder an, weil 0.93.0 es beim ersten „Anordnen“ als ausgeblendet gespeichert hat; eine bewusste Wahl im neuen Format bleibt.
- **Version:** nächste Minor-Version 0.94.0 (Server/Protokoll betroffen); Protokollversion 47 → 48.

## Arbeitspakete
- [x] game-core: `SET_NOTES` (+ `validateAction`, Grenze in `constants/limits.ts`, Grund `NOTES_TOO_LONG`, `parseAction`), `getMarketTicker`
- [x] Unit-Tests: Notizen (setzen/löschen, Grenze, Typ, nur eigene Sicht, Protokoll), Markt-Ticker, Anordnung (Version, Übernahme), Übernahme der Browser-Notizen
- [x] Server: Test in `test/server/connection.test.ts` (gespeichert, nicht bei anderen, zu lang abgelehnt)
- [x] Web: Notiz-Panel über `game.dispatch`, Leerlauf sichtbar, Markt-Panel, Texte de/en
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Version 0.94.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt und umgesetzt. Typecheck grün; Unit-Tests game-core (notes 4, overviewPanels 12) und web (Anordnung, Notizen) grün; Server-Test Notizen grün; Browser-Tests Kommandozentrale chromium 6/6, mobile + iphone grün. Markt-Beschriftungen nach Screenshot-Prüfung gekürzt (Tooltip erklärt „bestes fremdes Angebot“).

- 2026-12-14: Version 0.94.0 (CHANGELOG, Neuigkeiten), Spielserver-Tests 261/261 grün, Unit-Tests 1551/1551 grün. Screenshots: `02-command-center` (de/en, mit Leerlauf-Panel) und `03-history-rank` (de/en, Ausschnitt verschoben) erneuert.
- 2026-12-14: Veröffentlicht als v0.94.0 (Tag auf b362cf3; E2E vorher grün mit allen drei Projekten). Release, Pages und Deploy server ✅; /health: Version 0.94.0, Protokoll 48.

## Offene Punkte
- Leerlauf erscheint bei Spielern mit einer Anordnung aus der Zeit vor Phase 120 am Ende der Liste (neue Panels werden angehängt), nicht nach den Aufträgen.
