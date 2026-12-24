# Phase 167: Konten, Zufall, Last und Fehleranzeige

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.113.0 (Code-Review 2026-12-23, Punkte 7–11 und Rest aus 3; Auftrag des Users)

## Ziel & Scope
- **Formulare:** Nach einem Fehler im Server ist jede wartende Ansicht wieder bedienbar.
- **Einzelspiel:** Bei vollem Browserspeicher läuft das Spiel weiter und zeigt einen Hinweis; andere Darstellungsfehler fängt eine Seite mit „Neu laden“ ab.
- **Konten:** Imperien bleiben nach dem Einspielen einer Sicherung bei ihrem Konto.
- **Zufall:** Das Online-Spiel mischt vor jedem Tick frischen Zufall ein; der Spielkern bleibt deterministisch.
- **Last:** Weniger Schreiben und Senden je Aktion, langsame Verbindungen belegen nur begrenzt Speicher.
- **Kontolöschung:** Wirkt in allen Welten, der Datenschutztext stimmt damit überein.
- **Nicht** im Scope: die übrigen Punkte des Reviews.

## Entscheidungen
- **Version:** in die offene Version 0.113.0 eingearbeitet (v0.113.0 ist noch nicht getaggt); Protokollversion bleibt 57, neue Felder sind optional.
- **Kennung eines Kontos (User, 2026-12-23):** Nummer und Anlagezeitpunkt zusammen; der Spielstand merkt sich beides. Beim Einspielen springt zusätzlich der Zähler hoch. Kein Umbau der Kontendatenbank, damit Welten mit älterer Version weiterlaufen.
- **Imperien ohne Konto nach dem Einspielen (User, 2026-12-23):** bleiben stehen, das Log nennt sie beim Start.
- **Zufall (User, 2026-12-23):** Glücksfaktor im Bericht gerundet und im Online-Spiel vor jedem Tick frischer Zufall; die letzten Werte liegen im Spielstand, damit ein Tick aus einer Sicherung nachrechenbar bleibt.

- **Speichern (User, 2026-12-24):** Aktionen gebündelt, fest höchstens 5 Sekunden (`SAVE_BUNDLE_MS`), nicht abhängig von der Tickdauer. Ticks, neue Imperien, Löschungen, Admin-Eingriffe und Season-Wechsel sofort.
- **Senden (User, 2026-12-23):** Der Handelnde sofort, andere gebündelt nach höchstens 1 s und nur bei Änderungen für sie. Verlaufsdaten nicht jedes Mal mitschicken: ja, als freiwilliger Zusatz im Protokoll (Nummer bleibt 57), eigener Pull Request.
- **Kontolöschung (User, 2026-12-23):** in allen Welten innerhalb von 10 Sekunden, sonst beim nächsten Start; umfasst zusätzlich den Chat archivierter Seasons. Nach einer Passwortänderung enden Verbindungen in allen Welten, außer auf dem Gerät, das ändert.
- **Kontendatenbank ohne neue Schema-Version:** Die Liste gelöschter Konten (Tabelle und Trigger) kommt ohne `user_version` dazu, weil Welten mit älterer Version dieselbe Datei benutzen und sonst nicht mehr starten.

## Arbeitspakete
- [x] Formulare nach `SERVER_ERROR` wieder frei
- [x] Einzelspiel bei vollem Speicher, Fehlergrenze
- [x] Kennung der Konten
- [x] Zufall im Online-Spiel
- [x] Speichern und Senden bündeln, langsame Verbindungen (mit Messung vorher/nachher)
- [x] Kontolöschung und Passwortwechsel in allen Welten, Datenschutztext (Vorlage an den User)
- [x] CHANGELOG, Neuigkeiten, Hilfe

## Statuslog
- 2026-12-23: Phase angelegt.
- 2026-12-23: `SERVER_ERROR` nennt die Nummer der gescheiterten Anfrage; wartende Ansichten werden darüber frei (`failedRequest.ts`). Tests: `server/errors.test.ts`, `e2e/admin.spec.ts` („Formulare sind nach einem Fehler im Server wieder frei“).
- 2026-12-24: Übrige Punkte umgesetzt. Tests: `persistence.test.ts`, `e2e/game/start.spec.ts`, `e2e/mobile/start-nav.spec.ts` (Speicher voll, Fehlerseite); `accounts.test.ts`, `room.test.ts`, `backup.test.ts`, `main.test.ts` (Konten, Zufall, Beenden); `saver.test.ts`, `stateBroadcast.test.ts` (Bündeln, langsame Verbindungen); `server/accountSync.test.ts` (Löschung und Passwort in allen Welten).
- 2026-12-24: Messung mit `loadCli.ts` (40 Imperien, 20 Verbundene, 1.200 Ticks, 60 Aktionen im Abstand von 200 ms), je Aktion vorher → nachher: geschrieben 5,69 → 0,28 MB, gesendet 3,37 → 0,17 MB, Rechenzeit 65 → 14 ms, Antwort beim Handelnden 67 → 4 ms. Bei 1.500 ms Abstand: 5,69 → 1,52 MB, 3,37 → 0,21 MB, 70 → 59 ms, 62 → 4 ms.
- 2026-12-24: Verlauf nur ergänzend senden (eigener Pull Request): `keepsHistory` in `JOIN`, `historyTail` in `TICK_UPDATE`/`STATE_UPDATE`. Gesendet je Aktion 0,17 → 0,10 MB. Tests: `stateBroadcast.test.ts`, `server/connection.test.ts`, `online.test.ts`.
- 2026-12-24: Veröffentlicht mit `v0.113.0` (`8749151`), läuft auf Prisma; Vega/Altair noch auf 0.112.2 (Ablauf und Prüfung: phase-165-world-web.md).

## Offene Punkte
- Datenschutztext: vom User am 2026-12-24 freigegeben, wie im Entwurf.
- Freigabe für Vega/Altair (`/promote`) durch den User.
