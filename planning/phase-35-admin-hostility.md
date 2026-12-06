# Phase 35: Admin – Angriffe und Spionage nachvollziehen

> Übersicht: [plan.md](plan.md) · Stand: 📝 Vorschlag, wartet auf Freigabe des Users

## Ziel & Scope
Wunsch des Users vom 2026-12-06: In der Admin-Ansicht nachsehen können, **wer ein bestimmtes Imperium angegriffen, ausspioniert, bestohlen oder sabotiert hat**.

Heute geht das nur von Hand über `state.events` in `data/game.json`. Das hat drei Haken:
- Je Imperium bleiben nur die letzten 100 Ereignisse (`MAX_EVENTS_PER_EMPIRE`). Bei aktiven Tätern verschwinden ältere Einträge schnell.
- Erfolgreiche Spionage steht nur beim **Täter** (`SPY_REPORT`). Das Ereignis des Opfers (`SPY_INCIDENT`) nennt bei Erfolg keinen Täter, und erfolgreiche Aufklärung erzeugt beim Opfer gar kein Ereignis.
- Ereignisse haben nur einen Tick, keine Uhrzeit.

**In dieser Phase:**
- Ein eigenes, dauerhaftes **Feindseligkeits-Protokoll** auf dem Server. Es enthält alle Angriffe und Spionagemissionen mit Täter, Ziel, Ergebnis, Tick und Uhrzeit, auch die der KI.
- In der Admin-Ansicht ein neuer Bereich **„Angriffe & Spionage“** mit Filtern nach Ziel, Täter und Art, dazu die gerade **anfliegenden Flotten**.
- Im Editor eines Imperiums ein Abschnitt mit den Angriffen auf dieses Imperium und von ihm aus.

**Nicht in dieser Phase:**
- Spieler sehen nichts Neues. Die Täter erfolgreicher Spionage bleiben für sie unbekannt.
- Keine Auswertung über Zeiträume, keine Statistiken und keine Warnungen bei auffälligem Verhalten (z. B. Mehrfachkonten, die sich gegenseitig beliefern). Das ist ein Kandidat fürs Backlog.
- Keine Kommandozeile (`npm run …`). Sie lässt sich später auf demselben Protokoll aufsetzen.

## Entscheidungen (Vorschlag, mit dem User abzustimmen)
- **Protokoll liegt beim Server, nicht im `GameState`.** Begründung wie beim Admin-Änderungsprotokoll (Phase 23): Es ist Betrieb, keine Spielregel. Der Spielstand wächst nicht, und die Spielersicht bleibt unberührt.
- **Quelle sind die vorhandenen Ereignisse.** Kein neuer Code in Kampf oder Spionage nötig:
  - game-core bekommt eine reine Funktion `extractHostileActions(events, afterEventId)`. Sie macht aus `COMBAT` (nur `role: 'attacker'`, damit jeder Kampf einmal zählt) und `SPY_REPORT` je einen Eintrag.
  - Der Server ruft sie nach jeder Aktion und jedem Tick mit der zuletzt verarbeiteten Ereignis-ID auf. Da Ereignis-IDs fortlaufend sind, wird nichts doppelt oder gar nicht erfasst.
  - Beim ersten Start nach dem Update füllt sich das Protokoll aus den noch vorhandenen Ereignissen. Es reicht also so weit zurück, wie `state.events` es heute erlaubt.
- **Eintrag:** laufende Nummer, Uhrzeit (Server), Tick, Täter (ID und Name), Ziel (ID und Name) und Art (`attack`, `recon`, `theft`, `sabotage`). Dazu je nach Art:
  - Spionage: Erfolg, Spione geschickt und verloren, Beute bzw. zerstörte Schiffe
  - Angriff: Sieg, Verluste beider Seiten, eroberte Quadranten
  - Den vollen Aufklärungsbericht speichern wir **nicht**, nur „Aufklärung erfolgreich“. Das hält die Datei klein.
- **Speicherung:** optionales Feld `hostileLog` in der Speicherdatei (wie `adminLog`, Format bleibt gleich). Die Größe begrenzt die Serverkonfiguration `HOSTILE_LOG_SIZE` (Standard 5.000, die ältesten fallen heraus). Sicherungen enthalten es automatisch.
- **Versand nur auf Anfrage:** Das Protokoll kann groß werden, deshalb geht es nicht mit jedem `ADMIN_STATE` mit.
  - Neue Nachricht `ADMIN_HOSTILE_QUERY` mit optionalen Filtern (`targetId`, `actorId`, `kind`) und Seitenangabe (`beforeId`, höchstens 100 Einträge).
  - Antwort `ADMIN_HOSTILE_LOG`. Nur Admins bekommen sie; andere erhalten `NOT_ADMIN`.
  - Neue Protokollversion 12: Server und Web müssen zusammen aktualisiert werden.
- **Anfliegende Flotten** gehören zur Admin-Übersicht aus game-core (`getAdminView`): je Flotte Besitzer, Ziel, Schiffe und Ankunftstick. Sie kommen mit dem normalen `ADMIN_STATE`.
- **Web:**
  - In der Admin-Ansicht ein Unterbereich `#admin/hostility`. Darin:
    - Filter (Ziel, Täter, Art) als eigene Auswahlfelder
    - eine Tabelle, neueste zuerst, mit „Ältere laden“
    - darüber die anfliegenden Flotten
  - Spalten: Zeit/Tick, Täter, Ziel, Art, Ergebnis und Details (Beute, zerstörte Schiffe, Verluste, Quadranten).
  - Im Editor eines Imperiums ein Abschnitt mit den letzten Einträgen, in denen es Ziel oder Täter ist, sowie ein Link zum gefilterten Bereich.
  - Alle Texte in `de.ts`/`en.ts`. Tabellenzellen bekommen `data-label`.
- **Version:** 0.35.0.

## Arbeitspakete
- [ ] AP1 – game-core: Typ `HostileLogEntry`, `extractHostileActions`, anfliegende Flotten in `getAdminView`, Protokoll 12 (`ADMIN_HOSTILE_QUERY`, `ADMIN_HOSTILE_LOG`, Parser); Tests
- [ ] AP2 – Server: Protokoll im Raum (Erfassung nach Aktion und Tick, Erstbefüllung, Begrenzung), Speicherdatei, `HOSTILE_LOG_SIZE`, Anfrage mit Filtern und Seiten, Admin-Prüfung; Tests
- [ ] AP3 – Web: Bereich „Angriffe & Spionage“, Filter, Nachladen, anfliegende Flotten, Abschnitt im Editor, Texte, Styles
- [ ] AP4 – Tests: Render- und Reducer-Tests, Playwright (Desktop und `mobile.spec.ts`), Screenshots prüfen
- [ ] AP5 – Version 0.35.0, Changelog, Neuigkeiten, README (neue Umgebungsvariable), Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | Plan angelegt | – | – |

## Implementierungsnotizen
- (noch keine)

## Offene Punkte
- **Freigabe:** Passen Umfang und Entscheidungen? Insbesondere:
  - Standardgröße 5.000 Einträge
  - kein voller Aufklärungsbericht
  - KI-Aktionen werden mitprotokolliert
- **Nummer:** Phase 35, weil 33 (Zahlen abkürzen) und 34 (Premium) schon vergeben sind. Sie kann vor Phase 34 umgesetzt werden, die erst ansteht, wenn regelmäßig Spieler da sind.
- **Datenschutz:** Das Protokoll enthält nur Imperium-IDs und -Namen, keine Konten oder IPs. Beim Löschen eines Kontos übernimmt die KI das Imperium (Phase 26), die ID bleibt. Zu klären: Müssen Einträge dabei anonymisiert werden, oder reicht es, dass sie keine personenbezogenen Daten enthalten? In der Datenschutzerklärung erwähnen, sobald es eine gibt.
