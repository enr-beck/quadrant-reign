# Phase 36: Chaträume, Direktnachrichten, Blockieren und Melden

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-07 (Version 0.36.0)

## Ziel & Scope
Bisher gibt es je Partie einen gemeinsamen Chat; Blockieren wirkt nur im eigenen Browser. Spieler sollen sich in eigenen Räumen absprechen, privat schreiben, lästige Spieler wirksam blockieren und Verstöße an die Spielleitung melden können.

**In dieser Phase:**
- **Slash-Befehle** im Chat-Eingabefeld: `/create <raum>`, `/join <raum>`, `/leave [raum]`, `/msg <spieler> <text>`, `/block <spieler>`, `/unblock <spieler>`, `/report <spieler> <grund>`, `/help`.
- **Chaträume:** offen, aber versteckt – beitreten kann, wer den Namen kennt; es gibt keine Liste. Ein Reiter für den Raum erscheint erst nach dem Beitritt.
- **Direktnachrichten** zwischen zwei Spielern, je Gesprächspartner ein Reiter.
- **Blockieren auf dem Server:** Nachrichten des Blockierten sieht man nirgends mehr; er kann einem keine Direktnachricht mehr schicken.
- **Melden** an die Spielleitung mit Grund; Admins sehen Meldungen mit Kontext und markieren sie als erledigt.
- Namensmenü: Klick auf einen Namen im Chat → Direktnachricht, Blockieren, Melden.

**Nicht in dieser Phase:** Raumliste, Einladungen und Rollen, Stummschalten/Sperren durch Admins, ältere Nachrichten nachladen, Suche, Benachrichtigungen außerhalb des Spiels.

## Entscheidungen (vom User bestätigt am 2026-12-07)
- **Räume offen, aber versteckt:** `/create` legt an (Fehler, wenn es den Namen schon gibt), `/join` tritt bei (Fehler, wenn es ihn nicht gibt). Keine Raumliste.
- **Spieler angeben:** Klick auf einen Namen öffnet ein Menü; in Befehlen der Name in Anführungszeichen (`/msg "Liga von Sol" Hallo`) oder ein eindeutiger Namensanfang.
- **Meldungen:** Admin-Ansicht zeigt Grund, Melder, Gemeldeten und die letzten Nachrichten des Gemeldeten, die der Melder sehen konnte; Admin markiert als erledigt. Sanktionen später.
- **Blockieren bleibt verborgen:** Eine Direktnachricht an jemanden, der einen blockiert hat, scheitert mit einer neutralen Meldung („nimmt keine Direktnachrichten von dir an“). Raumnachrichten des Blockierten gehen normal an alle anderen.

## Technisches Konzept (Vorschlag, bei der Umsetzung festgehalten)
- **Kanäle:** Jede Nachricht hat einen Kanal: `general`, `room:<schlüssel>` oder `dm:<imperiumA>:<imperiumB>` (IDs sortiert). Raumschlüssel = Name klein geschrieben; erlaubt sind Buchstaben, Ziffern, `-` und `_`, 2–20 Zeichen.
- **Protokoll 14** (`game-core/src/protocol.ts`): `ChatMessage.channel`; `CHAT_SEND` mit Kanal; neue Nachrichten `CHAT_ROOM` (create/join/leave), `CHAT_BLOCK`, `CHAT_REPORT` mit Antwort `CHAT_RESULT`; `CHAT_STATE` (eigene Räume, Blockierliste); `CHAT_HISTORY` optional nur für einen Kanal; Admin: `ADMIN_CHAT_REPORTS`, `ADMIN_CHAT_REPORT_DONE`. Neue Fehlercodes für Räume, abgelehnte Direktnachrichten und Meldungen.
- **Server (`chat.db`, Schema 2):** Spalte `channel` in `chat`; Tabellen für Räume, Raummitglieder, Blockierungen (je Partie und Imperium) und Meldungen. Der Server schickt jedem nur, was er sehen darf: allgemeiner Chat und Räume, in denen er Mitglied ist, eigene Direktnachrichten – jeweils ohne Nachrichten von Imperien, die er blockiert hat. Beim Beitritt die letzten `CHAT_HISTORY` Nachrichten je Kanal.
- **Leere Räume** werden gelöscht, samt ihren Nachrichten (sonst läse ein neuer Raum gleichen Namens den alten Verlauf).
- **Grenzen** (Serverkonfiguration, kein Balancing): `CHAT_ROOMS_PER_PLAYER` (Standard 10 Räume je Spieler), `CHAT_REPORTS_PER_HOUR` (Standard 5 Meldungen je Spieler und Stunde).
- **Konto gelöschen:** Nachrichten, Raummitgliedschaften und Blockierungen (in beide Richtungen) des Imperiums verschwinden; Meldungen bleiben für die Spielleitung, ohne Namen des Melders. Datenexport: Nachrichten, Räume, Blockierliste und eigene Meldungen.
- **Web:** Befehle und Namensauflösung im Browser (reine Funktionen mit Unit-Tests, keine Spielregel); Reiter je Kanal mit Zähler ungelesener Nachrichten. Die bisherige lokale Blockierliste (nur im Browser) entfällt ersatzlos – keine Übertragung an den Server, da bisher niemand jemanden blockiert hat (Entscheidung des Users vom 2026-12-07).

## Arbeitspakete
- [x] AP1 – game-core: Kanäle, Raumnamen, Protokoll 14 (Typen, Prüfung der Nachrichten). Tests
- [x] AP2 – Server: `ChatStore` Schema 2, Räume, Direktnachrichten, Blockieren, Melden, Sichtbarkeit, Grenzen, Konto löschen/Export, Admin-Meldungen. Tests
- [x] AP3 – Web: Befehle, Zustand je Kanal, Chat-Ansicht mit Reitern und Namensmenü, Meldeformular, Admin-Bereich „Chat-Meldungen“, Texte DE/EN (lokale Blockierliste entfällt ersatzlos). Unit-Tests
- [x] AP4 – Browser-Tests (Desktop und Smartphone), Screenshots prüfen
- [x] AP5 – Hilfe/Anleitung, README, Version 0.36.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-07 | Phase angelegt, Entscheidungen bestätigt | – | – |
| 2026-12-07 | AP1 game-core: Kanäle, Raumnamen, Protokoll 14 | ✅ | ✅ game-core 397 |
| 2026-12-07 | AP2 Server: ChatStore Schema 2, ChatService, Handler, Grenzen, Export Format 3 | ✅ | ✅ Server 168 |
| 2026-12-07 | AP3 Web: Befehle, Reiter je Kanal, Namensmenü, Meldeformular, Admin-Meldungen, Texte | ✅ | ✅ Web 202 |
| 2026-12-07 | AP4 Browser-Tests (Desktop, Smartphone), Screenshots geprüft | ✅ | ✅ Playwright 116 |
| 2026-12-07 | AP5 Hilfe, Anleitung, README, 0.36.0, Changelog, Neuigkeiten | ✅ | ✅ alle Checks, Build ok |

## Implementierungsnotizen
- **game-core** `chat.ts`: `CHAT_GENERAL`, `normalizeRoomName` (Schlüssel klein, `#` am Anfang erlaubt), `roomChannel`, `dmChannel` (IDs sortiert), `parseChannel`, `dmPartner`. Protokoll prüft Kanäle schon beim Parsen.
- **Server:** `ChatStore` (Schema 2, Migration von Schema 1 in einer Transaktion) speichert; `ChatService` entscheidet Sichtbarkeit (`canSee`, `history`, `channelHistory`) und prüft Befehle. `GameRoom.chat` ist der Dienst der Partie, Namen und KI-Status kommen aus dem Spielstand. Direktnachrichten nur an Menschen; ein vom Konto gelöstes Imperium ist KI und bekommt keine mehr.
- Reihenfolge der Prüfungen beim Senden einer Direktnachricht: selbst blockiert → `TARGET_BLOCKED`, vom Partner blockiert → `DM_REFUSED` (neutral formuliert).
- Nach Blockieren/Freigeben und nach dem Löschen eines Kontos schickt der Server den ganzen sichtbaren Verlauf neu (`CHAT_HISTORY` ohne Kanal ersetzt alles); nach Raumbeitritt nur den Verlauf des Raums. `CHAT_STATE` entfernt im Browser Nachrichten verlassener Räume.
- Chatnachrichten speichern den Spielstand nicht mehr (vorher unnötiges `changed()`).
- Raumbefehle laufen über dieselbe Chat-Ratenbegrenzung wie Nachrichten; Meldungen haben ihre eigene Grenze je Stunde (gezählt in der Datenbank).
- **Web:** `game/chat.ts` (Zusammenführen je Kanal, Lesemarken je Kanal, Reiter), `game/chatCommands.ts` (Befehle, Namensauflösung: Anführungszeichen, ganzer Name mit Leerzeichen – längster zuerst –, sonst eindeutiger Anfang). Alte Lesemarke `seenId` wird als Marke des allgemeinen Chats übernommen, die alte lokale Blockierliste ignoriert.
- **Browser-Testserver:** `MAX_CONNECTIONS_PER_IP` 50 und `MAX_PLAYERS` 32, weil die neuen Mehrspieler-Tests parallel zu den anderen laufen (sonst „Server nicht erreichbar“ bzw. „Partie voll“).

## Offene Punkte
- Sanktionen durch die Spielleitung (Stummschalten, Sperren), Raumliste/Einladungen, ältere Nachrichten nachladen – bei Bedarf als eigene Phase.
