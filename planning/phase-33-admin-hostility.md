# Phase 33: Admin – Angriffe und Spionage nachvollziehen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.33.0)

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

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Protokoll liegt beim Server, nicht im `GameState`.** Begründung wie beim Admin-Änderungsprotokoll (Phase 23): Es ist Betrieb, keine Spielregel. Der Spielstand wächst nicht, und die Spielersicht bleibt unberührt.
- **Quelle sind die vorhandenen Ereignisse.** Kein neuer Code in Kampf oder Spionage nötig:
  - game-core bekommt eine reine Funktion `getHostileActions(state, afterEventId)`. Sie macht aus `COMBAT` (nur `role: 'attacker'`, damit jeder Kampf einmal zählt) und `SPY_REPORT` je einen Eintrag.
  - Der Server ruft sie nach jeder Aktion und jedem Tick mit der zuletzt verarbeiteten Ereignis-ID auf. Da Ereignis-IDs fortlaufend sind, wird nichts doppelt oder gar nicht erfasst.
  - Beim ersten Start nach dem Update füllt sich das Protokoll aus den noch vorhandenen Ereignissen. Es reicht also so weit zurück, wie `state.events` es heute erlaubt.
- **Eintrag:** laufende Nummer, Uhrzeit (Server), Tick, Täter (ID und Name), Ziel (ID und Name) und Art (`attack`, `recon`, `theft`, `sabotage`). Dazu je nach Art:
  - Spionage: Erfolg, Spione geschickt und verloren, Beute bzw. zerstörte Schiffe
  - Angriff: Sieg, Verluste beider Seiten, eroberte Quadranten
  - Den vollen Aufklärungsbericht speichern wir **nicht**, nur „Aufklärung erfolgreich“. Das hält die Datei klein.
- **Speicherung in SQLite statt in der Speicherdatei** (mit dem User abgestimmt am 2026-12-06):
  - **Grund:** Gemessen fallen in der laufenden Partie etwa **3 Einträge je Tick** an, vor allem durch die KI. Bei 30 s je Tick sind das rund 8.600 am Tag und gut 3 Mio. im Jahr.
    - In der Speicherdatei wären 5.000 Einträge schon nach etwa 14 Stunden voll.
    - Außerdem wird die ganze Datei bei jedem Tick neu geschrieben, und das wird mit jedem Eintrag langsamer.
  - **Neue Datei `hostility.db`:** eigene Datenbank über `node:sqlite`, wie Konten und Feedback. Pfad aus der Serverkonfiguration `HOSTILITY_FILE`, Standard `data/hostility.db`.
    - Eine Tabelle mit Indizes auf (Ziel, ID) und (Täter, ID). Filtern und seitenweises Laden bleiben damit auch bei Millionen Zeilen schnell.
    - Ergebnisdetails (Beute, Verluste, zerstörte Schiffe) stehen als JSON in einer Spalte.
    - Jeder Eintrag geht nur in eine Zeile, deshalb bremst die Größe weder das Speichern noch den Tick.
  - **Aufbewahrung nach Alter statt nach Anzahl:** Die Serverkonfiguration `HOSTILITY_KEEP_DAYS` (Standard 90, `0` = unbegrenzt) legt fest, wie lange Einträge bleiben. Ältere werden einmal pro Stunde gelöscht.
    - Bei etwa 200 Byte je Zeile sind das rund 150 MB für 90 Tage. Ohne Grenze wären es rund 600 MB im Jahr.
  - **Passend zum Spielstand:** Jede Zeile speichert die Ereignis-ID und eine Kennung der Partie (`matchId`, siehe Implementierungsnotizen).
    - Beim Start löscht der Server Zeilen dieser Partie, deren Ereignis-ID ≥ `state.nextEventId` ist. Nach einem Absturz fällt der Spielstand auf die letzte Speicherung zurück, und diese Ereignisse haben dann nie stattgefunden.
    - Danach trägt er fehlende Einträge aus `state.events` nach.
    - Abfragen zeigen nur die laufende Partie.
  - **Sicherungen:** `hostility.db` kommt zu den automatischen Sicherungen und zu `npm run backup` dazu (`sqliteSource`, Phase 29).
    - Da jede Sicherung die ganze Datenbank kopiert, wachsen die Sicherungen mit.
    - Die Aufbewahrungsdauer begrenzt das. Bei Bedarf kann `hostility.db` später seltener gesichert werden.
- **Versand nur auf Anfrage:** Das Protokoll kann groß werden, deshalb geht es nicht mit jedem `ADMIN_STATE` mit.
  - Neue Nachricht `ADMIN_HOSTILE_QUERY` mit optionalen Filtern (`targetId`, `actorId`, `kind`) und Seitenangabe (`beforeId`, höchstens 100 Einträge).
  - Antwort `ADMIN_HOSTILE_LOG`. Nur Admins bekommen sie; andere erhalten `NOT_ADMIN`.
  - Neue Protokollversion 13 (12 kam mit Phase 32): Server und Web müssen zusammen aktualisiert werden.
- **Anfliegende Flotten** gehören zur Admin-Übersicht aus game-core (`getAdminView`): je Flotte Besitzer, Ziel, Schiffe und Ankunftstick. Sie kommen mit dem normalen `ADMIN_STATE`.
- **Web:**
  - In der Admin-Ansicht ein Unterbereich `#admin/hostility`. Darin:
    - Filter (Ziel, Täter, Art) als eigene Auswahlfelder
    - eine Tabelle, neueste zuerst, mit „Ältere laden“
    - darüber die anfliegenden Flotten
  - Spalten: Zeit/Tick, Täter, Ziel, Art, Ergebnis und Details (Beute, zerstörte Schiffe, Verluste, Quadranten).
  - Im Editor eines Imperiums ein Abschnitt mit den letzten Einträgen, in denen es Ziel oder Täter ist, sowie ein Link zum gefilterten Bereich.
  - Alle Texte in `de.ts`/`en.ts`. Tabellenzellen bekommen `data-label`.
- **Version:** 0.33.0. Ursprünglich als Phase 35 angelegt; auf Wunsch des Users vorgezogen, „Große Zahlen abkürzen“ wird Phase 34, Premium Phase 35.

## Arbeitspakete
- [x] AP1 – game-core: Typ `HostileLogEntry`, `getHostileActions`, anfliegende Flotten in `getAdminView`, Protokoll 13 (`ADMIN_HOSTILE_QUERY`, `ADMIN_HOSTILE_LOG`, Parser); Tests
- [x] AP2 – Server: `hostility.db` (Tabelle, Indizes, `HOSTILITY_FILE`, `HOSTILITY_KEEP_DAYS`), Erfassung nach Aktion und Tick, Abgleich mit dem Spielstand beim Start, stündliches Aufräumen, Sicherungen, Anfrage mit Filtern und Seiten, Admin-Prüfung; Tests (auch Abgleich nach simuliertem Absturz)
- [x] AP3 – Web: Bereich „Angriffe & Spionage“, Filter, Nachladen, anfliegende Flotten, Abschnitt im Editor, Texte, Styles
- [x] AP4 – Tests: Render- und Reducer-Tests, Playwright (Desktop und `mobile.spec.ts`), Screenshots prüfen
- [x] AP5 – Version 0.33.0, Changelog, Neuigkeiten, Plan (README schon in AP2)

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | Plan angelegt | – | – |
| 2026-12-06 | Plan: SQLite statt Speicherdatei (gemessen ~3 Einträge/Tick), Datenschutz geklärt | – | – |
| 2026-12-06 | Freigabe (90 Tage, KI mitprotokollieren), als Phase 33 vorgezogen | – | – |
| 2026-12-06 | AP1 – game-core: `getHostileActions`, `matchesHostileFilter`, `incomingFleets`, Protokoll 13 | ✅ | core 392, server 119, web 185; E2E 109 bestanden, Build ✅ |
| 2026-12-06 | AP2 – Server: `hostility.db`, Erfassung, Abgleich, Aufräumen, Sicherungen, Abfrage; README | ✅ | core 392, server 133, web 185; E2E 109 bestanden, Build ✅ |
| 2026-12-06 | AP3/AP4 – Web: Seite „Angriffe & Spionage“, Abschnitt im Editor, Einstieg in der Übersicht; Tests | ✅ | core 392, server 133, web 194; E2E 114 bestanden, Build ✅ |
| 2026-12-06 | AP5 – Version 0.33.0, Changelog, Neuigkeiten, Plan | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- **AP1:** Neue Datei `game-core/src/hostility.ts`:
  - `getHostileActions(state, afterEventId)` liest nur die Ereignisse des Täters (`COMBAT` mit `role: 'attacker'`, `SPY_REPORT`). Namen kommen aus dem aktuellen Spielstand; unbekannte Imperien behalten ihre ID als Namen. Der Aufklärungsbericht (`intel`) wird nicht übernommen.
  - `matchesHostileFilter` dient als Referenz für Tests. Der Server filtert in SQL.
- **Typen:** `HostileAction` (Ergebnis als Union je Art, `HostileOutcome`), `HostileLogEntry` (+ `id`, `at`), `HostileFilter` (`targetId`, `actorId`, `involvedId` = Täter oder Ziel, `kind`).
- **`AdminView.incomingFleets`:** nur Flotten auf dem Hinflug mit `ticksLeft` (Restflugzeit) statt eines Ankunftsticks, um Verwechslungen um einen Tick zu vermeiden. Sortiert nach Ankunft, dann Flotten-ID.
- **Protokoll 13:**
  - `ADMIN_HOSTILE_QUERY`: fremde Filterfelder werden verworfen; `beforeId` und `limit` sind positive ganze Zahlen, `limit` ≤ `HOSTILE_QUERY_MAX_LIMIT` (100).
  - `ADMIN_HOSTILE_LOG` mit `hasMore`.
- **Übergang bis AP2/AP3:** Der Server prüft das Admin-Recht und antwortet vorerst mit leerer Liste. Der Web-Reducer ignoriert `ADMIN_HOSTILE_LOG` noch.
- **AP2 – `matchId`:** Der `GameState` kennt seinen Seed nicht (nur den RNG-Zustand). Deshalb hat `GameRoom` eine zufällige `matchId` (UUID) im `RoomSnapshot`, neu bei jeder neuen Partie. Ein Spielstand ohne `matchId` (vor Phase 33) bekommt beim Laden eine neue, und `main.ts` speichert sofort. Sonst entstünde bei einem Absturz vor dem ersten Tick eine zweite Kennung mit doppelten Einträgen.
- **AP2 – `apps/server/src/hostility.ts` (`HostilityStore`):**
  - Tabelle `hostility` mit `UNIQUE (match_id, event_id)` und Indizes auf (Partie, Ziel, ID), (Partie, Täter, ID) und `created_at`.
  - Ergebnisdetails als JSON in `details`.
  - Der Fortschritt (zuletzt erfasste Ereignis-ID je Partie) steht in einer eigenen Tabelle `hostility_progress`, nicht als `MAX(event_id)`. Sonst würden Ereignisse nach dem Aufräumen aller Einträge einer Partie beim nächsten Start mit neuem Datum erneut eingetragen.
  - `record` schreibt in einer Transaktion. `reconcile` löscht Zeilen mit `event_id ≥ nextEventId`, setzt den Fortschritt zurück und trägt nach.
- **AP2 – Server:**
  - Nach jeder Änderung am Spielstand (alle bisherigen `onChange`-Stellen) läuft `changed()`: erst protokollieren, dann speichern.
  - Ein Fehler der Datenbank wird geloggt und hält Tick und Aktionen nicht auf.
  - Die Abfrage liest `limit + 1` Zeilen für `hasMore`.
- **AP2 – Betrieb:**
  - Neue Konfiguration `HOSTILITY_FILE` (Standard `data/hostility.db`) und `HOSTILITY_KEEP_DAYS` (90, `0` = unbegrenzt, höchstens 36.500).
  - Aufräumen beim Start und stündlich.
  - `hostility.db` ist Teil der automatischen Sicherungen und von `npm run backup`.
  - `playwright.config.ts` setzt eine temporäre `HOSTILITY_FILE` für beide Testserver.
- **AP2 – Start mit Kopie geprüft:**
  - Der aktuelle `apps/server/data/game.json` stammt noch aus der Zeit vor 0.32 und gilt als inkompatibel (Rassen-IDs). Er wird wie vorgesehen beiseitegelegt; das ist nicht Folge dieser Phase.
  - Mit einer neuen Partie startet der Server, und die `matchId` bleibt über einen Neustart erhalten.

- **AP3 – Web:**
  - `views/AdminHostility.tsx`: Seite unter `#admin/hostility`, mit vorbelegtem Ziel unter `#admin/hostility/<id>`.
    - Filter Ziel, Täter und Art.
    - Darüber die anfliegenden Flotten, nach dem Filter gefiltert.
    - Darunter das Protokoll mit „Ältere laden“.
  - Im Editor stehen die letzten 10 Einträge, in denen das Imperium Täter oder Ziel ist, mit Link zur Seite. In der Übersicht ist ein Einstiegskasten mit der Zahl der anfliegenden Flotten.
  - `game/hostility.ts`:
    - `applyHostilePage` führt Antworten zusammen: `reset`, `more`, `refresh`. Bei `refresh` kommt nur Neueres oben dazu. Bei einer Lücke (mehr als eine Seite neu) beginnt die Liste neu.
    - `useHostileLog` fragt bei Filterwechsel und bei jedem Tick an, höchstens eine Anfrage gleichzeitig.
    - Der Reducer hält nur die letzte Antwort (`adminHostile`); jede Liste erkennt ihre eigene an der Anfrage-Nummer.
  - **Auswahlfelder:** Beschriftung über `htmlFor` statt umschließendem `label`. Sonst gehören alle Optionen zum Namen des Felds („ZielAlleDraconis…“), wie der Browser-Test zeigte.
- **AP4 – Browser-Tests:**
  - Ein Ziel beendet den Anfängerschutz und verlässt die Partie. Ein Täter beendet den Schutz, bekommt per Admin-Editor Spione und Jäger, stiehlt und greift an.
  - Geprüft wird beides: auf dem Desktop mit Filtern und Editor-Link, auf dem Smartphone mit Layoutprüfung und Screenshot.
  - Der Admin-Testserver hat dafür jetzt 32 statt 16 Plätze (`ADMIN_SERVER_PLAYERS` in `playwright.config.ts`).

## Offene Punkte
- **Nach dem Update:**
  - Server neu starten. Mit Protokoll 13 müssen Server und Web beide 0.33.0 sein.
  - Ein Spielstand aus der Zeit vor 0.32 (wie zuletzt in `apps/server/data/game.json`) wird ohnehin verworfen, und eine neue Partie beginnt. Das Protokoll beginnt dann leer.
- **Backlog-Kandidaten:**
  - Auswertungen über Zeiträume, Warnungen bei auffälligem Verhalten (z. B. Mehrfachkonten).
  - Abfrage per Kommandozeile.
  - Partie-Auswahl: auf Wunsch des Users nicht nötig.
- ~~**Freigabe**~~ – erteilt am 2026-12-06: 90 Tage Aufbewahrung, kein voller Aufklärungsbericht, KI-Aktionen werden mitprotokolliert.
- ~~**Nummer**~~ – Phase 33 (vorgezogen).
- ~~**Datenschutz**~~ – geklärt am 2026-12-06: Das Protokoll enthält nur Imperium-IDs und -Namen, keine Konten oder IPs. Beim Löschen eines Kontos wird nichts anonymisiert. Erwähnung in der Datenschutzerklärung, sobald es eine gibt.
