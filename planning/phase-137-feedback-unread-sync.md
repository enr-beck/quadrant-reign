# Phase 137: Zahl ungelesener Rückmeldungen nach Änderungen über die Kommandozeile aktualisieren

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-15 (Version 0.99.0, Spieler-Feedback #33)

## Ausgangslage
Admins sehen im Admin-Bereich die Rückmeldungen der Spieler und die Zahl der ungelesenen (Abzeichen am Menü). Der Server schickt die Liste (`ADMIN_FEEDBACK`) nur beim Betreten der Partie, bei neuem Feedback und beim Als-gelesen-Markieren im Admin-Bereich. Die Kommandozeile `feedbackCli.ts read <ID>` läuft als eigener Prozess und schreibt direkt in `feedback.db`; der laufende Server bemerkt das nicht, die Zahl bleibt bis zum Neuladen stehen (Feedback #33).

## Ziel & Scope
- Der Server gleicht nach jedem Tick die Zahl ungelesener Einträge mit der zuletzt verschickten ab und schickt bei einer Änderung allen verbundenen Admins die aktuelle Liste.
- **Nicht** im Scope: sofortige Benachrichtigung (Dateiüberwachung oder Signal aus der Kommandozeile); eine Verzögerung bis zum nächsten Tick reicht.

## Entscheidungen
- **Abgleich beim Tick statt Dateiüberwachung:** eine `COUNT(*)`-Abfrage je Tick ist vernachlässigbar, braucht keine Prozess-Kommunikation und erfasst auch Änderungen von Hand in der Datenbank. Neue Einträge über den Server werden weiter sofort verschickt.
- **Vergleichswert:** die zuletzt an Admins verschickte Zahl (`adminFeedbackMessage` merkt sie sich); gleich → nichts senden.
- **Version:** nächste Minor-Version 0.99.0 (0.98.0 ist veröffentlicht), weil der Server betroffen ist; Protokollversion bleibt (keine neue Nachricht).

## Arbeitspakete
- [x] Server: `syncAdminFeedback()` im Kontext, Aufruf am Ende von `runTick`
- [x] Servertest (`feedback-reports.test.ts`): Markieren direkt im Store → nach dem Tick neue Zahl beim Admin; ohne Änderung keine Nachricht
- [x] Version 0.99.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-15: Phase angelegt (Feedback #33, Zustimmung des Users).
- 2026-12-15: `syncAdminFeedback()` in `handlers/createContext.ts` (merkt sich die zuletzt verschickte Zahl), Aufruf am Ende von `runTick` in `server.ts`. Servertest ergänzt (ohne den Aufruf schlägt er fehl). Typecheck ✅, Unit-Tests 1720/1720 ✅, Web-Build ✅, `news.test.ts` ✅, Screenshots unverändert.
- 2026-12-15: Veröffentlicht als `v0.99.0` (Commit f46d1de; zusammen mit Darstellungsgröße, CLI-Doku, Wappenfarben und kurzem Aufklärungs-Code). E2E vollständig grün (alle drei Projekte), Release, Pages und Deploy server grün; `/health` meldet 0.99.0, Protokoll 53, Tick 1920. Live-Test des offenen Punkts steht beim User.

## Offene Punkte
- Nach dem Deployment live testen: Feedback per Kommandozeile als gelesen markieren, Abzeichen verschwindet spätestens nach dem nächsten Tick (User).
