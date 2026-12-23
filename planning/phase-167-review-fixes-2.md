# Phase 167: Konten, Zufall, Last und Fehleranzeige

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Code-Review 2026-12-23, Punkte 7–11 und Rest aus 3; Auftrag des Users)

## Ziel & Scope
- **Formulare:** Nach einem Fehler im Server ist jede wartende Ansicht wieder bedienbar.
- **Einzelspiel:** Bei vollem Browserspeicher läuft das Spiel weiter und zeigt einen Hinweis; andere Darstellungsfehler fängt eine Seite mit „Neu laden“ ab.
- **Konten:** Imperien bleiben nach dem Einspielen einer Sicherung bei ihrem Konto.
- **Zufall:** Berichte lassen keinen Schluss auf kommende Ticks zu; der Spielkern bleibt deterministisch.
- **Last:** Weniger Schreiben und Senden je Aktion, langsame Verbindungen belegen nur begrenzt Speicher.
- **Kontolöschung:** Wirkt in allen Welten, der Datenschutztext stimmt damit überein.
- **Nicht** im Scope: die übrigen Punkte des Reviews.

## Entscheidungen
- **Version:** in die offene Version 0.113.0 eingearbeitet (v0.113.0 ist noch nicht getaggt); Protokollversion bleibt 57, neue Felder sind optional.
- **Kennung eines Kontos (User, 2026-12-23):** Nummer und Anlagezeitpunkt zusammen; der Spielstand merkt sich beides. Beim Einspielen springt zusätzlich der Zähler hoch. Kein Umbau der Kontendatenbank, damit Welten mit älterer Version weiterlaufen.
- **Imperien ohne Konto nach dem Einspielen (User, 2026-12-23):** bleiben stehen, das Log nennt sie beim Start.
- **Zufall (User, 2026-12-23):** Glücksfaktor im Bericht gerundet und im Online-Spiel vor jedem Tick frischer Zufall; die letzten Werte liegen im Spielstand, damit ein Tick aus einer Sicherung nachrechenbar bleibt.

## Arbeitspakete
- [x] Formulare nach `SERVER_ERROR` wieder frei
- [ ] Einzelspiel bei vollem Speicher, Fehlergrenze
- [ ] Kennung der Konten
- [ ] Zufall im Online-Spiel
- [ ] Speichern und Senden bündeln, langsame Verbindungen (mit Messung vorher/nachher)
- [ ] Kontolöschung und Passwortwechsel in allen Welten, Datenschutztext (Vorlage an den User)
- [ ] CHANGELOG, Neuigkeiten, Hilfe

## Statuslog
- 2026-12-23: Phase angelegt.
- 2026-12-23: `SERVER_ERROR` nennt die Nummer der gescheiterten Anfrage; wartende Ansichten werden darüber frei (`failedRequest.ts`). Tests: `server/errors.test.ts`, `e2e/admin.spec.ts` („Formulare sind nach einem Fehler im Server wieder frei“).

## Offene Punkte
- Merge, Tag und Freigabe für die Live-Welten macht der User.
