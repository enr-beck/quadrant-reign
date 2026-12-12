# Phase 28: Rückkehr-Zusammenfassung und Feedback

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-06 (Version 0.28.0)

## Ziel & Scope
Das Spiel ist online, aber noch ohne Tester. Diese Phase soll Spieler zum Wiederkommen bringen und Rückmeldungen ohne Umweg über Discord ermöglichen.

**In dieser Phase:**
- **„Während du weg warst“:** Wer nach einigen Ticks zurückkommt (Seite neu geöffnet oder Browser-Tab wieder sichtbar), sieht oben eine Zusammenfassung seit dem letzten Besuch.
- **Hinweis im Browser-Tab:** Solange der Tab im Hintergrund liegt, zeigt der Titel die Zahl neuer Angriffe und Spionagefälle gegen das eigene Imperium.
- **Feedback:** Knopf „Feedback“ im Spiel und auf dem Startbildschirm. Der Server speichert die Nachricht; Admins sehen sie in der Admin-Ansicht, Betreiber per `npm run feedback`.

**Nicht in dieser Phase:** Push-Benachrichtigungen oder E-Mail (kein Konto-Kontakt gespeichert), Antworten auf Feedback, Discord-Webhook.

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Feedback auch aus dem Einzelspiel:** Der Browser baut dafür kurz eine Verbindung zum voreingestellten Server auf (gespeicherte Online-Adresse, sonst `VITE_GAME_SERVER_URL`), schickt die Nachricht und trennt wieder. Ohne Anmeldung, begrenzt je IP-Adresse.
- **Zustellung:** Admin-Ansicht (eigener Bereich mit Zähler für Ungelesenes) und Kommandozeile `npm run feedback`. Kein Webhook.

## Weitere Entscheidungen
- **Zusammenfassung:**
  - Reine Auswertung der Spielersicht in game-core (`summarizeSince(view, since)`): Ereignisse seit dem letzten gesehenen Ereignis plus Verlauf (Platz, Punkte, Ressourcen). Testbar, ohne neue Spielregel und ohne neuen Spielstand.
  - Inhalt: Angriffe gegen dich (abgewehrt/verloren, verlorene Schiffe und Quadranten, Racherecht), eigene Angriffe (gewonnen, eroberte Quadranten), Spionage gegen dich (Raub, Sabotage), eigene Spionageberichte, fertige Einrichtungen, Schiffe, Forschungen und Aufträge, verworfene Warteschlangen-Einträge, Platz und Punkte vorher/nachher, Hinweis auf Stillstand (nichts im Bau bzw. keine Forschung).
  - Die Ereignisliste ist je Imperium auf `MAX_EVENTS_PER_EMPIRE` gekappt, der Verlauf auf `EMPIRE_HISTORY_TICKS`. Reicht die Abwesenheit weiter zurück, sagt die Zusammenfassung „unvollständig“.
  - **Wann:** Die Lesemarke (Tick und letzte Ereignis-ID) speichert der Browser je Partie im `localStorage` und schreibt sie fort, solange die Seite sichtbar ist. Wird die Seite geöffnet oder wieder sichtbar und sind seit der Marke mindestens `AWAY_MIN_TICKS` (Web, 3) Ticks vergangen, erscheint die Zusammenfassung über dem Reiter, bis „Verstanden“ sie schließt. Das gilt online und im Einzelspiel (Auto-Tick im Hintergrund).
- **Tab-Titel:** `(<Anzahl>) Quadrant Reign`, zurückgesetzt, sobald die Seite wieder sichtbar ist.
- **Feedback:**
  - Arten: Fehler, Idee, Balancing, Sonstiges. Text bis 2.000 Zeichen, Zeilenumbrüche erlaubt.
  - Mitgeschickt wird ein kleiner Kontext, den der Dialog vorher anzeigt: Version, Modus, Sprache, Tick, Rasse, offener Reiter, schmaler/breiter Bildschirm. Online zusätzlich Konto und Imperium (vom Server aus der Verbindung, nicht vom Client).
  - Speicherung in einer eigenen SQLite-Datei (`FEEDBACK_FILE`, Standard `data/feedback.db`), getrennt von den Konten.
  - Grenzen (Serverkonfiguration in `security.ts`, kein Balancing): `FEEDBACK_PER_IP_PER_HOUR` (5) und `FEEDBACK_PER_HOUR` (30) für alle zusammen.
  - **Datenschutz:** Der Datenexport eines Kontos enthält sein Feedback (Exportformat 2). Beim Löschen des Kontos bleibt das Feedback ohne Konto, Imperium und Namen erhalten; der Dialog weist darauf hin.
- **Protokoll 9:** neue Nachrichten `FEEDBACK`/`FEEDBACK_RESULT` (auch vor Anmeldung und Beitritt) und `ADMIN_FEEDBACK`/`ADMIN_FEEDBACK_READ`, neue Fehlercodes `INVALID_FEEDBACK`, `FEEDBACK_RATE_LIMITED`.
- **Version:** 0.28.0. Premium wird Phase 29.
- **Verlauf 1.000 Ticks (Wunsch des Users während der Phase):** `EMPIRE_HISTORY_TICKS` und `MARKET_HISTORY_TICKS` von 100 auf 1.000. Die Wertetabelle unter den Diagrammen rendert erst beim Aufklappen, sonst stünden bis zu 1.000 Zeilen je Diagramm im DOM.

## Arbeitspakete
- [x] AP1 – game-core: `summarizeSince`, Feedback-Typen und -Prüfung im Protokoll, Protokoll 9; Tests
- [x] AP2 – Server: Feedback-Speicher, Nachrichten, Grenzen, Admin-Weitergabe, Export/Löschen, `npm run feedback`; Tests
- [x] AP3 – Web: Rückkehr-Zusammenfassung mit Lesemarke, Tab-Titel, Feedback-Dialog (online und Einzelspiel), Feedback in der Admin-Ansicht; Texte DE/EN; Unit-Tests
- [x] AP4 – Browser-Tests (Desktop + Smartphone), Screenshots, Hilfe, Spielanleitung, README
- [x] AP5 – Version 0.28.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 game-core: summary.ts, Feedback im Protokoll, Protokoll 9, Verlauf 1.000 Ticks | ✅ | ✅ game-core 360 |
| 2026-12-06 | AP2 Server: FeedbackStore, Grenzen, Admin-Weitergabe, Export/Löschen, `npm run feedback`, Fix broadcastAdmin | ✅ | ✅ Server 105 |
| 2026-12-06 | AP3 Web: useAway/AwayPanel, Tab-Titel, FeedbackDialog, Admin-Feedback, Theme-Farbe `backdrop`, faule Diagrammtabelle | ✅ | ✅ Web 183 |
| 2026-12-06 | AP4 Browser-Tests (return-feedback.spec, mobile.spec), Screenshots geprüft, Hilfe, Spielanleitung, README | ✅ | ✅ e2e 104 (52 andere Engine übersprungen), Build ✅ |
| 2026-12-06 | AP5 Version 0.28.0, CHANGELOG, Neuigkeiten, plan.md | ✅ | ✅ |

## Implementierungsnotizen
- **game-core `summary.ts`:** `seenMarker(view)` = Tick + höchste Ereignis-ID (−1 ohne Ereignisse); `summarizeSince` zählt nur Ereignisse mit größerer ID; `complete` ist falsch, wenn die Ereignisliste voll ist und ältere fehlen könnten oder der Verlauf nicht bis zur Marke reicht. `countAlertsSince` zählt Kämpfe als Verteidiger und `SPY_INCIDENT`.
- **Web `away.ts`/`useAway.ts`:** Marken je Partie unter `quadrant-reign.seen` (online `online|<url>|<id>`, Einzelspiel `local`), prototypsicher gespeichert. Marke aus der Zukunft (neue Einzelpartie) zählt nicht und wird sofort überschrieben. Eine offene Zusammenfassung wächst beim nächsten Zurückkehren weiter (`shownFrom`).
- **Feedback ohne Online-Partie:** `sendFeedbackOnce` öffnet eine eigene WebSocket-Verbindung (Zeitlimit 10 s), schickt `FEEDBACK` vor jedem Beitritt und schließt nach `FEEDBACK_RESULT`. Der Server nimmt `FEEDBACK` deshalb auch ohne Anmeldung/Beitritt an.
- **Server:** Konto und Imperium hängt der Server aus der Verbindung an, nie aus der Nachricht. Kontolöschung anonymisiert das Feedback; der Export (Format 2) enthält es.
- **Fix:** `broadcastAdmin` brach ab, wenn nur `ADMIN_ACCOUNTS` (ohne `ADMIN_EMPIRES`) gesetzt war – Admins per Konto bekamen nach Ticks keine Admin-Sicht.
- **Testserver:** `playwright.config.ts` setzt eigene temporäre `FEEDBACK_FILE`, damit Browser-Tests nie in `data/feedback.db` schreiben.
- **Nach dem Release (CI rot auf WebKit):** `loadSession` schrieb den Spielstand, während die Startseite noch lud; diese startete die Partie und überschrieb die zurückgesetzte Lesemarke vor dem Reload. `loadSession` wartet jetzt, bis die Seite fertig ist. Zusätzlich übernimmt `useAway` beim Registrieren des `visibilitychange`-Listeners den aktuellen Sichtbarkeitsstand (Absicherung, falls die Seite zwischen Rendern und Effekt sichtbar wird). Der Layout-Check unter der Zusammenfassung wartet, bis das Diagramm seine Breite gemessen hat.
- **Smartphone:** `textarea` steht jetzt in der Grundregel für Formularelemente; so gilt die 16-px-Regel für Touch-Geräte auch dort (iOS zoomt sonst hinein).

## Offene Punkte
- Nach den ersten Rückmeldungen prüfen, ob ein Discord-Webhook für neues Feedback lohnt.
